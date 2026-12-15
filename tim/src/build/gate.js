import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { runToLog } from '../exec/exec.js'
import {
  acquireStack,
  releaseStack,
  readLease,
  defaultLeasePath,
  foreignStackOwner,
  foreignStackRefusal
} from '../exec/stack-lease.js'
import { refreshLeasedStack } from '../exec/stack-refresh.js'
import { writeStackLogs } from '../exec/stack.js'
import { backlogPathFor } from '../commands/backlog/rows.js'
import {
  readEnvelopeRepos,
  repoEntryOf,
  reposNamedBy
} from './envelope-repos.js'
import { WORKSPACE_REPO_KEY, workspaceChanges } from './workspace-changes.js'
import { installStaleDependencies } from './dependencies.js'
import {
  loadGates,
  planRungs,
  MVN_VERIFY,
  PHASES,
  TIM_COVERAGE,
  TIM_DUPLICATION,
  TIM_RUNGS
} from './gates.js'
import { TimError } from '../errors.js'
import { isSpecFile } from './changed-scope.js'
import { domainsOfSpecs } from './stack-domains.js'
import { DOMAIN_NAMES } from '../stack/definition.js'
import { assertBaseExists, changedFilesSince } from './duplication.js'
import { isPortHeld, portHolder, describeHolder } from './ports.js'
import {
  defaultMachineConfigPath,
  readMachineConfig,
  withMachineWorkers
} from './machine-config.js'

export const GATE_PHASES = ['unit', 'fit', 'e2e', 'all']

export const CI_E2E_EVIDENCE =
  'the E2E Tests check (e2e-tests.yml) on each pull request, which runs what config/e2e-tests-pr-scope.json scopes for its repo and may run less than these rungs.'

export const CI_PERFORMANCE_EVIDENCE =
  'the Smoke run against the workspace stack check on the performance suite’s own pull request, which starts the whole stack on its runner and runs the suite against it.'

const e2eLeftToCi = (rungs) => ({
  where: 'ci',
  leftToCi: rungs.map(({ repo, name }) => ({ repo, name })),
  evidence: CI_E2E_EVIDENCE
})

const LOCAL_E2E = { where: 'local', leftToCi: [], evidence: null }

const DEFAULT_CHANGE_BASE = 'origin/main'

// Keyed by the envelope's repo key, which is what a --covered-spec entry names
// and what the planner looks up. A repo's key and its folder differ: the key is
// `tests`, the folder `trade-imports-ins-tests`.
const byRepo = (repos, of) =>
  Object.fromEntries(repos.map(({ key }) => [key, of(key)]))

/**
 * What a narrowed e2e run gives planRungs: each repo's own changed paths, the
 * spec files among them, and the covered specs named for it. A covered spec
 * names its repo first, `<repoKey>:<path>`.
 *
 * @param {{folder: string, path: string}[]} repos
 * @param {string} base
 * @param {string[]} coveredSpecs
 * @returns {Promise<{changedByRepo: object, specsByRepo: object, coveredSpecsByRepo: object}>}
 * @throws {TimError} NOT_FOUND when a repo does not have the base
 */
const narrowedScope = async (repos, base, coveredSpecs) => {
  const changedByRepo = Object.fromEntries(
    await Promise.all(
      repos.map(async ({ key, path }) => {
        await assertBaseExists(path, base)
        return [key, await changedFilesSince(path, base)]
      })
    )
  )
  const covered = coveredSpecs.map((entry) => splitCoveredSpec(entry, repos))
  return {
    changedByRepo,
    specsByRepo: byRepo(repos, (key) =>
      changedByRepo[key].filter((path) => isSpecFile(path))
    ),
    coveredSpecsByRepo: byRepo(repos, (key) =>
      covered.filter(([repoKey]) => repoKey === key).map(([, path]) => path)
    )
  }
}

/**
 * One `--covered-spec` entry, as `<repoKey>:<path>`.
 *
 * @param {string} entry
 * @param {{key: string}[]} repos
 * @returns {[string, string]}
 * @throws {TimError} USAGE when it names no repo of this run
 */
