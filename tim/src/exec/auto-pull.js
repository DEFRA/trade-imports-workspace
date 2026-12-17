import {
  closeSync,
  existsSync,
  linkSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeSync
} from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { run } from './exec.js'
import { NIGHTLY_JOBS_FILE, readNightlyRegistry } from '../nightly/jobs.js'
import { machineTimeZone, nightlyWindowAt } from '../nightly/window.js'

const SYNC_BRANCH = 'main'
const GIT_TIMEOUT_MS = 10_000
const LOCK_FILE = 'tim-auto-pull.lock'
const STALE_LOCK_MS = 2 * 60_000
const NIGHTLY_RUN_OVERRUN_MS = 2 * 60 * 60_000

const firstLine = (text = '') =>
  text.split('\n').find((line) => line.trim().length > 0) ?? ''

const git = (workspaceRoot, args) =>
  run('git', ['-C', workspaceRoot, ...args], { timeout: GIT_TIMEOUT_MS })

const gitOutput = async (workspaceRoot, args) => {
  const result = await git(workspaceRoot, args)
  return result.exitCode === 0 ? result.stdout.trim() : null
}

const gitSucceeds = async (workspaceRoot, args) =>
  (await git(workspaceRoot, args)).exitCode === 0

const shortSha = (workspaceRoot, revision) =>
  gitOutput(workspaceRoot, ['rev-parse', '--short', revision])

const upstreamOf = async (workspaceRoot, branch) => {
  const remote = await gitOutput(workspaceRoot, [
    'config',
    `branch.${branch}.remote`
  ])
  const merges = await gitOutput(workspaceRoot, [
    'config',
    '--get-all',
    `branch.${branch}.merge`
  ])
  const mergeRefs = merges?.split('\n') ?? []
  if (!remote || mergeRefs.length !== 1) return null
  return { remote, mergeRef: mergeRefs[0] }
}

const trackedChangesOf = (workspaceRoot) =>
  gitOutput(workspaceRoot, ['status', '--porcelain', '--untracked-files=no'])

const isNightlyRunTime = ({ workspaceRoot, now, timeZone }) => {
  if (!existsSync(join(workspaceRoot, NIGHTLY_JOBS_FILE))) return false
  const { window } = readNightlyRegistry(workspaceRoot)
  const overrunStart = new Date(now.getTime() - NIGHTLY_RUN_OVERRUN_MS)
  return [now, overrunStart].some(
    (instant) => nightlyWindowAt({ window, now: instant, timeZone }).open
  )
}

const nightlySkip = ({ workspaceRoot, now, timeZone, warn }) => {
  try {
    return isNightlyRunTime({ workspaceRoot, now, timeZone })
      ? { action: 'skipped-nightly' }
      : null
  } catch (error) {
    const reason = firstLine(error.message ?? String(error))
    warn(
      `Not updating the workspace: cannot read the nightly window. ${reason}`
    )
    return { action: 'skipped-nightly', reason }
  }
}

