import { createHash, randomUUID } from 'node:crypto';
import { createSocket } from 'node:dgram';
import { createServer as createTracker } from 'node:http';
import { createServer as createTlsTracker } from 'node:https';
import { createConnection, createServer as createPeer } from 'node:net';
import { once } from 'node:events';

export function encode(value) {
  if (typeof value === 'number') return Buffer.from(`i${value}e`);
  if (typeof value === 'string') return encode(Buffer.from(value));
  if (Buffer.isBuffer(value)) return Buffer.concat([Buffer.from(`${value.length}:`), value]);
  if (Array.isArray(value)) return Buffer.concat([Buffer.from('l'), ...value.map(encode), Buffer.from('e')]);
  const entries = Object.keys(value).sort().flatMap(key => [encode(key), encode(value[key])]);
  return Buffer.concat([Buffer.from('d'), ...entries, Buffer.from('e')]);
}

const pieceLength = 16384;
const hash = (algorithm, bytes) => createHash(algorithm).update(bytes).digest();
const peerId = Buffer.from('-FR0001-qa-localpeer');
const protocol = Buffer.from('BitTorrent protocol');

function message(id, payload = Buffer.alloc(0)) {
  const header = Buffer.alloc(5);
  header.writeUInt32BE(payload.length + 1);
  header[4] = id;
  return Buffer.concat([header, payload]);
}

export async function startLeecher(port, swarm) {
  const socket = createConnection({ host: '127.0.0.1', port });
  socket.setTimeout(25000, () => socket.destroy(new Error('Frost stopped sending peer data')));
  const chunks = socket[Symbol.asyncIterator]();
  let buffer = Buffer.alloc(0);
  let bytes = 0;
  async function take(size) {
    while (buffer.length < size) {
      const { value, done } = await chunks.next();
      if (done) throw new Error('Frost closed the leecher connection');
      buffer = Buffer.concat([buffer, value]);
    }
    const head = buffer.subarray(0, size);
    buffer = buffer.subarray(size);
    return head;
  }
  const run = async () => {
    const id = Buffer.from(swarm.id, 'hex');
    const leecherId = Buffer.from('-FR0001-qa-leecher01');
    socket.write(Buffer.concat([Buffer.from([19]), protocol, Buffer.alloc(8), id, leecherId]));
    if (!(await take(68)).subarray(28, 48).equals(id)) throw new Error('Wrong Frost handshake');
    socket.write(message(2));
    let requested = 0;
    const received = new Set();
    function request() {
      if (requested >= swarm.files.length) return;
      const payload = Buffer.alloc(12);
      payload.writeUInt32BE(requested++, 0);
      payload.writeUInt32BE(pieceLength, 8);
      socket.write(message(6, payload));
    }
    while (bytes < swarm.files.length * pieceLength) {
      const size = (await take(4)).readUInt32BE();
      if (size > 65536) throw new Error('Oversized Frost peer message');
      const data = await take(size);
      if (data[0] === 1 && requested === 0) {
        for (let index = 0; index < 16; index++) request();
      } else if (data[0] === 7) {
        const index = data.readUInt32BE(1);
        const expected = swarm.files[index]?.bytes;
        if (index >= requested || received.has(index) || data.readUInt32BE(5) !== 0 ||
            !expected?.equals(data.subarray(9))) throw new Error('Unexpected uploaded payload');
        received.add(index);
        bytes += pieceLength;
        request();
      }
    }
  };
  const done = run();
  done.catch(() => {});
  return { done, bytes: () => bytes, close: () => socket.destroy() };
}

