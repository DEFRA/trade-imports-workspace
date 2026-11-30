import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { run } from './exec.js'
import { isSameWorkspace, stackContainerIds, stackOwners } from './stack.js'
import {
  serviceFingerprints,
  stackFilesFingerprint
} from './stack-fingerprints.js'
import { writeJsonAtomic } from '../backlog/io.js'
import { TimError } from '../errors.js'
import { DOMAIN_NAMES, STUB_LATENCY_PROFILES } from '../stack/definition.js'
import { stopStack } from '../stack/down.js'
import { logOutput } from '../stack/services.js'
import { startStack } from '../stack/start.js'

export const LEASE_MODES = ['dev', 'up', 'perf']

const START_ARGS = { dev: ['-d'], up: [], perf: ['--perf'] }

/** The command each lease mode starts the stack the way of. */
export const START_COMMAND_LINES = {
  dev: 'tim docker dev',
  up: 'tim docker up',
  perf: 'tim docker up --perf'
}

/**
 * Start the stack the way a lease mode does, with every line of output
 * written to a log that starts with the command line it matches.
 *
 * @param {object} opts
 * @param {string} opts.workspaceRoot
 * @param {'dev'|'up'|'perf'} opts.mode
 * @param {string} opts.logPath
 * @param {object} [opts.env] - Extra environment for docker and git
 * @returns {Promise<{exitCode: number, durationMs: number, log: string}>}
 * @throws {TimError} as startStack does
 */
export const startStackToLog = async ({
  workspaceRoot,
  mode,
  logPath,
  env,
  domains = []
}) => {
  const domainArgs = domains.flatMap((domain) => ['--domain', domain])
  const result = await startStack({
    workspaceRoot,
    args: [...START_ARGS[mode], ...domainArgs],
    env,
    output: logOutput({
      logPath,
      commandLine: [START_COMMAND_LINES[mode], ...domainArgs].join(' '),
      cwd: workspaceRoot
    })
  })
  return { ...result, log: logPath }
}

export const STUB_PROFILES = STUB_LATENCY_PROFILES
export const DEFAULT_PERF_STUB_PROFILE = 'sla'

/**
 * The latency profile tim docker up --perf puts both stubs on.
 *
 * @param {object} [env]
 * @returns {string}
 */
export const perfStubProfile = (env = process.env) =>
  env.STUB_PROFILE || DEFAULT_PERF_STUB_PROFILE

const STARTING = 'starting'
const UP = 'up'

/**
 * Where the stack lease lives: one file per machine, because the workspace
 * stack is one compose project per machine whichever checkout started it.
 * TIM_STACK_LEASE overrides it; otherwise it sits under XDG_STATE_HOME, or
 * ~/.local/state, outside every repo.
 *
 * @param {object} [env]
 * @returns {string}
 */
export const defaultLeasePath = (env = process.env) =>
  env.TIM_STACK_LEASE ||
  join(
    env.XDG_STATE_HOME || join(homedir(), '.local', 'state'),
    'tim',
    'stack-lease.json'
  )

/**
 * The lease on the workspace stack, or null when nobody holds one.
 *
 * @param {string} leasePath
 * @returns {object|null}
 * @throws {TimError} PARSE when the file is not valid JSON
 */
export const readLease = (leasePath) => {
  if (!existsSync(leasePath)) return null
  try {
    return JSON.parse(readFileSync(leasePath, 'utf8'))
  } catch (error) {
    throw new TimError(
      'PARSE',
      `The stack lease at ${leasePath} is not valid JSON (${error.message}). Find out who holds the stack, then delete the file.`
    )
  }
}

const describeBranches = (branches = {}) => {
  const entries = Object.entries(branches)
  return entries.length === 0
    ? ''
    : `, repos on ${entries.map(([repo, branch]) => `${repo} ${branch}`).join(', ')}`
}