const splitCoveredSpec = (entry, repos) => {
  const [key, path] = entry.split(/:(.+)/)
  const keys = repos.map((repo) => repo.key)
  if (!path || !keys.includes(key)) {
    throw new TimError(
      'USAGE',
      `--covered-spec "${entry}" names no repo of this backlog. Write it as <repoKey>:<path>, with one of: ${keys.join(', ')}.`
    )
  }
  return [key, path]
}

const SPEC_ARG = /\.spec\.[cm]?[jt]sx?$/

// What the planned rungs will actually run, not what the change touched: a
// frontend's *.fit.spec.js is a changed spec no e2e rung can run, so counting
// changed specs would credit a row with end-to-end proof it never had.
const plannedSpecs = (e2eRungs) => [
  ...new Set(
    e2eRungs.flatMap(({ scope }) => scope.filter((arg) => SPEC_ARG.test(arg)))
  )
]

const plannedSpecCount = (e2eRungs) => plannedSpecs(e2eRungs).length

const leftToCiEntries = (rungs) =>
  rungs.map(({ repo, name }) => ({
    repo,
    name,
    evidence: CI_PERFORMANCE_EVIDENCE
  }))

const performanceLine = (performanceRungs) =>
  performanceRungs.length === 0
    ? ''
    : ` ${performanceRungs.length === 1 ? 'The performance rung' : 'The performance rungs'} ran nowhere here: ${CI_PERFORMANCE_EVIDENCE}`

const targetedE2e = (e2eRungs, performanceRungs = []) => {
  const specs = plannedSpecCount(e2eRungs)
  const leftToCi = leftToCiEntries(performanceRungs)
  if (e2eRungs.length === 0) {
    return {
      where: 'targeted',
      ran: 0,
      leftToCi,
      evidence: `NO end-to-end test ran here: this change touched no spec file any e2e rung runs. Nothing below is end-to-end proof — the pull request’s whole-suite run is.${performanceLine(performanceRungs)}`
    }
  }
  return {
    where: 'targeted',
    ran: specs,
    leftToCi,
    evidence: `Only the ${specs} spec ${specs === 1 ? 'file' : 'files'} this change touched ran here. The whole suite runs on the pull request.${performanceLine(performanceRungs)}`
  }
}

/**
 * Who the gate takes the stack lease as when no holder is given: this gate
 * run, by its workarea and process.
 *
 * @param {string} workarea
 * @returns {string}
 */
export const defaultGateHolder = (workarea) =>
  `tim build gate ${workarea} (pid ${process.pid})`

/**
 * The folder a gate's logs go to by default: `logs/` beside the backlog.
 *
 * @param {string} workspaceRoot
 * @param {string} workarea
 * @returns {string}
 */
export const defaultLogsDir = (workspaceRoot, workarea) =>
  join(backlogPathFor(workspaceRoot, workarea), '..', 'logs')

export const logPathFor = (logsDir, repo, name) =>
  join(logsDir, `gate-${repo}-${name}.log`)

const TIM_CLI = fileURLToPath(new URL('../cli.js', import.meta.url))

const workerArgs = ({ workers }) => (workers ? [`--workers=${workers}`] : [])

const npmCommandFor = (rung) => {
  const extra = [...rung.scope, ...workerArgs(rung)]
  return {
    command: 'npm',
    args: ['run', rung.run, ...(extra.length > 0 ? ['--', ...extra] : [])]
  }
}

const machineSummary = (machine) =>
  machine
    ? {
        config: machine.path,
        parallelRepos: machine.parallelRepos ?? null,
        stackAfterLocal: machine.stackAfterLocal ?? null,
        e2e: machine.e2e ?? null,
        workers: machine.workers
      }
    : null

const timRungCommand = (subcommand) => ({
  command: process.execPath,
  args: [TIM_CLI, 'build', subcommand, '.'],
  env: { TIM_NO_AUTO_PULL: '1' }
})

/**
 * The command a planned rung runs: its npm script with its scope and worker
 * count, `mvn -B verify`, or one of tim's own checks.
 *
 * @param {{run: string, scope: string[], workers?: number}} rung
 * @returns {{command: string, args: string[], env?: object}}
 */
