import assert from 'node:assert/strict';
import test from 'node:test';
import { createConnection } from 'node:net';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { encode, startLeecher, startSwarm } from './swarm.mjs';

test('leecher verifies every payload and counts uploaded bytes', { timeout: 10000 }, async () => {
  const swarm = await startSwarm({ pieceCount: 20 });
  const leecher = await startLeecher(swarm.seedPort, swarm);
  try {
    await leecher.done;
    assert.equal(leecher.bytes(), 20 * 16384);
    assert.equal(swarm.counters.blocks, 20);
  } finally {
    leecher.close();
    await swarm.close();
  }
});

test('fixture uses canonical bencoding, including UTF-8 lengths', () => {
  assert.equal(encode({ z: 2, a: ['Я'] }).toString(), 'd1:al2:Яe1:zi2ee');
});

test('local tracker announces a seed that serves both verified pieces', { timeout: 10000 }, async () => {
  const swarm = await startSwarm();
  const socket = createConnection({ host: '127.0.0.1', port: swarm.seedPort });
  try {
    const answer = Buffer.from(await (await fetch(swarm.announce)).arrayBuffer());
    const compact = Buffer.from([127, 0, 0, 1, 0, 0]);
    compact.writeUInt16BE(swarm.seedPort, 4);
    assert.ok(answer.includes(Buffer.concat([Buffer.from('5:peers6:'), compact])));
    const hash = Buffer.from(swarm.id, 'hex');
    assert.ok(swarm.torrent.includes(Buffer.concat(swarm.files.map(f => createHash('sha1').update(f.bytes).digest()))));
    const chunks = [];
    const requests = swarm.files.map((file, i) => {
      const request = Buffer.alloc(17);
      request.writeUInt32BE(13); request[4] = 6;
      request.writeUInt32BE(i, 5); request.writeUInt32BE(file.bytes.length, 13);
      return request;
    });
    socket.write(Buffer.concat([Buffer.from('\x13BitTorrent protocol'), Buffer.alloc(8), hash, Buffer.alloc(20, 'A'), ...requests]));
    const length = 68 + 6 + 5 + swarm.files.reduce((sum, f) => sum + 13 + f.bytes.length, 0);
    let received = 0;
    while (received < length) {
      const [chunk] = await once(socket, 'data');
      received += chunk.length;
      chunks.push(chunk);
    }
    const response = Buffer.concat(chunks);
    assert.deepEqual(response.subarray(28, 48), hash);
    let offset = 68 + 6 + 5;
    for (const [index, file] of swarm.files.entries()) {
      assert.equal(response[offset + 4], 7);
      assert.equal(response.readUInt32BE(offset + 5), index);
      assert.deepEqual(response.subarray(offset + 13, offset + 13 + file.bytes.length), file.bytes);
      offset += 13 + file.bytes.length;
    }
    assert.equal(swarm.counters.blocks, 2);
  } finally {
    socket.destroy();
    await swarm.close();
  }
});

test('closing the swarm closes idle tracker connections', { timeout: 10000 }, async t => {
  const swarm = await startSwarm({ tls: {} });
  const socket = createConnection({ host: '127.0.0.1', port: new URL(swarm.announce).port });
  let closing;
  t.after(async () => {
    socket.destroy();
    await (closing ?? swarm.close());
  });
  await once(socket, 'connect');
  const deadline = Date.now() + 3000;
  while (swarm.trackerConnections() === 0 && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.equal(swarm.trackerConnections(), 1, 'HTTPS tracker must accept the TCP connection');
  const disconnected = once(socket, 'close');
  closing = swarm.close();
  let timer;
  const closedPromptly = await Promise.race([
    disconnected.then(() => true),
    new Promise(resolve => { timer = setTimeout(() => resolve(false), 3000); }),
  ]);
  clearTimeout(timer);
  assert.equal(closedPromptly, true, 'swarm.close() must release idle tracker sockets');
  await closing;
});

test('a held piece is sent only after the test releases its gate', { timeout: 10000 }, async () => {
  const swarm = await startSwarm({ holdSecondPiece: true });
  const socket = createConnection({ host: '127.0.0.1', port: swarm.seedPort });
  try {
    const hash = Buffer.from(swarm.id, 'hex');
    const handshake = Buffer.concat([Buffer.from('\x13BitTorrent protocol'), Buffer.alloc(8), hash, Buffer.alloc(20, 'A')]);
    const request = Buffer.alloc(17);
    request.writeUInt32BE(13); request[4] = 6;
    request.writeUInt32BE(1, 5); request.writeUInt32BE(0, 9); request.writeUInt32BE(16384, 13);
    socket.write(Buffer.concat([handshake, request]));
    await swarm.waitForPieceRequests(1);
    assert.equal(swarm.counters.blocks, 0);
    swarm.releaseSecondPiece();
    assert.equal(swarm.counters.blocks, 1);
  } finally {
    socket.destroy();
    await swarm.close();
  }
});

test('the seed can disappear and return at the same address', { timeout: 10000 }, async () => {
  const swarm = await startSwarm({ holdSecondPiece: true });
  const before = await startLeecher(swarm.seedPort, swarm);
  let after;
  try {
    await swarm.waitForPieceRequests(1);
    assert.equal(swarm.connectedPeers(), 1);
    swarm.setSeedOnline(false);
    await assert.rejects(before.done);
    const response = await (await fetch(swarm.announce)).text();
    assert.match(response, /5:peers0:/);
    swarm.releaseSecondPiece();
    assert.equal(swarm.counters.blocks, 1);

    swarm.setSeedOnline(true);
    after = await startLeecher(swarm.seedPort, swarm);
    await after.done;
    assert.equal(after.bytes(), 2 * 16384);
  } finally {
    before.close();
    after?.close();
    await swarm.close();
  }
});