/**
 * A lease as words: who holds it, its mode, the stub latency profile a perf
 * stack runs, since when and the branches its repos were on, for a refusal a
 * person can act on.
 *
 * @param {object} lease
 * @returns {string}
 */
export const describeLease = ({
  holder,
  mode,
  stubProfile,
  acquiredAt,
  branches,
  state
}) =>
  `"${holder}" (${mode} mode${stubProfile ? `, stubs on ${stubProfile}` : ''}${state === STARTING ? ', still starting' : ''}, since ${acquiredAt}${describeBranches(branches)})`

const isProcessAlive = (pid) => {
  if (!Number.isInteger(pid)) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return error.code === 'EPERM'
  }
}

const isStarting = (lease) =>
  lease.state === STARTING && isProcessAlive(lease.pid)

const isLeasedFromOtherClone = (lease, workspaceRoot) =>
  Boolean(lease.workspace) &&
  Boolean(workspaceRoot) &&
  !isSameWorkspace(lease.workspace, workspaceRoot)

const isOwnLease = (lease, { holder, workspaceRoot }) =>
  Boolean(lease) &&
  lease.holder === holder &&
  !isLeasedFromOtherClone(lease, workspaceRoot)

/**
 * The clone that owns the workspace stack. While the stack is up, its
 * containers' compose working folder labels say which clone started it; when
 * they name several, one other than `workspaceRoot` wins. While it is down,
 * only a lease whose start is still running names an owner. A lease left
 * over from a stack that has gone names nobody.
 *
 * @param {object} args
 * @param {string} [args.workspaceRoot] - The clone asking
 * @param {string} args.leasePath
 * @param {object} [args.env] - Extra environment for docker
 * @returns {Promise<{workspace: string|null, source: 'containers'|'lease'|null}>}
 * @throws {TimError} as stackOwners does, and PARSE as readLease does
 */
export const stackOwner = async ({ workspaceRoot, leasePath, env }) => {
  const owners = await stackOwners({ env })
  if (owners.length > 0) {
    const workspace =
      owners.find(
        (owner) => !workspaceRoot || !isSameWorkspace(owner, workspaceRoot)
      ) ?? owners[0]
    return { workspace, source: 'containers' }
  }
  const lease = readLease(leasePath)
  if (lease?.workspace && isStarting(lease)) {
    return { workspace: lease.workspace, source: 'lease' }
  }
  return { workspace: null, source: null }
}

/**
 * Why local E2E stops when another clone owns the workspace stack.
 *
 * @param {string} owner - The owning clone
 * @returns {string}
 */
export const foreignStackRefusal = (owner) =>
  `The stack belongs to ${owner}. Run E2E there, or push and let GitHub Actions run it.`

/**
 * The owner of the workspace stack, as stackOwner gives it, when that is a
 * clone other than `workspaceRoot`. Null when this clone owns it or nobody
 * does.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.leasePath
 * @param {object} [args.env] - Extra environment for docker
 * @returns {Promise<{workspace: string, source: 'containers'|'lease'}|null>}
 * @throws {TimError} as stackOwner does
 */
export const foreignStackOwner = async ({ workspaceRoot, leasePath, env }) => {
  const owner = await stackOwner({ workspaceRoot, leasePath, env })
  return owner.workspace && !isSameWorkspace(owner.workspace, workspaceRoot)
    ? owner
    : null
}

/**
 * Whether a stack already up was started for at least the domains now asked
 * for. A lease with no domains is the whole stack, which covers anything; a
 * narrowed one that is missing a domain has to be restarted, because the
 * services that domain's specs reach are not running.
 */
const coversDomains = (lease, domains) =>
  !Array.isArray(lease.domains) ||
  lease.domains.length === 0 ||
  domains.every((domain) => lease.domains.includes(domain))

const sameContainers = (recorded, running) =>
  Array.isArray(recorded) &&
  recorded.length === running.length &&
  [...recorded].sort().join('\n') === [...running].sort().join('\n')

const runsOnlyWhatTheLeaseStarted = (recorded, running) =>
  Array.isArray(recorded) &&
  running.every((container) => recorded.includes(container))