export const rungCommand = (rung) => {
  if (rung.run === MVN_VERIFY) return { command: 'mvn', args: ['-B', 'verify'] }
  if (rung.run === TIM_DUPLICATION) return timRungCommand('duplication')
  if (rung.run === TIM_COVERAGE) return timRungCommand('coverage')
  return npmCommandFor(rung)
}

const readScripts = (path) => {
  try {
    return (
      JSON.parse(readFileSync(join(path, 'package.json'), 'utf8')).scripts ?? {}
    )
  } catch {
    return null
  }
}

/**
 * Why a planned rung cannot run in its repo as it stands, or null when it
 * can: the repo is missing, or it has no pom.xml or no such npm script.
 *
 * @param {object} rung - A planned rung
 * @returns {string|null}
 */
export const cannotRunBecause = ({ repo, path, run }) => {
  if (!existsSync(path)) return `${repo} is not cloned at ${path}.`
  if (TIM_RUNGS.includes(run)) return null
  if (run === MVN_VERIFY) {
    return existsSync(join(path, 'pom.xml'))
      ? null
      : `${repo} has no pom.xml, so "${MVN_VERIFY}" cannot run.`
  }
  const scripts = readScripts(path)
  if (!scripts) return `${repo} has no readable package.json.`
  return Object.hasOwn(scripts, run)
    ? null
    : `${repo}'s package.json has no "${run}" script.`
}

/**
 * One rung's entry in the gate result.
 *
 * @returns {{repo: string, name: string, phase: string, ok: boolean, exitCode: number|null, log: string|null, durationMs: number, reason: string|null, workers: number|null, ports: {planned: number, used: number|null, heldBy: string|null}[]}}
 */
export const rungResult = ({
  rung,
  ok,
  exitCode = null,
  log = null,
  durationMs = 0,
  reason = null
}) => ({
  repo: rung.repo,
  name: rung.name,
  phase: rung.phase,
  ok,
  exitCode,
  log,
  durationMs,
  reason,
  workers: rung.workers ?? null,
  ports: rung.portClaims ?? []
})

const failed = (rung, reason, extra = {}) =>
  rungResult({ rung, ok: false, reason, ...extra })

const runRung = async (rung, { logsDir, env }) => {
  if (rung.refusal) return failed(rung, rung.refusal)
  const blocker = cannotRunBecause(rung)
  if (blocker) return failed(rung, blocker)
  const { command, args, env: commandEnv } = rungCommand(rung)
  const logPath = logPathFor(logsDir, rung.repo, rung.name)
  try {
    const { exitCode, durationMs, log } = await runToLog(command, args, {
      cwd: rung.path,
      env: { ...env, ...commandEnv },
      logPath
    })
    return rungResult({
      rung,
      ok: exitCode === 0,
      exitCode,
      log,
      durationMs,
      reason:
        exitCode === 0 ? null : `${command} exited ${exitCode}. Read ${log}.`
    })
  } catch (error) {
    return failed(rung, error.message ?? String(error), { log: logPath })
  }
}

const claimFirstFreePortFrom = async (base, { claimedPorts, claimant }) => {
  const highestPort = 65535
  for (let port = base; port <= highestPort; port++) {
    if (!claimedPorts.has(port)) {
      claimedPorts.set(port, claimant)
      if (!(await isPortHeld(port))) return port
      claimedPorts.delete(port)
    }
  }
  return null
}

const describePlannedPortHolder = async (planned, { siblingRung, env }) =>
  siblingRung
    ? `the ${siblingRung} rung of this gate`
    : describeHolder(await portHolder(planned, { env }))

const claimPort = async (planned, { rung, claimedPorts, env }) => {
  const siblingRung = claimedPorts.get(planned)
  const used = await claimFirstFreePortFrom(planned, {
    claimedPorts,
    claimant: `${rung.repo} ${rung.name}`
  })
  if (used === planned || used === null) return { planned, used, heldBy: null }
  const heldBy = await describePlannedPortHolder(planned, { siblingRung, env })
  return { planned, used, heldBy }
}

