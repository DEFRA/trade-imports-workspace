import { z } from 'zod'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { OK, ERROR } from '../../constants/exitCodes.js'
import { jsonEnvelope, exitCodeFor, errorPayloadFor } from '../envelope.js'
import { parseOptions } from '../backlog/shared.js'
import { runBuildBranch } from '../../build/branch.js'
import { startDetached } from '../../build/detach.js'
import { join, resolve } from 'node:path'
import { runGate, GATE_PHASES, defaultLogsDir } from '../../build/gate.js'
import { E2E_LOCATIONS } from '../../build/machine-config.js'
import { keepSystemAwakeWhile } from '../../exec/keep-awake.js'
import {
  clearDetachedResult,
  recordDetachedProcess,
  waitForDetachedResult,
  writeDetachedResult
} from '../../build/detached-result.js'
import { registerRuns } from './runs.js'
import { registerStart } from './start.js'
import { registerProbe } from './probe.js'
import { registerDuplication } from './duplication.js'
import { registerCoverage } from './coverage.js'
import { registerMeasure } from './measure.js'
import { registerStackPlan } from './stack-plan.js'
import { registerWorkers } from './workers.js'
import { registerRigour } from './rigour.js'
import { registerTune } from './tune.js'
import { registerPushWorkflows } from './push-workflows.js'
import { registerRunJobs } from './run-jobs.js'
import { registerAwake } from './awake.js'
import { registerWorkspaceChanges } from './workspace-changes.js'
import { registerPreservedStash } from './preserved-stash.js'

const SCHEMA_VERSION = 1

const emit = (text) => process.stdout.write(`${text}\n`)
const emitError = (text) => process.stderr.write(`${text}\n`)

const workareaSchema = z
  .string()
  .trim()
  .min(1, 'Name a workarea, such as shared/my-programme.')

