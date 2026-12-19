import { execa } from 'execa'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { configureIdentity } from '../test-support/git-fixtures.js'
import { extractCommit } from './extract-commit.js'

let root
let repo
let destination

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'tim-extract-'))
  repo = join(root, 'repo')
  destination = join(root, 'out')
  mkdirSync(repo)
  mkdirSync(destination)
  await execa('git', ['init', '--quiet', '-b', 'main'], { cwd: repo })
  await configureIdentity(repo)
  writeFileSync(join(repo, 'a.txt'), 'hello')
  await execa('git', ['add', '-A'], { cwd: repo })
  await execa('git', ['commit', '--quiet', '-m', 'one'], { cwd: repo })
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const refusal = (detail) => new Error(`refused: ${detail}`)

describe('#extractCommit', () => {
  test('Should unpack the commit files into the destination and leave no tar file beside it', async () => {
    await extractCommit({
      repoPath: repo,
      commit: 'HEAD',
      destination,
      refusal
    })

    expect(readFileSync(join(destination, 'a.txt'), 'utf8')).toBe('hello')
    expect(() => readFileSync(`${destination}.tar`)).toThrow()
  })

  test('Should throw what refusal makes, naming the fetch to run, when the commit is not there', async () => {
    await expect(
      extractCommit({
        repoPath: repo,
        commit: 'f'.repeat(40),
        destination,
        refusal
      })
    ).rejects.toThrow(/refused: .*fetch/)
  })
})
