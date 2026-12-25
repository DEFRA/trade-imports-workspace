import { execa } from 'execa'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { TimError } from '../errors.js'
import { configureIdentity } from '../test-support/git-fixtures.js'
import {
  commitOfTree,
  headCommitOf,
  holdBlobInGit,
  isGitCheckout,
  moveHeadTo,
  treeWithFolders,
  treeWithFoldersAsOnDisk
} from './plumbing-commit.js'

let repoDir

const git = async (...args) =>
  (await execa('git', args, { cwd: repoDir })).stdout

const write = (path, content) => {
  mkdirSync(join(repoDir, path, '..'), { recursive: true })
  writeFileSync(join(repoDir, path), content)
}

beforeEach(async () => {
  repoDir = mkdtempSync(join(tmpdir(), 'tim-plumbing-'))
  await git('init', '--quiet', '-b', 'main')
  await configureIdentity(repoDir)
  write('journey/a.txt', 'old a')
  write('journey/gone.txt', 'old gone')
  write('other/keep.txt', 'keep')
  await git('add', '-A')
  await git('commit', '--quiet', '-m', 'first')
})
afterEach(() => rmSync(repoDir, { recursive: true, force: true }))

describe('#holdBlobInGit', () => {
  test('Should store bytes that read back exactly', async () => {
    const bytes = Buffer.from([0, 255, 10, 13, 128])

    const blobId = await holdBlobInGit({ repoDir, content: bytes })

    const stored = await execa('git', ['cat-file', 'blob', blobId], {
      cwd: repoDir,
      encoding: 'buffer'
    })
    expect(Buffer.from(stored.stdout).equals(bytes)).toBe(true)
  })
})

describe('#headCommitOf', () => {
  test('Should give the commit id HEAD is at', async () => {
    expect(await headCommitOf(repoDir)).toBe(await git('rev-parse', 'HEAD'))
  })

  test('Should throw a TimError in a folder that is not a repository', async () => {
    const elsewhere = mkdtempSync(join(tmpdir(), 'tim-plain-'))

    await expect(headCommitOf(elsewhere)).rejects.toBeInstanceOf(TimError)
    rmSync(elsewhere, { recursive: true })
  })
})

describe('#isGitCheckout', () => {
  test('Should say whether a folder is inside a git work tree', async () => {
    const elsewhere = mkdtempSync(join(tmpdir(), 'tim-plain-'))

    expect([
      await isGitCheckout(repoDir),
      await isGitCheckout(elsewhere)
    ]).toEqual([true, false])
    rmSync(elsewhere, { recursive: true })
  })
})

describe('#treeWithFolders and #commitOfTree', () => {
  test('Should replace a folder in the tree, leave the rest, and touch neither the index nor the work tree', async () => {
    const tree = await treeWithFolders({
      repoDir,
      folders: ['journey'],
      files: [['journey/b.txt', 'new b']]
    })

    expect(
      (await git('ls-tree', '-r', '--name-only', tree)).split('\n')
    ).toEqual(['journey/b.txt', 'other/keep.txt'])
    expect(await git('status', '--porcelain')).toBe('')
  })

  test('Should make a commit with the two parents given and move the branch to it with the index in step', async () => {
    const head = await git('rev-parse', 'HEAD')
    const theirsTree = await treeWithFolders({
      repoDir,
      folders: ['journey'],
      files: [['journey/b.txt', 'theirs b']]
    })
    const theirs = await commitOfTree({
      repoDir,
      tree: theirsTree,
      parents: [head],
      message: 'theirs'
    })
    write('journey/a.txt', 'mine a')
    const mineTree = await treeWithFoldersAsOnDisk({
      repoDir,
      folders: ['journey', 'missing-folder']
    })

    const commit = await commitOfTree({
      repoDir,
      tree: mineTree,
      parents: [head, theirs],
      message: 'both'
    })
    await moveHeadTo({ repoDir, commit })

    expect(await git('rev-parse', 'HEAD')).toBe(commit)
    expect(await git('rev-list', '--parents', '-n1', 'HEAD')).toBe(
      `${commit} ${head} ${theirs}`
    )
    expect(await git('show', 'HEAD:journey/a.txt')).toBe('mine a')
    expect(await git('show', 'HEAD^2:journey/b.txt')).toBe('theirs b')
    expect(await git('status', '--porcelain')).toBe('')
  })
})