const claimPorts = async (rung, context) => {
  const claims = []
  for (const planned of rung.ports) {
    claims.push(await claimPort(planned, { ...context, rung }))
  }
  return claims
}

const releasePorts = (claims, context) =>
  claims.forEach(({ used }) => context.claimedPorts.delete(used))

const servingPortEnv = (claims) =>
  claims.length > 0 ? { PORT: String(claims[0].used) } : {}

const noFreePortReason = (claims) =>
  claims
    .filter(({ used }) => used === null)
    .map(({ planned }) => `No port from ${planned} upwards is free.`)
    .join(' ')

const runFitRung = async (rung, context) => {
  if (rung.refusal) return failed(rung, rung.refusal)
  const claims = await claimPorts(rung, context)
  const servedRung = { ...rung, portClaims: claims }
  try {
    const exhausted = noFreePortReason(claims)
    if (exhausted) return failed(servedRung, exhausted)
    return await runRung(servedRung, {
      ...context,
      env: { ...context.env, ...servingPortEnv(claims) }
    })
  } finally {
    releasePorts(claims, context)
  }
}

const runLocalRung = (rung, context) =>
  rung.phase === 'fit' ? runFitRung(rung, context) : runRung(rung, context)

const timed = async (rung, runOne) => {
  const startedAt = performance.now()
  const result = await runOne(rung)
  return { rung, result, startedAt, endedAt: performance.now() }
}

const runInOrder = async (rungs, runOne) => {
  const runs = []
  for (const rung of rungs) {
    runs.push(await timed(rung, runOne))
  }
  return runs
}

const runChain = async (chain, runOne) => {
  const runs = await runInOrder(
    chain.map(({ rung }) => rung),
    runOne
  )
  return runs.map((run, index) => ({
    ...run,
    position: chain[index].position
  }))
}

const runChainsAtMost = async (chains, runOne, limit) => {
  const queue = [...chains]
  const worker = async () => {
    const finished = []
    while (queue.length > 0) {
      finished.push(...(await runChain(queue.shift(), runOne)))
    }
    return finished
  }
  const workers = Array.from({ length: Math.min(limit, chains.length) }, worker)
  return (await Promise.all(workers)).flat()
}

const runEachRepoAtOnce = async (rungs, runOne, parallelRepos) => {
  const positioned = rungs.map((rung, position) => ({ rung, position }))
  const chains = Object.values(
    Object.groupBy(positioned, ({ rung }) => rung.repo)
  )
  const finished = await runChainsAtMost(
    chains,
    runOne,
    parallelRepos ?? chains.length
  )
  return finished.sort((left, right) => left.position - right.position)
}

const elapsedSince = (startedAt) => Math.round(performance.now() - startedAt)

const spanOf = (runs) =>
  runs.length === 0
    ? 0
    : Math.round(
        Math.max(...runs.map(({ endedAt }) => endedAt)) -
          Math.min(...runs.map(({ startedAt }) => startedAt))
      )

const logIn = (context, logName) => join(context.logsDir, logName)

const NO_E2E_STACK = {
  wasUp: null,
  startedForE2e: false,
  stoppedAfter: false,
  keptForHolder: false,
  servedFrom: null,
  upLog: null,
  downLog: null,
  downError: null,
  startError: null,
  held: null,
  refresh: null
}

const failAll = (rungs, reason) => rungs.map((rung) => failed(rung, reason))

const messageOf = (error) => error.message ?? String(error)

const takeLease = async (context, domains) => {
  try {
    return await acquireStack({
      workspaceRoot: context.workspaceRoot,
      holder: context.holder,
      mode: 'dev',
      leasePath: context.leasePath,
      logPath: logIn(context, 'gate-stack-up.log'),
      env: context.env,
      domains,
      narrow: context.narrowStack === true
    })
  } catch (error) {
    return {
      acquired: false,
      refused: false,
      up: null,
      reason: `Can't tell whether the workspace stack is free: ${messageOf(error)}`
    }
  }
}

