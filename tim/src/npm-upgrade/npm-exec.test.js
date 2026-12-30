import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { npmRunInCheckout } from './npm-exec.js'

const roots = []

afterEach(() => {
  roots
    .splice(0)
    .forEach((root) => rmSync(root, { recursive: true, force: true }))
})

const workspaceWith = (...folders) => {
  const root = mkdtempSync(join(tmpdir(), 'tim-npm-exec-'))
  roots.push(root)
  folders.forEach((folder) =>
    mkdirSync(join(root, folder), { recursive: true })
  )
  return root
}

describe('#npmRunInCheckout', () => {
  test('Should run npm in the real path of a symlinked repo, with that path as its prefix', () => {
    const root = workspaceWith('elsewhere/app', 'repos')
    symlinkSync(join(root, 'elsewhere/app'), join(root, 'repos/app'))
    const realRepo = realpathSync(join(root, 'elsewhere/app'))

    const run = npmRunInCheckout({
      workspaceRoot: root,
      repo: 'app',
      npmArgs: ['test']
    })

    expect(run).toEqual({
      cwd: realRepo,
      args: ['--prefix', realRepo, 'test']
    })
  })

  test('Should run npm in a clone under workareas/clones, with the clone as its prefix', () => {
    const root = workspaceWith('workareas/clones/app')
    const realClone = realpathSync(join(root, 'workareas/clones/app'))

    const run = npmRunInCheckout({
      workspaceRoot: root,
      clone: 'app',
      npmArgs: ['ci']
    })

    expect(run).toEqual({
      cwd: realClone,
      args: ['--prefix', realClone, 'ci']
    })
  })

  test('Should refuse both a repo and a clone', () => {
    const root = workspaceWith('repos/app')

    expect(() =>
      npmRunInCheckout({
        workspaceRoot: root,
        repo: 'app',
        clone: 'app',
        npmArgs: ['ci']
      })
    ).toThrow('Give --repo or --clone, not both')
  })

  test('Should refuse a run with no npm subcommand', () => {
    const root = workspaceWith('repos/app')

    expect(() =>
      npmRunInCheckout({ workspaceRoot: root, repo: 'app', npmArgs: [] })
    ).toThrow('Missing npm subcommand')
  })

  test('Should name the checkout it cannot find', () => {
    const root = workspaceWith()

    expect(() =>
      npmRunInCheckout({ workspaceRoot: root, repo: 'app', npmArgs: ['ci'] })
    ).toThrow(`Repo not found: ${join(root, 'repos/app')}`)
  })
})
