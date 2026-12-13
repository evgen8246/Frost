import { invoke } from '@tauri-apps/api/core'
import type { Preview, TorrentSource } from './torrentPreview'

export type TorrentDraft = { source: TorrentSource; preview: Preview }

export async function inspectSource(
  source: TorrentSource,
  confirmMagnet: () => Promise<boolean>,
): Promise<TorrentDraft | null> {
  // The native inspector chooses the protocol by the value, independently of the UI.
  const magnet = source.kind === 'magnet' || /^magnet:/i.test(source.value)
  if (magnet && !(await confirmMagnet())) return null
  const preview = await invoke<Preview | null>('inspect_torrent', { source: source.value })
  if (!preview) throw new Error('Missing torrent preview')
  return { source: magnet ? { kind: 'magnet', value: source.value } : source, preview }
}