const refusalForOtherCloneOwner = async (context) => {
  try {
    const owner = await foreignStackOwner({
      workspaceRoot: context.workspaceRoot,
      leasePath: context.leasePath,
      env: context.env
    })
    if (!owner) return null
    const lease = readLease(context.leasePath)
    return {
      acquired: false,
      refused: true,
      up: owner.source === 'containers',
      holder: lease?.holder ?? null,
      lease,
      reason: foreignStackRefusal(owner.workspace)
    }
  } catch (error) {
    return {
      acquired: false,
      refused: false,
      up: null,
      reason: `Can't tell whether the workspace stack is free: ${messageOf(error)}`
    }
  }
}

const refresh = async (context, lease) => {
  try {
    return await refreshLeasedStack({
      workspaceRoot: context.workspaceRoot,
      holder: context.holder,
      leasePath: context.leasePath,
      lease: lease.lease,
      logPaths: {
        rebuild: logIn(context, 'gate-stack-rebuild.log'),
        restart: logIn(context, 'gate-stack-restart.log'),
        restack: logIn(context, 'gate-stack-restack.log')
      },
      env: context.env
    })
  } catch (error) {
    return {
      ok: false,
      restacked: false,
      restackLog: null,
      rebuilt: [],
      restarted: [],
      left: [],
      rebuildLog: null,
      restartLog: null,
      reason: `Can't bring the workspace stack up to date with local source: ${messageOf(error)}`
    }
  }
}

const giveBack = async (context) => {
  try {
    return await releaseStack({
      workspaceRoot: context.workspaceRoot,
      holder: context.holder,
      leasePath: context.leasePath,
      logPath: logIn(context, 'gate-stack-down.log'),
      env: context.env
    })
  } catch (error) {
    return { released: false, log: null, reason: messageOf(error) }
  }
}

const refusedE2e = (rungs, lease) => ({
  results: failAll(rungs, lease.reason),
  stack: {
    ...NO_E2E_STACK,
    wasUp: lease.up,
    upLog: lease.log ?? null,
    startError: lease.up === false && !lease.refused ? lease.reason : null,
    held: lease.refused ? { holder: lease.holder, detail: lease.reason } : null
  }
})

const isExclusive = (rung) => rung.exclusive === true

const e2eRunOrder = (rungs, context) =>
  context.exclusiveFirst
    ? [
        ...rungs.filter(isExclusive),
        ...rungs.filter((rung) => !isExclusive(rung))
      ]
    : rungs

const inPlanOrder = (rungs, runs) => {
  const byRung = new Map(runs.map((run) => [run.rung, run]))
  return rungs.map((rung) => byRung.get(rung))
}

const FLAKY_COUNT = /^\s+\d+ flaky\s*$/m

const loggedFlaky = (log) => {
  try {
    return Boolean(log) && FLAKY_COUNT.test(readFileSync(log, 'utf8'))
  } catch {
    return false
  }
}

const withStackLogs = async (result, rung, context) => {
  if (result.ok && !loggedFlaky(result.log)) return result
  try {
    const stackLogs = await writeStackLogs({
      logsDir: context.logsDir,
      prefix: `gate-stack-after-${rung.repo}-${rung.name}`,
      env: context.env
    })
    return { ...result, stackLogs }
  } catch (error) {
    return { ...result, stackLogs: [], stackLogsError: messageOf(error) }
  }
}

const runE2eRungs = async (rungs, context) => {
  await context.localDone
  const runs = await runInOrder(e2eRunOrder(rungs, context), async (rung) =>
    withStackLogs(await runRung(rung, context), rung, context)
  )
  const ordered = inPlanOrder(rungs, runs)
  return { results: ordered.map(({ result }) => result), runs: ordered }
}

const runLeasedRungs = async (rungs, context, lease) => {
  if (!lease.reused) return runE2eRungs(rungs, context)
  const refreshed = await refresh(context, lease)
  if (!refreshed.ok) {
    return { refresh: refreshed, results: failAll(rungs, refreshed.reason) }
  }
  return { refresh: refreshed, ...(await runE2eRungs(rungs, context)) }
}

