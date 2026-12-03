import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer as createTracker } from 'node:http'
import { createServer as reservePort } from 'node:net'
import { join } from 'node:path'
import { encode } from './swarm.mjs'

export async function startMseSwarm(aria2, directory) {
  const reservation = reservePort().listen(0, '127.0.0.1')
  await once(reservation, 'listening')
  const port = reservation.address().port
  await new Promise(resolve => reservation.close(resolve))

  const seedDirectory = join(directory, 'encrypted-seed')
  // An initial BOM is part of the Windows filename and must survive engine decoding.
  const name = '\uFEFFencrypted.bin'
  const payload = Buffer.from('Frost peer protocol compatibility\n'.repeat(4096))
  const nameOfTorrent = join(directory, 'encrypted.torrent')
  await mkdir(seedDirectory)
  await writeFile(join(seedDirectory, name), payload)
  const pieceLength = 16 * 1024
  const hashes = []
  for (let offset = 0; offset < payload.length; offset += pieceLength) {
    hashes.push(createHash('sha1').update(payload.subarray(offset, offset + pieceLength)).digest())
  }
  const info = { name, length: payload.length, 'piece length': pieceLength, pieces: Buffer.concat(hashes), private: 1 }
  const id = createHash('sha1').update(encode(info)).digest('hex')
  const peer = Buffer.from([127, 0, 0, 1, port >> 8, port & 255])
  let seedAnnounced = false
  let clientAnnounces = 0
  const tracker = createTracker((request, response) => {
    const requester = Number(new URL(request.url, 'http://127.0.0.1').searchParams.get('port'))
    const isSeed = requester === port
    if (isSeed) seedAnnounced = true
    else clientAnnounces++
    response.end(encode({ complete: 1, incomplete: 0, interval: 3, peers: isSeed ? Buffer.alloc(0) : peer }))
  }).listen(0, '127.0.0.1')
  await once(tracker, 'listening')
  let seed
  try {
    await writeFile(nameOfTorrent, encode({
      announce: 'http://127.0.0.1:' + tracker.address().port + '/announce',
      info,
    }))
    seed = spawn(aria2, [
      '--no-conf=true', '--listen-port=' + port, '--enable-dht=false', '--enable-dht6=false',
      '--enable-peer-exchange=false', '--bt-enable-lpd=false', '--bt-force-encryption=true',
      '--seed-time=3', '--seed-ratio=0', '--check-integrity=true', '--file-allocation=none',
      '--log=' + join(directory, 'encrypted-seed.log'), '--dir=' + seedDirectory, nameOfTorrent,
    ], { windowsHide: true, stdio: 'ignore' })
    await once(seed, 'spawn')
    return {
      id, name, payload, source: nameOfTorrent,
      ready: () => seedAnnounced && seed.exitCode === null,
      announces: () => clientAnnounces,
      async close() {
        if (seed.exitCode === null && seed.signalCode === null) {
          const closing = once(seed, 'exit')
          seed.kill()
          await closing
        }
        await new Promise(resolve => tracker.close(resolve))
      },
    }
  } catch (error) {
    seed?.kill()
    tracker.close()
    throw error
  }
}
