import { describe, expect, test } from 'vitest'
import {
  dependabotFolderOf,
  npmProjectFoldersNaming,
  packageJsonPathsIn
} from './npm-projects.js'

const sourceOf = (files) => ({
  files: async () => Object.keys(files),
  read: async (path) => files[path] ?? null
})

describe('#dependabotFolderOf', () => {
  test('Should give / for a file at the root, and / and the folder for any other', () => {
    expect([
      dependabotFolderOf('package.json'),
      dependabotFolderOf('.github/scripts/package.json')
    ]).toEqual(['/', '/.github/scripts'])
  })
})

describe('#packageJsonPathsIn', () => {
  test('Should keep each package.json, leaving out node_modules and fixture folders', () => {
    expect(
      packageJsonPathsIn([
        'package.json',
        'package-lock.json',
        '.github/scripts/package.json',
        'node_modules/joi/package.json',
        'src/__fixtures__/repo/package.json',
        'test/fixtures/package.json',
        'src/my-package.json'
      ])
    ).toEqual(['package.json', '.github/scripts/package.json'])
  })
})

describe('#npmProjectFoldersNaming', () => {
  test('Should list the folder of each package.json that declares a named package in any dependency field, sorted', async () => {
    const files = {
      'tools/package.json': JSON.stringify({
        devDependencies: { '@defra/cdp-log-pipeline': '0.1.0' }
      }),
      '.github/scripts/package.json': JSON.stringify({
        dependencies: { '@defra/cdp-log-pipeline': '0.1.0' }
      }),
      'docs/package.json': JSON.stringify({
        dependencies: { 'left-pad': '1.3.0' }
      })
    }

    const folders = await npmProjectFoldersNaming(
      sourceOf(files),
      Object.keys(files),
      ['@defra/cdp-log-pipeline']
    )

    expect(folders).toEqual(['/.github/scripts', '/tools'])
  })

  test('Should list nothing when no name is given', async () => {
    const files = {
      'package.json': JSON.stringify({ dependencies: { joi: '18.0.0' } })
    }

    const folders = await npmProjectFoldersNaming(
      sourceOf(files),
      Object.keys(files),
      []
    )

    expect(folders).toEqual([])
  })
})
