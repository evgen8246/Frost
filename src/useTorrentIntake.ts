import { errorMessage } from './ipc'
import { inspectSource, type TorrentDraft } from './inspectSource'
import { getCurrentWebview } from '@tauri-apps/api/webview'
import { open } from '@tauri-apps/plugin-dialog'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { nextPendingSource, subscribeToSources } from './pendingSources'
import { droppedTorrent, type Details, type TorrentSource } from './torrentPreview'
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
  const [draft, setDraft] = useState<TorrentDraft | null>(null)
  const [dragging, setDragging] = useState(false)
  const [pendingSources, setPendingSources] = useState<string[]>([])
  const opening = useRef(false)

  const [sourceError, setSourceError] = useState('')
  useEffect(() => subscribeToSources(batch => setPendingSources(current => [...current, ...batch]), setSourceError), [])

  useEffect(() => {
    const source = nextPendingSource(pendingSources, error)
    if (!source) return
    void prepareSource(() => {
      setPendingSources(current => current.slice(1))
      return source
    })
  })

  function intakeBlocked() {
    return opening.current || adding || !!draft || !!details || showSettings || !!document.querySelector('dialog[open]')
  }

  async function confirmMagnet() {
    const allowed = await new Promise<boolean>(answer => setMagnetConsent({ answer }))
    setMagnetConsent(null)
    return allowed
  }

  async function prepareSource(pick: () => TorrentSource | null | Promise<TorrentSource | null>) {
    if (intakeBlocked()) return
    opening.current = true
    setAdding(true)
    setError('')
    try {
      const source = await pick()
      if (source) setDraft(await inspectSource(source, confirmMagnet))
    } catch (cause) {
      setError(errorMessage(cause, 'Не удалось добавить торрент.'))
    } finally {
      opening.current = false
      setAdding(false)
    }
  }

  function addMagnet(value: string) {
    void prepareSource(() => ({ kind: 'magnet', value }))
  }

  function chooseTorrent() {
    return prepareSource(async () => {
      const path = await open({ multiple: false, filters: [{ name: 'BitTorrent', extensions: ['torrent'] }] })
      return path ? { kind: 'file', value: path } : null
    })
  }

  const onTrayAdd = useEffectEvent(() => {
    void chooseTorrent()
  })
  const onTraySettings = useEffectEvent(() => {
    if (!intakeBlocked()) setShowSettings(true)
  })
  useEffect(() => subscribeToTray(onTrayAdd, onTraySettings, setError), [])

  const onDrop = useEffectEvent((paths: string[]) => {
    if (intakeBlocked()) return
    const file = droppedTorrent(paths)
    if (file) void prepareSource(() => ({ kind: 'file', value: file }))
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

  return { adding, magnetConsent, draft, closeDraft: () => setDraft(null), dragging, addMagnet, chooseTorrent, sourceError }
}
