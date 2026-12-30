import { describe, expect, test } from 'vitest'
import { isLaidOutFromTrace, pageKindOf } from './page-kind.js'

const fieldsOfKinds = (...kinds) => kinds.map((kind) => ({ kind }))

describe('#pageKindOf', () => {
  test.each([
    [['radios'], 'radios'],
    [['checkboxes'], 'checkboxes'],
    [['select'], 'select'],
    [['textarea'], 'textarea'],
    [['text'], 'input'],
    [['text', 'text'], 'form'],
    [['text', 'textarea'], 'form'],
    [[], 'content'],
    [['date-picker'], 'date'],
    [['date-parts'], 'date'],
    [['date-parts', 'text'], 'custom'],
    [['radios', 'select'], 'custom']
  ])('Should hold %j as %s', (kinds, expected) => {
    expect(pageKindOf(fieldsOfKinds(...kinds))).toBe(expected)
  })

  test.each([
    ['email', 'email'],
    ['number', 'number']
  ])(
    'Should hold one text field of input type %s as a %s page',
    (inputType, expected) => {
      expect(pageKindOf([{ kind: 'text', inputType }])).toBe(expected)
    }
  )

  test.each(['name', 'label', 'items'])(
    'Should hold a field whose %s could not be read as a custom page',
    (part) => {
      expect(pageKindOf([{ kind: 'radios', notRead: [part] }])).toBe('custom')
    }
  )

  test('Should keep a page a radios page when only the hint could not be read', () => {
    expect(pageKindOf([{ kind: 'radios', notRead: ['hint'] }])).toBe('radios')
  })

  test('Should give a custom page for any controls when asked to', () => {
    expect(pageKindOf(fieldsOfKinds('radios'), { custom: true })).toBe('custom')
  })
})

describe('#isLaidOutFromTrace', () => {
  test.each([
    ['content', true],
    ['custom', true],
    ['radios', false],
    ['form', false],
    ['date', false]
  ])('Should say %s is laid out from a trace: %s', (kind, expected) => {
    expect(isLaidOutFromTrace(kind)).toBe(expected)
  })
})
