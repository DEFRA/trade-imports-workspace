import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import { execa } from 'execa'
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  rmSync,
  utimesSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { autoPullWorkspace } from './auto-pull.js'

const here = dirname(fileURLToPath(import.meta.url))
const cliPath = join(here, '..', 'cli.js')

const IDENTITY = [
  '-c',
  'user.name=tim-test',
  '-c',
  'user.email=tim-test@example.invalid'
]

const git = (cwd, ...args) => execa('git', [...IDENTITY, ...args], { cwd })

let baseDir
let upstream
let workspace

const headSha = async (dir) => {
  const { stdout } = await git(dir, 'rev-parse', '--short', 'HEAD')
  return stdout.trim()
}

const pushUpstreamCommit = async (fileName) => {
  writeFileSync(join(upstream, fileName), `${fileName}\n`)
  await git(upstream, 'add', fileName)
  await git(upstream, 'commit', '--quiet', '-m', `add ${fileName}`)
  await git(upstream, 'push', '--quiet', 'origin', 'main')
}

beforeEach(async () => {
  baseDir = mkdtempSync(join(tmpdir(), 'tim-autopull-'))
  upstream = join(baseDir, 'upstream')
  workspace = join(baseDir, 'workspace')
  const bare = join(baseDir, 'origin.git')

  await execa('git', ['init', '--quiet', '-b', 'main', upstream])
  mkdirSync(join(upstream, 'repos'), { recursive: true })
  writeFileSync(join(upstream, 'repos', '.gitkeep'), '')
  await git(upstream, 'add', '.')
  await git(upstream, 'commit', '--quiet', '-m', 'initial commit')
  await execa('git', ['clone', '--quiet', '--bare', upstream, bare])
  await git(upstream, 'remote', 'add', 'origin', bare)
  await execa('git', ['clone', '--quiet', `file://${bare}`, workspace])
})

afterEach(() => {
  rmSync(baseDir, { recursive: true, force: true })
})

const updateLockPath = () => join(workspace, '.git', 'tim-auto-pull.lock')

const writeNightlyWindow = () => {
  mkdirSync(join(workspace, 'config'))
  writeFileSync(
    join(workspace, 'config', 'nightly-jobs.json'),
    JSON.stringify({
      window: { start: '21:00', end: '07:00', weekends: true },
      jobs: []
    })
  )
}

const collectNotes = () => {
  const notes = []
  return { notes, warn: (message) => notes.push(message) }
}

