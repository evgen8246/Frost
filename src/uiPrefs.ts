export const ACCENTS = [
  ['#0a84ff', '#bf5af2'],
  ['#5e5ce6', '#64d2ff'],
  ['#30d158', '#64d2ff'],
  ['#ff9f0a', '#ff375f'],
] as const

export const TAG_PALETTE = [
  '#ff9f0a',
  '#bf5af2',
  '#30b0c7',
  '#30d158',
  '#ff375f',
  '#0a84ff',
  '#ffd60a',
] as const

const STORAGE_KEY = 'frost-ui-prefs-v1'

export interface FrostTag {
  id: string
  name: string
  color: string
}

export interface LastSpeedLimits {
  downloadLimitBps: number | null
  uploadLimitBps: number | null
}

export interface GlassStyle {
  blur: number
  winOpacity: number
  panelOpacity: number
  borderOpacity: number
  radius: number
  grain: number
  winTint: string
  panelTint: string
  accent1: string
  accent2: string
}

export function defaultGlassStyle(theme: 'dark' | 'light'): GlassStyle {
  if (theme === 'light') {
    return {
      blur: 36,
      winOpacity: 32,
      panelOpacity: 44,
      borderOpacity: 24,
      radius: 16,
      grain: 2.8,
      winTint: '#ffffff',
      panelTint: '#ffffff',
      accent1: '#0a84ff',
      accent2: '#bf5af2',
    }
  }
  return {
    blur: 36,
    winOpacity: 70,
    panelOpacity: 11,
    borderOpacity: 6,
    radius: 16,
    grain: 2.8,
    winTint: '#0a0d16',
    panelTint: '#dbfff4',
    accent1: '#0a84ff',
    accent2: '#bf5af2',
  }
}

export interface UiPrefs {
  accent: number
  compact: boolean
  liveChart: boolean
  snow: boolean
  glassOnly: boolean
  glassDark: GlassStyle
  glassLight: GlassStyle
  rail: boolean
  hideTags: boolean
  hideInspectorTags: boolean
  hideTraffic: boolean
  hideLimit: boolean
  tags: FrostTag[]
  torrentTags: Record<string, string>
  lastLimits: LastSpeedLimits
}

export function defaultUiPrefs(): UiPrefs {
  return {
    accent: 0,
    compact: false,
    liveChart: true,
    snow: false,
    glassOnly: false,
    glassDark: defaultGlassStyle('dark'),
    glassLight: defaultGlassStyle('light'),
    rail: false,
    hideTags: false,
    hideInspectorTags: false,
    hideTraffic: false,
    hideLimit: false,
    tags: [],
    torrentTags: {},
    lastLimits: {
      downloadLimitBps: null,
      uploadLimitBps: null,
    },
  }
}

function clampAccent(value: unknown): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < ACCENTS.length
    ? value
    : 0
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback
}

function sanitizeHex(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toLowerCase() : fallback
}

function sanitizeGlassStyle(raw: unknown, theme: 'dark' | 'light'): GlassStyle {
  const def = defaultGlassStyle(theme)
  if (!raw || typeof raw !== 'object') return def
  const r = raw as Partial<GlassStyle>
  return {
    blur: clampNumber(r.blur, 0, 60, def.blur),
    winOpacity: clampNumber(r.winOpacity, 0, 100, def.winOpacity),
    panelOpacity: clampNumber(r.panelOpacity, 0, 60, def.panelOpacity),
    borderOpacity: clampNumber(r.borderOpacity, 0, 100, def.borderOpacity),
    radius: clampNumber(r.radius, 0, 32, def.radius),
    grain: clampNumber(r.grain, 0, 15, def.grain),
    winTint: sanitizeHex(r.winTint, def.winTint),
    panelTint: sanitizeHex(r.panelTint, def.panelTint),
    accent1: sanitizeHex(r.accent1, def.accent1),
    accent2: sanitizeHex(r.accent2, def.accent2),
  }
}

export function hexToRgbTuple(hex: string): string {
  const clean = hex.replace('#', '')
  const n = Number.parseInt(clean, 16)
  return `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`
}

function sanitizeLimitBps(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : null
}

