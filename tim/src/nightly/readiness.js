import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { repoPath, rosterOf } from '../constants/repos.js'
import { isTimError } from '../errors.js'
import { depsCheckoutPath } from '../deps/checkout.js'
import { loadDependencySets } from '../deps/dependency-sets.js'
import { nodeSetOf, nodeSetReposOf } from '../deps/node-runtime/state.js'
import { readRepoStates } from '../commands/workspace/repo-state.js'
import { readNightlyRegistry, NIGHTLY_JOBS_FILE } from './jobs.js'

export const STOP_FILE = join('workareas', 'nightly', 'STOP')

/**
 * Whether the nightly kill switch is on: `workareas/nightly/STOP` exists.
 * `reason` is the file's trimmed text, or null when it is empty or absent.
 *
 * @param {string} workspaceRoot
 * @returns {{stopped: boolean, path: string, reason: string|null}}
 */
export const readStopFile = (workspaceRoot) => {
  const path = join(workspaceRoot, STOP_FILE)
  if (!existsSync(path)) return { stopped: false, path, reason: null }
  const reason = readFileSync(path, 'utf8').trim()
  return { stopped: true, path, reason: reason.length > 0 ? reason : null }
}

const isSet = (value) => typeof value === 'string' && value.trim().length > 0

const sonarTokenCheck = (env) =>
  isSet(env.SONAR_TOKEN)
    ? { name: 'sonar-token', ok: true, detail: 'SONAR_TOKEN is set' }
    : {
        name: 'sonar-token',
        ok: false,
        detail:
          'SONAR_TOKEN is not set, so the Sonar push gate would skip. Set it in ~/.zshrc and restart the session.'
      }

const anthropicApiKeyCheck = (env) =>
  isSet(env.ANTHROPIC_API_KEY)
    ? {
        name: 'no-anthropic-api-key',
        ok: false,
        detail:
          'ANTHROPIC_API_KEY is set, so the session would bill the API. Unset it and restart the session.'
      }
    : {
        name: 'no-anthropic-api-key',
        ok: true,
        detail: 'ANTHROPIC_API_KEY is not set'
      }

const stopFileCheck = (stop) =>
  stop.stopped
    ? {
        name: 'stop-file',
        ok: false,
        detail: `${STOP_FILE} exists${stop.reason ? `: ${stop.reason}` : ''}. Remove it to let the jobs run.`
      }
    : { name: 'stop-file', ok: true, detail: `${STOP_FILE} is absent` }

const describeWindow = ({ start, end, weekends }) =>
  `The window runs from ${start} to ${end}${weekends ? ', and all weekend' : ''}.`

const loadRegistry = (workspaceRoot) => {
  try {
    const { window, jobs } = readNightlyRegistry(workspaceRoot)
    return {
      window,
      jobs,
      check: {
        name: 'jobs-config',
        ok: true,
        detail: `${NIGHTLY_JOBS_FILE} lists ${jobs.length} jobs, ${jobs.filter(({ enabled }) => enabled).length} turned on. ${describeWindow(window)}`
      }
    }
  } catch (error) {
    if (!isTimError(error)) throw error
    return {
      window: null,
      jobs: [],
      check: { name: 'jobs-config', ok: false, detail: error.message }
    }
  }
}

const WORKSPACE_KEY = 'workspace'

const checkoutsOf = (workspaceRoot) => [
  { key: WORKSPACE_KEY, path: workspaceRoot },
  ...rosterOf(workspaceRoot).repos.map((repo) => ({
    key: repo,
    path: repoPath(workspaceRoot, repo)
  }))
]

const isWorkareaChange = ({ path, from }) =>
  [path, from]
    .filter((changedPath) => changedPath !== undefined)
    .every((changedPath) => changedPath.startsWith('workareas/'))

const ignoreWorkspaceWorkareaChanges = (state) => {
  if (state.key !== WORKSPACE_KEY || !state.cloned) return state
  const changed = state.changed.filter((change) => !isWorkareaChange(change))
  return { ...state, changed, dirty: changed.length > 0 }
}

