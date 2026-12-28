import { useMemo } from 'react'
import { ArrowDown, ArrowUp, Check, ChevronLeft, ChevronRight, Layers, MountainSnow, Pause, Pencil, X } from 'lucide-react'
import { libraryCounts, type LibraryFilter } from './library'
import { useLocale } from './locale'
import type { Torrent } from './transfers'
import type { UiPrefs } from './uiPrefs'
import { useTagEditor } from './useTagEditor'
import type { useToasts } from './useToasts'

export const filters = [
  ['all', 'Все', Layers],
  ['downloading', 'Загружаются', ArrowDown],
  ['seeding', 'Раздаются', ArrowUp],
  ['completed', 'Завершены', Check],
  ['paused', 'На паузе', Pause],
] as const

interface Props {
  torrents: Torrent[]
  uiPrefs: UiPrefs
  updateUiPrefs: React.Dispatch<React.SetStateAction<UiPrefs>>
  filter: LibraryFilter
  setFilter: (filter: LibraryFilter) => void
  effectiveTagFilter: string | null
  setTagFilter: React.Dispatch<React.SetStateAction<string | null>>
  pushToast: ReturnType<typeof useToasts>['pushToast']
  children: React.ReactNode
}

export function LibrarySidebar({
  torrents, uiPrefs, updateUiPrefs, filter, setFilter, effectiveTagFilter, setTagFilter, pushToast, children,
}: Props) {
  const { language, t } = useLocale()
  const counts = useMemo(() => libraryCounts(torrents), [torrents])
  const tagCounts = useMemo(() => {
    const totals = new Map<string, number>()
    for (const torrent of torrents) {
      const id = uiPrefs.torrentTags[torrent.id]
      if (id) totals.set(id, (totals.get(id) ?? 0) + 1)
    }
    return totals
  }, [torrents, uiPrefs.torrentTags])
  const {
    tagComposerOpen, setTagComposerOpen, tagInput, setTagInput, editingTagId,
    setEditingTagId, editingTagName, setEditingTagName, submitNewTag,
    commitRenameTag, handleDeleteTag,
  } = useTagEditor({ uiPrefs, updateUiPrefs, language, t, pushToast, onDeleted: id => {
    setTagFilter(current => current === id ? null : current)
  } })

  return (
    <aside className="panel side sidebar library-sidebar" aria-label={t('Библиотека')}>
      <div className="brand">
        <MountainSnow size={18} aria-hidden="true" />
        <span>Frost</span>
        <button
          type="button"
          className="rb"
          id="railBtn"
          aria-label={t(uiPrefs.rail ? 'Развернуть меню ([)' : 'Свернуть меню ([)')}
          title={t(uiPrefs.rail ? 'Развернуть меню ([)' : 'Свернуть меню ([)')}
          aria-expanded={!uiPrefs.rail}
          onClick={() => updateUiPrefs(prev => ({ ...prev, rail: !prev.rail }))}
        >
          {uiPrefs.rail ? <ChevronRight size={14} aria-hidden="true" /> : <ChevronLeft size={14} aria-hidden="true" />}
        </button>
      </div>

      <div className="lbl">{t('Библиотека')}</div>
      <nav id="library-filter" className="library-filters" aria-label={t('Фильтр по состоянию')}>
        {filters.map(([value, label, Icon]) => {
          const pressed = filter === value && !effectiveTagFilter
          return (
            <button
              key={value}
              type="button"
              className={`fb${pressed ? ' on' : ''}`}
              data-filter={value}
              aria-pressed={pressed}
              title={`${t(label)} · ${counts[value]}`}
              onClick={() => {
                setFilter(value)
                setTagFilter(null)
              }}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{t(label)}</span>
              <small>{counts[value]}</small>
            </button>
          )
        })}
      </nav>

      <div className="lbl tl" id="tagsLbl">
        <span>{t('Метки')}</span>
        <button
          type="button"
          className="tadd"
          id="tagAdd"
          aria-label={t('Добавить метку')}
          title={t('Добавить метку')}
          onClick={() => setTagComposerOpen(open => !open)}
        >
          +
        </button>
      </div>

      {tagComposerOpen && (
        <div className="tinw" id="tagWrap">
          <input
            className="tin"
            id="tagIn"
            maxLength={24}
            autoFocus
            placeholder={t('Название метки')}
            aria-label={t('Название новой метки')}
            value={tagInput}
            onChange={event => setTagInput(event.currentTarget.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') submitNewTag()
              else if (event.key === 'Escape') {
                setTagInput('')
                setTagComposerOpen(false)
              }
            }}
          />
          <button
            type="button"
            className="tok"
            id="tagOk"
            disabled={!tagInput.trim()}
            aria-label={t('Подтвердить метку')}
            title={t('Создать метку')}
            onClick={submitNewTag}
          >
            <Check size={13} aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="tags" id="tags">
        {uiPrefs.tags.map(tag => {
          const count = tagCounts.get(tag.id) ?? 0
          const active = effectiveTagFilter === tag.id
          if (editingTagId === tag.id) {
            return (
              <div className="tg" key={tag.id}>
                <input
                  className="tin tren"
                  maxLength={24}
                  autoFocus
                  aria-label={t('Название новой метки')}
                  value={editingTagName}
                  onChange={event => setEditingTagName(event.currentTarget.value)}
                  onBlur={() => commitRenameTag(tag.id)}
                  onKeyDown={event => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      commitRenameTag(tag.id)
                    } else if (event.key === 'Escape') {
                      setEditingTagId(null)
                    }
                  }}
                />
              </div>
            )
          }
          return (
            <div className="tg" key={tag.id}>
              <button
                type="button"
                className={`fb${active ? ' on' : ''}`}
                style={{ '--tc': tag.color } as React.CSSProperties}
                aria-pressed={active}
                title={`${tag.name} · ${count}`}
                onDoubleClick={() => {
                  setEditingTagId(tag.id)
                  setEditingTagName(tag.name)
                }}
                onClick={() => setTagFilter(current => current === tag.id ? null : tag.id)}
              >
                <i className="dot" aria-hidden="true" />
                <span>{tag.name}</span>
                <small>{count}</small>
              </button>
              <button
                type="button"
                className="tedit"
                aria-label={`${t('Переименовать')} ${tag.name}`}
                title={t('Переименовать')}
                onClick={() => {
                  setEditingTagId(tag.id)
                  setEditingTagName(tag.name)
                }}
              >
                <Pencil size={11} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="tdel"
                aria-label={`${t('Удалить метку')} ${tag.name}`}
                title={t('Удалить метку')}
                onClick={() => handleDeleteTag(tag.id)}
              >
                <X size={11} aria-hidden="true" />
              </button>
            </div>
          )
        })}
      </div>

      <div className="grow" />

      {children}
    </aside>
  )
}
