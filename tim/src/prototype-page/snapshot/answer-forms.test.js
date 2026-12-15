import { describe, expect, test } from 'vitest'
import {
  asksOneQuestion,
  sessionKeyOf,
  storedAnswerOf
} from './answer-forms.js'

const pageOf = (kind, name = 'arrival-status') => ({
  kind,
  fields: [{ name, kind, options: [] }]
})

describe('asksOneQuestion', () => {
  test('is true for a page with one question field', () => {
    expect(asksOneQuestion(pageOf('radios'))).toBe(true)
  })

  test('is false for a content page, a form page and a page whose field was not rendered', () => {
    expect([
      asksOneQuestion({ kind: 'content', fields: [] }),
      asksOneQuestion({ ...pageOf('form'), kind: 'form' }),
      asksOneQuestion({
        kind: 'radios',
        fields: [{ name: 'x', kind: 'not-rendered' }]
      })
    ]).toEqual([false, false, false])
  })
})

describe('sessionKeyOf', () => {
  test('is the camel case of the field name, as the content engine makes it', () => {
    expect(sessionKeyOf(pageOf('radios', 'arrival-status'))).toBe(
      'arrivalStatus'
    )
  })
})

describe('storedAnswerOf', () => {
  test('gives the chosen value of a radios page', () => {
    expect(
      storedAnswerOf({
        exported: pageOf('radios'),
        formBody: 'crumb=x&arrival-status=arrived'
      })
    ).toBe('arrived')
  })

  test('gives a list for one ticked box and for several', () => {
    const exported = pageOf('checkboxes', 'modes')

    expect([
      storedAnswerOf({ exported, formBody: 'modes=road' }),
      storedAnswerOf({ exported, formBody: 'modes=road&modes=air' })
    ]).toEqual([['road'], ['road', 'air']])
  })

  test('gives one ISO date from the day, month and year boxes', () => {
    expect(
      storedAnswerOf({
        exported: pageOf('date', 'arrival-date'),
        formBody:
          'arrival-date-day=5&arrival-date-month=1&arrival-date-year=2027'
      })
    ).toBe('2027-01-05')
  })

  test('gives typed text trimmed', () => {
    expect(
      storedAnswerOf({
        exported: pageOf('input', 'reference'),
        formBody: 'reference=%20AB%2012%20'
      })
    ).toBe('AB 12')
  })

  test('gives nothing when the form held no answer', () => {
    expect([
      storedAnswerOf({ exported: pageOf('radios'), formBody: 'crumb=x' }),
      storedAnswerOf({
        exported: pageOf('checkboxes', 'modes'),
        formBody: 'crumb=x'
      }),
      storedAnswerOf({
        exported: pageOf('date', 'arrival-date'),
        formBody: 'arrival-date-day=5'
      }),
      storedAnswerOf({
        exported: pageOf('input', 'reference'),
        formBody: 'reference=%20'
      })
    ]).toEqual([undefined, undefined, undefined, undefined])
  })
})
