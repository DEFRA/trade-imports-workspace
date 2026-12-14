import { describe, expect, test } from 'vitest'
import {
  builtDifferentlyNewPageEntryOf,
  builtDifferentlyEntryOf,
  wordsOf
} from './pin-bump-report.js'

const FROM = 'a'.repeat(40)
const TO = 'b'.repeat(40)

const data = (overrides = {}) => ({
  overlay: 'high-risk-plants',
  from: FROM,
  to: TO,
  pages: [],
  gainedPages: [],
  lostPages: [],
  builtDifferently: [],
  needsRetake: [],
  ...overrides
})

const changedPage = {
  page: 'arrival-status',
  words: [{ key: 'title', change: 'reworded', was: 'Old', now: 'New' }],
  shape: [
    { change: 'option-added', field: 'arrivalStatus', label: 'I do not know' }
  ],
  templateChanged: true,
  clashes: [{ where: 'heading', mine: 'Mine', engineering: 'Theirs' }],
  templateNeedsPerson: true
}

describe('#wordsOf', () => {
  test('Should name the old and new short pins and the stub notifications lost', () => {
    const words = wordsOf(data())

    expect(words).toContain('Moved high-risk-plants from aaaaaaa to bbbbbbb.')
    expect(words).toContain('the notifications in its stub were lost')
    expect(words).toContain('None of the pages you took changed.')
  })

  test('Should list each taken page change, clash and template that needs a person', () => {
    const words = wordsOf(data({ pages: [changedPage] }))

    expect(words).toContain('arrival-status changed since you took it:')
    expect(words).toContain(
      '- The real words at title changed from "Old" to "New".'
    )
    expect(words).toContain(
      '- arrivalStatus has a new option, "I do not know".'
    )
    expect(words).toContain("- The page's template changed.")
    expect(words).toContain(
      '- You and engineering both changed heading. Yours is kept: "Mine". Engineering\'s is "Theirs".'
    )
    expect(words).toContain('needs a person to bring the two together')
  })

  test('Should offer to let go or re-take each page built differently', () => {
    const words = wordsOf(
      data({
        builtDifferently: [
          { page: 'arrival-status', fields: ['note'], reason: 'it changed.' }
        ]
      })
    )

    expect(words).toContain(
      'Your page asks note, which the real page does not.'
    )
    expect(words).toContain(
      'Let go: tim prototype let-go high-risk-plants arrival-status'
    )
    expect(words).toContain(
      'Re-take: let go, then tim prototype take high-risk-plants arrival-status'
    )
  })

  test('Should list gained and lost pages and pages to take again', () => {
    const words = wordsOf(
      data({
        gainedPages: ['declaration'],
        lostPages: ['old-page'],
        needsRetake: ['origin']
      })
    )

    expect(words).toContain('The real journey has new pages: declaration.')
    expect(words).toContain(
      'The real journey no longer has these pages: old-page.'
    )
    expect(words).toContain('again, because they were taken before')
  })
})

describe('#builtDifferentlyEntryOf', () => {
  const diff = (changesWhatTheRealPageAsks) => ({ changesWhatTheRealPageAsks })

  test('Should give an entry when a Kit-only field meets a real page that changed what it asks', () => {
    expect(
      builtDifferentlyEntryOf({
        page: 'arrival-status',
        diff: diff(true),
        kitOnlyFields: ['note']
      })
    ).toMatchObject({ page: 'arrival-status', fields: ['note'] })
  })

  test('Should give none when the page has no Kit-only field', () => {
    expect(
      builtDifferentlyEntryOf({
        page: 'arrival-status',
        diff: diff(true),
        kitOnlyFields: []
      })
    ).toBeNull()
  })

  test('Should give none when the real page did not change what it asks', () => {
    expect(
      builtDifferentlyEntryOf({
        page: 'arrival-status',
        diff: diff(false),
        kitOnlyFields: ['note']
      })
    ).toBeNull()
  })

  test('Should give an entry for a new page whose id is now a real page', () => {
    expect(
      builtDifferentlyNewPageEntryOf({ page: 'declaration' })
    ).toMatchObject({ page: 'declaration', fields: [] })
  })
})