// A performance rung drives whole journeys through every service, so the
// specs the other rungs run say nothing about what it needs: it asks for
// every domain. Asking for none would read as asking for nothing, and a
// stack already up for fewer domains would be reused, leaving the services
// it measures down — the Service Bus emulator its forwarding thresholds
// count messages on among them.
const domainsForE2e = (e2eRungs) =>
  e2eRungs.some(isExclusive)
    ? [...DOMAIN_NAMES]
    : domainsOfSpecs(plannedSpecs(e2eRungs))

const runE2e = async (rungs, context) => {
  const blockers = rungs.map((rung) => rung.refusal ?? cannotRunBecause(rung))
  if (blockers.every(Boolean)) {
    return {
      results: rungs.map((rung, index) => failed(rung, blockers[index])),
      stack: NO_E2E_STACK
    }
  }
  if (context.stackAfterLocal) await context.localDone
  const ownerRefusal = await refusalForOtherCloneOwner(context)
  if (ownerRefusal) return refusedE2e(rungs, ownerRefusal)
  const lease = await takeLease(context, domainsForE2e(rungs))
  if (!lease.acquired) return refusedE2e(rungs, lease)
  const keptForHolder = lease.started && lease.heldBefore === true
  const stack = {
    ...NO_E2E_STACK,
    wasUp: lease.reused,
    startedForE2e: lease.started,
    keptForHolder,
    servedFrom: 'local-source',
    upLog: lease.log
  }
  let ran = { results: [] }
  let down = null
  try {
    ran = await runLeasedRungs(rungs, context, lease)
  } finally {
    if (lease.started && !keptForHolder) down = await giveBack(context)
  }
  return {
    results: ran.results,
    runs: ran.runs ?? [],
    stack: {
      ...stack,
      refresh: ran.refresh ?? null,
      stoppedAfter: down?.released === true,
      downLog: down?.log ?? null,
      downError: down && !down.released ? down.reason : null
    }
  }
}

const byPhase = (plan, phase) => plan.filter((rung) => rung.phase === phase)

const runE2eTimed = async (rungs, context) => {
  const startedAt = performance.now()
  const outcome = await runE2e(rungs, context)
  return { ...outcome, startedAt, endedAt: performance.now() }
}

const runSerially = async (plan, context) => {
  const runOne = (rung) => runLocalRung(rung, context)
  const unit = await runInOrder(byPhase(plan, 'unit'), runOne)
  const fit = await runInOrder(byPhase(plan, 'fit'), runOne)
  const localEndedAt = performance.now()
  const e2e = await runE2eTimed(byPhase(plan, 'e2e'), context)
  return { local: [...unit, ...fit], localEndedAt, e2e }
}

const runInLayers = async (plan, context) => {
  const layerOne = runEachRepoAtOnce(
    plan.filter((rung) => rung.phase !== 'e2e'),
    (rung) => runLocalRung(rung, context),
    context.parallelRepos
  ).then((local) => ({ local, localEndedAt: performance.now() }))
  const [{ local, localEndedAt }, e2e] = await Promise.all([
    layerOne,
    runE2eTimed(byPhase(plan, 'e2e'), {
      ...context,
      localDone: layerOne,
      exclusiveFirst: true
    })
  ])
  return { local, localEndedAt, e2e }
}

const e2eDurationMs = ({ localEndedAt, e2e }) =>
  Math.round(e2e.endedAt - Math.max(localEndedAt, e2e.startedAt))

const phaseDurationMs = (phase, ran) =>
  phase === 'e2e'
    ? e2eDurationMs(ran)
    : spanOf(ran.local.filter(({ result }) => result.phase === phase))

const phaseDurations = (plan, ran) =>
  Object.fromEntries(
    PHASES.filter((phase) => plan.some((rung) => rung.phase === phase)).map(
      (phase) => [phase, { durationMs: phaseDurationMs(phase, ran) }]
    )
  )

const exclusiveMs = (runs) =>
  runs
    .filter(({ rung }) => isExclusive(rung))
    .reduce((total, { startedAt, endedAt }) => total + endedAt - startedAt, 0)

const runsNpm = ({ run }) => run !== MVN_VERIFY && !TIM_RUNGS.includes(run)

const npmFolders = (plan) => [
  ...new Map(
    plan
      .filter((rung) => runsNpm(rung) && rung.path)
      .map(({ repo, path }) => [path, { repo, path }])
  ).values()
]

