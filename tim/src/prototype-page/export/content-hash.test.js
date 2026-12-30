import { describe, expect, test } from 'vitest'
import { hashOf } from './content-hash.js'

describe('#hashOf', () => {
  test('Should not change when key order changes', () => {
    expect(hashOf({ a: 1, b: { c: 2, d: 3 } })).toBe(
      hashOf({ b: { d: 3, c: 2 }, a: 1 })
    )
  })

  test('Should change when one value changes', () => {
    expect(hashOf({ label: 'Spain' })).not.toBe(hashOf({ label: 'Espana' }))
  })

  test('Should change when array order changes', () => {
    expect(hashOf(['a', 'b'])).not.toBe(hashOf(['b', 'a']))
  })
})
