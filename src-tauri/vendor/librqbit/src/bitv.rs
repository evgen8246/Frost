use std::{fs::File, path::PathBuf, sync::Arc};

use anyhow::Context;
use bitvec::{boxed::BitBox, order::Msb0, slice::BitSlice, vec::BitVec};
use parking_lot::Mutex;
use tracing::debug_span;

use crate::{spawn_utils::BlockingSpawner, storage::filesystem::OurFileExt};

pub trait BitV: Send + Sync {
    fn as_slice(&self) -> &BitSlice<u8, Msb0>;
    fn as_slice_mut(&mut self) -> &mut BitSlice<u8, Msb0>;
    fn into_dyn(self) -> Box<dyn BitV>;
    fn as_bytes(&self) -> &[u8];
    fn flush(&mut self, flush_async: bool) -> anyhow::Result<()>;
}

pub type BoxBitV = Box<dyn BitV>;

struct DiskFlushRequest {
    generation: u64,
    snapshot: BitBox<u8, Msb0>,
}

struct BitfieldFile {
    path: PathBuf,
    file: Option<File>,
    generation: u64,
}

impl BitfieldFile {
    fn write(&mut self, request: DiskFlushRequest) -> anyhow::Result<()> {
        // A queued background snapshot can arrive after a synchronous pause.
        if request.generation <= self.generation {
            return Ok(());
        }
        let file = self
            .file
            .as_ref()
            .context("bitfield file was invalidated")?;
        if let Err(error) = file
            .pwrite_all(0, request.snapshot.as_raw_slice())
            .and_then(|()| Ok(file.sync_all()?))
        {
            drop(self.file.take());
            if let Err(remove_error) = std::fs::remove_file(&self.path) {
                tracing::error!(path=?self.path, "error removing failed bitfield: {remove_error:#}");
            }
            return Err(error);
        }
        self.generation = request.generation;
        Ok(())
    }
}

pub struct DiskBackedBitV {
    bv: BitBox<u8, Msb0>,
    generation: u64,
    file: Arc<Mutex<BitfieldFile>>,
    spawner: BlockingSpawner,
    flush_tx: tokio::sync::mpsc::UnboundedSender<DiskFlushRequest>,
}

impl Drop for DiskBackedBitV {
    fn drop(&mut self) {
        if self.flush(true).is_err() {
            tracing::warn!("error flushing bitv on drop: flusher task is dead");
        }
    }
}

// NOTE on mmap. rqbit used it for a while, but it has issues on slow disks.
// We want writes to bitv to be instant in RAM. However when disk is slow, occasionally
// the writes stall which blocks the executor.
// Thus this separate "thread" of flushing was implemented.
impl DiskBackedBitV {
    pub async fn new(filename: PathBuf, spawner: BlockingSpawner) -> anyhow::Result<Self> {
        let buf = tokio::fs::read(&filename)
            .await
            .with_context(|| format!("error reading {filename:?}"))?;
        let bv = BitVec::from_vec(buf).into_boxed_bitslice();

        // blocking file to avoid double-buffering and double-memcpy
        let file = spawner
            .block_in_place_with_semaphore(|| {
                std::fs::OpenOptions::new()
                    .write(true)
                    .create(false)
                    .open(&filename)
            })
            .await
            .with_context(|| format!("error opening {filename:?}"))?;

        let file = Arc::new(Mutex::new(BitfieldFile {
            path: filename.clone(),
            file: Some(file),
            generation: 0,
        }));
        let background_file = file.clone();
        let background_spawner = spawner.clone();
        let (tx, mut rx) = tokio::sync::mpsc::unbounded_channel::<DiskFlushRequest>();
        librqbit_core::spawn_utils::spawn(
            debug_span!("diskbitv-flusher", ?filename),
            format!("DiskBackedBitV::flusher {filename:?}"),
            async move {
                while let Some(mut request) = rx.recv().await {
                    while let Ok(newer) = rx.try_recv() {
                        request = newer;
                    }
                    if let Err(error) = background_spawner
                        .block_in_place_with_semaphore(|| background_file.lock().write(request))
                        .await
                    {
                        tracing::error!(?filename, "error persisting bitfield: {error:#}");
                    }
                }
                Ok::<_, anyhow::Error>(())
            },
        );
        Ok(Self {
            bv,
            generation: 0,
            file,
            spawner,
            flush_tx: tx,
        })
    }
}

#[async_trait::async_trait]
impl BitV for BitBox<u8, Msb0> {
    fn as_slice(&self) -> &BitSlice<u8, Msb0> {
        self.as_bitslice()
    }

    fn as_slice_mut(&mut self) -> &mut BitSlice<u8, Msb0> {
        self.as_mut_bitslice()
    }

    fn as_bytes(&self) -> &[u8] {
        self.as_raw_slice()
    }

    fn flush(&mut self, _flush_async: bool) -> anyhow::Result<()> {
        Ok(())
    }

    fn into_dyn(self) -> Box<dyn BitV> {
        Box::new(self)
    }
}

impl BitV for DiskBackedBitV {
    fn as_slice(&self) -> &BitSlice<u8, Msb0> {
        self.bv.as_bitslice()
    }

    fn as_slice_mut(&mut self) -> &mut BitSlice<u8, Msb0> {
        self.bv.as_mut_bitslice()
    }

    fn as_bytes(&self) -> &[u8] {
        self.bv.as_raw_slice()
    }

    fn flush(&mut self, flush_async: bool) -> anyhow::Result<()> {
        self.generation += 1;
        let request = DiskFlushRequest {
            generation: self.generation,
            snapshot: self.bv.clone(),
        };
        if flush_async {
            self.flush_tx.send(request).context("flusher task is dead")
        } else {
            self.spawner
                .block_in_place(|| self.file.lock().write(request))
        }
    }

    fn into_dyn(self) -> Box<dyn BitV> {
        Box::new(self)
    }
}

impl BitV for Box<dyn BitV> {
    fn as_slice(&self) -> &BitSlice<u8, Msb0> {
        (**self).as_slice()
    }

    fn as_slice_mut(&mut self) -> &mut BitSlice<u8, Msb0> {
        (**self).as_slice_mut()
    }

    fn as_bytes(&self) -> &[u8] {
        (**self).as_bytes()
    }

    fn flush(&mut self, flush_async: bool) -> anyhow::Result<()> {
        (**self).flush(flush_async)
    }

    fn into_dyn(self) -> Box<dyn BitV> {
        self
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn older_background_snapshot_cannot_overwrite_synchronous_flush() -> anyhow::Result<()> {
        let temp = tempfile::NamedTempFile::new()?;
        let mut file = BitfieldFile {
            path: temp.path().to_owned(),
            file: Some(temp.reopen()?),
            generation: 0,
        };
        file.write(DiskFlushRequest {
            generation: 2,
            snapshot: BitVec::from_vec(vec![0x80]).into_boxed_bitslice(),
        })?;
        file.write(DiskFlushRequest {
            generation: 1,
            snapshot: BitVec::from_vec(vec![0]).into_boxed_bitslice(),
        })?;
        let mut saved = [0];
        file.file.as_ref().unwrap().pread_exact(0, &mut saved)?;
        assert_eq!(saved, [0x80]);
        Ok(())
    }
}
