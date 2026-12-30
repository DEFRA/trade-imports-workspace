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
        },
        references: {},
        unread: []
      },
      {
        macro: 'govukButton',
        args: { text: 'Continue' },
        references: {},
        unread: []
      }
    ])
  })

  test('Should read a call property by property when a value is a Nunjucks expression', () => {
    const template =
      '{{ govukRadios({ name: "arrivalStatus", errorMessage: errors.arrivalStatus and { text: errors.arrivalStatus }, items: statusOptions, classes: "x" }) }}'

    expect(macroCallsIn(template)).toEqual([
      {
        macro: 'govukRadios',
        args: { name: 'arrivalStatus', classes: 'x' },
        references: {},
        unread: ['errorMessage', 'items']
      }
    ])
  })

  test('Should list an inline conditional, a bare variable and a filter other than safe or trim as unread', () => {
    const template =
      '{{ govukInput({ name: "a", label: { text: "x" if c else "y" }, hint: { text: copy.hint | upper }, value: someVariable }) }}'

    expect(macroCallsIn(template)[0]).toMatchObject({
      args: { name: 'a', label: {}, hint: {} },
      unread: ['label.text', 'hint.text', 'value']
    })
  })

  test('Should read a copy key, with or without the safe or trim filter, as a copy reference', () => {
    const template =
      '{{ govukInput({ name: "a", label: { text: copy.label.text | safe }, hint: { text: copy.hint | trim }, items: [{ text: copy.items.yes }] }) }}'

    expect(macroCallsIn(template)[0]).toMatchObject({
      references: {
        'label.text': 'label.text',
        'hint.text': 'hint',
        'items.0.text': 'items.yes'
      },
      unread: []
    })
  })

  test('Should keep a call whose argument is not an object literal, listing the whole argument as unread', () => {
    expect(macroCallsIn('{{ govukInput(someArgs) }}')).toEqual([
      { macro: 'govukInput', args: {}, references: {}, unread: [''] }
    ])
  })

  test('Should not split a property at a comma or colon inside a string', () => {
    const template = '{{ govukInput({ hint: { text: "One, two: three" } }) }}'

    expect(macroCallsIn(template)[0].args).toEqual({
      hint: { text: 'One, two: three' }
    })
  })
})

describe('#fieldNameOf', () => {
  test('Should give the name, or the name prefix of a date input', () => {
    expect(fieldNameOf({ name: 'origin' })).toBe('origin')
    expect(fieldNameOf({ namePrefix: 'arrivalDate' })).toBe('arrivalDate')
  })
})
