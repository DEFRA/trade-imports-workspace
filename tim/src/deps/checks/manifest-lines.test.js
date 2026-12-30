import { describe, expect, test } from 'vitest'
import { lineOfEntry } from './manifest-lines.js'

const LINES = [
  '{',
  '  "dependencies": {',
  '    "joi": "18.3.2"',
  '  },',
  '  "overrides": {',
  '    "joi": "18.3.2",',
  '    "blankie": {',
  '      "@hapi/joi": "npm:joi@17.13.9"',
  '    }',
  '  }',
  '}'
]

describe('#lineOfEntry', () => {
  test('Should give the first line holding the key and value', () => {
    expect(lineOfEntry(LINES, '@hapi/joi', 'npm:joi@17.13.9')).toBe(8)
  })

  test('Should give the first match at or after the line it starts from', () => {
    expect(lineOfEntry(LINES, 'joi', '18.3.2', 5)).toBe(6)
  })

  test('Should give the line holding the key when no line holds the value as written', () => {
    expect(lineOfEntry(LINES, 'blankie', 'whatever')).toBe(7)
  })
})
