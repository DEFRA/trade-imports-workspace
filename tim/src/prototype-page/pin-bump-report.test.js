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
  takenBeforeBase: [],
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
  test('Should open with the move line, a blank line and then what changed, with no line about a stopped frontend', () => {
    const words = wordsOf(data())

    expect(words.split('\n').slice(0, 3)).toEqual([
      'Moved high-risk-plants from aaaaaaa to bbbbbbb.',
      '',
      'None of the pages you took changed.'
    ])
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

  test('Should give a built-differently entry its heading, reason and fields lines only', () => {
    const lines = wordsOf(
      data({
        builtDifferently: [
          { page: 'arrival-status', fields: ['note'], reason: 'it changed.' }
        ]
      })
    ).split('\n')

    const heading = lines.indexOf(
      'Engineering built these differently from your design. Decide between your page and the real one:'
    )
    const rest = lines.slice(heading)
    const blankAt = rest.indexOf('')
    expect(blankAt === -1 ? rest : rest.slice(0, blankAt)).toEqual([
      'Engineering built these differently from your design. Decide between your page and the real one:',
      'arrival-status: it changed.',
      '  Your page asks note, which the real page does not.'
    ])
  })

  test('Should list the new pages, the lost pages and the pages taken before the pin bump kept a base with their full sentences', () => {
    const lines = wordsOf(
      data({
        gainedPages: ['declaration'],
        lostPages: ['old-page'],
        takenBeforeBase: ['origin']
      })
    ).split('\n')

    expect(lines).toEqual([
      'Moved high-risk-plants from aaaaaaa to bbbbbbb.',
      '',
      'The real journey has new pages: declaration.',
      '',
      'The real journey no longer has these pages: old-page.',
      '',
      'These pages were taken before the pin bump kept a base, so they could not be merged: origin.'
    ])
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
