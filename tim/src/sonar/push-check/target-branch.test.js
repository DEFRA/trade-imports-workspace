import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import {
  BRANCH,
  addOriginAhead,
  commitAt,
  commitToLocalMain,
  createRepo
} from '../__fixtures__/push-check.js'
import { collectedText } from '../__fixtures__/push-check-runs.js'
import { refreshTargetBranch, targetBranchOf } from './target-branch.js'

let home
let repo

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'tim-target-branch-'))
  repo = await createRepo(join(home, 'service'))
})

afterEach(() => {
  rmSync(home, { recursive: true, force: true })
})

const refreshFor = async (scope) => {
  const stderr = collectedText()
  await refreshTargetBranch({
    dir: repo,
    env: process.env,
    scope,
    writeError: stderr.write
  })
  return stderr.text()
}

describe('#targetBranchOf', () => {
  test('Should give the pull request base for a pull request scope', () => {
    expect(
      targetBranchOf({
        pullRequest: { key: '7', base: 'develop', branch: BRANCH }
      })
    ).toBe('develop')
  })

  test('Should give main for a branch scope', () => {
    expect(targetBranchOf({ branch: BRANCH })).toBe('main')
  })
})

describe('#refreshTargetBranch', () => {
  test("Should fast-forward the local main to origin's main for a branch scope", async () => {
    const originMain = await addOriginAhead(repo)

    const written = await refreshFor({ branch: BRANCH })

    expect({
      localMain: await commitAt(repo, 'refs/heads/main'),
      written
    }).toEqual({ localMain: originMain, written: '' })
  })

  test("Should fetch origin's base, creating no local branch, for a pull request whose base has none", async () => {
    const originDevelop = await addOriginAhead(repo, { branch: 'develop' })

    const written = await refreshFor({
      pullRequest: { key: '7', base: 'develop', branch: BRANCH }
    })

    expect({
      remoteDevelop: await commitAt(repo, 'refs/remotes/origin/develop'),
      localDevelop: await commitAt(repo, 'refs/heads/develop'),
      written
    }).toEqual({
      remoteDevelop: originDevelop,
      localDevelop: null,
      written: ''
    })
  })

  test('Should keep a local main that has diverged, and say it cannot bring it up to date', async () => {
    await addOriginAhead(repo)
    await commitToLocalMain(repo)
    const localMain = await commitAt(repo, 'refs/heads/main')

    const written = await refreshFor({ branch: BRANCH })

    expect({
      localMain: await commitAt(repo, 'refs/heads/main'),
      firstLine: written.split('\n')[0]
    }).toEqual({
      localMain,
      firstLine: expect.stringMatching(
        /^Can't bring your local main up to date with origin\/main \(.*non-fast-forward.*\)\.$/
      )
    })
  })

  test('Should leave main alone when main itself is analysed', async () => {
    await addOriginAhead(repo)
    const localMain = await commitAt(repo, 'refs/heads/main')

    const written = await refreshFor({ branch: 'main' })

    expect({
      localMain: await commitAt(repo, 'refs/heads/main'),
      written
    }).toEqual({ localMain, written: '' })
  })

  test('Should leave main alone and write nothing in a repo with no origin', async () => {
    const localMain = await commitAt(repo, 'refs/heads/main')

    const written = await refreshFor({ branch: BRANCH })

    expect({
      localMain: await commitAt(repo, 'refs/heads/main'),
      written
    }).toEqual({ localMain, written: '' })
  })
})