// Whether the stack is up for more than these domains, so starting it again
// for them alone drops services nothing is about to use. A lease with no
// domains is the whole stack, which is wider than any named set. Asking for
// no domain in particular narrows nothing: that is a whole-suite run, which
// says nothing about what it can do without.
// Naming every domain asks for the same services as naming none, so a stack
// already up for the whole lot is not wider than it and needs no restart.
const everyDomain = (domains) =>
  DOMAIN_NAMES.every((domain) => domains.includes(domain))

const widerThanDomains = (lease, domains) =>
  domains.length > 0 &&
  !everyDomain(domains) &&
  (!Array.isArray(lease.domains) ||
    lease.domains.length === 0 ||
    lease.domains.some((domain) => !domains.includes(domain)))

/**
 * What an acquire does, given whether the stack is up, which containers it
 * runs and who holds it: reuse it, start it, restart it, or refuse.
 *
 * - No lease: start a stack that is down; refuse one that is up (`unleased`).
 * - Another holder: refuse while their stack is up or their start still runs
 *   (`held`); otherwise the lease is stale, and is replaced.
 * - The same holder: reuse only a stack it finished starting whose containers
 *   are still the ones it recorded. A start of its own still running is
 *   refused (`starting`). A start that died part-way (a Bash timeout killing
 *   the acquire, say) left containers nobody finished: they are its own, so
 *   they are taken down and started again (`restart`). A stack running fewer
 *   of the ids it recorded has lost a container, which is still its own
 *   stack, so it is started again too (`restart`). A container id it never
 *   recorded means somebody restarted the stack by hand (`replaced`): never
 *   reused, never taken down. With `narrow`, a stack up for more domains
 *   than `domains` names is started again for those alone (`restart`), so
 *   one row's needs do not stay up for every row after it. Only a caller
 *   that knows what it is about to run passes it, and asking for no domain
 *   in particular never narrows.
 *
 * - The same holder name taken from another clone of the workspace is
 *   refused like another holder (`otherClone`), unless `force` is set.
 *
 * @param {{up: boolean, lease: object|null, holder: string, workspaceRoot?: string, force?: boolean, containers?: string[], domains?: string[], narrow?: boolean}} state
 * @returns {'reuse'|'start'|'restart'|'held'|'otherClone'|'unleased'|'starting'|'replaced'}
 */
export const acquireDecision = ({
  up,
  lease,
  holder,
  workspaceRoot,
  force = false,
  containers = [],
  domains = [],
  narrow = false
}) => {
  if (!lease) return up ? 'unleased' : 'start'
  if (lease.holder !== holder) {
    return up || isStarting(lease) ? 'held' : 'start'
  }
  if (!force && isLeasedFromOtherClone(lease, workspaceRoot)) {
    return up || isStarting(lease) ? 'otherClone' : 'start'
  }
  if (isStarting(lease)) return 'starting'
  if (!up) return 'start'
  if (lease.state !== UP) return 'restart'
  if (!coversDomains(lease, domains)) return 'restart'
  if (narrow && widerThanDomains(lease, domains)) return 'restart'
  if (sameContainers(lease.containers, containers)) return 'reuse'
  return runsOnlyWhatTheLeaseStarted(lease.containers, containers)
    ? 'restart'
    : 'replaced'
}

const REFUSALS = {
  unleased: () =>
    'The workspace stack is up and nobody holds a lease on it, so somebody started it by hand (tim docker dev, say), outside any build. Leave it alone: ask whoever started it to take it down.',
  held: (lease) =>
    `The workspace stack is leased to ${describeLease(lease)}. Leave it alone: it is theirs to release.`,
  otherClone: (lease) =>
    `The workspace stack is leased to ${describeLease(lease)} from another clone, ${lease.workspace}. Leave it alone: release it from that clone, or add --force to take it from here.`,
  starting: (lease) =>
    `The workspace stack is leased to ${describeLease(lease)}, and that start is still running (pid ${lease.pid}). Wait for it to finish rather than starting another.`,
  replaced: (lease) =>
    `The workspace stack is leased to ${describeLease(lease)}, but its containers are not the ones that lease started: somebody restarted it by hand since. Nothing was reused or taken down. Find out whose stack it is.`
}

