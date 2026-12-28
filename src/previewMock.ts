// Dev-only browser preview mock for Tauri IPC when viewing http://localhost:1420 outside Tauri.
import type { Details } from './torrentPreview'
import type { Torrent } from './transfers'

const mockTorrents: Torrent[] = [
  {
    id: '1111111111111111111111111111111111111111',
    name: 'Ubuntu 24.04.2 LTS Desktop (amd64)',
    status: 'downloading',
    totalBytes: 6_214_123_520,
    downloadedBytes: 3_891_200_000,
    downloadBps: 14_800_000,
    uploadBps: 1_920_000,
    peers: 42,
    seeds: 18,
    etaSeconds: 157,
    ratio: 0.34,
    queuePosition: 0,
    error: null,
  },
  {
    id: '2222222222222222222222222222222222222222',
    name: 'Blender 4.3.2 Studio Bundle',
    status: 'seeding',
    totalBytes: 1_280_000_000,
    downloadedBytes: 1_280_000_000,
    downloadBps: 0,
    uploadBps: 3_450_000,
    peers: 11,
    seeds: 7,
    etaSeconds: null,
    ratio: 2.15,
    queuePosition: null,
    error: null,
  },
  {
    id: '3333333333333333333333333333333333333333',
    name: 'Arch Linux 2026.12 x86_64 ISO',
    status: 'paused',
    totalBytes: 1_140_000_000,
    downloadedBytes: 547_200_000,
    downloadBps: 0,
    uploadBps: 0,
    peers: null,
    seeds: null,
    etaSeconds: null,
    ratio: 0.12,
    queuePosition: 1,
    error: null,
  },
]

const mockFiles: Record<string, Details['files']> = {
  '1111111111111111111111111111111111111111': [
    { index: 0, path: 'ubuntu-24.04.2-desktop-amd64.iso', sizeBytes: 5_800_000_000, downloadedBytes: 3_712_000_000, selected: true },
    { index: 1, path: 'SHA256SUMS', sizeBytes: 1_024, downloadedBytes: 1_024, selected: true },
    { index: 2, path: 'SHA256SUMS.gpg', sizeBytes: 833, downloadedBytes: 833, selected: true },
    { index: 3, path: 'extras/ubuntu-server-live.iso', sizeBytes: 414_121_663, downloadedBytes: 179_198_143, selected: false },
  ],
  '2222222222222222222222222222222222222222': [
    { index: 0, path: 'blender-4.3.2-windows-x64.msi', sizeBytes: 420_000_000, downloadedBytes: 420_000_000, selected: true },
    { index: 1, path: 'assets/demo-scenes.zip', sizeBytes: 860_000_000, downloadedBytes: 860_000_000, selected: true },
  ],
  '3333333333333333333333333333333333333333': [
    { index: 0, path: 'archlinux-2026.12.01-x86_64.iso', sizeBytes: 1_140_000_000, downloadedBytes: 547_200_000, selected: true },
  ],
}

let mockSettings = {
  downloadDir: 'C:\\Users\\evgen\\Downloads\\Frost',
  language: 'ru' as 'ru' | 'en',
  opacity: 0.84,
  theme: 'dark' as 'dark' | 'light',
  autostart: false,
  notifications: true,
  autoUpdate: false,
  maxActiveDownloads: 3,
  downloadLimitBps: 0,
  uploadLimitBps: 0,
}

const g = window as unknown as {
  __TAURI_INTERNALS__?: {
    invoke: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>
    transformCallback: (cb?: (payload: unknown) => void, once?: boolean) => number
    unregisterCallback: (id: number) => void
    unregisterListener?: (event: string, eventId: number) => void
    callbacks?: Record<number, (payload: unknown) => void>
    metadata?: {
      currentWindow: { label: string }
      currentWebview: { label: string; windowLabel: string }
      windows: Array<{ label: string }>
      webviews: Array<{ label: string; windowLabel: string }>
    }
  }
  __TAURI_EVENT_PLUGIN_INTERNALS__?: {
    unregisterListener: (event: string, eventId: number) => void
  }
}

