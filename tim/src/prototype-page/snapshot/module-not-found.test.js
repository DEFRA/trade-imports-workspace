import { describe, expect, test } from 'vitest'
import { isModuleNotFound } from './module-not-found.js'

describe('#isModuleNotFound', () => {
  test.each(['ERR_MODULE_NOT_FOUND', 'MODULE_NOT_FOUND'])(
    'Should be true for an error coded %s',
    (code) => {
      expect(
        isModuleNotFound(Object.assign(new Error('missing'), { code }))
      ).toBe(true)
    }
  )

  test('Should be false for an error with another code, or none', () => {
    expect(
      isModuleNotFound(Object.assign(new Error('x'), { code: 'EACCES' }))
    ).toBe(false)
    expect(isModuleNotFound(new SyntaxError('Unexpected token'))).toBe(false)
  })
})
