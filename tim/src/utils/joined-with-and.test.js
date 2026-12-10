import { describe, expect, test } from 'vitest'
import { joinedWithAnd } from './joined-with-and.js'

describe('#joinedWithAnd', () => {
  test('Should give a single item on its own', () => {
    expect(joinedWithAnd(['security'])).toBe('security')
  })

  test('Should join two items with and', () => {
    expect(joinedWithAnd(['security', 'monitoring'])).toBe(
      'security and monitoring'
    )
  })

  test('Should join three or more with commas and a final and', () => {
    expect(joinedWithAnd(['security', 'monitoring', 'idm'])).toBe(
      'security, monitoring and idm'
    )
    expect(joinedWithAnd(['a', 'b', 'c', 'd'])).toBe('a, b, c and d')
  })

  test('Should write numbers as text', () => {
    expect(joinedWithAnd([4])).toBe('4')
  })
})