let nextCallbackId = 1
const callbacks = new Map<number, (payload: unknown) => void>()
const listeners = new Map<string, Set<number>>()

function currentSnapshot() {
  return {
    torrents: mockTorrents.map(t => ({ ...t })),
    stats: {
      downloadBps: mockTorrents.reduce((s, t) => s + t.downloadBps, 0),
      uploadBps: mockTorrents.reduce((s, t) => s + t.uploadBps, 0),
      activeDownloads: mockTorrents.filter(t => t.status === 'downloading').length,
      totalActive: mockTorrents.filter(t => t.status === 'downloading' || t.status === 'seeding').length,
      totalCount: mockTorrents.length,
    },
  }
}

function emitEvent(name: string, payload: unknown) {
  const ids = listeners.get(name)
  if (!ids) return
  for (const id of ids) {
    callbacks.get(id)?.({ event: name, id, payload })
  }
}

g.__TAURI_EVENT_PLUGIN_INTERNALS__ = {
  unregisterListener: (event: string, eventId: number) => {
    listeners.get(event)?.delete(eventId)
    callbacks.delete(eventId)
  },
}

g.__TAURI_INTERNALS__ = {
  metadata: {
    currentWindow: { label: 'main' },
    currentWebview: { label: 'main', windowLabel: 'main' },
    windows: [{ label: 'main' }],
    webviews: [{ label: 'main', windowLabel: 'main' }],
  },
  transformCallback: (cb?: (payload: unknown) => void) => {
    const id = nextCallbackId++
    if (cb) callbacks.set(id, cb)
    return id
  },
  unregisterCallback: (id: number) => {
    callbacks.delete(id)
  },
  unregisterListener: (event: string, eventId: number) => {
    listeners.get(event)?.delete(eventId)
    callbacks.delete(eventId)
  },
  async invoke(cmd: string, args: Record<string, unknown> = {}) {
    if (cmd === 'plugin:event|listen') {
      const event = String(args.event ?? '')
      const handler = Number(args.handler ?? 0)
      if (!listeners.has(event)) listeners.set(event, new Set())
      listeners.get(event)!.add(handler)
      if (event === 'frost://snapshot') {
        queueMicrotask(() => emitEvent('frost://snapshot', currentSnapshot()))
      }
      return handler
    }
    if (cmd === 'plugin:event|unlisten') {
      const event = String(args.event ?? '')
      const eventId = Number(args.eventId ?? 0)
      listeners.get(event)?.delete(eventId)
      return null
    }
    if (cmd.startsWith('plugin:event|')) return nextCallbackId++
    if (cmd.startsWith('plugin:window|is_maximized')) return false
    if (cmd.startsWith('plugin:window|')) return null
    switch (cmd) {
      case 'check_for_updates': {
        const progress = args.progress as { id: number }
        await new Promise(resolve => setTimeout(resolve, 700))
        callbacks.delete(progress.id)
        return null
      }
      case 'prewarm_tray':
        return null
      case 'initial_snapshot':
        return currentSnapshot()
      case 'take_pending_sources':
        return []
      case 'list_torrents':
        return mockTorrents.map(t => ({ ...t }))
      case 'get_session_stats':
        return currentSnapshot().stats
      case 'library_stats':
        return {
          downloadBps: mockTorrents.reduce((s, t) => s + t.downloadBps, 0),
          uploadBps: mockTorrents.reduce((s, t) => s + t.uploadBps, 0),
          activeDownloads: mockTorrents.filter(t => t.status === 'downloading').length,
          totalCount: mockTorrents.length,
        }
      case 'get_settings':
        return { ...mockSettings }
      case 'get_appearance':
        return { language: mockSettings.language, opacity: mockSettings.opacity }
      case 'set_speed_limits':
        mockSettings.downloadLimitBps = Number(args.downloadLimitBps)
        mockSettings.uploadLimitBps = Number(args.uploadLimitBps)
        return null
      case 'save_settings': {
        const next = (args.settings as typeof mockSettings | undefined) ?? mockSettings
        mockSettings = { ...mockSettings, ...next }
        return { ...mockSettings }
      }
      case 'set_theme':
        mockSettings.theme = (args.theme as 'dark' | 'light') ?? mockSettings.theme
        return null
      case 'get_torrent_details': {
        const id = String(args.id ?? '')
        const torrent = mockTorrents.find(t => t.id === id) ?? mockTorrents[0]
        return {
          torrent: { ...torrent },
          files: (mockFiles[torrent.id] ?? []).map(f => ({ ...f })),
          downloadDir: `${mockSettings.downloadDir}\\${torrent.id}`,
        }
      }
      case 'set_file_priority': {
        const id = String(args.id ?? '')
        const selected = new Set((args.selectedFiles as number[] | undefined) ?? [])
        const files = mockFiles[id]
        if (files) {
          for (const file of files) {
            file.selected = selected.has(file.index)
          }
        }
        return null
      }
      case 'pause_torrent':
      case 'resume_torrent':
      case 'set_torrents_paused': {
        const bulk = cmd === 'set_torrents_paused'
        const ids = new Set(bulk ? args.ids as string[] : [String(args.id)])
        const pause = bulk ? args.pause : cmd === 'pause_torrent'
        for (const t of mockTorrents) {
          if (!ids.has(t.id)) continue
          if (pause) {
            t.status = 'paused'
            t.downloadBps = 0
            t.uploadBps = 0
          } else {
            t.status = t.downloadedBytes >= t.totalBytes ? 'seeding' : 'downloading'
          }
        }
        return null
      }
      case 'consume_pending_sources':
        return []
      case 'network_warning':
        return null
      default:
        return null
    }
  },
}