describe('autoPullWorkspace', () => {
  test('fast-forwards the workspace when it is on main and behind', async () => {
    await pushUpstreamCommit('new-file.txt')
    const before = await headSha(workspace)
    const { warn } = collectNotes()

    const result = await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(result.action).toBe('updated')
    expect(await headSha(workspace)).toBe(await headSha(upstream))
    expect(await headSha(workspace)).not.toBe(before)
  }, 30_000)

  test('names the old and new revision in the update note', async () => {
    await pushUpstreamCommit('new-file.txt')
    const before = await headSha(workspace)
    const { notes, warn } = collectNotes()

    await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(notes).toEqual([
      `Workspace updated: ${before} → ${await headSha(workspace)}`
    ])
  }, 30_000)

  test('reports up-to-date and says nothing when there is no new commit', async () => {
    const { notes, warn } = collectNotes()

    const result = await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(result.action).toBe('up-to-date')
    expect(notes).toEqual([])
  }, 30_000)

  test('leaves the workspace untouched on any branch other than main', async () => {
    await pushUpstreamCommit('new-file.txt')
    await git(workspace, 'switch', '--quiet', '-c', 'spike/wip')
    const before = await headSha(workspace)
    const { warn } = collectNotes()

    const result = await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(result).toMatchObject({
      action: 'skipped-branch',
      branch: 'spike/wip'
    })
    expect(await headSha(workspace)).toBe(before)
  }, 30_000)

  test('does nothing when TIM_NO_AUTO_PULL is set', async () => {
    await pushUpstreamCommit('new-file.txt')
    const before = await headSha(workspace)
    const { warn } = collectNotes()

    const result = await autoPullWorkspace({
      workspaceRoot: workspace,
      warn,
      env: { TIM_NO_AUTO_PULL: '1' }
    })

    expect(result.action).toBe('disabled')
    expect(await headSha(workspace)).toBe(before)
  }, 30_000)

  test('reports a failure rather than throwing when the remote is gone', async () => {
    await git(
      workspace,
      'remote',
      'set-url',
      'origin',
      join(baseDir, 'gone.git')
    )
    const { notes, warn } = collectNotes()

    const result = await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(result.action).toBe('failed')
    expect(notes[0]).toMatch(/Could not update the workspace/)
  }, 30_000)

  test('leaves a branch that has diverged from its upstream and says so in one line', async () => {
    await pushUpstreamCommit('theirs.txt')
    writeFileSync(join(workspace, 'mine.txt'), 'mine\n')
    await git(workspace, 'add', 'mine.txt')
    await git(workspace, 'commit', '--quiet', '-m', 'local work')
    const before = await headSha(workspace)
    const { notes, warn } = collectNotes()

    const result = await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(result).toEqual({ action: 'skipped-diverged', branch: 'main' })
    expect(notes).toEqual([
      'Not updating the workspace: main has commits that are not on origin.'
    ])
    expect(await headSha(workspace)).toBe(before)
  }, 30_000)

  test('lets one of several tim runs started together update the workspace, and none fails', async () => {
    await pushUpstreamCommit('new-file.txt')
    const { notes, warn } = collectNotes()

    const results = await Promise.all(
      Array.from({ length: 6 }, () =>
        autoPullWorkspace({ workspaceRoot: workspace, warn })
      )
    )

    const actions = results.map(({ action }) => action)
    expect(actions.filter((action) => action === 'updated')).toHaveLength(1)
    expect(
      actions
        .filter((action) => action !== 'updated')
        .every((action) => ['skipped-busy', 'up-to-date'].includes(action))
    ).toBe(true)
    expect(notes).toEqual([
      expect.stringMatching(/^Workspace updated: \w+ → \w+$/)
    ])
    expect(await headSha(workspace)).toBe(await headSha(upstream))
  }, 30_000)

  test('leaves the workspace alone while another tim holds the update lock', async () => {
    await pushUpstreamCommit('new-file.txt')
    writeFileSync(updateLockPath(), '')
    const before = await headSha(workspace)
    const { notes, warn } = collectNotes()

    const result = await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(result).toEqual({ action: 'skipped-busy', branch: 'main' })
    expect(notes).toEqual([])
    expect(await headSha(workspace)).toBe(before)
  }, 30_000)

  test('takes over an update lock left behind more than two minutes ago', async () => {
    await pushUpstreamCommit('new-file.txt')
    const lockPath = updateLockPath()
    writeFileSync(lockPath, '')
    const threeMinutesAgo = new Date(Date.now() - 3 * 60_000)
    utimesSync(lockPath, threeMinutesAgo, threeMinutesAgo)
    const { warn } = collectNotes()

    const result = await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(result.action).toBe('updated')
    expect(existsSync(lockPath)).toBe(false)
  }, 30_000)

  test('lets one of several tim runs that all find a stale lock update the workspace, and none fails', async () => {
    await pushUpstreamCommit('new-file.txt')
    const lockPath = updateLockPath()
    writeFileSync(lockPath, 'killed-run')
    const threeMinutesAgo = new Date(Date.now() - 3 * 60_000)
    utimesSync(lockPath, threeMinutesAgo, threeMinutesAgo)
    const { notes, warn } = collectNotes()

    const results = await Promise.all(
      Array.from({ length: 6 }, () =>
        autoPullWorkspace({ workspaceRoot: workspace, warn })
      )
    )

    const actions = results.map(({ action }) => action)
    expect(actions.filter((action) => action === 'updated')).toHaveLength(1)
    expect(
      actions
        .filter((action) => action !== 'updated')
        .every((action) => ['skipped-busy', 'up-to-date'].includes(action))
    ).toBe(true)
    expect(notes).toEqual([
      expect.stringMatching(/^Workspace updated: \w+ → \w+$/)
    ])
    expect(existsSync(lockPath)).toBe(false)
  }, 30_000)

  test('says git could not read the checkout when git status fails', async () => {
    await pushUpstreamCommit('new-file.txt')
    writeFileSync(join(workspace, '.git', 'index'), 'not an index')
    const before = await headSha(workspace)
    const { notes, warn } = collectNotes()

    const result = await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(result).toEqual({
      action: 'failed',
      reason: 'git could not read the checkout.'
    })
    expect(notes).toEqual([
      'Could not update the workspace: git could not read the checkout.'
    ])
    expect(await headSha(workspace)).toBe(before)
  }, 30_000)

  test('leaves main alone when it has uncommitted changes and says so in one line', async () => {
    await pushUpstreamCommit('new-file.txt')
    writeFileSync(join(workspace, 'repos', '.gitkeep'), 'edited\n')
    const before = await headSha(workspace)
    const { notes, warn } = collectNotes()

    const result = await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(result).toEqual({ action: 'skipped-dirty', branch: 'main' })
    expect(notes).toEqual([
      'Not updating the workspace: main has uncommitted changes.'
    ])
    expect(await headSha(workspace)).toBe(before)
  }, 30_000)

  test('updates main when the only changes are untracked files', async () => {
    await pushUpstreamCommit('new-file.txt')
    mkdirSync(join(workspace, 'workareas'))
    writeFileSync(join(workspace, 'workareas', 'notes.md'), 'scratch\n')
    const { warn } = collectNotes()

    const result = await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(result.action).toBe('updated')
    expect(await headSha(workspace)).toBe(await headSha(upstream))
  }, 30_000)

  test('leaves a detached HEAD alone', async () => {
    await pushUpstreamCommit('new-file.txt')
    await git(workspace, 'switch', '--quiet', '--detach')
    const before = await headSha(workspace)
    const { notes, warn } = collectNotes()

    const result = await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(result).toEqual({ action: 'skipped-branch', branch: '' })
    expect(notes).toEqual([])
    expect(await headSha(workspace)).toBe(before)
  }, 30_000)

  test('leaves main alone when it merges from more than one upstream branch', async () => {
    await pushUpstreamCommit('new-file.txt')
    await git(
      workspace,
      'config',
      '--add',
      'branch.main.merge',
      'refs/heads/other'
    )
    const before = await headSha(workspace)
    const { notes, warn } = collectNotes()

    const result = await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(result).toEqual({ action: 'skipped-upstream', branch: 'main' })
    expect(notes).toEqual([])
    expect(await headSha(workspace)).toBe(before)
  }, 30_000)

  test('leaves main alone when it has no upstream', async () => {
    await git(workspace, 'branch', '--unset-upstream')
    const { notes, warn } = collectNotes()

    const result = await autoPullWorkspace({ workspaceRoot: workspace, warn })

    expect(result).toEqual({ action: 'skipped-upstream', branch: 'main' })
    expect(notes).toEqual([])
  }, 30_000)
})

