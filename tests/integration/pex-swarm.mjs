import { createHash, randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { createServer as createPeer } from 'node:net'
import { once } from 'node:events'
import { encode } from './swarm.mjs'

const pieceLength = 16_384
const protocol = Buffer.from('BitTorrent protocol')
const peerId = Buffer.from('-FR0001-qa-pexpeer01')
const hash = bytes => createHash('sha1').update(bytes).digest()

function message(id, payload = Buffer.alloc(0)) {
  const header = Buffer.alloc(5)
  header.writeUInt32BE(payload.length + 1)
  header[4] = id
  return Buffer.concat([header, payload])
}

function compactPeer(port) {
  const peer = Buffer.from([127, 0, 0, 1, 0, 0])
  peer.writeUInt16BE(port, 4)
  return peer
}

export async function startPexSwarm() {
  const name = `Frost-QA-PEX-${randomUUID()}`
  const files = [0x54, 0xa1].map((byte, index) => ({
    name: `part-${index + 1}.bin`,
    bytes: Buffer.alloc(pieceLength, byte),
  }))
  const info = encode({
    files: files.map(file => ({ length: file.bytes.length, path: [file.name] })),
    name,
    'piece length': pieceLength,
    pieces: Buffer.concat(files.map(file => hash(file.bytes))),
  })
  const infoHash = hash(info)
  const counters = { announces: 0, bootstrapConnections: 0, pexMessages: 0, seedConnections: 0, pieceRequests: 0 }
  const sockets = new Set()
  const seed = createPeer(socket => {
    sockets.add(socket)
    socket.on('error', () => socket.destroy())
    socket.on('close', () => sockets.delete(socket))
    let buffer = Buffer.alloc(0)
    let handshaken = false
    socket.on('data', chunk => {
      buffer = Buffer.concat([buffer, chunk])
      if (!handshaken) {
        if (buffer.length < 68) return
        if (buffer[0] !== 19 || !buffer.subarray(1, 20).equals(protocol) ||
            !buffer.subarray(28, 48).equals(infoHash)) return socket.destroy()
        buffer = buffer.subarray(68)
        handshaken = true
        counters.seedConnections++
        const reserved = Buffer.alloc(8)
        const bitfield = Buffer.from([0xc0])
        socket.write(Buffer.concat([
          Buffer.from([19]), protocol, reserved, infoHash, Buffer.from('-FR0001-qa-pexseed01'),
          message(5, bitfield), message(1),
        ]))
      }
      while (buffer.length >= 4) {
        const length = buffer.readUInt32BE()
        if (length > pieceLength + 9) return socket.destroy()
        if (buffer.length < length + 4) return
        const data = buffer.subarray(4, 4 + length)
        buffer = buffer.subarray(4 + length)
        if (data[0] !== 6 || data.length !== 13) continue
        const index = data.readUInt32BE(1)
        const offset = data.readUInt32BE(5)
        const size = data.readUInt32BE(9)
        const file = files[index]
        if (!file || !size || offset + size > file.bytes.length) return socket.destroy()
        counters.pieceRequests++
        socket.write(message(7, Buffer.concat([
          data.subarray(1, 9), file.bytes.subarray(offset, offset + size),
        ])))
      }
    })
  })
  const seedReady = once(seed, 'listening')
  seed.listen(0, '127.0.0.1')
  await seedReady

  let pexSocket
  const bootstrap = createPeer(socket => {
    pexSocket = socket
    sockets.add(socket)
    socket.on('error', () => socket.destroy())
    socket.on('close', () => sockets.delete(socket))
    let buffer = Buffer.alloc(0)
    let handshaken = false
    let sentPex = false
    socket.on('data', chunk => {
      buffer = Buffer.concat([buffer, chunk])
      if (!handshaken) {
        if (buffer.length < 68) return
        if (buffer[0] !== 19 || !buffer.subarray(1, 20).equals(protocol) ||
            !buffer.subarray(28, 48).equals(infoHash) || !(buffer[25] & 0x10)) return socket.destroy()
        buffer = buffer.subarray(68)
        handshaken = true
        counters.bootstrapConnections++
        const reserved = Buffer.alloc(8)
        reserved[5] = 0x10
        socket.write(Buffer.concat([
          Buffer.from([19]), protocol, reserved, infoHash, peerId,
          message(5, Buffer.from([0])),
        ]))
      }
      while (buffer.length >= 4) {
        const length = buffer.readUInt32BE()
        if (length > 65_536) return socket.destroy()
        if (buffer.length < length + 4) return
        const data = buffer.subarray(4, 4 + length)
        buffer = buffer.subarray(4 + length)
        if (!sentPex && data[0] === 20 && data[1] === 0) {
          const remotePexId = /6:ut_pexi(\d+)e/.exec(data.subarray(2).toString('latin1'))?.[1]
          if (!remotePexId) return socket.destroy()
          sentPex = true
          const extensionHandshake = encode({ m: { ut_pex: 7 } })
          const pex = encode({ added: compactPeer(seed.address().port) })
          socket.write(message(20, Buffer.concat([Buffer.from([0]), extensionHandshake])))
          socket.write(message(20, Buffer.concat([Buffer.from([Number(remotePexId)]), pex])))
          counters.pexMessages++
        }
      }
    })
  })
  const bootstrapReady = once(bootstrap, 'listening')
  bootstrap.listen(0, '127.0.0.1')
  await bootstrapReady

  const tracker = createServer((_request, response) => {
    counters.announces++
    response.end(encode({
      complete: 0,
      incomplete: 1,
      interval: 1,
      peers: compactPeer(bootstrap.address().port),
    }))
  })
  const trackerReady = once(tracker, 'listening')
  tracker.listen(0, '127.0.0.1')
  await trackerReady

  const announce = `http://127.0.0.1:${tracker.address().port}/announce`
  const torrent = Buffer.concat([
    Buffer.from('d8:announce'), encode(announce), Buffer.from('4:info'), info, Buffer.from('e'),
  ])
  return {
    name,
    files,
    id: infoHash.toString('hex'),
    torrent,
    counters,
    bootstrapPort: bootstrap.address().port,
    seedPort: seed.address().port,
    async close() {
      for (const socket of sockets) socket.destroy()
      tracker.closeAllConnections()
      await Promise.all([bootstrap, seed, tracker].map(server => new Promise(resolve => server.close(resolve))))
    },
  }
}
