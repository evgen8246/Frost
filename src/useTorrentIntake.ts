import { invoke } from '@tauri-apps/api/core'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { open } from '@tauri-apps/plugin-dialog'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { nextPendingSource, subscribeToSources } from './pendingSources'
import { droppedTorrent, type Details, type Preview, type TorrentSource } from './torrentPreview'
import { subscribeToTray } from './trayEvents'

interface TorrentIntakeOptions {
  details: Details | null
  error: string
  showSettings: boolean
  setError: (message: string) => void
  setShowSettings: (open: boolean) => void
}

export function useTorrentIntake({ details, error, showSettings, setError, setShowSettings }: TorrentIntakeOptions) {
  const [adding, setAdding] = useState(false)
  const [magnetConsent, setMagnetConsent] = useState<{ answer: (allowed: boolean) => void } | null>(null)
  const [draft, setDraft] = useState<{ source: TorrentSource; preview: Preview } | null>(null)
  const [dragging, setDragging] = useState(false)
  const [pendingSources, setPendingSources] = useState<string[]>([])
  const opening = useRef(false)

  useEffect(() => subscribeToSources(batch => setPendingSources(current => [...current, ...batch]), setError), [])

  useEffect(() => {
    const source = nextPendingSource(pendingSources, error)
    if (!source || opening.current || adding || draft || showSettings || document.querySelector('dialog[open]')) return
    setPendingSources(current => current.slice(1))
    void prepareSource(async () => source)
  })

  async function prepareSource(pick: () => Promise<TorrentSource | null>) {
    if (opening.current || draft || details || document.querySelector('dialog[open]')) return
    opening.current = true
    setAdding(true)
    setError('')
    try {
      const source = await pick()
      if (source?.kind === 'magnet') {
        const allowed = await new Promise<boolean>(answer => setMagnetConsent({ answer }))
        setMagnetConsent(null)
        if (!allowed) return
      }
      if (source) {
        const preview = await invoke<Preview>('inspect_torrent', { source: source.value })
        setDraft({ source, preview })
      }
    } catch (cause) {
      setError(typeof cause === 'string' ? cause : 'Не удалось добавить торрент.')
    } finally {
      opening.current = false
      setAdding(false)
    }
  }

  function chooseTorrent() {
    return prepareSource(async () => {
      const path = await open({ multiple: false, filters: [{ name: 'BitTorrent', extensions: ['torrent'] }] })
      return path ? { kind: 'file', value: path } : null
    })
  }

  const onTrayAdd = useEffectEvent(() => {
    if (!document.querySelector('dialog[open]')) void chooseTorrent()
  })
  const onTraySettings = useEffectEvent(() => {
    if (!opening.current && !document.querySelector('dialog[open]')) setShowSettings(true)
  })
  useEffect(() => subscribeToTray(onTrayAdd, onTraySettings, setError), [])

  const onDrop = useEffectEvent((paths: string[]) => {
    if (opening.current || document.querySelector('dialog[open]')) return
    const file = droppedTorrent(paths)
    if (file) void prepareSource(async () => ({ kind: 'file', value: file }))
    else setError('Перетащите файл .torrent.')
  })

  useEffect(() => {
    let active = true
    let stopListening: (() => void) | undefined
    void getCurrentWebview().onDragDropEvent(({ payload }) => {
      if (!active) return
      if (payload.type === 'enter') setDragging(Boolean(droppedTorrent(payload.paths)))
      if (payload.type === 'leave' || payload.type === 'drop') setDragging(false)
      if (payload.type === 'drop') onDrop(payload.paths)
    }).then(unlisten => {
      if (active) stopListening = unlisten
      else unlisten()
    }).catch(() => {
      if (active) setError('Перетаскивание файлов недоступно.')
    })
    return () => {
      active = false
      stopListening?.()
    }
  }, [])

  return { adding, magnetConsent, draft, setDraft, dragging, prepareSource, chooseTorrent }
}