const installPlanDependencies = (plan, context) =>
  Promise.all(
    npmFolders(plan).map((folder) =>
      installStaleDependencies({
        ...folder,
        logsDir: context.logsDir,
        env: context.env
      })
    )
  )

const refusingWhereInstallFailed = (plan, dependencies) => {
  const failures = new Map(
    dependencies
      .filter(({ reason }) => reason)
      .map(({ path, reason }) => [path, reason])
  )
  return plan.map((rung) =>
    failures.has(rung.path) && runsNpm(rung) && !rung.refusal
      ? { ...rung, refusal: failures.get(rung.path) }
      : rung
  )
}

const layerDurations = (startedAt, ran) => {
  const performanceMs = exclusiveMs(ran.e2e.runs ?? [])
  const afterLocalMs = Math.max(0, ran.e2e.endedAt - ran.localEndedAt)
  return {
    local: { durationMs: Math.round(ran.localEndedAt - startedAt) },
    performance: { durationMs: Math.round(performanceMs) },
    e2e: { durationMs: Math.max(0, Math.round(afterLocalMs - performanceMs)) }
  }
}

const withChangedWorkspace = async (repos, workspaceRoot, gates) => {
  if (repos.some(({ workspace }) => workspace)) return repos
  const changes = await workspaceChanges(workspaceRoot, gates)
  if (changes.length === 0) return repos
  return [
    ...repos,
    {
      ...repoEntryOf(workspaceRoot, WORKSPACE_REPO_KEY, { path: '.' }),
      gatedForOwnChanges: true
    }
  ]
}

/**
 * Run a backlog's gate: the unit and FIT rungs (each FIT rung serving on the
 * first free port from its planned one, passed to it as PORT) and the e2e
 * rungs against the workspace stack.
 * By default it runs in three layers, each once the one before has
 * finished: each repo's unit and FIT rungs, in order, with other repos' at
 * the same time; then every exclusive e2e rung (a performance test) alone;
 * then the other e2e rungs one after another. The stack lease and the stack
 * itself get ready during the first layer. `serial`
 * runs one rung at a time instead: every unit rung, then every FIT rung,
 * then the e2e phase. Rungs come back in plan order either way. Every
 * rung's output goes to its own log; a rung that cannot run is a failure
 * with its reason, never left out. Before any rung, each npm folder whose
 * installed direct dependencies differ from its lockfile is reinstalled; a
 * failed install fails that folder's npm rungs. The e2e phase leaves the
 * stack lease as it found it: a stack it started for a holder that held no
 * lease is stopped and the lease cleared; a stack it started again for a
 * holder whose lease outlived the stack is left up, still leased to them.
 * With `e2e` 'ci' (or this machine's `e2e` setting, when no `e2e` is given)
 * the gate runs no e2e rung, takes no lease and runs no stack command: it
 * lists those rungs under `e2e.leftToCi`, and each pull request's E2E check
 * is their evidence. A gate whose only rungs are left to CI is green, and so
 * is a phase the repos have no rungs in, with no rungs.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.workarea
 * @param {'unit'|'fit'|'e2e'|'all'} [args.phase]
 * @param {string[]} [args.repoKeys] - Envelope repo keys to gate; every repo when absent or empty
 * @param {boolean} [args.serial] - Run one rung at a time, phase after phase
 * @param {string} [args.logsDir]
 * @param {string} [args.holder] - Who the gate takes the stack lease as, for its E2E phase
 * @param {string} [args.leasePath] - The stack lease file
 * @param {string} [args.machineConfigPath] - This machine's gate settings: worker counts, parallelRepos, stackAfterLocal and e2e
 * @param {'local'|'targeted'|'ci'} [args.e2e] - Where the e2e rungs run, over this machine's setting (default: local). `targeted` runs only the spec files each repo changed since `base`, and plans no rung for a repo that changed nothing
 * @param {string} [args.base] - The ref `targeted` diffs each repo against (default: origin/main)
 * @param {string[]} [args.coveredSpecs] - Specs `targeted` runs whether or not the repo changed them, each named `<repoKey>:<path>`
 * @param {boolean} [args.withWorkspaceChanges] - Gate the workspace repo's own rungs as well, when the envelope does not name it and it has changes of its own outside workareas/ and openspec/
 * @param {boolean} [args.narrowStack] - Start a stack up for more domains than this gate's specs run in again for those alone, so one row's needs do not stay up for the rows after it. Costs a stack restart, so only the gate that proves a row passes it
 * @param {object} [args.env] - Extra environment for every command the gate runs
 * @returns {Promise<{green: boolean, phase: string, serial: boolean, logs: string, durationMs: number, phases: object, layers: object, rungs: object[], dependencies: object[], stack: object, e2e: {where: string, leftToCi: object[], evidence: string|null}}>}
 */
