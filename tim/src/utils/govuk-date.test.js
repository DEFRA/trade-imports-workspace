import { describe, expect, test } from 'vitest'
import { govukDateOf } from './govuk-date.js'

describe('#govukDateOf', () => {
  test.each([
    ['2026-12-23', '23 December 2026'],
    ['2027-01-04', '4 January 2027']
  ])('Should write %s as %s', (isoDate, written) => {
    expect(govukDateOf(isoDate)).toBe(written)
  })
})
