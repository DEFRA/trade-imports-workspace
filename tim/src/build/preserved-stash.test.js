import { describe, test, expect, afterEach } from 'vitest'
import { randomUUID } from 'node:crypto'
import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import {
  BRANCH,
  createRepoOnBranchFromMain,
  git,
  writeFiles
} from '../test-support/branched-repo.js'
import { preservedStash, relabelEarlierStashes } from './preserved-stash.js'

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

const stashContent = async (repo, branch, name, content) => {
  await git(repo, 'switch', '--quiet', branch)
  writeFiles(repo, { 'tim/src/kept.js': content })
  await git(repo, 'stash', 'push', '--quiet', '-m', name)
}

const stashOn = (repo, branch, name) =>
  stashContent(repo, branch, name, `${randomUUID()}\n`)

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

const stashList = async (repo) =>
  (await git(repo, 'stash', 'list', '--format=%gs')).stdout
    .split('\n')
    .filter(Boolean)

const stashedContentOf = async (repo, name) => {
  const { ref } = await preservedStash(repo, { name, branch: BRANCH })
  return (await git(repo, 'show', `${ref}:tim/src/kept.js`)).stdout
}

const HOLDING_REF = 'refs/tim/preserved-stash-relabelling'

const DROP_THE_HELD_STASH_ONCE_HELD = `[ "$1" = committed ] || exit 0
while read -r old new ref; do
  if [ "$ref" = ${HOLDING_REF} ]; then
    case "$new" in *[!0]*)
      entry=$(git stash list --format='%gd %H' | grep " $new\\$" | cut -d' ' -f1)
      git stash drop --quiet "$entry" < /dev/null
    esac
  fi
done`

const REFUSE_TO_STORE_THE_HELD_STASH = `[ "$1" = prepared ] || exit 0
held=$(git rev-parse --verify --quiet ${HOLDING_REF})
while read -r old new ref; do
  if [ "$ref" = refs/stash ] && [ "$new" = "$held" ]; then
    echo "store refused" >&2
    exit 1
  fi
done`

const installReferenceTransactionHook = (repo, body) => {
  const hook = join(repo, '.git', 'hooks', 'reference-transaction')
  mkdirSync(dirname(hook), { recursive: true })
  writeFileSync(hook, `#!/bin/sh\n${body}\n`)
  chmodSync(hook, 0o755)
}

const shaOf = async (repo, revision) =>
  (await git(repo, 'rev-parse', revision)).stdout.trim()

const holdingRefOf = async (repo) =>
  (
    await git(repo, 'for-each-ref', '--format=%(objectname)', HOLDING_REF)
  ).stdout.trim()

describe('relabelEarlierStashes', () => {
  test('relabels the stash of that name as its first attempt, keeping its work, and frees the name', async () => {
    const repo = await committedRepo()
    await stashContent(repo, BRANCH, 'failed-row-7', 'first attempt\n')

    const result = await relabelEarlierStashes(repo, {
      name: 'failed-row-7',
      branch: BRANCH
    })

    expect({
      result: {
        ...result,
        relabelled: result.relabelled.map(({ subject }) => subject)
      },
      list: await stashList(repo),
      kept: await stashedContentOf(repo, 'failed-row-7-attempt-1')
    }).toEqual({
      result: {
        subject: `On ${BRANCH}: failed-row-7`,
        ref: null,
        relabelled: [`On ${BRANCH}: failed-row-7-attempt-1`]
      },
      list: [`On ${BRANCH}: failed-row-7-attempt-1`],
      kept: 'first attempt'
    })
  })

  test('numbers two stashes of that name oldest first, after the attempts already there', async () => {
    const repo = await committedRepo()
    await stashContent(repo, BRANCH, 'failed-row-7-attempt-1', 'first\n')
    await stashContent(repo, BRANCH, 'failed-row-7', 'second\n')
    await stashContent(repo, BRANCH, 'failed-row-7', 'third\n')

    await relabelEarlierStashes(repo, { name: 'failed-row-7', branch: BRANCH })

    expect({
      first: await stashedContentOf(repo, 'failed-row-7-attempt-1'),
      second: await stashedContentOf(repo, 'failed-row-7-attempt-2'),
      third: await stashedContentOf(repo, 'failed-row-7-attempt-3'),
      plain: await preservedStash(repo, {
        name: 'failed-row-7',
        branch: BRANCH
      })
    }).toEqual({
      first: 'first',
      second: 'second',
      third: 'third',
      plain: { subject: `On ${BRANCH}: failed-row-7`, ref: null }
    })
  })

  test('leaves a stash of that name on another branch, and a longer name, as they are', async () => {
    const repo = await committedRepo()
    await git(repo, 'branch', OTHER_BRANCH)
    await stashContent(repo, OTHER_BRANCH, 'failed-row-7', 'other branch\n')
    await stashContent(repo, BRANCH, 'failed-row-7-workspace', 'longer\n')

    const result = await relabelEarlierStashes(repo, {
      name: 'failed-row-7',
      branch: BRANCH
    })

    expect({
      relabelled: result.relabelled,
      list: await stashList(repo)
    }).toEqual({
      relabelled: [],
      list: [
        `On ${BRANCH}: failed-row-7-workspace`,
        `On ${OTHER_BRANCH}: failed-row-7`
      ]
    })
  })

  test('refuses, naming the stash, and deletes its holding ref when the stash is dropped before tim moves it', async () => {
    const repo = await committedRepo()
    await stashContent(repo, BRANCH, 'failed-row-7', 'first\n')
    const sha = await shaOf(repo, 'stash@{0}')
    installReferenceTransactionHook(repo, DROP_THE_HELD_STASH_ONCE_HELD)

    const refusal = relabelEarlierStashes(repo, {
      name: 'failed-row-7',
      branch: BRANCH
    })

    await expect(refusal).rejects.toMatchObject({
      code: 'UNKNOWN',
      message: `Can't find the stash ${sha} named "On ${BRANCH}: failed-row-7" in ${repo} any more: something else dropped it while tim was relabelling. Check \`git stash list\` before you stash again.`
    })
    expect(await holdingRefOf(repo)).toBe('')
  })

  test('refuses, naming the ref that still holds the work, when git will not store the stash again', async () => {
    const repo = await committedRepo()
    await stashContent(repo, BRANCH, 'failed-row-7', 'first\n')
    const sha = await shaOf(repo, 'stash@{0}')
    installReferenceTransactionHook(repo, REFUSE_TO_STORE_THE_HELD_STASH)

    const refusal = relabelEarlierStashes(repo, {
      name: 'failed-row-7',
      branch: BRANCH
    })

    await expect(refusal).rejects.toMatchObject({
      code: 'UNKNOWN',
      message: expect.stringMatching(
        new RegExp(
          `^Can't store ${sha} again as "On ${BRANCH}: failed-row-7-attempt-1" in ${repo}\\. git said: .*store refused.*\\. ${HOLDING_REF} still holds it: store it with \`git stash store -m "On ${BRANCH}: failed-row-7-attempt-1" ${sha}\`, then delete that ref\\.$`,
          's'
        )
      )
    })
    expect(await holdingRefOf(repo)).toBe(sha)
  })

  test('lets the next stash of that name be found as the only one', async () => {
    const repo = await committedRepo()
    await stashContent(repo, BRANCH, 'failed-row-7', 'first\n')

    await relabelEarlierStashes(repo, { name: 'failed-row-7', branch: BRANCH })
    await stashContent(repo, BRANCH, 'failed-row-7', 'second\n')

    expect(await stashedContentOf(repo, 'failed-row-7')).toBe('second')
  })
})