describe('autoPullWorkspace around the nightly window', () => {
  const pullAt = async (localTime) => {
    writeNightlyWindow()
    await pushUpstreamCommit('new-file.txt')
    const { notes, warn } = collectNotes()
    const result = await autoPullWorkspace({
      workspaceRoot: workspace,
      warn,
      now: new Date(localTime),
      timeZone: 'UTC'
    })
    return { result, notes }
  }

  test('leaves the workspace alone while the window is open', async () => {
    const before = await headSha(workspace)

    const { result, notes } = await pullAt('2026-12-16T23:39:00Z')

    expect(result).toEqual({ action: 'skipped-nightly' })
    expect(notes).toEqual([])
    expect(await headSha(workspace)).toBe(before)
  }, 30_000)

  test('leaves the workspace alone in the two hours after the window closes', async () => {
    const before = await headSha(workspace)

    const { result } = await pullAt('2026-12-17T08:59:00Z')

    expect(result).toEqual({ action: 'skipped-nightly' })
    expect(await headSha(workspace)).toBe(before)
  }, 30_000)

  test('updates the workspace once two hours have passed since the window closed', async () => {
    const { result } = await pullAt('2026-12-17T09:00:00Z')

    expect(result.action).toBe('updated')
    expect(await headSha(workspace)).toBe(await headSha(upstream))
  }, 30_000)

  test('leaves the workspace alone and says so in one line when the nightly jobs file cannot be read', async () => {
    mkdirSync(join(workspace, 'config'))
    writeFileSync(join(workspace, 'config', 'nightly-jobs.json'), '{ not json')
    await pushUpstreamCommit('new-file.txt')
    const before = await headSha(workspace)
    const { notes, warn } = collectNotes()

    const result = await autoPullWorkspace({
      workspaceRoot: workspace,
      warn,
      now: new Date('2026-12-16T23:39:00Z'),
      timeZone: 'UTC'
    })

    expect(result.action).toBe('skipped-nightly')
    expect(notes).toEqual([
      expect.stringMatching(
        /^Not updating the workspace: cannot read the nightly window\. config\/nightly-jobs\.json is not valid JSON/
      )
    ])
    expect(await headSha(workspace)).toBe(before)
  }, 30_000)
})

