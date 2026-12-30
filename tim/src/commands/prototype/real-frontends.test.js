import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import {
  realFrontendsOf,
  realRepoFolderOf,
  realSetIdsOf,
  realSetOf
} from './real-frontends.js'

let root
const registryFile = () =>
  join(
    root,
    'repos',
    'trade-imports-prototype',
    'app',
    'config',
    'real-frontends.json'
  )

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'tim-real-frontends-'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const writeRegistry = (frontends) => {
  mkdirSync(join(registryFile(), '..'), { recursive: true })
  writeFileSync(registryFile(), JSON.stringify({ frontends }))
}

const FRONTENDS = {
  animals: {
    cloneUrl: 'https://github.com/DEFRA/trade-imports-animals-frontend.git',
    sets: { 'live-animals': {} }
  },
  plants: {
    cloneUrl: 'https://github.com/DEFRA/trade-imports-plants-frontend.git',
    sets: {
      'high-risk-plants': {
        flow: 'src/flow.js',
        branch: 'release',
        specPrefix: 'plants',
        pin: 'a'.repeat(40)
      },
      'other-plants': {}
    }
  }
}

describe('#realFrontendsOf', () => {
  test('Should refuse when the real frontends file is missing, naming the file', () => {
    expect(() => realFrontendsOf(root)).toThrow(
      expect.objectContaining({
        code: 'NOT_FOUND',
        message: `Cannot find the design prototype's real frontends file at ${registryFile()}.`
      })
    )
  })

  test('Should give the frontends the file holds', () => {
    writeRegistry(FRONTENDS)

    expect(realFrontendsOf(root)).toEqual(FRONTENDS)
  })
})

describe('#realSetOf', () => {
  test('Should give a listed set with its flow, branch, spec prefix, pin and clone folder', () => {
    writeRegistry(FRONTENDS)

    expect(realSetOf(root, 'high-risk-plants')).toEqual({
      frontend: 'plants',
      cloneUrl: 'https://github.com/DEFRA/trade-imports-plants-frontend.git',
      repoFolder: join(root, 'repos', 'trade-imports-plants-frontend'),
      setId: 'high-risk-plants',
      flow: 'src/flow.js',
      branch: 'release',
      specPrefix: 'plants',
      pin: 'a'.repeat(40)
    })
  })

  test('Should refuse a set no frontend lists', () => {
    writeRegistry({})

    expect(() => realSetOf(root, 'plants')).toThrow(
      expect.objectContaining({
        code: 'NOT_FOUND',
        message:
          "The design prototype's real frontends file lists no frontend with the set plants."
      })
    )
  })

  test('Should refuse when the real frontends file is missing, naming the file', () => {
    expect(() => realSetOf(root, 'plants')).toThrow(
      expect.objectContaining({
        code: 'NOT_FOUND',
        message: `Cannot find the design prototype's real frontends file at ${registryFile()}.`
      })
    )
  })

  test('Should read the set from the frontends given, not from the file', () => {
    const set = realSetOf(root, 'live-animals', FRONTENDS)

    expect(set.repoFolder).toBe(
      join(root, 'repos', 'trade-imports-animals-frontend')
    )
  })
})

describe('#realRepoFolderOf', () => {
  test('Should give the clone folder of the frontend whose sets include the set', () => {
    writeRegistry(FRONTENDS)

    expect(realRepoFolderOf(root, 'high-risk-plants')).toBe(
      join(root, 'repos', 'trade-imports-plants-frontend')
    )
  })
})

describe('#realSetIdsOf', () => {
  test('Should give the set ids in the order the file lists them', () => {
    writeRegistry(FRONTENDS)

    expect(realSetIdsOf(root)).toEqual([
      'live-animals',
      'high-risk-plants',
      'other-plants'
    ])
  })
})