export function loadUiPrefs(storage?: Pick<Storage, 'getItem'>): UiPrefs {
  const defaults = defaultUiPrefs()
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  if (!target) return defaults
  try {
    const raw = target.getItem(STORAGE_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<UiPrefs> | null
    if (!parsed || typeof parsed !== 'object') return defaults
    const tags = Array.isArray(parsed.tags)
      ? parsed.tags
          .filter(
            (item): item is FrostTag =>
              Boolean(item) && typeof item.id === 'string' && typeof item.name === 'string',
          )
          .map((item, idx) => ({
            id: item.id,
            name: normalizeTagName(item.name) || `Tag ${idx + 1}`,
            color: (TAG_PALETTE as readonly string[]).includes(item.color)
              ? item.color
              : TAG_PALETTE[idx % TAG_PALETTE.length],
          }))
      : []
    const validTagIds = new Set(tags.map((tag) => tag.id))
    const torrentTags: Record<string, string> = {}
    if (parsed.torrentTags && typeof parsed.torrentTags === 'object') {
      for (const [torrentId, tagId] of Object.entries(parsed.torrentTags)) {
        if (typeof tagId === 'string' && validTagIds.has(tagId)) {
          torrentTags[torrentId] = tagId
        }
      }
    }
    return {
      accent: clampAccent(parsed.accent),
      compact: Boolean(parsed.compact),
      liveChart: parsed.liveChart === undefined ? defaults.liveChart : Boolean(parsed.liveChart),
      snow: Boolean(parsed.snow),
      glassOnly: Boolean(parsed.glassOnly),
      glassDark: sanitizeGlassStyle(parsed.glassDark, 'dark'),
      glassLight: sanitizeGlassStyle(parsed.glassLight, 'light'),
      rail: Boolean(parsed.rail),
      hideTags: Boolean(parsed.hideTags),
      hideInspectorTags: Boolean(parsed.hideInspectorTags),
      hideTraffic: Boolean(parsed.hideTraffic),
      hideLimit: Boolean(parsed.hideLimit),
      tags,
      torrentTags,
      lastLimits: {
        downloadLimitBps: sanitizeLimitBps(parsed.lastLimits?.downloadLimitBps),
        uploadLimitBps: sanitizeLimitBps(parsed.lastLimits?.uploadLimitBps),
      },
    }
  } catch {
    return defaults
  }
}

export function saveUiPrefs(prefs: UiPrefs, storage?: Pick<Storage, 'setItem'>): void {
  const target = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined)
  if (!target) return
  try {
    target.setItem(STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Ignore storage quota or private-mode persistence errors.
  }
}

export function normalizeTagName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').slice(0, 24)
}

export function createTag(
  tags: FrostTag[],
  rawName: string,
): { tags: FrostTag[]; created: FrostTag } | { error: 'empty' | 'duplicate'; normalized: string } {
  const name = normalizeTagName(rawName)
  if (!name) return { error: 'empty', normalized: name }
  if (tags.some((tag) => tag.name.toLowerCase() === name.toLowerCase())) {
    return { error: 'duplicate', normalized: name }
  }
  const usedColors = new Set(tags.map((tag) => tag.color))
  const color = TAG_PALETTE.find((candidate) => !usedColors.has(candidate))
    ?? TAG_PALETTE[tags.length % TAG_PALETTE.length]
  const created: FrostTag = {
    id: `g${Date.now().toString(36)}${tags.length}`,
    name,
    color,
  }
  return { tags: [...tags, created], created }
}

export function renameTag(
  tags: FrostTag[],
  id: string,
  rawName: string,
): { tags: FrostTag[]; renamed: FrostTag } | { error: 'empty' | 'duplicate' | 'missing'; normalized: string } {
  const existing = tags.find((tag) => tag.id === id)
  if (!existing) return { error: 'missing', normalized: '' }
  const name = normalizeTagName(rawName)
  if (!name) return { error: 'empty', normalized: name }
  if (tags.some((tag) => tag.id !== id && tag.name.toLowerCase() === name.toLowerCase())) {
    return { error: 'duplicate', normalized: name }
  }
  const renamed: FrostTag = { ...existing, name }
  return {
    tags: tags.map((tag) => (tag.id === id ? renamed : tag)),
    renamed,
  }
}

export function deleteTag(
  prefs: UiPrefs,
  id: string,
): { prefs: UiPrefs; removed: FrostTag; index: number; affectedTorrentIds: string[] } | null {
  const index = prefs.tags.findIndex((tag) => tag.id === id)
  if (index < 0) return null
  const removed = prefs.tags[index]
  const affectedTorrentIds: string[] = []
  const nextTorrentTags: Record<string, string> = {}
  for (const [torrentId, tagId] of Object.entries(prefs.torrentTags)) {
    if (tagId === id) {
      affectedTorrentIds.push(torrentId)
    } else {
      nextTorrentTags[torrentId] = tagId
    }
  }
  return {
    removed,
    index,
    affectedTorrentIds,
    prefs: {
      ...prefs,
      tags: prefs.tags.filter((tag) => tag.id !== id),
      torrentTags: nextTorrentTags,
    },
  }
}

export function restoreDeletedTag(
  prefs: UiPrefs,
  removed: FrostTag,
  index: number,
  affectedTorrentIds: string[],
): UiPrefs {
  if (prefs.tags.some((tag) => tag.id === removed.id)) return prefs
  const nextTags = [...prefs.tags]
  nextTags.splice(Math.max(0, Math.min(index, nextTags.length)), 0, removed)
  const nextTorrentTags = { ...prefs.torrentTags }
  for (const torrentId of affectedTorrentIds) {
    if (!nextTorrentTags[torrentId]) {
      nextTorrentTags[torrentId] = removed.id
    }
  }
  return {
    ...prefs,
    tags: nextTags,
    torrentTags: nextTorrentTags,
  }
}

export function assignTorrentTag(
  torrentTags: Record<string, string>,
  torrentId: string,
  tagId: string | null,
): Record<string, string> {
  if (!tagId) {
    if (!(torrentId in torrentTags)) return torrentTags
    const next = { ...torrentTags }
    delete next[torrentId]
    return next
  }
  if (torrentTags[torrentId] === tagId) return torrentTags
  return { ...torrentTags, [torrentId]: tagId }
}
