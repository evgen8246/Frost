import { describe, expect, it } from 'vitest'
import {
  assignTorrentTag,
  createTag,
  defaultUiPrefs,
  deleteTag,
  loadUiPrefs,
  renameTag,
  restoreDeletedTag,
  saveUiPrefs,
} from '../../src/uiPrefs'
import { sparklinePaths } from '../../src/Sparkline'

describe('uiPrefs and sparkline helpers', () => {
  it('sanitizes malformed payloads and retains valid tags', () => {
    const memory = new Map<string, string>()
    memory.set('frost-ui-prefs-v1', JSON.stringify({
      accent: 99,
      compact: true,
      snow: true,
      glassOnly: true,
      tags: [{ id: 't1', name: '  Linux   ISO  ', color: 'invalid' }],
      torrentTags: { a: 't1', b: 'missing-tag' },
      lastLimits: { downloadLimitBps: 500000, uploadLimitBps: -10 },
    }))

    const loaded = loadUiPrefs({ getItem: (key) => memory.get(key) ?? null })
    expect(loaded.accent).toBe(0)
    expect(loaded.compact).toBe(true)
    expect(loaded.snow).toBe(true)
    expect(loaded.glassOnly).toBe(true)
    expect(loaded.glassDark.winOpacity).toBe(70)
    expect(loaded.glassLight.panelOpacity).toBe(44)
    expect(loaded.liveChart).toBe(true)
    expect(loaded.tags).toEqual([{ id: 't1', name: 'Linux ISO', color: '#ff9f0a' }])
    expect(loaded.torrentTags).toEqual({ a: 't1' })
    expect(loaded.lastLimits).toEqual({ downloadLimitBps: 500000, uploadLimitBps: null })
  })

  it('prevents duplicate tags, truncates names to 24 chars, and supports undo restore', () => {
    const first = createTag([], '  Ubuntu Releases 2026 LTS Extra  ')
    expect('created' in first).toBe(true)
    if (!('created' in first)) return
    expect(first.created.name).toHaveLength(24)

    const duplicate = createTag(first.tags, first.created.name.toLowerCase())
    expect(duplicate).toEqual({ error: 'duplicate', normalized: first.created.name.toLowerCase() })

    const renamed = renameTag(first.tags, first.created.id, 'Linux')
    expect('renamed' in renamed).toBe(true)
    if (!('renamed' in renamed)) return
    expect(renamed.renamed.name).toBe('Linux')

    const base = {
      ...defaultUiPrefs(),
      tags: renamed.tags,
      torrentTags: assignTorrentTag({}, 'tor-1', renamed.renamed.id),
    }
    const deleted = deleteTag(base, renamed.renamed.id)
    expect(deleted).not.toBeNull()
    if (!deleted) return
    expect(deleted.prefs.tags).toEqual([])
    expect(deleted.prefs.torrentTags).toEqual({})

    const restored = restoreDeletedTag(
      deleted.prefs,
      deleted.removed,
      deleted.index,
      deleted.affectedTorrentIds,
    )
    expect(restored.tags).toHaveLength(1)
    expect(restored.torrentTags['tor-1']).toBe(renamed.renamed.id)

    const store = new Map<string, string>()
    saveUiPrefs(restored, { setItem: (key, value) => { store.set(key, value) } })
    const reloaded = loadUiPrefs({ getItem: (key) => store.get(key) ?? null })
    expect(reloaded.tags).toEqual(restored.tags)
  })

  it('generates SVG line and closed area paths for 2+ samples', () => {
    expect(sparklinePaths([1], 180, 38)).toBeNull()
    const paths = sparklinePaths([0, 5, 10], 100, 40, 10)
    expect(paths).not.toBeNull()
    expect(paths?.line.startsWith('M0.0 ')).toBe(true)
    expect(paths?.area.endsWith('L100 40L0 40Z')).toBe(true)
  })
})
