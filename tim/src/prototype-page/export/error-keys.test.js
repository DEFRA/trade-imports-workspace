import { describe, expect, test } from 'vitest'
import { copyErrorOfSeenMessage, sortErrorKeys } from './error-keys.js'

const text = { name: 'notes', kind: 'text' }
const number = { name: 'count', kind: 'text', inputType: 'number' }
const email = { name: 'contact', kind: 'text', inputType: 'email' }
const date = { name: 'arrival', kind: 'date-parts', earliest: 'today' }

describe('#sortErrorKeys', () => {
  test('Should model a flat message under a field name as that field required message', () => {
    const sorted = sortErrorKeys({
      errors: { notes: 'Enter notes' },
      fields: [text]
    })

    expect(sorted.byField).toEqual({ notes: { required: 'Enter notes' } })
    expect(sorted.notModelled).toEqual([])
  })

  test('Should model each situation that applies to the field and keep the rest with their copy keys', () => {
    const sorted = sortErrorKeys({
      errors: {
        count: { required: 'Enter a count', whole: 'Whole', tooLong: 'Long' },
        contact: { format: 'Bad email', min: 'Too small' }
      },
      fields: [number, email]
    })

    expect(sorted.byField).toEqual({
      count: { required: 'Enter a count', whole: 'Whole' },
      contact: { format: 'Bad email' }
    })
    expect(sorted.notModelled).toEqual([
      { copyKey: 'count.tooLong', message: 'Long' },
      { copyKey: 'contact.min', message: 'Too small' }
    ])
  })

  test('Should model invalid, before and after only where the field has them', () => {
    const sorted = sortErrorKeys({
      errors: {
        arrival: { invalid: 'Bad date', before: 'Too early', after: 'Too late' }
      },
      fields: [date]
    })

    expect(sorted.byField).toEqual({
      arrival: { invalid: 'Bad date', before: 'Too early' }
    })
    expect(sorted.notModelled.map(({ copyKey }) => copyKey)).toEqual([
      'arrival.after'
    ])
  })

  test('Should keep a message with a template as not modelled with its template text', () => {
    const sorted = sortErrorKeys({
      errors: { count: { min: { nunjucks: 'At least {{ min }}' } } },
      fields: [number]
    })

    expect(sorted.modelled).toEqual([])
    expect(sorted.notModelled).toEqual([
      { copyKey: 'count.min', message: 'At least {{ min }}' }
    ])
  })

  test('Should keep a message under a name no field has as not modelled', () => {
    const sorted = sortErrorKeys({
      errors: { elsewhere: 'Nope', other: { required: 'Nope too' } },
      fields: [text]
    })

    expect(sorted.notModelled).toEqual([
      { copyKey: 'elsewhere', message: 'Nope' },
      { copyKey: 'other.required', message: 'Nope too' }
    ])
  })

  test('Should model a maxLength field tooLong message', () => {
    const sorted = sortErrorKeys({
      errors: { notes: { tooLong: 'Too long' } },
      fields: [{ ...text, maxLength: 10 }]
    })

    expect(sorted.byField).toEqual({ notes: { tooLong: 'Too long' } })
  })
})

describe('#copyErrorOfSeenMessage', () => {
  const modelled = [{ copyKey: 'notes', message: 'Enter notes' }]
  const notModelled = [
    {
      copyKey: 'arrival.before',
      message: 'Date must be before {{ departure }} (UTC)'
    }
  ]

  test('Should give the copy key of a message equal to a modelled copy error', () => {
    expect(
      copyErrorOfSeenMessage({ seen: 'Enter notes', modelled, notModelled })
    ).toEqual({ copyKey: 'notes', isModelled: true })
  })

  test('Should match a template message with each placeholder standing for any text, as not modelled', () => {
    expect(
      copyErrorOfSeenMessage({
        seen: 'Date must be before 3 June 2026 (UTC)',
        modelled,
        notModelled
      })
    ).toEqual({ copyKey: 'arrival.before', isModelled: false })
  })

  test('Should give nothing for a message no copy error holds', () => {
    expect(
      copyErrorOfSeenMessage({ seen: 'Something else', modelled, notModelled })
    ).toBeUndefined()
  })
})