const refusalFor = (decision, lease) => REFUSALS[decision](lease)

const currentBranch = async (path) => {
  const result = await run('git', ['-C', path, 'branch', '--show-current'])
  return result.stdout.trim() || '(detached)'
}

/**
 * The branch each repo under repos/ is on: what a stack built from local
 * source serves.
 *
 * @param {string} workspaceRoot
 * @returns {Promise<Record<string, string>>}
 */
export const repoBranches = async (workspaceRoot) => {
  const reposDir = join(workspaceRoot, 'repos')
  if (!existsSync(reposDir)) return {}
  const folders = readdirSync(reposDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => existsSync(join(reposDir, name, '.git')))
    .sort()
  const branches = {}
  for (const folder of folders) {
    branches[folder] = await currentBranch(join(reposDir, folder))
  }
  return branches
}

/**
 * Whether the workspace stack is up, the ids of its running containers, and
 * who, if anyone, holds its lease.
 *
 * @param {object} args
 * @param {string} args.leasePath
 * @param {object} [args.env] - Extra environment for docker
 * @returns {Promise<{up: boolean, containers: string[], lease: object|null}>}
 */
export const stackStatus = async ({ leasePath, env }) => {
  const containers = await stackContainerIds({ env })
  return { up: containers.length > 0, containers, lease: readLease(leasePath) }
}

const LOCK_ATTEMPTS = 10
const LOCK_WAIT_MS = 100
const LOCK_STALE_MS = 60_000

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const lockPathOf = (leasePath) => `${leasePath}.lock`

const isStaleLock = (lockPath) => {
  try {
    return Date.now() - statSync(lockPath).mtimeMs > LOCK_STALE_MS
  } catch {
    return false
  }
}

// mkdir is atomic: only one process creates the lock directory. A lock left
// by a process that died holding it is broken once it is a minute old.
const takeLock = async (lockPath) => {
  for (let attempt = 0; attempt < LOCK_ATTEMPTS; attempt += 1) {
    try {
      mkdirSync(lockPath)
      return true
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
      if (isStaleLock(lockPath)) {
        rmSync(lockPath, { recursive: true, force: true })
      } else {
        await pause(LOCK_WAIT_MS)
      }
    }
  }
  return false
}

const writeExclusive = (leasePath, lease) => {
  try {
    writeFileSync(leasePath, `${JSON.stringify(lease, null, 2)}\n`, {
      flag: 'wx'
    })
    return true
  } catch (error) {
    if (error.code === 'EEXIST') return false
    throw error
  }
}

const unchangedSince = (leasePath, previous) => {
  const current = readLease(leasePath)
  return (
    current === null || JSON.stringify(current) === JSON.stringify(previous)
  )
}

// A fresh lease is one exclusive create. Taking over a stale lease is a
// remove then a create, so it runs under a lock: two processes that read the
// same stale lease cannot both remove it and both start the stack.
const claimLease = async (leasePath, lease, previous) => {
  mkdirSync(dirname(leasePath), { recursive: true })
  if (!previous) return writeExclusive(leasePath, lease)
  const lockPath = lockPathOf(leasePath)
  if (!(await takeLock(lockPath))) return false
  try {
    if (!unchangedSince(leasePath, previous)) return false
    rmSync(leasePath, { force: true })
    return writeExclusive(leasePath, lease)
  } finally {
    rmSync(lockPath, { recursive: true, force: true })
  }
}

const STOP_STEP = 'docker compose down'

const takeStackDown = ({ workspaceRoot, env }, logPath) =>
  stopStack({
    workspaceRoot,
    env,
    output: logOutput({
      logPath,
      commandLine: 'tim docker down',
      cwd: workspaceRoot
    })
  })

