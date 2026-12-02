import { expect, it } from 'vitest'
import { defaultAppearance, translate } from '../../src/locale'
import { formatBytes, formatEta, statusText } from '../../src/transfers'

it('defaults to Russian with an opaque window', () => {
  expect(defaultAppearance).toEqual({ language: 'ru', opacity: 1 })
  expect(translate('ru', 'Удалить скачанные файлы?')).toBe('Удалить скачанные файлы?')
})

it('translates library, dialogs, actions, and every transfer state', () => {
  expect(translate('en', 'Все торренты')).toBe('All torrents')
  expect(translate('en', 'Удалить скачанные файлы?')).toBe('Delete downloaded files?')
  expect(translate('en', 'Сохранить')).toBe('Save')
  for (const state of Object.values(statusText)) expect(translate('en', state)).not.toMatch(/[а-я]/i)
  expect(translate('en', 'os error 5')).toBe('os error 5')
})

it('uses English units and decimal separator for transfer statistics', () => {
  expect(formatBytes(1536, 'en')).toBe('1.5 KiB')
  expect(formatEta(3661, 'en')).toBe('1 h 1 min')
})
