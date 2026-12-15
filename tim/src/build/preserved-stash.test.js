import { describe, test, expect, afterEach } from 'vitest'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  BRANCH,
  createRepoOnBranchFromMain,
  git,
  writeFiles
} from '../test-support/branched-repo.js'
import { preservedStash } from './preserved-stash.js'

const OTHER_BRANCH = 'feat/other-programme'

let root

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

const committedRepo = async () => {
  root = mkdtempSync(join(tmpdir(), 'tim-preserved-stash-'))
  await createRepoOnBranchFromMain(root, { 'tim/src/kept.js': 'kept\n' })
  return root
}

const stashOn = async (repo, branch, name) => {
  await git(repo, 'switch', '--quiet', branch)
  writeFiles(repo, { 'tim/src/kept.js': `${randomUUID()}\n` })
  await git(repo, 'stash', 'push', '--quiet', '-m', name)
}

describe('preservedStash', () => {
  test('finds the stash saved on the branch under exactly that name', async () => {
    const repo = await committedRepo()
    await git(repo, 'branch', OTHER_BRANCH)
    await stashOn(repo, BRANCH, 'failed-row-7-workspace')
    await stashOn(repo, OTHER_BRANCH, 'failed-row-7')
    await stashOn(repo, BRANCH, 'failed-row-7-workspace-clear')

    const found = await preservedStash(repo, {
      name: 'failed-row-7-workspace',
      branch: BRANCH
    })

    expect(found).toEqual({
      subject: `On ${BRANCH}: failed-row-7-workspace`,
      ref: 'stash@{2}'
    })
  })

  test('finds no stash when the name was only saved on another branch', async () => {
    const repo = await committedRepo()
    await git(repo, 'branch', OTHER_BRANCH)
    await stashOn(repo, OTHER_BRANCH, 'failed-row-7')

    const found = await preservedStash(repo, {
      name: 'failed-row-7',
      branch: BRANCH
    })

    expect(found).toEqual({
      subject: `On ${BRANCH}: failed-row-7`,
      ref: null
    })
  })

  test('refuses two stashes of the same name on the branch, naming both refs', async () => {
    const repo = await committedRepo()
    await stashOn(repo, BRANCH, 'failed-row-7')
    await stashOn(repo, BRANCH, 'failed-row-7')

    await expect(
      preservedStash(repo, { name: 'failed-row-7', branch: BRANCH })
    ).rejects.toMatchObject({
      code: 'REFUSED',
      message: `2 stashes are named "On ${BRANCH}: failed-row-7": stash@{0}, stash@{1}. Apply none of them: tell them apart by hand.`
    })
  })
})