const scriptFailure = (script, result) =>
  `${script} exited ${result.exitCode}. Read ${result.log}.`

const downLogFor = (logPath) => logPath.replace(/(\.log)?$/, '-down.log')

const refused = ({ up, lease, reason }) => ({
  acquired: false,
  refused: true,
  up,
  holder: lease?.holder ?? null,
  lease,
  reason
})

const startFailed = ({ log, reason }) => ({
  acquired: false,
  refused: false,
  up: false,
  holder: null,
  lease: null,
  log,
  reason
})

const capitalise = (text) => `${text[0].toUpperCase()}${text.slice(1)}`

const restoreOrClearLease = (
  leasePath,
  previous,
  { holder, workspaceRoot }
) => {
  if (isOwnLease(previous, { holder, workspaceRoot })) {
    writeJsonAtomic(leasePath, previous)
    return `the lease kept for "${holder}", who held it before`
  }
  rmSync(leasePath, { force: true })
  return 'the lease cleared'
}

const startUnderLease = async (context, previous) => {
  const { workspaceRoot, holder, mode, leasePath, logPath, env, domains } =
    context
  const lease = {
    holder,
    mode,
    domains,
    workspace: workspaceRoot,
    branches: mode === 'dev' ? await repoBranches(workspaceRoot) : {},
    acquiredAt: new Date().toISOString(),
    state: STARTING,
    pid: process.pid,
    containers: [],
    fingerprints:
      mode === 'dev' ? await serviceFingerprints(workspaceRoot) : {},
    stackFiles: await stackFilesFingerprint(workspaceRoot),
    ...(mode === 'perf'
      ? { stubProfile: perfStubProfile({ ...process.env, ...env }) }
      : {})
  }
  if (!(await claimLease(leasePath, lease, previous))) {
    const winner = readLease(leasePath)
    return refused({
      up: false,
      lease: winner,
      reason: winner
        ? refusalFor('held', winner)
        : 'Another acquire is taking the workspace stack lease over right now. Try again once it has finished.'
    })
  }
  const upRun = await startStackToLog({
    workspaceRoot,
    mode,
    logPath,
    env,
    domains
  })
  if (upRun.exitCode === 0) {
    const containers = await stackContainerIds({ env })
    const held = { ...lease, state: UP, pid: null, containers }
    writeJsonAtomic(leasePath, held)
    const heldBefore = isOwnLease(previous, { holder, workspaceRoot })
    return {
      acquired: true,
      reused: false,
      started: true,
      lease: held,
      log: upRun.log,
      heldBefore,
      replaced: previous && !heldBefore ? previous.holder : null
    }
  }
  const downRun = await takeStackDown(context, downLogFor(logPath))
  const leaseNow = restoreOrClearLease(leasePath, previous, {
    holder,
    workspaceRoot
  })
  const takenDown =
    downRun.exitCode === 0
      ? `It was taken down again and ${leaseNow}.`
      : `Taking it down again failed too: ${scriptFailure(STOP_STEP, downRun)} ${capitalise(leaseNow)}.`
  return startFailed({
    log: upRun.log,
    reason: `The workspace stack did not come up (${START_COMMAND_LINES[mode]} exited ${upRun.exitCode}). Read ${upRun.log}. ${takenDown}`
  })
}

const takeLeaseForThisClone = (leasePath, lease, workspaceRoot) => {
  const taken = { ...lease, workspace: workspaceRoot }
  writeJsonAtomic(leasePath, taken)
  return taken
}

const reuseUnderLease = ({ holder, workspaceRoot, leasePath }, lease) => {
  const heldBefore = isOwnLease(lease, { holder, workspaceRoot })
  return {
    acquired: true,
    reused: true,
    started: false,
    heldBefore,
    lease: heldBefore
      ? lease
      : takeLeaseForThisClone(leasePath, lease, workspaceRoot),
    log: null
  }
}