const lockTokenAt = (path) => {
  try {
    return readFileSync(path, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

const lockAgeMs = (lockPath, now) => {
  try {
    return now.getTime() - statSync(lockPath).mtimeMs
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

const createLock = (lockPath, token) => {
  try {
    const descriptor = openSync(lockPath, 'wx')
    writeSync(descriptor, token)
    closeSync(descriptor)
    return true
  } catch (error) {
    if (error.code === 'EEXIST') return false
    throw error
  }
}

const putBackLock = (movedPath, lockPath) => {
  try {
    linkSync(movedPath, lockPath)
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
  } finally {
    rmSync(movedPath, { force: true })
  }
}

const removeStaleLock = (lockPath, token) => {
  const staleToken = lockTokenAt(lockPath)
  const movedPath = `${lockPath}.${token}`
  try {
    renameSync(lockPath, movedPath)
  } catch (error) {
    if (error.code === 'ENOENT') return true
    throw error
  }
  if (lockTokenAt(movedPath) !== staleToken) {
    putBackLock(movedPath, lockPath)
    return false
  }
  rmSync(movedPath, { force: true })
  return true
}

const takeLock = (lockPath, now) => {
  const token = `${process.pid}-${randomUUID()}`
  if (createLock(lockPath, token)) return token
  const age = lockAgeMs(lockPath, now)
  if (age !== null && age < STALE_LOCK_MS) return null
  if (!removeStaleLock(lockPath, token)) return null
  return createLock(lockPath, token) ? token : null
}

const releaseLock = (lockPath, token) => {
  if (lockTokenAt(lockPath) === token) rmSync(lockPath, { force: true })
}

const fastForward = async ({ workspaceRoot, branch, upstream, warn }) => {
  const fetch = await git(workspaceRoot, [
    'fetch',
    '--quiet',
    '--no-write-fetch-head',
    upstream.remote,
    upstream.mergeRef
  ])
  if (fetch.exitCode !== 0) {
    const reason =
      firstLine(fetch.stderr) || `git fetch exited ${fetch.exitCode}`
    warn(`Could not update the workspace: ${reason}`)
    return { action: 'failed', reason }
  }

  const target = `${branch}@{upstream}`
  const before = await shortSha(workspaceRoot, 'HEAD')
  const after = await shortSha(workspaceRoot, target)
  if (after === before) return { action: 'up-to-date', before, after }

  const isBehindOnly = await gitSucceeds(workspaceRoot, [
    'merge-base',
    '--is-ancestor',
    'HEAD',
    target
  ])
  if (!isBehindOnly) {
    warn(
      `Not updating the workspace: ${branch} has commits that are not on ${upstream.remote}.`
    )
    return { action: 'skipped-diverged', branch }
  }

  const merge = await git(workspaceRoot, [
    'merge',
    '--ff-only',
    '--quiet',
    target
  ])
  if (merge.exitCode !== 0) {
    const reason =
      firstLine(merge.stderr) || `git merge exited ${merge.exitCode}`
    warn(`Could not update the workspace: ${reason}`)
    return { action: 'failed', reason }
  }

  warn(`Workspace updated: ${before} → ${after}`)
  return { action: 'updated', before, after }
}

const unreadableCheckout = (warn) => {
  const reason = 'git could not read the checkout.'
  warn(`Could not update the workspace: ${reason}`)
  return { action: 'failed', reason }
}

const pullWhenSafe = async ({ workspaceRoot, now, warn }) => {
  const branch = await gitOutput(workspaceRoot, ['branch', '--show-current'])
  if (branch !== SYNC_BRANCH) return { action: 'skipped-branch', branch }

  const upstream = await upstreamOf(workspaceRoot, branch)
  if (!upstream) return { action: 'skipped-upstream', branch }

  const trackedChanges = await trackedChangesOf(workspaceRoot)
  if (trackedChanges === null) return unreadableCheckout(warn)
  if (trackedChanges !== '') {
    warn(`Not updating the workspace: ${branch} has uncommitted changes.`)
    return { action: 'skipped-dirty', branch }
  }

  const gitDir = await gitOutput(workspaceRoot, [
    'rev-parse',
    '--absolute-git-dir'
  ])
  if (gitDir === null) return unreadableCheckout(warn)

  const lockPath = join(gitDir, LOCK_FILE)
  const token = takeLock(lockPath, now)
  if (!token) return { action: 'skipped-busy', branch }
  try {
    return await fastForward({ workspaceRoot, branch, upstream, warn })
  } finally {
    releaseLock(lockPath, token)
  }
}

/**
 * Fast-forward the workspace repo so anyone using tim picks up workspace
 * changes without thinking about it. It never fails the command that
 * triggered it: a broken network, a missing remote or any git error is
 * reported on `warn` and stepped over.
 *
 * It acts only on `main` with one upstream and no uncommitted tracked
 * changes, only fast-forwards, takes no part while another tim is updating
 * the same checkout, and does nothing while the nightly window in
 * `config/nightly-jobs.json` is open, for two hours after it closes, or
 * when that file exists but cannot be read.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {(message: string) => void} args.warn - Sink for user-facing notes (stderr; stdout stays reserved for command output)
 * @param {object} [args.env]
 * @param {Date} [args.now]
 * @param {string} [args.timeZone] - An IANA zone name
 * @returns {Promise<{action: 'disabled'|'skipped-nightly'|'skipped-branch'|'skipped-upstream'|'skipped-dirty'|'skipped-busy'|'skipped-diverged'|'up-to-date'|'updated'|'failed', branch?: string, before?: string, after?: string, reason?: string}>}
 */
export const autoPullWorkspace = async ({
  workspaceRoot,
  warn,
  env = process.env,
  now = new Date(),
  timeZone = machineTimeZone()
}) => {
  if (env.TIM_NO_AUTO_PULL) return { action: 'disabled' }
  const skippedForNightly = nightlySkip({ workspaceRoot, now, timeZone, warn })
  if (skippedForNightly) return skippedForNightly

  try {
    return await pullWhenSafe({ workspaceRoot, now, warn })
  } catch (error) {
    const reason = error.message ?? String(error)
    warn(`Could not update the workspace: ${firstLine(reason)}`)
    return { action: 'failed', reason }
  }
}