const BRANCH_NAME =
  /^(?!-)(?!.*\.\.)(?!.*\/\/)(?!.*@\{)(?!.*\.lock(\/|$))[A-Za-z0-9._/-]+(?<![./])$/

const branchOptionsSchema = z
  .object({
    workarea: workareaSchema,
    branch: z
      .string()
      .trim()
      .regex(
        BRANCH_NAME,
        'The branch name is not valid. Use letters, digits and ".", "_", "-" or "/", such as feat/EUDPA-123-origin.'
      )
      .optional(),
    open: z.boolean()
  })
  .refine(({ branch, open }) => branch !== undefined || open, {
    message: 'Name a branch, or use --open to take it from the backlog.',
    path: ['branch']
  })

const gateOptionsSchema = z.object({
  workarea: workareaSchema,
  phase: z.enum(GATE_PHASES, {
    message: `--phase must be one of: ${GATE_PHASES.join(', ')}.`
  }),
  logs: z.string().trim().min(1).optional(),
  result: z.string().trim().min(1).optional(),
  repo: z.array(z.string().trim().min(1)).optional(),
  holder: z
    .string()
    .trim()
    .regex(
      /^[^\n\r"'`$]+$/,
      'The holder must be one line with no quotes, backticks or $.'
    )
    .optional(),
  e2e: z
    .enum(E2E_LOCATIONS, {
      message: `--e2e must be one of: ${E2E_LOCATIONS.join(', ')}.`
    })
    .optional(),
  base: z.string().trim().min(1).optional(),
  coveredSpec: z.array(z.string().trim().min(1)).optional(),
  narrowStack: z.boolean(),
  withWorkspaceChanges: z.boolean(),
  serial: z.boolean()
})

const defaultResultPath = (logsDir, phase) =>
  join(logsDir, `gate-result-${phase}.json`)

const DEFAULT_WAIT_SECONDS = 540
const MAX_WAIT_SECONDS = 590

const gateWaitOptionsSchema = z.object({
  result: z.string().trim().min(1, 'Name the result file the gate writes.'),
  seconds: z.coerce
    .number({ message: '--seconds must be a number.' })
    .positive('--seconds must be more than 0.')
    .max(MAX_WAIT_SECONDS, `--seconds must be ${MAX_WAIT_SECONDS} or fewer.`)
})

const shortSha = (sha) => sha?.slice(0, 12) ?? 'no commits'

const describeBranchMove = ({
  repo,
  branch,
  head,
  created,
  switched,
  createdFrom,
  ok,
  error
}) => {
  if (!ok) return `  ${repo}  FAILED — ${error}`
  if (created) {
    return `  ${repo}  cut ${branch} from ${createdFrom} at ${shortSha(head)}`
  }
  if (switched) {
    return `  ${repo}  switched to ${branch} at ${shortSha(head)}`
  }
  return `  ${repo}  already on ${branch} at ${shortSha(head)}`
}

const describeOrigin = ({ onOrigin, pushNeeded, originError }) => {
  if (onOrigin === null) return `    origin could not be read: ${originError}`
  if (!onOrigin) return '    not on origin yet, needs a push'
  return pushNeeded
    ? '    on origin at a different head, needs a push'
    : '    on origin at the same head, no push needed'
}

const describeOpened = (repo) =>
  repo.openingCommit === undefined
    ? []
    : [
        repo.openingCommit
          ? `    opening commit ${shortSha(repo.openingCommit)}`
          : '    no opening commit needed',
        describeOrigin(repo)
      ]

const describeBranchRepo = (repo) =>
  [describeBranchMove(repo), ...describeOpened(repo)].join('\n')

/**
 * The plain-text report of `tim build branch`.
 *
 * @param {{branch: string, repos: object[]}} outcome
 * @returns {string}
 */
export const renderBranchText = ({ branch, repos }) =>
  [`Every repo on ${branch}:`, ...repos.map(describeBranchRepo)].join('\n')

const workersNote = (workers) =>
  workers === null || workers === undefined ? '' : `, ${workers} workers`

const describeRung = ({
  repo,
  name,
  phase,
  ok,
  durationMs,
  reason,
  workers
}) =>
  ok
    ? `  pass  ${phase}  ${repo} ${name} (${Math.round(durationMs / 1000)}s${workersNote(workers)})`
    : `  FAIL  ${phase}  ${repo} ${name}${workers ? ` (${workers} workers)` : ''} — ${reason}`

const isMovedPort = ({ planned, used }) => used !== null && used !== planned

const describeMovedPort = ({ planned, used, heldBy }) =>
  `        served on port ${used}, because ${heldBy} holds ${planned}`

const describeRungAndPorts = (rung) => [
  describeRung(rung),
  ...(rung.ports ?? []).filter(isMovedPort).map(describeMovedPort)
]

const rungLabel = ({ repo, name }) => `${repo} ${name}`

const describeE2eLeftToCi = ({
  where,
  leftToCi = [],
  evidence = null
} = {}) => {
  if (leftToCi.length > 0) {
    return [
      `Left to CI, not run here: ${leftToCi.map(rungLabel).join(', ')}. The evidence is ${evidence}`
    ]
  }
  // A narrowed run that selected no spec runs no E2E rung at all, and a gate
  // that says only "passed" reads exactly like one that ran the suite.
  return where === 'targeted' ? [evidence] : []
}

const describeMachine = (machine) =>
  machine ? [`Ran with this machine’s settings from ${machine.config}.`] : []

const describeInstall = ({ repo, stale, installed, reason }) =>
  installed
    ? `Reinstalled ${repo}’s dependencies from its lockfile: ${stale}.`
    : `Could not reinstall ${repo}’s dependencies (${stale}): ${reason}`

const describeDependencies = (dependencies) => dependencies.map(describeInstall)

const seconds = (durationMs) => `${Math.round(durationMs / 1000)}s`

const listOrNone = (services) =>
  services.length > 0 ? services.join(', ') : 'none'

const STACK_FILES_UNKNOWN =
  ' The workspace is not a git checkout, so the gate cannot tell whether its stack files (docker/stack, tim/src/stack) changed, and did not start the whole stack again.'

const describeServices = (refresh) =>
  refresh.restacked
    ? ` The workspace’s stack files had changed, so the gate started the whole stack again with them. Read ${refresh.restackLog}.`
    : ` Rebuilt: ${listOrNone(refresh.rebuilt)}. Restarted: ${listOrNone(refresh.restarted)}. Left as they were: ${listOrNone(refresh.left)}.`

const describeRefresh = (refresh) => {
  if (!refresh) return ''
  const unknown = refresh.stackFilesKnown === false ? STACK_FILES_UNKNOWN : ''
  return `${describeServices(refresh)}${unknown}`
}

const describeStack = ({
  wasUp,
  startedForE2e,
  stoppedAfter,
  keptForHolder = false,
  downError,
  startError = null,
  held,
  refresh = null
}) => {
  if (held) {
    return `The workspace stack was not the gate’s to use: ${held.detail}`
  }
  if (startError) {
    return `The gate could not start the workspace stack, so no E2E rung ran: ${startError}`
  }
  if (wasUp === null) return 'The gate did not use the workspace stack.'
  if (!startedForE2e) {
    return `The workspace stack was already up under this holder’s lease. The gate brought each service up to date with local source and left the stack up.${describeRefresh(refresh)}`
  }
  if (keptForHolder) {
    return 'The workspace stack was down under this holder’s lease. The gate started it again from local source and left it up, still leased to this holder.'
  }
  return stoppedAfter
    ? 'The gate started the workspace stack from local source and stopped it afterwards.'
    : `The gate started the workspace stack and could not stop it: ${downError}`
}

const describeTiming = ({ durationMs, phases, serial }) => {
  const perPhase = Object.entries(phases)
    .map(([phase, { durationMs: phaseMs }]) => `${phase} ${seconds(phaseMs)}`)
    .join(', ')
  const how = serial
    ? 'one rung at a time'
    : 'unit and FIT first, repos at the same time, then performance, then E2E'
  return `Took ${seconds(durationMs)}${perPhase ? ` (${perPhase})` : ''}, ${how}.`
}

/**
 * The plain-text report of `tim build gate`.
 *
 * @param {{green: boolean, logs: string, rungs: object[], stack: object}} outcome
 * @returns {string}
 */
export const renderGateText = ({
  green,
  logs,
  rungs,
  stack,
  durationMs,
  phases = {},
  serial = false,
  machine = null,
  dependencies = [],
  e2e
}) => {
  const failures = rungs.filter(({ ok }) => !ok).length
  return [
    green
      ? `Gate passed: ${rungs.length} rungs.`
      : `Gate failed: ${failures} of ${rungs.length} rungs failed.`,
    ...rungs.flatMap(describeRungAndPorts),
    ...describeE2eLeftToCi(e2e),
    ...describeDependencies(dependencies),
    ...describeMachine(machine),
    describeStack(stack),
    ...(durationMs === undefined
      ? []
      : [describeTiming({ durationMs, phases, serial })]),
    `Logs are in ${logs}.`
  ].join('\n')
}

const gateFailureMessage = ({ rungs, stack }) => {
  const failedRungs = rungs
    .filter(({ ok }) => !ok)
    .map(({ repo, name }) => `${repo} ${name}`)
  const stackProblem = [
    ...(stack.held ? [`stack held: ${stack.held.detail}`] : []),
    ...(stack.startError ? [`stack: ${stack.startError}`] : []),
    ...(stack.downError ? [`stack: ${stack.downError}`] : [])
  ]
  return `The gate failed: ${[...failedRungs, ...stackProblem].join(', ')}.`
}

const gateEnvelope = (outcome, timVersion) => ({
  ok: outcome.green,
  schema_version: SCHEMA_VERSION,
  tim_version: timVersion,
  result: outcome,
  errors: outcome.green
    ? []
    : [{ code: 'GATE_FAILED', message: gateFailureMessage(outcome) }],
  metadata: { ranAt: new Date().toISOString() }
})

const branchEnvelope = (outcome, ok, timVersion) => ({
  ...jsonEnvelope({ ok: true, result: outcome, timVersion }),
  ok,
  errors: outcome.repos
    .filter((repo) => !repo.ok)
    .map(({ repo, error, errorCode = 'CHECKOUT_FAILED' }) => ({
      code: errorCode,
      message: `${repo}: ${error}`
    }))
})

const reportError = (error, json, timVersion) => {
  if (json) {
    emit(
      JSON.stringify(
        jsonEnvelope({ ok: false, error: errorPayloadFor(error), timVersion })
      )
    )
  } else {
    emitError(error.message ?? String(error))
  }
  process.exit(exitCodeFor(error))
}

const registerBranch = (build, timVersion) =>
  build
    .command('branch')
    .argument(
      '<workarea>',
      'The workarea under workareas/, such as shared/my-programme'
    )
    .argument(
      '[branch]',
      'The branch every repo in the backlog should be on. Required unless --open takes it from the backlog'
    )
    .option(
      '--open',
      'Open the branch for a ticket: take the branch from the backlog when none is given, include the workspace repo, and give each repo with no commits of its own on the branch one empty opening commit. Reports for each repo whether origin has the branch, and never pushes or calls GitHub'
    )
    .description(
      'Put every repo the backlog builds on one branch. Checks it out where it exists, otherwise cuts it with --no-track from the repo\'s default branch. Refuses before changing anything if a repo has uncommitted work, except the workspace repo itself (path "." in the backlog\'s repos), whose uncommitted files travel with it. With --open it also adds the workspace repo and an opening commit where a repo has none of its own.'
    )
    .addHelpText(
      'after',
      '\nExamples:\n  tim build branch shared/my-programme feat/EUDPA-123-origin --json\n  tim build branch shared/my-programme --open --json'
    )
    .action(async function branchAction(workarea, branch, options) {
      const globalOpts = this.optsWithGlobals()
      try {
        const parsed = parseOptions(branchOptionsSchema, {
          workarea,
          branch,
          open: options.open ?? false
        })
        const workspaceRoot = resolveWorkspaceRoot({
          explicit: globalOpts.workspace
        })
        const outcome = await runBuildBranch({ workspaceRoot, ...parsed })
        const ok = outcome.repos.every((repo) => repo.ok)
        emit(
          globalOpts.json
            ? JSON.stringify(branchEnvelope(outcome, ok, timVersion))
            : renderBranchText(outcome)
        )
        process.exit(ok ? OK : ERROR)
      } catch (error) {
        reportError(error, globalOpts.json, timVersion)
      }
    })

const detachedEnvelope = (resultPath, pid, timVersion) =>
  jsonEnvelope({
    ok: true,
    result: { detached: true, pid, result: resultPath },
    timVersion
  })

const registerGate = (build, timVersion) =>
  build
    .command('gate')
    .argument(
      '<workarea>',
      'The workarea under workareas/, such as shared/my-programme'
    )
    .option('--phase <phase>', 'unit, fit, e2e or all', 'all')
    .option(
      '--repo <key>',
      'Gate only this repo of the backlog envelope, by its key. Repeat for more than one. Use it where a stage proves its own work and the row changes nothing in the other repos; the baseline and the ladder leave it out, so they still prove the whole tree (default: every repo)',
      (key, keys = []) => [...keys, key]
    )
    .option(
      '--logs <dir>',
      'Where each rung writes its log (default: logs/ beside the backlog)'
    )
    .option(
      '--holder <text>',
      'Who the gate takes the workspace stack lease as for its E2E phase: a build run passes its run id, so the gate reuses the run’s stack (default: this gate run)'
    )
    .option(
      '--result <file>',
      'Where the gate writes its JSON result when it finishes, passed or not, for `tim build gate-wait` to pick up (default: gate-result-<phase>.json in the logs folder). The gate removes any earlier result there first'
    )
    .option(
      '--serial',
      'Run one rung at a time: every unit rung, then every FIT rung, then E2E (to compare against the default)',
      false
    )
    .option(
      '--e2e <where>',
      'Where the E2E rungs run: local, the whole suite against the workspace stack; targeted, only the spec files the branch has changed since --base, with the whole suite left to the pull request; or ci, every E2E rung left to each pull request’s E2E Tests check, with no lease taken and no stack started (default: this machine’s e2e setting, else local)'
    )
    .option(
      '--base <ref>',
      'The ref --e2e targeted diffs the branch against to find the spec files it has changed. Imports are never followed, so a changed page object selects no spec of its own (default: origin/main)'
    )
    .option(
      '--covered-spec <repoKey:path>',
      'A spec --e2e targeted runs whether or not the branch changed it, such as one the Behaviour Spec links to a scenario this change touches, named repo-first as `tests:tests/animals/e2e/features/amend.spec.ts`. Repeat for more than one. The build loop passes none: this is for a gate you run by hand',
      (path, paths = []) => [...paths, path]
    )
    .option(
      '--narrow-stack',
      'Start a stack up for more test domains than this gate’s specs run in again for those alone, so one row’s needs do not stay up for every row after it. It costs a stack restart, so only the gate that proves a row passes it, and a gate whose specs name no domain narrows nothing'
    )
    .option(
      '--with-workspace-changes',
      'Gate the workspace repo’s own rungs (tim’s) as well, under the key `workspace`, when the backlog envelope does not name it and the workspace has changes of its own: a tracked change outside workareas/ and openspec/, or an untracked file in a folder its rungs run in. A branch-lifecycle build passes it, since its envelope never names the workspace'
    )
    .option(
      '--detach',
      'Start the gate in its own background process and return at once, printing its process id. The gate keeps running when the shell that started it ends. Wait for it with `tim build gate-wait`; its own output goes to the result file plus `.out`'
    )
    .description(
      "Run the backlog's rungs from gates.json: unit and FIT rungs, and E2E against the workspace stack built from local source, under a lease (see tim docker lease). It runs in three layers, each once the one before has finished (passed or not): every unit and FIT rung, each repo's in order while other repos run at the same time, at most gates.json's parallelRepos at once; then every exclusive E2E rung (a performance test) on its own; then the other E2E rungs one after another. The stack gets ready during the first layer. --serial runs one rung at a time instead. A stack this holder already leases is not rebuilt: only the services whose files changed are rebuilt or restarted, unless the workspace’s own stack files (docker/stack, tim/src/stack) changed, when the whole stack starts again. By default it runs every repo in the backlog envelope, whether the work being proved changed that repo or not; --repo narrows it to the repos named. A rung with a cwd runs in that folder of its repo. A stack leased to anyone else, or up with no lease, is refused and left alone, and the result's stack.held names who has it. Every rung writes to its own log. Before any rung, a repo whose installed direct dependencies differ from its package-lock.json gets `npm ci`, and then, when it uses Playwright, the browsers that version needs; each writes its own log, and a repo whose install fails has its npm rungs fail with the reason. This machine's own settings, when it has them, come from TIM_MACHINE_CONFIG or the workspace's gitignored config/machine.json (written by `tim build tune --write`): a worker count for each FIT and E2E rung it names (passed as --workers after the rung's scope), parallelRepos and stackAfterLocal in place of gates.json's, and e2e: \"ci\" on a clone with no stack. With --e2e ci, or that setting, the gate runs no E2E rung, takes no lease and starts no stack: it lists those rungs in the result's e2e.leftToCi, and each pull request's E2E Tests check (e2e-tests.yml, scoped by config/e2e-tests-pr-scope.json, so it may run less) is their evidence. A machine without the file runs as gates.json and each script say. See .claude/skills/requirements-pipeline/references/machine-tuning.md. On a Mac the gate stops the machine sleeping until it ends (caffeinate -s -i): a Mac left to sleep keeps waking for a few seconds and sleeping again, which freezes the stack and its tests. Exits 1 unless every rung passed."
    )
    .addHelpText(
      'after',
      '\nExamples:\n  tim build gate shared/my-programme --phase unit --json\n  tim build gate shared/my-programme --phase e2e --holder "ibl-20261001T150000Z" --json\n  tim build gate shared/my-programme --serial --json\n  tim build gate shared/my-programme --phase unit --repo frontend --repo tests --json\n  tim build gate shared/my-programme --phase unit --repo frontend --with-workspace-changes --json\n  tim build gate shared/my-programme --e2e ci --json\n  tim build gate shared/my-programme --logs /tmp/gate-logs\n  tim build gate shared/my-programme --json --result /tmp/gate-logs/gate-result.json\n  tim build gate shared/my-programme --json --result /tmp/gate-logs/gate-result.json --detach'
    )
    .action(async function gateAction(workarea, opts) {
      const globalOpts = this.optsWithGlobals()
      let resultPath = null
      try {
        const parsed = parseOptions(gateOptionsSchema, {
          workarea,
          phase: opts.phase,
          logs: opts.logs,
          result: opts.result,
          repo: opts.repo?.length ? opts.repo : undefined,
          holder: opts.holder,
          e2e: opts.e2e,
          base: opts.base,
          coveredSpec: opts.coveredSpec?.length ? opts.coveredSpec : undefined,
          narrowStack: opts.narrowStack === true,
          withWorkspaceChanges: opts.withWorkspaceChanges === true,
          serial: opts.serial === true
        })
        const workspaceRoot = resolveWorkspaceRoot({
          explicit: globalOpts.workspace
        })
        const logsDir = parsed.logs
          ? resolve(parsed.logs)
          : defaultLogsDir(workspaceRoot, parsed.workarea)
        resultPath = parsed.result
          ? resolve(parsed.result)
          : defaultResultPath(logsDir, parsed.phase)
        clearDetachedResult(resultPath)
        if (opts.detach) {
          const pid = startDetached({ resultPath })
          emit(
            globalOpts.json
              ? JSON.stringify(detachedEnvelope(resultPath, pid, timVersion))
              : `The gate is running in the background as process ${pid}. Wait for it with: tim build gate-wait ${resultPath}`
          )
          process.exit(OK)
        }
        recordDetachedProcess(resultPath, process.pid)
        keepSystemAwakeWhile({ pid: process.pid })
        const outcome = await runGate({
          workspaceRoot,
          workarea: parsed.workarea,
          phase: parsed.phase,
          repoKeys: parsed.repo,
          serial: parsed.serial,
          logsDir,
          ...(parsed.e2e ? { e2e: parsed.e2e } : {}),
          ...(parsed.base ? { base: parsed.base } : {}),
          ...(parsed.coveredSpec ? { coveredSpecs: parsed.coveredSpec } : {}),
          narrowStack: parsed.narrowStack === true,
          withWorkspaceChanges: parsed.withWorkspaceChanges,
          ...(parsed.holder ? { holder: parsed.holder } : {})
        })
        const envelope = gateEnvelope(outcome, timVersion)
        if (resultPath) writeDetachedResult(resultPath, envelope)
        emit(
          globalOpts.json ? JSON.stringify(envelope) : renderGateText(outcome)
        )
        process.exit(outcome.green ? OK : ERROR)
      } catch (error) {
        if (resultPath) {
          writeDetachedResult(
            resultPath,
            jsonEnvelope({
              ok: false,
              error: errorPayloadFor(error),
              timVersion
            })
          )
        }
        reportError(error, globalOpts.json, timVersion)
      }
    })

const stillRunningEnvelope = (resultPath, seconds, timVersion) =>
  jsonEnvelope({
    ok: false,
    error: {
      code: 'STILL_RUNNING',
      message: `Nothing has written ${resultPath} after ${seconds} seconds, so the run is still going. Run the same wait again.`
    },
    timVersion
  })

const diedEnvelope = (resultPath, timVersion) =>
  jsonEnvelope({
    ok: false,
    error: {
      code: 'DIED_WITHOUT_RESULT',
      message: `The run stopped without writing ${resultPath}, so it did not finish. Its logs show how far it got, and ${resultPath}.out holds its own output when it was started with --detach.`
    },
    timVersion
  })

const waitEnvelope = (wait, { resultPath, seconds, timVersion }) => {
  if (wait.state === 'finished') return wait.envelope
  if (wait.state === 'died') return diedEnvelope(resultPath, timVersion)
  return stillRunningEnvelope(resultPath, seconds, timVersion)
}

const renderWaitText = (printed) =>
  printed.result
    ? renderGateText(printed.result)
    : printed.errors.map(({ message }) => message).join('\n')

const registerGateWait = (build, timVersion) =>
  build
    .command('gate-wait')
    .argument(
      '<result>',
      'The result file a `tim build gate --result` run writes'
    )
    .option(
      '--seconds <n>',
      `How long to wait before giving up for now, at most ${MAX_WAIT_SECONDS}`,
      String(DEFAULT_WAIT_SECONDS)
    )
    .description(
      "Wait for a gate started with --result to finish, then print its result and exit as the gate did: 0 when every rung passed, 1 otherwise. A gate or acquire still running when the wait ends prints a STILL_RUNNING error and exits 1: run the same wait again. One whose process has stopped without writing a result prints a DIED_WITHOUT_RESULT error and exits 1 at once: it did not finish, so run it again. Each wait ends inside the Bash tool's 600-second limit, so you can wait on a longer gate in slices. It waits the same way on `tim docker lease acquire --result <file> --detach`, and prints the acquire's own result."
    )
    .addHelpText(
      'after',
      '\nExample:\n  tim build gate-wait /tmp/gate-logs/gate-result.json --json'
    )
    .action(async function gateWaitAction(result, opts) {
      const globalOpts = this.optsWithGlobals()
      try {
        const parsed = parseOptions(gateWaitOptionsSchema, {
          result,
          seconds: opts.seconds
        })
        const resultPath = resolve(parsed.result)
        const wait = await waitForDetachedResult({
          resultPath,
          seconds: parsed.seconds
        })
        const printed = waitEnvelope(wait, {
          resultPath,
          seconds: parsed.seconds,
          timVersion
        })
        emit(
          globalOpts.json ? JSON.stringify(printed) : renderWaitText(printed)
        )
        process.exit(printed.ok ? OK : ERROR)
      } catch (error) {
        reportError(error, globalOpts.json, timVersion)
      }
    })

export const register = (program, { timVersion }) => {
  const build = program
    .command('build')
    .description(
      "The build loop's deterministic steps: start an increment (ticket and branch), put the backlog's repos on one branch, run its gate, archive and report its runs, probe whether a test witnesses a line, find test code a branch copies, measure what a command does to the machine, tune this machine's worker counts and print them, propose a rigour preset per increment, and say which workflows a pushed commit starts"
    )
  registerStart(build, timVersion)
  registerBranch(build, timVersion)
  registerGate(build, timVersion)
  registerGateWait(build, timVersion)
  registerRuns(build, timVersion)
  registerProbe(build, timVersion)
  registerDuplication(build, timVersion)
  registerCoverage(build, timVersion)
  registerMeasure(build, timVersion)
  registerWorkers(build, timVersion)
  registerStackPlan(build, timVersion)
  registerRigour(build, timVersion)
  registerTune(build, timVersion)
  registerPushWorkflows(build, timVersion)
  registerRunJobs(build, timVersion)
  registerAwake(build, timVersion)
  registerWorkspaceChanges(build, timVersion)
  registerPreservedStash(build, timVersion)
}
