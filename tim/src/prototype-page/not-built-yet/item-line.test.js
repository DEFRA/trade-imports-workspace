import { describe, expect, test } from 'vitest'
import { itemLineOf } from './item-line.js'

describe('#itemLineOf', () => {
  test('Should describe a known kind with its requirement ids', () => {
    expect(
      itemLineOf({
        kind: 'new-page',
        page: 'extra-check',
        requirements: [{ id: 'REQ-1', title: 'T' }]
      })
    ).toBe('  new page extra-check (REQ-1)')
  })

  test('Should throw naming a kind it cannot describe', () => {
    expect(() =>
      itemLineOf({ kind: 'moved-page', page: 'origin', requirements: [] })
    ).toThrow('Cannot describe the item kind moved-page.')
  })

  test('Should say a person checks a removed field that carries needsCheck', () => {
    expect(
      itemLineOf({
        kind: 'removed-field',
        field: 'contactEmail',
        page: 'origin',
        needsCheck: true,
        requirements: [{ id: 'REQ-2', title: 'T' }]
      })
    ).toBe(
      '  removed field contactEmail on origin: a person checks, since the real flow may read it (REQ-2)'
    )
  })

  test('Should word a removed field without needsCheck as a plain removal', () => {
    expect(
      itemLineOf({
        kind: 'removed-field',
        field: 'contactEmail',
        page: 'origin',
        requirements: [{ id: 'REQ-2', title: 'T' }]
      })
    ).toBe('  removed field contactEmail on origin (REQ-2)')
  })
})
