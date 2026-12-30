import { describe, expect, test } from 'vitest'
import { JOURNEY_NAME_PATTERN } from './journey-name.js'

describe('JOURNEY_NAME_PATTERN', () => {
  test.each(['high-risk-plants', 'a1', 'plants-copy-2'])(
    'Should accept %s',
    (name) => {
      expect(JOURNEY_NAME_PATTERN.test(name)).toBe(true)
    }
  )

  test.each(['High Risk', '-plants', '', 'plants_copy'])(
    'Should refuse "%s"',
    (name) => {
      expect(JOURNEY_NAME_PATTERN.test(name)).toBe(false)
    }
  )
})