export const runGate = async ({
  workspaceRoot,
  workarea,
  phase = 'all',
  repoKeys,
  serial = false,
  e2e,
  base = DEFAULT_CHANGE_BASE,
  coveredSpecs = [],
  narrowStack = false,
  withWorkspaceChanges = false,
  logsDir,
  holder = defaultGateHolder(workarea),
  leasePath = defaultLeasePath(),
  machineConfigPath = defaultMachineConfigPath(workspaceRoot),
  env
}) => {
  const startedAt = performance.now()
  const gates = loadGates(workspaceRoot)
  const namedRepos = reposNamedBy(
    readEnvelopeRepos(workspaceRoot, workarea),
    repoKeys
  )
  const repos = withWorkspaceChanges
    ? await withChangedWorkspace(namedRepos, workspaceRoot, gates)
    : namedRepos
  const machine = readMachineConfig(machineConfigPath)
  const e2eWhere = e2e ?? machine?.e2e
  const e2eScope =
    e2eWhere === 'targeted'
      ? await narrowedScope(repos, base, coveredSpecs)
      : undefined
  const wholePlan = withMachineWorkers(
    planRungs({ gates, repos, phase, workspaceRoot, e2eScope }),
    machine
  )
  const e2eInCi = e2eWhere === 'ci'
  // A performance rung measures whole journeys through every service, so no
  // spec scopes it and nothing narrows it: running it here would start the
  // whole stack for a change its own pull request already proves against one.
  const performanceLeftToCi =
    e2eWhere === 'targeted' ? byPhase(wholePlan, 'e2e').filter(isExclusive) : []
  const planned = e2eInCi
    ? wholePlan.filter((rung) => rung.phase !== 'e2e')
    : wholePlan.filter((rung) => !performanceLeftToCi.includes(rung))
  const e2eReport = e2eInCi
    ? e2eLeftToCi(byPhase(wholePlan, 'e2e'))
    : e2eWhere === 'targeted'
      ? targetedE2e(byPhase(planned, 'e2e'), performanceLeftToCi)
      : LOCAL_E2E
  const logs = logsDir ?? defaultLogsDir(workspaceRoot, workarea)
  const context = {
    workspaceRoot,
    logsDir: logs,
    holder,
    leasePath,
    env,
    parallelRepos: machine?.parallelRepos ?? gates.parallelRepos,
    stackAfterLocal:
      (machine?.stackAfterLocal ?? gates.stackAfterLocal) === true,
    narrowStack,
    claimedPorts: new Map()
  }

  const dependencies = await installPlanDependencies(planned, context)
  const plan = refusingWhereInstallFailed(planned, dependencies)
  const ran = await (serial ? runSerially : runInLayers)(plan, context)
  const { stack } = ran.e2e

  const rungs = [...ran.local.map(({ result }) => result), ...ran.e2e.results]
  const stackClean =
    stack.wasUp !== false || stack.stoppedAfter || stack.keptForHolder
  return {
    green: rungs.every(({ ok }) => ok) && stackClean,
    phase,
    serial,
    logs,
    durationMs: elapsedSince(startedAt),
    phases: phaseDurations(plan, ran),
    layers: layerDurations(startedAt, ran),
    rungs,
    machine: machineSummary(machine),
    dependencies: dependencies.filter(({ stale }) => stale),
    stack,
    e2e: e2eReport
  }
}
