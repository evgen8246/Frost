import type { TransferSnapshot } from './transferSnapshot'

export interface TraySyncPayload {
  language: string
  theme: string
  opacity: number
}

export interface FrostEvents {
  'frost://action': 'add' | 'settings'
  'frost://error': string
  'frost://sources-changed': null
  'frost://snapshot': TransferSnapshot
  'frost://tray-sync': TraySyncPayload
}
