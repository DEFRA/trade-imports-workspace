import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import {
  overlayDirOf,
  realRepoFolderOf,
  validateOverlayName
} from './words-sources.js'

let root
const prototypeDir = () => join(root, 'repos', 'trade-imports-prototype')

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'tim-words-sources-'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const writeRegistry = (frontends) => {
  const file = join(prototypeDir(), 'app', 'config', 'real-frontends.json')
  mkdirSync(join(prototypeDir(), 'app', 'config'), { recursive: true })
  writeFileSync(file, JSON.stringify({ frontends }))
}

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

describe('#realRepoFolderOf', () => {
  test('Should give the clone folder of the frontend whose sets include the set', () => {
    writeRegistry({
      animals: {
        cloneUrl: 'https://github.com/DEFRA/trade-imports-animals-frontend.git',
        sets: { 'live-animals': {} }
      },
      plants: {
        cloneUrl: 'https://github.com/DEFRA/trade-imports-plants-frontend.git',
        sets: { 'high-risk-plants': {} }
      }
    })

    expect(realRepoFolderOf(root, 'high-risk-plants')).toBe(
      join(root, 'repos', 'trade-imports-plants-frontend')
    )
  })

  test('Should refuse a set no frontend lists', () => {
    writeRegistry({})

    expect(() => realRepoFolderOf(root, 'plants')).toThrow(
      "The design prototype's real frontends file lists no frontend with the set plants."
    )
  })

  test('Should refuse when the real frontends file is missing, naming the file', () => {
    expect(() => realRepoFolderOf(root, 'plants')).toThrow(
      `Cannot find the design prototype's real frontends file at ${join(prototypeDir(), 'app', 'config', 'real-frontends.json')}.`
    )
  })
})