// The holder's own start died part-way, so the containers up now are its
// own half-started stack: take them down, then start again cleanly.
const restartUnderLease = async (context, lease) => {
  const downRun = await takeStackDown(context, downLogFor(context.logPath))
  if (downRun.exitCode !== 0) {
    return startFailed({
      log: downRun.log,
      reason: `An earlier start of the workspace stack under this lease did not finish, and the half-started stack did not come down (${scriptFailure(STOP_STEP, downRun)}) The lease is kept.`
    })
  }
  return startUnderLease(context, lease)
}

/**
 * Take the lease on the workspace stack for one holder. A stack that is down
 * is started (built from local source in dev mode) and leased to the holder,
 * recording its container ids; one the same holder already leases, with
 * those same containers, is reused as it is. A stack leased to anyone else,
 * up with no lease at all, or restarted by hand under a lease, is refused
 * and left exactly as it is. A lease whose stack has gone, and whose start is
 * not still running, is stale and is replaced under a lock. `heldBefore`
 * says whether the holder held the lease from this clone before this
 * acquire. A start that fails clears the lease, unless the holder held it
 * from this clone before: then that lease is kept for them. The same holder
 * name leased from another clone of the workspace is refused like another
 * holder, unless `force` is set: then the lease is taken for this clone.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.holder - Who takes the lease, such as a build run's id, "ibl-20261001T150000Z"
 * @param {'dev'|'up'|'perf'} [args.mode]
 * @param {string} args.leasePath
 * @param {string} args.logPath - Where the stack's start writes its output
 * @param {object} [args.env] - Extra environment for docker and git
 * @param {boolean} [args.force] - Take a lease the same holder name holds from another clone
 * @param {string[]} [args.domains] - The test domains the stack must cover
 * @param {boolean} [args.narrow] - Start a stack wider than `domains` again for those alone. Only a caller that knows what it is about to run passes it
 * @returns {Promise<object>} acquired, and either reused/started with the lease, or refused with the holder and the reason
 */
export const acquireStack = async ({
  workspaceRoot,
  holder,
  mode = 'dev',
  leasePath,
  logPath,
  env,
  force = false,
  domains = [],
  narrow = false
}) => {
  const { up, containers, lease } = await stackStatus({ leasePath, env })
  const decision = acquireDecision({
    up,
    lease,
    holder,
    workspaceRoot,
    force,
    containers,
    domains,
    narrow
  })
  const context = {
    workspaceRoot,
    holder,
    mode,
    leasePath,
    logPath,
    env,
    domains
  }
  if (decision === 'reuse') return reuseUnderLease(context, lease)
  if (decision === 'start') return startUnderLease(context, lease)
  if (decision === 'restart') return restartUnderLease(context, lease)
  return refused({ up, lease, reason: refusalFor(decision, lease) })
}

/**
 * Give the lease back: take down the stack the holder started, then clear
 * the lease. A lease held by anyone else is refused and left alone, and so is
 * a stack nobody leases. A stack whose containers are not the ones the lease
 * recorded was restarted by hand: it is left up, never taken down, and the
 * lease that no longer describes it is cleared. When docker compose down fails
 * the lease is kept, so nobody takes a stack that is half down. The same holder
 * name leased from another clone of the workspace is refused, unless `force`
 * is set.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.holder
 * @param {string} args.leasePath
 * @param {string} args.logPath - Where taking the stack down writes its output
 * @param {object} [args.env]
 * @param {boolean} [args.force] - Release a lease the same holder name holds from another clone
 * @returns {Promise<object>} released, whether the stack was stopped, or the reason nothing was
 */
