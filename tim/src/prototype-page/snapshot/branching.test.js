import { describe, expect, test } from 'vitest'
import { nextRulesOf } from './branching.js'

describe('nextRulesOf', () => {
  test('writes one equals rule per stored answer when each answer led to one page', () => {
    expect(
      nextRulesOf({
        sessionKey: 'arrivalStatus',
        kind: 'radios',
        steps: [
          { answer: 'arrived', nextPageId: 'origin' },
          { answer: 'not-arrived', nextPageId: 'arrival-date' },
          { answer: 'arrived', nextPageId: 'origin' }
        ]
      })
    ).toEqual({
      rules: [
        { when: { key: 'arrivalStatus', equals: 'arrived' }, goto: 'origin' },
        {
          when: { key: 'arrivalStatus', equals: 'not-arrived' },
          goto: 'arrival-date'
        }
      ],
      undecidedBetween: []
    })
  })

  test('writes an includes rule holding the stored list for a checkboxes page', () => {
    expect(
      nextRulesOf({
        sessionKey: 'modes',
        kind: 'checkboxes',
        steps: [
          { answer: ['road'], nextPageId: 'crossing' },
          { answer: ['air'], nextPageId: 'airport' }
        ]
      }).rules
    ).toEqual([
      { when: { key: 'modes', includes: ['road'] }, goto: 'crossing' },
      { when: { key: 'modes', includes: ['air'] }, goto: 'airport' }
    ])
  })

  test('writes no rule and names the pages when checkboxes answers sharing a ticked value led to different pages', () => {
    expect(
      nextRulesOf({
        sessionKey: 'modes',
        kind: 'checkboxes',
        steps: [
          { answer: ['road', 'air'], nextPageId: 'X' },
          { answer: ['road'], nextPageId: 'Y' }
        ]
      })
    ).toEqual({ rules: [], undecidedBetween: ['X', 'Y'] })
  })

  test('writes no rule when every walk went to the same page', () => {
    expect(
      nextRulesOf({
        sessionKey: 'arrivalStatus',
        kind: 'radios',
        steps: [
          { answer: 'arrived', nextPageId: 'origin' },
          { answer: 'not-arrived', nextPageId: 'origin' }
        ]
      })
    ).toEqual({ rules: [], undecidedBetween: [] })
  })

  test('writes no rule and names the pages when one answer led to two pages', () => {
    expect(
      nextRulesOf({
        sessionKey: 'arrivalStatus',
        kind: 'radios',
        steps: [
          { answer: 'arrived', nextPageId: 'origin' },
          { answer: 'arrived', nextPageId: 'arrival-date' }
        ]
      })
    ).toEqual({ rules: [], undecidedBetween: ['origin', 'arrival-date'] })
  })
})
