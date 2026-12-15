import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { overlayDirOf, validateOverlayName } from './words-sources.js'

let root
const prototypeDir = () => join(root, 'repos', 'trade-imports-prototype')

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'tim-words-sources-'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('#validateOverlayName', () => {
  test('Should accept lower-case letters, numbers and hyphens', () => {
    expect(() => validateOverlayName('high-risk-plants')).not.toThrow()
  })

  test('Should refuse a name with a capital letter, naming it', () => {
    expect(() => validateOverlayName('Plants')).toThrow(
      '"Plants" is not a valid overlay name. Use lower-case letters, numbers and hyphens, starting with a letter or number.'
    )
  })
})

describe('#overlayDirOf', () => {
  test('Should give the folder of the pages taken from a set when it exists', () => {
    mkdirSync(join(prototypeDir(), 'overlays', 'plants'), { recursive: true })

    expect(overlayDirOf(root, 'plants')).toBe(
      join(prototypeDir(), 'overlays', 'plants')
    )
  })

  test('Should refuse a set with no folder, saying the prototype holds no pages taken from it', () => {
    expect(() => overlayDirOf(root, 'plants')).toThrow(
      `The design prototype holds no pages taken from plants: there is no ${join(prototypeDir(), 'overlays', 'plants')}.`
    )
  })
})
