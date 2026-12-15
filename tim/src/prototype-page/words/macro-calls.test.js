import { describe, expect, test } from 'vitest'
import { customTemplateOf } from '../page-files.js'
import { fieldNameOf, macroCallsIn } from './macro-calls.js'

const exportedWith = (fields) => ({
  kind: 'custom',
  fields,
  submitControls: [{ text: 'Continue' }]
})

describe('#macroCallsIn', () => {
  test('Should read each macro call of a written template as its name and its arguments', () => {
    const template = customTemplateOf(
      exportedWith([
        {
          name: 'origin',
          kind: 'select',
          label: 'Country',
          hint: 'Start typing',
          options: [{ value: 'ES', label: 'Spain' }]
        }
      ])
    )

    const calls = macroCallsIn(template)

    expect(calls).toEqual([
      {
        macro: 'govukSelect',
        args: {
          id: 'origin',
          name: 'origin',
          label: { text: 'Country' },
          items: [{ value: 'ES', text: 'Spain' }],
          hint: { text: 'Start typing' }
        }
      },
      { macro: 'govukButton', args: { text: 'Continue' } }
    ])
  })

  test('Should leave out a call whose argument is not an object literal and any value that is not a literal', () => {
    const template =
      '{{ govukInput(someArgs) }}\n{{ govukSummaryList({ rows: liveData.rows, classes: "x" }) }}'

    expect(macroCallsIn(template)).toEqual([
      { macro: 'govukSummaryList', args: { classes: 'x' } }
    ])
  })
})

describe('#fieldNameOf', () => {
  test('Should give the name, or the name prefix of a date input', () => {
    expect(fieldNameOf({ name: 'origin' })).toBe('origin')
    expect(fieldNameOf({ namePrefix: 'arrivalDate' })).toBe('arrivalDate')
  })
})