const cleanCheckoutsCheck = (states) => {
  const dirty = states.filter(({ dirty }) => dirty).map(({ key }) => key)
  return dirty.length === 0
    ? {
        name: 'clean-checkouts',
        ok: true,
        detail:
          'The workspace, outside workareas/, and every cloned repo are clean'
      }
    : {
        name: 'clean-checkouts',
        ok: false,
        detail: `Uncommitted changes in: ${dirty.join(', ')}`
      }
}

const fetchCheck = (states) => {
  const failed = states
    .filter(({ cloned, fetched }) => cloned && !fetched)
    .map(({ key }) => key)
  return failed.length === 0
    ? {
        name: 'fetch',
        ok: true,
        detail: 'Fetched origin in the workspace and every cloned repo'
      }
    : {
        name: 'fetch',
        ok: false,
        detail: `Fetching origin failed in: ${failed.join(', ')}`
      }
}

const nodeSetReposWithNoCheckout = (workspaceRoot) =>
  nodeSetReposOf(
    workspaceRoot,
    nodeSetOf(loadDependencySets(workspaceRoot))
  ).filter((repo) => !existsSync(depsCheckoutPath(workspaceRoot, repo)))

const nodeSetCheckoutsCheck = (workspaceRoot) => {
  try {
    const missing = nodeSetReposWithNoCheckout(workspaceRoot)
    return missing.length === 0
      ? {
          name: 'node-set-checkouts',
          ok: true,
          detail: 'Every repo in the Node set has a checkout'
        }
      : {
          name: 'node-set-checkouts',
          ok: false,
          detail: `No checkout of: ${missing.join(', ')}. Every Node move but a security move waits for it. Run tim workspace setup to clone it.`
        }
  } catch (error) {
    if (!isTimError(error)) throw error
    return { name: 'node-set-checkouts', ok: false, detail: error.message }
  }
}

const repoSummaryOf = ({ key, cloned, branch = null, dirty = false }) => ({
  key,
  cloned,
  branch,
  dirty
})

/**
 * Whether this session is ready to run the nightly jobs unattended, from
 * checks that need no GitHub: SONAR_TOKEN set, ANTHROPIC_API_KEY not set, the
 * stop file absent, `config/nightly-jobs.json` valid, the workspace and every cloned repo
 * clean, and a checkout of every repo in the Node set. Changes under the workspace's `workareas/`, tracked or untracked,
 * do not count, and the workspace's entry in `repos` leaves them out too.
 * With `fetch`, each fetches origin first and a failed fetch fails the check.
 *
 * @param {string} workspaceRoot
 * @param {object} [options]
 * @param {Record<string, string|undefined>} [options.env]
 * @param {boolean} [options.fetch]
 * @returns {Promise<{ready: boolean, checks: {name: string, ok: boolean, detail: string}[], window: object|null, jobs: object[], repos: object[]}>}
 */
export const checkNightlyReadiness = async (
  workspaceRoot,
  { env = process.env, fetch = false } = {}
) => {
  const { window, jobs, check: jobsCheck } = loadRegistry(workspaceRoot)
  const { repos } = await readRepoStates({
    repos: checkoutsOf(workspaceRoot),
    fetch
  })
  const states = repos.map(ignoreWorkspaceWorkareaChanges)
  const checks = [
    sonarTokenCheck(env),
    anthropicApiKeyCheck(env),
    stopFileCheck(readStopFile(workspaceRoot)),
    jobsCheck,
    cleanCheckoutsCheck(states),
    nodeSetCheckoutsCheck(workspaceRoot),
    ...(fetch ? [fetchCheck(states)] : [])
  ]
  return {
    ready: checks.every(({ ok }) => ok),
    checks,
    window,
    jobs,
    repos: states.map(repoSummaryOf)
  }
}
