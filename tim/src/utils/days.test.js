import { describe, expect, test } from 'vitest'
import { daysAfter, wholeDaysBetween } from './days.js'

describe('#daysAfter', () => {
  test('Should give the moment the number of days after a timestamp', () => {
    expect(daysAfter('2026-12-12T09:00:00Z', 7)).toEqual(
      new Date('2026-12-19T09:00:00Z')
    )
  })

  test('Should give a moment before it for a negative number of days', () => {
    expect(daysAfter(new Date('2026-12-16T07:00:00Z'), -7)).toEqual(
      new Date('2026-12-09T07:00:00Z')
    )
  })
})

describe('#wholeDaysBetween', () => {
  test('Should count only the whole days that have passed', () => {
    expect(
      wholeDaysBetween(
        new Date('2026-12-08T09:00:00Z'),
        new Date('2026-12-16T07:00:00Z')
      )
    ).toBe(7)
  })
})
