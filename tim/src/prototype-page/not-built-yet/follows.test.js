import { describe, expect, test } from 'vitest'
import { followedPageIdOf, recordedPageOf } from './follows.js'

describe('#recordedPageOf', () => {
  const record = { pages: { R: { realPageId: 'real-r' } } }

  test('gives the recorded page a chain of new pages follows', () => {
    const pages = [{ id: 'R', next: 'A' }, { id: 'A', next: 'B' }, { id: 'B' }]

    expect(recordedPageOf({ pages, record, pageId: 'B' })).toBe('R')
  })

  test('gives nothing when no page it follows is recorded', () => {
    const pages = [{ id: 'A', next: 'B' }, { id: 'B' }]

    expect(recordedPageOf({ pages, record, pageId: 'B' })).toBe(undefined)
  })

  test('gives nothing for pages that follow each other in a loop', () => {
    const pages = [
      { id: 'A', next: 'B' },
      { id: 'B', next: 'A' }
    ]

    expect(recordedPageOf({ pages, record, pageId: 'A' })).toBe(undefined)
  })

  test('gives the page itself when the record lists it', () => {
    expect(recordedPageOf({ pages: [{ id: 'R' }], record, pageId: 'R' })).toBe(
      'R'
    )
  })

  test('gives the recorded page a new page follows', () => {
    const pages = [{ id: 'R', next: 'A' }, { id: 'A' }]

    expect(recordedPageOf({ pages, record, pageId: 'A' })).toBe('R')
  })
})

describe('#followedPageIdOf', () => {
  test('gives the page whose next leads to the page', () => {
    const pages = [
      { id: 'start', next: 'origin' },
      { id: 'other' },
      { id: 'origin', next: 'summary' },
      { id: 'summary' }
    ]

    expect(followedPageIdOf(pages, 'summary')).toBe('origin')
  })

  test('gives the page whose next rule goes to the page', () => {
    const pages = [
      { id: 'start', next: [{ goto: 'extra' }, { goto: 'summary' }] },
      { id: 'extra' },
      { id: 'summary' }
    ]

    expect(followedPageIdOf(pages, 'extra')).toBe('start')
  })

  test('gives the page listed before it when no next leads to it', () => {
    const pages = [{ id: 'start' }, { id: 'origin' }]

    expect(followedPageIdOf(pages, 'origin')).toBe('start')
  })

  test('gives nothing for the first page', () => {
    expect(followedPageIdOf([{ id: 'start' }, { id: 'origin' }], 'start')).toBe(
      undefined
    )
  })
})
