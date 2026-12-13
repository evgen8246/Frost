import { expect, it } from 'vitest'
import { droppedTorrent, selectedFiles, setFileSelected } from '../../src/torrentPreview'

it('uses engine indices, preserves order and ignores unknown or repeated indices', () => {
  const files = [
    { index: 0, path: 'first.bin', sizeBytes: 100, selected: true },
    { index: 2, path: 'second.bin', sizeBytes: 200, selected: true },
  ]
  expect(selectedFiles(files, new Set([2, 2, 1]))).toEqual([files[1]])
  expect(selectedFiles(files, new Set([2, 0]))).toEqual(files)
  expect(selectedFiles(files, new Set([]))).toEqual([])
})

it('picks the first dropped torrent, ignoring other files', () => {
  expect(droppedTorrent(['readme.txt', 'C:\\data\\One.TORRENT', 'two.torrent'])).toBe('C:\\data\\One.TORRENT')
  expect(droppedTorrent(['one.torrent.exe', 'one.txt'])).toBeUndefined()
})

it('updates the selection without mutating the previous state or renumbering files', () => {
  const before = new Set([0, 2])
  const after = setFileSelected(before, 0, false)
  expect([...before]).toEqual([0, 2])
  expect([...after]).toEqual([2])
  expect([...setFileSelected(after, 2, true)]).toEqual([2])
  expect([...setFileSelected(after, 0, true)]).toEqual([2, 0])
})
