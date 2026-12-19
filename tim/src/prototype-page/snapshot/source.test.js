import { execa } from 'execa'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { configureIdentity } from '../../test-support/git-fixtures.js'
import {
  commitsBehindOf,
  resolveCommit,
  shortCommitOf,
  withScratchCheckout
} from './source.js'

describe('#shortCommitOf', () => {
  test('Should give the first 7 characters of a 40 character commit id', () => {
    expect(shortCommitOf('0123456789abcdef0123456789abcdef01234567')).toBe(
      '0123456'
    )
  })
})

let root
let repo
let pushedSha
let localSha

const git = (...args) => execa('git', args, { cwd: repo })

const commitFile = async (content) => {
  writeFileSync(join(repo, 'a.txt'), content)
  await git('add', '-A')
  await git('commit', '--quiet', '-m', content)
  return (await git('rev-parse', 'HEAD')).stdout.trim()
}

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'tim-source-'))
  repo = join(root, 'repo')
  mkdirSync(repo)
  await execa(
    'git',
    ['init', '--quiet', '--bare', '-b', 'main', 'origin.git'],
    {
      cwd: root
    }
  )
  await git('init', '--quiet', '-b', 'main')
  await configureIdentity(repo)
  await git('remote', 'add', 'origin', join(root, 'origin.git'))
  pushedSha = await commitFile('pushed')
  await git('push', '--quiet', 'origin', 'main')
  localSha = await commitFile('local only')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const set = { frontend: 'plants' }

describe('#resolveCommit', () => {
  test('Should give the tip of the set branch on origin when no commit is named', async () => {
    const resolved = await resolveCommit({
      repoDir: repo,
      set,
      journey: 'demo-set'
    })

    expect(resolved).toEqual({ commit: pushedSha, branch: 'main' })
  })

  test('Should give the named commit, with the set branch beside it', async () => {
    const resolved = await resolveCommit({
      repoDir: repo,
      set: { ...set, branch: 'release' },
      journey: 'demo-set',
      at: localSha.slice(0, 10)
    })

    expect(resolved).toEqual({ commit: localSha, branch: 'release' })
  })

  test('Should refuse a commit neither the clone nor origin has, naming the journey and commit', async () => {
    const missing = 'f'.repeat(40)

    await expect(
      resolveCommit({
        repoDir: repo,
        set,
        journey: 'demo-set',
        at: missing
      })
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: `Can't take demo-set at ${missing} from plants: the clone has no such commit, and origin has none.`
    })
  })
})

describe('#commitsBehindOf', () => {
  test('Should count the commits the tip has that the recorded commit does not', async () => {
    const secondLocalSha = await commitFile('second local')

    const behind = await commitsBehindOf({
      repoDir: repo,
      recordedCommit: pushedSha,
      tipCommit: secondLocalSha,
      journey: 'demo-set'
    })

    expect(behind).toBe(2)
  })

  test('Should count 0 when the tip is the recorded commit', async () => {
    const behind = await commitsBehindOf({
      repoDir: repo,
      recordedCommit: localSha,
      tipCommit: localSha,
      journey: 'demo-set'
    })

    expect(behind).toBe(0)
  })

  test('Should refuse a commit the clone lacks, naming the journey and both commits', async () => {
    const missing = 'f'.repeat(40)

    await expect(
      commitsBehindOf({
        repoDir: repo,
        recordedCommit: missing,
        tipCommit: localSha,
        journey: 'demo-set'
      })
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: expect.stringContaining(
        `Can't count how far demo-set is behind: git could not list the commits from ${missing} to ${localSha}.`
      )
    })
  })
})

describe('#withScratchCheckout', () => {
  test('Should let the reader see the commit files, then remove the checkout', async () => {
    let checkoutDir
    const content = await withScratchCheckout(
      { repoDir: repo, commit: pushedSha, journey: 'demo-set' },
      (dir) => {
        checkoutDir = dir
        return readFileSync(join(dir, 'a.txt'), 'utf8')
      }
    )

    expect(content).toBe('pushed')
    expect(existsSync(checkoutDir)).toBe(false)
  })

  test("Should let the reader resolve the clone's installed packages and leave them in the clone", async () => {
    mkdirSync(join(repo, 'node_modules', 'demo-package'), { recursive: true })
    writeFileSync(join(repo, 'node_modules', 'demo-package', 'index.js'), '')

    const readable = await withScratchCheckout(
      { repoDir: repo, commit: pushedSha, journey: 'demo-set' },
      (dir) => existsSync(join(dir, 'node_modules', 'demo-package', 'index.js'))
    )

    expect(readable).toBe(true)
    expect(existsSync(join(repo, 'node_modules', 'demo-package'))).toBe(true)
  })

  test('Should remove the checkout when the reader fails', async () => {
    let checkoutDir

    await expect(
      withScratchCheckout(
        { repoDir: repo, commit: pushedSha, journey: 'demo-set' },
        (dir) => {
          checkoutDir = dir
          throw new Error('unreadable')
        }
      )
    ).rejects.toThrow('unreadable')

    expect(existsSync(checkoutDir)).toBe(false)
  })
})
