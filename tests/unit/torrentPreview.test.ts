import { expect, it } from 'vitest'
import { droppedTorrent, selectedFiles } from '../../src/torrentPreview'

it('uses engine indices, preserves order and ignores unknown or repeated indices', () => {
  const files = [
    { index: 0, path: 'first.bin', sizeBytes: 100, selected: true },
    { index: 2, path: 'second.bin', sizeBytes: 200, selected: true },
  ]
  expect(selectedFiles(files, [2, 2, 1])).toEqual([files[1]])
  expect(selectedFiles(files, [2, 0])).toEqual(files)
  expect(selectedFiles(files, [])).toEqual([])
})

it('picks the first dropped torrent, ignoring other files', () => {
  expect(droppedTorrent(['readme.txt', 'C:\\data\\One.TORRENT', 'two.torrent'])).toBe('C:\\data\\One.TORRENT')
  expect(droppedTorrent(['one.torrent.exe', 'one.txt'])).toBeUndefined()
})
