import { describe, expect, test } from 'vitest'
import { pageKindOf } from './page-kind.js'

const fieldsOfKinds = (...kinds) => kinds.map((kind) => ({ kind }))

describe('#pageKindOf', () => {
  test.each([
    [['radios'], 'radios'],
    [['checkboxes'], 'checkboxes'],
    [['select'], 'select'],
    [['textarea'], 'textarea'],
    [['text'], 'input'],
    [['text', 'text'], 'form'],
    [[], 'content'],
    [['date-picker'], 'custom'],
    [['date-parts'], 'custom'],
    [['radios', 'select'], 'custom']
  ])('Should hold %j as %s', (kinds, expected) => {
    expect(pageKindOf(fieldsOfKinds(...kinds))).toBe(expected)
  })

  test('Should give a custom page for any controls when asked to', () => {
    expect(pageKindOf(fieldsOfKinds('radios'), { custom: true })).toBe('custom')
  })
})