export async function startSwarm({ delaySecondPieceMs = 0, holdSecondPiece = false, pieceCount = 2, udp = false, tls, publicTorrent = false } = {}) {
  const name = `Frost-QA-${randomUUID()}`;
  const files = Array.from({ length: pieceCount }, (_, index) => ({
    name: ['first.bin', 'second.bin'][index] ?? `part-${index}.bin`,
    bytes: Buffer.alloc(pieceLength, index === 0 ? 0x54 : index === 1 ? 0xa1 : index % 256),
  }));
  const bitfield = Buffer.alloc(Math.ceil(pieceCount / 8), 0xff);
  if (pieceCount % 8) bitfield[bitfield.length - 1] <<= 8 - pieceCount % 8;
  const info = encode({
    name, ...(!publicTorrent && { private: 1 }), 'piece length': pieceLength,
    files: files.map(f => ({ length: f.bytes.length, path: [f.name] })),
    pieces: Buffer.concat(files.map(f => hash('sha1', f.bytes))),
  });
  const infoHash = hash('sha1', info);
  const counters = { announces: 0, connections: 0, handshakes: 0, blocks: 0, metadata: 0, pieceRequests: Array(pieceCount).fill(0), delayedRepliesScheduled: 0, delayedRepliesCancelled: 0, delayedRepliesSent: 0 };
  let secondPieceReleased = !holdSecondPiece;
  const pendingSecondPieceReplies = [];
  const pieceRequestWaiters = new Set();
  function waitForPieceRequests(index, count = 1) {
    if (counters.pieceRequests[index] >= count) return Promise.resolve();
    return new Promise(resolve => pieceRequestWaiters.add({ index, count, resolve }));
  }
  function notePieceRequest(index) {
    if (index < counters.pieceRequests.length) counters.pieceRequests[index]++;
    for (const waiter of pieceRequestWaiters) {
      if (waiter.index === index && counters.pieceRequests[index] >= waiter.count) {
        pieceRequestWaiters.delete(waiter);
        waiter.resolve();
      }
    }
  }
  function sendPiece(socket, reply) {
    if (socket.destroyed) return false;
    socket.write(reply);
    counters.blocks++;
    return true;
  }
  const sockets = new Set();
  const trackerSockets = new Set();
  let seedOnline = true;
  const seed = createPeer(socket => {
    if (!seedOnline) return socket.destroy();
    counters.connections++;
    sockets.add(socket);
    socket.on('error', () => socket.destroy());
    socket.on('close', () => sockets.delete(socket));
    let buffer = Buffer.alloc(0);
    let handshake = false;
    let metadataId;
    socket.on('data', chunk => {
      buffer = Buffer.concat([buffer, chunk]);
      if (!handshake) {
        if (buffer.length < 68) return;
        if (buffer[0] !== 19 || !buffer.subarray(1, 20).equals(protocol) ||
            !buffer.subarray(28, 48).equals(infoHash)) return socket.destroy();
        const extensions = (buffer[25] & 0x10) !== 0;
        buffer = buffer.subarray(68);
        handshake = true;
        counters.handshakes++;
        const reserved = Buffer.alloc(8);
        reserved[5] = 0x10;
        socket.write(Buffer.concat([Buffer.from([19]), protocol, reserved, infoHash, peerId]));
        socket.write(message(5, bitfield));
        if (extensions) {
          const hello = encode({ m: { ut_metadata: 1 }, metadata_size: info.length });
          socket.write(message(20, Buffer.concat([Buffer.from([0]), hello])));
        }
        socket.write(message(1));
      }
      while (buffer.length >= 4) {
        const length = buffer.readUInt32BE();
        if (length > 65536) return socket.destroy();
        if (buffer.length < 4 + length) return;
        const data = buffer.subarray(4, 4 + length);
        buffer = buffer.subarray(4 + length);
        if (data[0] === 20 && data[1] === 0) {
          const match = /11:ut_metadatai(\d+)e/.exec(data.subarray(2).toString('latin1'));
          if (match) metadataId = Number(match[1]);
        } else if (data[0] === 20 && data[1] === 1 && metadataId) {
          const request = data.subarray(2).toString('latin1');
          if (!request.includes('8:msg_typei0e') || !request.includes('5:piecei0e')) continue;
          const header = encode({ msg_type: 1, piece: 0, total_size: info.length });
          socket.write(message(20, Buffer.concat([Buffer.from([metadataId]), header, info])));
          counters.metadata++;
        } else if (data[0] === 6 && data.length === 13) {
          const index = data.readUInt32BE(1), offset = data.readUInt32BE(5), size = data.readUInt32BE(9);
          notePieceRequest(index);
          const file = files[index];
          if (!file || !size || offset + size > file.bytes.length) return socket.destroy();
          const reply = message(7, Buffer.concat([data.subarray(1, 9), file.bytes.subarray(offset, offset + size)]));
          if (index === 1 && holdSecondPiece && !secondPieceReleased) {
            pendingSecondPieceReplies.push({ socket, reply });
          } else if (index === 1 && delaySecondPieceMs) {
            counters.delayedRepliesScheduled++;
            const timer = setTimeout(() => {
              socket.off('close', cancel);
              if (!socket.destroyed) {
                sendPiece(socket, reply);
                counters.delayedRepliesSent++;
              }
            }, delaySecondPieceMs);
            const cancel = () => {
              counters.delayedRepliesCancelled++;
              clearTimeout(timer);
            };
            socket.once('close', cancel);
          } else {
            sendPiece(socket, reply);
          }
        }
      }
    });
  });
  seed.listen(0, '127.0.0.1');
  await once(seed, 'listening');
  const peer = Buffer.from([127, 0, 0, 1, 0, 0]);
  peer.writeUInt16BE(seed.address().port, 4);
  const announcePeer = (req, res) => {
    counters.announces++;
    res.end(encode({ interval: 2, complete: Number(seedOnline), incomplete: 0, peers: seedOnline ? peer : Buffer.alloc(0) }));
  };
  const tracker = udp ? createSocket('udp4') : tls ? createTlsTracker(tls, announcePeer) : createTracker(announcePeer);
  if (!udp) {
    tracker.on('connection', socket => {
      trackerSockets.add(socket);
      socket.once('close', () => trackerSockets.delete(socket));
    });
  }
  if (udp) {
    const connectionId = 1n;
    tracker.on('message', (request, sender) => {
      if (request.length < 16) return;
      const action = request.readUInt32BE(8);
      const token = request.readBigUInt64BE(0);
      let response;
      if (action === 0 && token === 0x41727101980n) {
        response = Buffer.alloc(16);
        response.writeBigUInt64BE(connectionId, 8);
      } else if (action === 1 && token === connectionId && request.length >= 98 &&
        request.subarray(16, 36).equals(infoHash)) {
        counters.announces++;
        response = Buffer.alloc(seedOnline ? 26 : 20);
        response.writeUInt32BE(2, 8);
        response.writeUInt32BE(Number(seedOnline), 16);
        if (seedOnline) peer.copy(response, 20);
      } else {
        return;
      }
      response.writeUInt32BE(action, 0);
      request.copy(response, 4, 12, 16);
      tracker.send(response, sender.port, sender.address);
    });
    tracker.bind(0, '127.0.0.1');
  } else {
    tracker.listen(0, '127.0.0.1');
  }
  await once(tracker, 'listening');
  const announce = `${udp ? 'udp' : tls ? 'https' : 'http'}://127.0.0.1:${tracker.address().port}/announce`;
  const torrent = Buffer.concat([Buffer.from('d8:announce'), encode(announce), Buffer.from('4:info'), info, Buffer.from('e')]);
  const id = infoHash.toString('hex');
  return {
    name, files, torrent, id, announce, counters, seedPort: seed.address().port,
    magnet: `magnet:?xt=urn:btih:${id}&tr=${encodeURIComponent(announce)}`,
    connectedPeers: () => sockets.size,
    trackerConnections: () => trackerSockets.size,
    setSeedOnline(online) {
      seedOnline = online;
      if (!online) for (const socket of sockets) socket.destroy();
    },
    waitForPieceRequests,
    releaseSecondPiece() {
      secondPieceReleased = true;
      for (const { socket, reply } of pendingSecondPieceReplies.splice(0)) sendPiece(socket, reply);
    },
    async close() {
      for (const socket of sockets) socket.destroy();
      const trackerClosed = new Promise(resolve => tracker.close(resolve));
      const seedClosed = new Promise(resolve => seed.close(resolve));
      tracker.closeAllConnections?.();
      for (const socket of trackerSockets) socket.destroy();
      await Promise.all([trackerClosed, seedClosed]);
    },
  };
}