const WALLPAPERS: Record<string, string> = {
  ocean:
    'radial-gradient(circle at 18% 24%, #1f8a9c 0%, transparent 42%), radial-gradient(circle at 78% 22%, #2b5876 0%, transparent 46%), radial-gradient(circle at 74% 78%, #0f4c5c 0%, transparent 48%), radial-gradient(circle at 28% 80%, #e09f3e 0%, transparent 36%), linear-gradient(135deg, #07131e 0%, #0d2b3e 52%, #081826 100%)',
  aurora:
    'radial-gradient(circle at 22% 28%, #7b2cbf 0%, transparent 44%), radial-gradient(circle at 78% 30%, #00b4d8 0%, transparent 45%), radial-gradient(circle at 52% 82%, #ff4d6d 0%, transparent 42%), linear-gradient(135deg, #0b091a 0%, #151130 55%, #0a192f 100%)',
  light:
    'radial-gradient(circle at 20% 25%, #90e0ef 0%, transparent 45%), radial-gradient(circle at 80% 28%, #cdb4db 0%, transparent 45%), radial-gradient(circle at 55% 80%, #ffc8dd 0%, transparent 45%), linear-gradient(135deg, #e8eef7 0%, #dbe7f6 50%, #f1eaf8 100%)',
}

function setupPreviewStage() {
  if (typeof document === 'undefined' || document.getElementById('frost-preview-stage')) return
  const style = document.createElement('style')
  style.id = 'frost-preview-stage'
  style.textContent = `
    html {
      width: 100%;
      height: 100%;
      background: ${WALLPAPERS.ocean};
      background-attachment: fixed;
      overflow: hidden;
    }
    body {
      width: 100%;
      height: 100%;
      margin: 0;
    }
    #root {
      position: fixed !important;
      width: min(1120px, calc(100vw - 80px)) !important;
      height: min(700px, calc(100vh - 80px)) !important;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      box-shadow: 0 28px 80px rgba(0, 0, 0, .52);
    }
    .wbar.titlebar {
      cursor: grab;
    }
    .wbar.titlebar:active {
      cursor: grabbing;
    }
    #frost-wp-bar {
      position: fixed;
      left: 16px;
      bottom: 14px;
      z-index: 99999;
      display: flex;
      gap: 6px;
      padding: 6px 8px;
      border-radius: 999px;
      background: rgba(15, 18, 28, .72);
      backdrop-filter: blur(16px);
      border: 1px solid rgba(255, 255, 255, .18);
      font: 12px/1.2 system-ui, sans-serif;
      color: #fff;
    }
    #frost-wp-bar button {
      padding: 4px 10px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, .18);
      background: rgba(255, 255, 255, .08);
      color: #fff;
      cursor: pointer;
    }
    #frost-wp-bar button:hover {
      background: rgba(255, 255, 255, .2);
    }
  `
  document.head.appendChild(style)

  const bar = document.createElement('div')
  bar.id = 'frost-wp-bar'
  bar.innerHTML = `
    <span style="opacity:.7;padding:4px 4px 4px 6px">Фон:</span>
    <button type="button" data-wp="ocean">Океан</button>
    <button type="button" data-wp="aurora">Неон</button>
    <button type="button" data-wp="light">Светлый</button>
    <button type="button" id="frost-tuner-toggle" style="margin-left:6px;background:rgba(10,132,255,.35);border-color:rgba(10,132,255,.6)">Настройка стекла</button>
  `
  bar.addEventListener('click', event => {
    const btn = (event.target as HTMLElement).closest('button[data-wp]') as HTMLButtonElement | null
    if (!btn) return
    const wp = WALLPAPERS[btn.dataset.wp ?? 'ocean']
    if (wp) document.documentElement.style.background = wp
  })
  document.body.appendChild(bar)

  setupGlassTuner()

  let drag: { startX: number; startY: number; origLeft: number; origTop: number } | null = null
  window.addEventListener('pointerdown', event => {
    const target = event.target as HTMLElement | null
    const titlebar = target?.closest('.wbar.titlebar')
    if (!titlebar || target?.closest('button, input, a')) return
    const root = document.getElementById('root')
    if (!root) return
    const rect = root.getBoundingClientRect()
    root.style.transform = 'none'
    root.style.left = `${rect.left}px`
    root.style.top = `${rect.top}px`
    drag = { startX: event.clientX, startY: event.clientY, origLeft: rect.left, origTop: rect.top }
  })
  window.addEventListener('pointermove', event => {
    if (!drag) return
    const root = document.getElementById('root')
    if (!root) return
    root.style.left = `${drag.origLeft + (event.clientX - drag.startX)}px`
    root.style.top = `${drag.origTop + (event.clientY - drag.startY)}px`
  })
  window.addEventListener('pointerup', () => {
    drag = null
  })
}

