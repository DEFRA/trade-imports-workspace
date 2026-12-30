import { describe, expect, test } from 'vitest'
import { entryHoldsValue, entryValueAt } from './reference-entries.js'

const entry = { code: 'FR', address: { town: 'Calais', postcode: 12 } }

describe('entryValueAt', () => {
  test('returns the value at a top-level property', () => {
    expect(entryValueAt(entry, 'code')).toBe('FR')
  })

  test('returns the value at a dotted path', () => {
    expect(entryValueAt(entry, 'address.town')).toBe('Calais')
  })

  test('returns undefined for a path the entry does not hold', () => {
    expect(entryValueAt(entry, 'billing.town')).toBeUndefined()
  })
})

describe('entryHoldsValue', () => {
  test('compares the value as text', () => {
    expect(entryHoldsValue(entry, 'address.postcode', '12')).toBe(true)
  })

  test('is false when the value differs', () => {
    expect(entryHoldsValue(entry, 'address.town', 'Dover')).toBe(false)
  })
})