export const releaseStack = async ({
  workspaceRoot,
  holder,
  leasePath,
  logPath,
  env,
  force = false
}) => {
  const lease = readLease(leasePath)
  if (!lease) {
    return {
      released: false,
      refused: false,
      stoppedStack: false,
      holder: null,
      reason:
        'Nobody holds a lease on the workspace stack, so there is nothing to release. The stack was left as it is.'
    }
  }
  if (lease.holder !== holder) {
    return {
      released: false,
      refused: true,
      stoppedStack: false,
      holder: lease.holder,
      lease,
      reason: `The workspace stack is leased to ${describeLease(lease)}, not to "${holder}". Nothing was released.`
    }
  }
  if (!force && isLeasedFromOtherClone(lease, workspaceRoot)) {
    return {
      released: false,
      refused: true,
      stoppedStack: false,
      holder: lease.holder,
      lease,
      reason: `The workspace stack is leased to ${describeLease(lease)} from another clone, ${lease.workspace}, not from this one. Nothing was released. Release it from that clone, or add --force.`
    }
  }
  const containers = await stackContainerIds({ env })
  if (containers.length === 0) {
    rmSync(leasePath, { force: true })
    return { released: true, stoppedStack: false, holder, log: null }
  }
  if (
    lease.state === UP &&
    !runsOnlyWhatTheLeaseStarted(lease.containers, containers)
  ) {
    rmSync(leasePath, { force: true })
    return {
      released: false,
      refused: false,
      foreign: true,
      stoppedStack: false,
      holder,
      reason: `The workspace stack running now is not the one "${holder}" started: its containers changed, so somebody restarted it by hand. It was left up, and the lease that no longer describes it was cleared.`
    }
  }
  const downRun = await takeStackDown({ workspaceRoot, env }, logPath)
  if (downRun.exitCode !== 0) {
    return {
      released: false,
      refused: false,
      stoppedStack: false,
      holder,
      lease,
      log: downRun.log,
      reason: `The workspace stack did not come down (${STOP_STEP} exited ${downRun.exitCode}). Read ${downRun.log}. The lease is kept so nobody takes a stack that is half down.`
    }
  }
  rmSync(leasePath, { force: true })
  return { released: true, stoppedStack: true, holder, log: downRun.log }
}

/**
 * Record the stack's containers on the holder's own lease again, after the
 * holder rebuilt the stack under it (a rebuild recreates containers, giving
 * them new ids). A lease somebody else holds, or the same holder name holds
 * from another clone, is left alone.
 *
 * @param {object} args
 * @param {string} args.holder
 * @param {string} [args.workspaceRoot] - The clone recording; any clone when not given
 * @param {string} args.leasePath
 * @param {object} [args.env]
 * @returns {Promise<boolean>} whether the lease was the holder's and was updated
 */
export const recordLeaseContainers = async ({
  holder,
  workspaceRoot,
  leasePath,
  env
}) => {
  const lease = readLease(leasePath)
  if (!isOwnLease(lease, { holder, workspaceRoot })) return false
  const containers = await stackContainerIds({ env })
  writeJsonAtomic(leasePath, { ...lease, containers })
  return true
}

/**
 * Record what each dev service now serves on the holder's own lease, after
 * the holder rebuilt or restarted services under it, and, when given, the
 * stack files the stack was last started from. A lease somebody else holds,
 * or the same holder name holds from another clone, is left alone.
 *
 * @param {object} args
 * @param {string} args.holder
 * @param {string} [args.workspaceRoot] - The clone recording; any clone when not given
 * @param {string} args.leasePath
 * @param {Record<string, {build: string|null, source: string|null}>} args.fingerprints
 * @param {string|null} [args.stackFiles] - The stack files' fingerprint, left as it was when not given
 * @returns {boolean} whether the lease was the holder's and was updated
 */
export const recordLeaseFingerprints = ({
  holder,
  workspaceRoot,
  leasePath,
  fingerprints,
  stackFiles
}) => {
  const lease = readLease(leasePath)
  if (!isOwnLease(lease, { holder, workspaceRoot })) return false
  writeJsonAtomic(leasePath, {
    ...lease,
    fingerprints,
    ...(stackFiles === undefined ? {} : { stackFiles })
  })
  return true
}