function setupGlassTuner() {
  if (document.getElementById('frost-glass-tuner')) return

  const tunerStyle = document.createElement('style')
  tunerStyle.id = 'frost-glass-tuner-style'
  tunerStyle.textContent = `
    #frost-glass-tuner {
      position: fixed;
      right: 16px;
      bottom: 14px;
      width: 310px;
      max-height: calc(100vh - 28px);
      overflow-y: auto;
      z-index: 99999;
      padding: 14px;
      border-radius: 18px;
      background: rgba(18, 20, 28, .88);
      backdrop-filter: blur(22px);
      border: 1px solid rgba(255, 255, 255, .16);
      box-shadow: 0 20px 60px rgba(0, 0, 0, .55);
      color: #f5f5f7;
      font: 12px/1.35 Inter, system-ui, sans-serif;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    #frost-glass-tuner.collapsed {
      display: none;
    }
    #frost-glass-tuner header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-weight: 600;
      font-size: 13px;
    }
    #frost-glass-tuner .ft-row {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    #frost-glass-tuner .ft-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      color: #d4d6e0;
    }
    #frost-glass-tuner .ft-head b {
      color: #fff;
      font-variant-numeric: tabular-nums;
      font-weight: 600;
    }
    #frost-glass-tuner input[type="range"] {
      width: 100%;
      accent-color: #fff;
      cursor: pointer;
    }
    #frost-glass-tuner .ft-colors {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }
    #frost-glass-tuner .ft-color {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 5px 8px;
      border-radius: 10px;
      background: rgba(255, 255, 255, .07);
      border: 1px solid rgba(255, 255, 255, .12);
    }
    #frost-glass-tuner .ft-color input[type="color"] {
      width: 24px;
      height: 20px;
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
    }
    #frost-glass-tuner .ft-toggles {
      display: flex;
      gap: 6px;
    }
    #frost-glass-tuner .ft-btn {
      flex: 1;
      padding: 7px 10px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, .18);
      background: rgba(255, 255, 255, .08);
      color: #fff;
      font: inherit;
      font-weight: 500;
      cursor: pointer;
      text-align: center;
    }
    #frost-glass-tuner .ft-btn.primary {
      background: #fff;
      color: #111;
      border-color: #fff;
      font-weight: 600;
    }
    #frost-glass-tuner .ft-btn.active {
      background: rgba(10, 132, 255, .35);
      border-color: rgba(10, 132, 255, .75);
    }
  `
  document.head.appendChild(tunerStyle)

  const defaults = {
    blur: 36,
    winOpacity: 68,
    panelOpacity: 11,
    borderOpacity: 6,
    radius: 16,
    grain: 2.8,
    spotOpacity: 14,
    spotRadius: 240,
    sheenOpacity: 12,
    rimOpacity: 62,
    winTint: '#0a0d16',
    panelTint: '#dbfff4',
    accent1: '#0a84ff',
    accent2: '#bf5af2',
  }
  const state = { ...defaults }

  const overrideStyle = document.createElement('style')
  overrideStyle.id = 'frost-glass-live-vars'
  document.head.appendChild(overrideStyle)

  function hexToRgb(hex: string) {
    const clean = hex.replace('#', '')
    const n = Number.parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16)
    return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`
  }

  function applyState() {
    const winRgb = hexToRgb(state.winTint)
    const panelRgb = hexToRgb(state.panelTint)
    document.documentElement.style.setProperty('--a', state.accent1)
    document.documentElement.style.setProperty('--a2', state.accent2)
    overrideStyle.textContent = `
      :root {
        --lg-rim: rgba(255, 255, 255, ${(state.rimOpacity / 100).toFixed(2)}) !important;
        --lg-rim2: rgba(255, 255, 255, ${((state.rimOpacity / 100) * 0.32).toFixed(2)}) !important;
      }
      #root {
        border-radius: ${state.radius}px !important;
        clip-path: inset(0 round ${state.radius}px) !important;
      }
      .shell.win {
        border-radius: ${state.radius}px !important;
        backdrop-filter: blur(${state.blur}px) saturate(160%) !important;
        -webkit-backdrop-filter: blur(${state.blur}px) saturate(160%) !important;
        border-color: rgba(255, 255, 255, ${(state.borderOpacity / 100).toFixed(2)}) !important;
      }
      body.glass-only .shell.win {
        background: rgba(${winRgb}, ${(state.winOpacity / 100).toFixed(2)}) !important;
      }
      body:not(.glass-only) .shell.win {
        background: rgba(${winRgb}, ${(state.winOpacity / 100).toFixed(2)}) !important;
      }
      body.glass-only .shell.win::before {
        opacity: ${(state.grain / 100).toFixed(3)} !important;
      }
      .panel {
        background-color: rgba(${panelRgb}, ${(state.panelOpacity / 100).toFixed(2)}) !important;
        background-image:
          radial-gradient(${state.spotRadius}px circle at var(--gx, 50%) var(--gy, 20%), rgba(255, 255, 255, ${(state.spotOpacity / 100).toFixed(2)}), transparent 72%),
          linear-gradient(calc(155deg + var(--nx, 0) * 18deg), rgba(255, 255, 255, ${(state.sheenOpacity / 100).toFixed(2)}), transparent 48%, rgba(255, 255, 255, ${((state.sheenOpacity / 100) * 0.4).toFixed(2)})) !important;
        border-color: rgba(255, 255, 255, ${(Math.min(1, state.borderOpacity / 100 + 0.04)).toFixed(2)}) !important;
        box-shadow: inset 1px 1.5px 1px var(--lg-rim), inset -1px -1px 1px var(--lg-rim2) !important;
      }
    `
  }

  const panel = document.createElement('aside')
  panel.id = 'frost-glass-tuner'
  panel.innerHTML = `
    <header>
      <span>Настройка матового стекла</span>
      <button type="button" id="ft-close" style="background:none;border:0;color:#aaa;cursor:pointer;font-size:15px">✕</button>
    </header>
    <div class="ft-toggles">
      <button type="button" class="ft-btn" id="ft-glass-mode">Матовое стекло</button>
      <button type="button" class="ft-btn" id="ft-theme-mode">Тёмная / Светлая</button>
    </div>
    <div class="ft-row">
      <div class="ft-head"><span>Размытие фона</span><b data-val="blur">${state.blur} px</b></div>
      <input type="range" min="0" max="60" step="1" data-key="blur" value="${state.blur}" />
    </div>
    <div class="ft-row">
      <div class="ft-head"><span>Непрозрачность окна</span><b data-val="winOpacity">${state.winOpacity}%</b></div>
      <input type="range" min="0" max="100" step="1" data-key="winOpacity" value="${state.winOpacity}" />
    </div>
    <div class="ft-row">
      <div class="ft-head"><span>Непрозрачность панелей</span><b data-val="panelOpacity">${state.panelOpacity}%</b></div>
      <input type="range" min="0" max="60" step="1" data-key="panelOpacity" value="${state.panelOpacity}" />
    </div>
    <div class="ft-row">
      <div class="ft-head"><span>Видимость границы</span><b data-val="borderOpacity">${state.borderOpacity}%</b></div>
      <input type="range" min="0" max="100" step="1" data-key="borderOpacity" value="${state.borderOpacity}" />
    </div>
    <div class="ft-row">
      <div class="ft-head"><span>Скругление углов</span><b data-val="radius">${state.radius} px</b></div>
      <input type="range" min="0" max="32" step="1" data-key="radius" value="${state.radius}" />
    </div>
    <div class="ft-row">
      <div class="ft-head"><span>Матовость (зернистость)</span><b data-val="grain">${state.grain}%</b></div>
      <input type="range" min="0" max="15" step="0.2" data-key="grain" value="${state.grain}" />
    </div>
    <div class="ft-row">
      <div class="ft-head"><span>Блик за курсором</span><b data-val="spotOpacity">${state.spotOpacity}%</b></div>
      <input type="range" min="0" max="60" step="1" data-key="spotOpacity" value="${state.spotOpacity}" />
    </div>
    <div class="ft-row">
      <div class="ft-head"><span>Радиус блика</span><b data-val="spotRadius">${state.spotRadius} px</b></div>
      <input type="range" min="80" max="480" step="10" data-key="spotRadius" value="${state.spotRadius}" />
    </div>
    <div class="ft-row">
      <div class="ft-head"><span>Перелив стекла</span><b data-val="sheenOpacity">${state.sheenOpacity}%</b></div>
      <input type="range" min="0" max="60" step="1" data-key="sheenOpacity" value="${state.sheenOpacity}" />
    </div>
    <div class="ft-row">
      <div class="ft-head"><span>Яркость грани (Liquid)</span><b data-val="rimOpacity">${state.rimOpacity}%</b></div>
      <input type="range" min="0" max="100" step="1" data-key="rimOpacity" value="${state.rimOpacity}" />
    </div>
    <div class="ft-colors">
      <label class="ft-color"><span>Фон окна</span><input type="color" data-color="winTint" value="${state.winTint}" /></label>
      <label class="ft-color"><span>Панели</span><input type="color" data-color="panelTint" value="${state.panelTint}" /></label>
      <label class="ft-color"><span>Акцент 1</span><input type="color" data-color="accent1" value="${state.accent1}" /></label>
      <label class="ft-color"><span>Акцент 2</span><input type="color" data-color="accent2" value="${state.accent2}" /></label>
    </div>
    <div class="ft-toggles">
      <button type="button" class="ft-btn" id="ft-reset">Сбросить</button>
      <button type="button" class="ft-btn primary" id="ft-copy">Копировать параметры</button>
    </div>
  `
  document.body.appendChild(panel)

  const syncModeButtons = () => {
    const glassBtn = document.getElementById('ft-glass-mode')
    glassBtn?.classList.toggle('active', document.body.classList.contains('glass-only'))
  }
  syncModeButtons()

  panel.addEventListener('input', event => {
    const target = event.target as HTMLInputElement
    const key = target.dataset.key as keyof typeof state | undefined
    const colorKey = target.dataset.color as keyof typeof state | undefined
    if (key) {
      ;(state[key] as number) = Number(target.value)
      const label = panel.querySelector(`[data-val="${key}"]`)
      if (label) {
        label.textContent = key === 'blur' || key === 'radius' || key === 'spotRadius' ? `${target.value} px` : `${target.value}%`
      }
      applyState()
    } else if (colorKey) {
      ;(state[colorKey] as string) = target.value
      applyState()
    }
  })

  document.getElementById('ft-glass-mode')?.addEventListener('click', () => {
    document.body.classList.toggle('glass-only')
    syncModeButtons()
  })

  document.getElementById('ft-theme-mode')?.addEventListener('click', () => {
    const current = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
    const next = current === 'light' ? 'dark' : 'light'
    document.documentElement.dataset.theme = next
    if (next === 'light') {
      state.winTint = '#ffffff'
      state.winOpacity = 32
      state.panelTint = '#ffffff'
      state.panelOpacity = 44
    } else {
      Object.assign(state, defaults)
    }
    panel.querySelectorAll<HTMLInputElement>('input[data-key]').forEach(input => {
      const k = input.dataset.key as keyof typeof state
      input.value = String(state[k])
      const label = panel.querySelector(`[data-val="${k}"]`)
      if (label) label.textContent = k === 'blur' || k === 'radius' || k === 'spotRadius' ? `${state[k]} px` : `${state[k]}%`
    })
    panel.querySelectorAll<HTMLInputElement>('input[data-color]').forEach(input => {
      const k = input.dataset.color as keyof typeof state
      input.value = String(state[k])
    })
    applyState()
  })

  document.getElementById('ft-reset')?.addEventListener('click', () => {
    Object.assign(state, defaults)
    overrideStyle.textContent = ''
    document.documentElement.style.removeProperty('--a')
    document.documentElement.style.removeProperty('--a2')
    panel.querySelectorAll<HTMLInputElement>('input[data-key]').forEach(input => {
      const k = input.dataset.key as keyof typeof state
      input.value = String(state[k])
      const label = panel.querySelector(`[data-val="${k}"]`)
      if (label) label.textContent = k === 'blur' || k === 'radius' || k === 'spotRadius' ? `${state[k]} px` : `${state[k]}%`
    })
    panel.querySelectorAll<HTMLInputElement>('input[data-color]').forEach(input => {
      const k = input.dataset.color as keyof typeof state
      input.value = String(state[k])
    })
  })

  document.getElementById('ft-copy')?.addEventListener('click', async () => {
    const btn = document.getElementById('ft-copy')
    const payload = JSON.stringify({
      theme: document.documentElement.dataset.theme ?? 'dark',
      glassOnly: document.body.classList.contains('glass-only'),
      ...state,
    }, null, 2)
    try {
      await navigator.clipboard.writeText(payload)
      if (btn) {
        const orig = btn.textContent
        btn.textContent = 'Скопировано!'
        setTimeout(() => { btn.textContent = orig }, 1500)
      }
    } catch {
      console.log(payload)
    }
  })

  document.getElementById('ft-close')?.addEventListener('click', () => {
    panel.classList.add('collapsed')
  })
  document.getElementById('frost-tuner-toggle')?.addEventListener('click', () => {
    panel.classList.toggle('collapsed')
  })
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupPreviewStage, { once: true })
  } else {
    setupPreviewStage()
  }
}