describe('tim CLI auto-pull', () => {
  test('updates the workspace before running the command', async () => {
    await pushUpstreamCommit('new-file.txt')

    await execa('node', [cliPath, 'hello', '--workspace', workspace], {
      reject: false
    })

    expect(await headSha(workspace)).toBe(await headSha(upstream))
  }, 30_000)

  test('leaves the workspace alone when answering the pre-push hook', async () => {
    await pushUpstreamCommit('new-file.txt')
    const before = await headSha(workspace)

    await execa(
      'node',
      [cliPath, 'sonar', 'push-check', '--hook', '--workspace', workspace],
      {
        reject: false,
        input: JSON.stringify({ tool_input: { command: 'ls' }, cwd: workspace })
      }
    )

    expect(await headSha(workspace)).toBe(before)
  }, 30_000)

  test('keeps --json stdout parseable and puts the note on stderr', async () => {
    await pushUpstreamCommit('new-file.txt')

    const { stdout, stderr } = await execa(
      'node',
      [cliPath, 'hello', '--workspace', workspace, '--json'],
      { reject: false }
    )

    expect(JSON.parse(stdout.trim()).ok).toBe(true)
    expect(stderr).toMatch(/Workspace updated/)
  }, 30_000)

  test('runs the command even when the workspace cannot be updated', async () => {
    await git(
      workspace,
      'remote',
      'set-url',
      'origin',
      join(baseDir, 'gone.git')
    )

    const { stdout, exitCode } = await execa(
      'node',
      [cliPath, 'hello', '--workspace', workspace],
      { reject: false }
    )

    expect(exitCode).toBe(0)
    expect(stdout).toContain('Hello from tim')
  }, 30_000)

  test('runs commands that need no workspace at all', async () => {
    const { stdout, exitCode } = await execa('node', [cliPath, 'hello'], {
      reject: false,
      cwd: tmpdir(),
      env: { TIM_WORKSPACE: '', TIM_NO_AUTO_PULL: '1' }
    })

    expect(exitCode).toBe(0)
    expect(stdout).toContain('Hello from tim')
  }, 30_000)
})
