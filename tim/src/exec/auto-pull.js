import { closeSync, openSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { run } from './exec.js'
import { readNightlyRegistry } from '../nightly/jobs.js'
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

const hasTrackedChanges = async (workspaceRoot) => {
  const status = await gitOutput(workspaceRoot, [
    'status',
    '--porcelain',
    '--untracked-files=no'
  ])
  return status !== ''
}

const isNightlyRunTime = ({ workspaceRoot, now, timeZone }) => {
  try {
    const { window } = readNightlyRegistry(workspaceRoot)
    const overrunStart = new Date(now.getTime() - NIGHTLY_RUN_OVERRUN_MS)
    return [now, overrunStart].some(
      (instant) => nightlyWindowAt({ window, now: instant, timeZone }).open
    )
  } catch {
    return false
  }
}

const isFresh = (lockPath, now) => {
  try {
    return now.getTime() - statSync(lockPath).mtimeMs < STALE_LOCK_MS
  } catch {
    return false
  }
}

const takeLock = (lockPath, now) => {
  if (isFresh(lockPath, now)) return false
  rmSync(lockPath, { force: true })
  try {
    closeSync(openSync(lockPath, 'wx'))
    return true
  } catch {
    return false
  }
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

const pullWhenSafe = async ({ workspaceRoot, now, warn }) => {
  const branch = await gitOutput(workspaceRoot, ['branch', '--show-current'])
  if (branch !== SYNC_BRANCH) return { action: 'skipped-branch', branch }

  const upstream = await upstreamOf(workspaceRoot, branch)
  if (!upstream) return { action: 'skipped-upstream', branch }

  if (await hasTrackedChanges(workspaceRoot)) {
    warn(`Not updating the workspace: ${branch} has uncommitted changes.`)
    return { action: 'skipped-dirty', branch }
  }

  const gitDir = await gitOutput(workspaceRoot, [
    'rev-parse',
    '--absolute-git-dir'
  ])
  const lockPath = join(gitDir, LOCK_FILE)
  if (!takeLock(lockPath, now)) return { action: 'skipped-busy', branch }
  try {
    return await fastForward({ workspaceRoot, branch, upstream, warn })
  } finally {
    rmSync(lockPath, { force: true })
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
 * `config/nightly-jobs.json` is open or for two hours after it closes.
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
  if (isNightlyRunTime({ workspaceRoot, now, timeZone })) {
    return { action: 'skipped-nightly' }
  }

  try {
    return await pullWhenSafe({ workspaceRoot, now, warn })
  } catch (error) {
    const reason = error.message ?? String(error)
    warn(`Could not update the workspace: ${firstLine(reason)}`)
    return { action: 'failed', reason }
  }
}
