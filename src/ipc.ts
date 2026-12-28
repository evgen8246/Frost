import { invoke as tauriInvoke, type Channel } from '@tauri-apps/api/core'
import type { Settings } from './queueSettings'
import type { Details, Preview } from './torrentPreview'
import type { TransferSnapshot } from './transferSnapshot'
import type { Torrent } from './transfers'

export type TrayAction = 'open' | 'add' | 'pause' | 'resume' | 'settings' | 'quit'

type AddOptions = {
  downloadDir: string | null
  selectedFiles: number[] | null
  expectedId?: string
}

type Commands = {
  initial_snapshot: [undefined, TransferSnapshot | null]
  list_torrents: [undefined, Torrent[]]
  get_session_stats: [undefined, TransferSnapshot['stats']]
  move_torrent: [
    { id: string } & ({ position: number; direction?: never } | { direction: 'up' | 'down'; position?: never }),
    void,
  ]
  shutdown: [undefined, void]
  check_for_updates: [{ progress: Channel<number> }, string | null]
  install_update: [undefined, void]
  take_pending_sources: [undefined, string[]]
  get_settings: [undefined, Settings]
  save_settings: [{ settings: Settings }, void]
  set_theme: [{ theme: 'dark' | 'light' }, void]
  set_speed_limits: [Pick<Settings, 'downloadLimitBps' | 'uploadLimitBps'>, void]
  prewarm_tray: [{ entryMs: number; readyMs: number }, void]
  tray_menu_action: [{ action: TrayAction }, void]
  inspect_torrent: [{ source: string }, Preview]
  add_torrent: [AddOptions & { path: string }, Torrent]
  add_magnet: [AddOptions & { magnet: string }, Torrent]
  get_torrent_details: [{ id: string }, Details]
  set_file_priority: [{ id: string; selectedFiles: number[] }, void]
  set_torrents_paused: [{ ids: string[]; pause: boolean }, void]
  pause_torrent: [{ id: string }, void]
  resume_torrent: [{ id: string }, void]
  recheck_torrent: [{ id: string }, void]
  remove_torrent: [{ id: string; deleteFiles: boolean }, void]
  open_download_folder: [{ id: string }, void]
}

export const invoke: <K extends keyof Commands>(
  command: K,
  ...args: Commands[K][0] extends undefined ? [] : [Commands[K][0]]
) => Promise<Commands[K][1]> = tauriInvoke

export function errorMessage(cause: unknown, fallback: string) {
  return typeof cause === 'string' && cause.trim() ? cause : fallback
}
