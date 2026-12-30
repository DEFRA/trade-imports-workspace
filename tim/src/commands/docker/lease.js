import { join, resolve } from 'node:path'
import { z } from 'zod'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { OK, ERROR } from '../../constants/exitCodes.js'
import { jsonEnvelope, exitCodeFor, errorPayloadFor } from '../envelope.js'
import { parseOptions } from '../backlog/shared.js'
import {
  acquireStack,
  releaseStack,
  stackStatus,
  describeLease,
  defaultLeasePath,
  LEASE_MODES,
  STUB_PROFILES,
  perfStubProfile
} from '../../exec/stack-lease.js'
import { stackOwners } from '../../exec/stack.js'
import { DOMAIN_NAMES } from '../../stack/definition.js'
import { stackPlanForWorkarea } from '../build/stack-plan.js'
import { TimError } from '../../errors.js'
import { startDetached } from '../../build/detach.js'
import {
  clearDetachedResult,
  recordDetachedProcess,
  writeDetachedResult
} from '../../build/detached-result.js'
import { keepSystemAwakeWhile } from '../../exec/keep-awake.js'

const emit = (text) => process.stdout.write(`${text}\n`)
const emitError = (text) => process.stderr.write(`${text}\n`)

const holderSchema = z
  .string({
    message:
      'Name the holder with --holder, such as the build run’s id, "ibl-20261001T090000Z".'
  })
  .trim()
  .min(
    1,
    'Name the holder with --holder, such as the build run’s id, "ibl-20261001T090000Z".'
  )
  .regex(
    /^[^\n\r"'`$]+$/,
    'The holder must be one line with no quotes, backticks or $.'
  )

const acquireSchema = z.object({
  holder: holderSchema,
  mode: z.enum(LEASE_MODES, {
    message: `--mode must be one of: ${LEASE_MODES.join(', ')}.`
  }),
  logs: z.string().trim().min(1).optional(),
  force: z.boolean().optional(),
  domain: z
    .array(
      z.enum(DOMAIN_NAMES, {
        message: `--domain must be one of: ${DOMAIN_NAMES.join(', ')}.`
      })
    )
    .optional(),
  forWorkarea: z.string().trim().min(1).optional(),
  e2e: z.enum(['local', 'targeted', 'ci']).optional(),
  nextRow: z.boolean().optional(),
  result: z.string().trim().min(1).optional(),
  detach: z.boolean().optional()
})

const detachNeedsResult = (parsed) => {
  if (parsed.detach && !parsed.result) {
    throw new TimError(
      'USAGE',
      'Name the file the acquire writes its result to with --result, so you can wait for it with tim build gate-wait.'
    )
  }
  return parsed
}

const releaseSchema = z.object({
  holder: holderSchema,
  logs: z.string().trim().min(1).optional(),
  force: z.boolean().optional()
})

const perfHolderFor = (workspaceRoot) => `perf ${workspaceRoot}`

const stubProfileSchema = z.enum(STUB_PROFILES)

const requireValidStubProfile = (env = process.env) => {
  const profile = perfStubProfile(env)
  if (!stubProfileSchema.safeParse(profile).success) {
    throw new TimError(
      'USAGE',
      `STUB_PROFILE must be ${STUB_PROFILES.join(' or ')}, not "${profile}".`
    )
  }
}

const logsDirFor = (logs, workspaceRoot) =>
  logs ? resolve(logs) : join(workspaceRoot, 'workareas', 'stack-logs')

const envelopeOf = ({ ok, result, code, message, timVersion }) =>
  ok
    ? jsonEnvelope({ ok: true, result, timVersion })
    : {
        ...jsonEnvelope({ ok: true, result, timVersion }),
        ok: false,
        errors: [{ code, message }]
      }

const acquireText = (outcome) => {
  if (!outcome.acquired) return outcome.reason
  const { holder, mode, stubProfile } = outcome.lease
  if (outcome.reused) {
    return `The workspace stack is already leased to "${holder}". Reused it as it is.`
  }
  const startedIn = stubProfile
    ? `${mode} mode, with both stubs on the ${stubProfile} latency profile,`
    : `${mode} mode`
  return `Started the workspace stack in ${startedIn} and leased it to "${holder}". Release it with tim docker lease release --holder "${holder}".`
}

const acquireFailureCode = (outcome) =>
  outcome.refused ? 'STACK_HELD' : 'STACK_START_FAILED'

const releaseText = (outcome) => {
  if (!outcome.released) return outcome.reason
  return outcome.stoppedStack
    ? `Took the workspace stack down and cleared the lease "${outcome.holder}" held.`
    : `The workspace stack was already down. Cleared the lease "${outcome.holder}" held.`
}

// Releasing with no lease is not a failure: there is nothing to give back,
// and the stack is left alone either way.
const releaseFailureCode = (outcome) => {
  if (outcome.foreign) return 'FOREIGN_STACK'
  if (outcome.released || (!outcome.refused && !outcome.lease)) return null
  return outcome.refused ? 'NOT_HOLDER' : 'STACK_STOP_FAILED'
}

const startedFrom = (workspace) =>
  workspace ? `, started from ${workspace}` : ''

const statusText = ({ up, containers, lease, workspace }) => {
  const stack = up
    ? `The workspace stack is up (${containers.length} ${containers.length === 1 ? 'container' : 'containers'}${startedFrom(workspace)}).`
    : 'The workspace stack is down.'
  if (lease) return `${stack} It is leased to ${describeLease(lease)}.`
  return up
    ? `${stack} Nobody holds a lease on it, so somebody started it by hand.`
    : `${stack} Nobody holds a lease on it.`
}

const report = ({ json, ok, result, code, text, timVersion, resultPath }) => {
  const envelope = envelopeOf({ ok, result, code, message: text, timVersion })
  if (resultPath) writeDetachedResult(resultPath, envelope)
  emit(json ? JSON.stringify(envelope) : text)
  process.exit(ok ? OK : ERROR)
}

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

const resultPathOf = (opts) =>
  opts.result && !opts.detach ? resolve(opts.result) : null

const leaseAction = (run, timVersion) =>
  async function action(opts) {
    const globalOpts = this.optsWithGlobals()
    try {
      const workspaceRoot = resolveWorkspaceRoot({
        explicit: globalOpts.workspace
      })
      const leasePath = defaultLeasePath()
      report({
        json: globalOpts.json,
        timVersion,
        resultPath: resultPathOf(opts),
        ...(await run({ workspaceRoot, leasePath, opts }))
      })
    } catch (error) {
      const resultPath = resultPathOf(opts)
      if (resultPath) {
        writeDetachedResult(
          resultPath,
          jsonEnvelope({ ok: false, error: errorPayloadFor(error), timVersion })
        )
      }
      reportError(error, globalOpts.json, timVersion)
    }
  }

/**
 * The domains an acquire starts: the ones named with `--domain`, or the ones
 * a workarea's rows put in play under the run's `--e2e` mode — every row left
 * to build, or with `nextRow` only the next buildable one. A plan that needs
 * every domain, or no stack at all, narrows to nothing, and no domains is
 * what starts the whole stack.
 *
 * @param {object} opts
 * @param {string} opts.workspaceRoot
 * @param {{domain?: string[], forWorkarea?: string, e2e?: string, nextRow?: boolean}} opts.parsed
 * @returns {string[]}
 * @throws {TimError} USAGE when both --domain and --for-workarea are given
 */
export const domainsToStart = ({ workspaceRoot, parsed }) => {
  if (!parsed.forWorkarea) return parsed.domain ?? []
  if (parsed.domain?.length) {
    throw new TimError(
      'USAGE',
      'Name the domains with --domain, or let --for-workarea work them out. Not both.'
    )
  }
  const plan = stackPlanForWorkarea({
    workspaceRoot,
    workarea: parsed.forWorkarea,
    e2e: parsed.e2e ?? 'local',
    nextRow: parsed.nextRow ?? false
  })
  return plan.needsStack && !plan.everyDomain ? plan.domains : []
}

const startAcquireInBackground = (resultPath) => {
  clearDetachedResult(resultPath)
  const pid = startDetached({ resultPath })
  return {
    ok: true,
    result: { detached: true, pid, result: resultPath },
    text: `The acquire is running in the background as process ${pid}. Wait for it with: tim build gate-wait ${resultPath}`
  }
}

const acquireInThisProcess = async ({ workspaceRoot, leasePath, parsed }) => {
  if (parsed.result) recordDetachedProcess(resolve(parsed.result), process.pid)
  keepSystemAwakeWhile({ pid: process.pid })
  const outcome = await acquireStack({
    workspaceRoot,
    holder: parsed.holder,
    mode: parsed.mode,
    leasePath,
    logPath: join(logsDirFor(parsed.logs, workspaceRoot), 'lease-acquire.log'),
    force: parsed.force,
    domains: domainsToStart({ workspaceRoot, parsed })
  })
  return {
    ok: outcome.acquired,
    result: outcome,
    code: outcome.acquired ? null : acquireFailureCode(outcome),
    text: acquireText(outcome)
  }
}

const runAcquire = async ({ workspaceRoot, leasePath, opts }) => {
  const parsed = detachNeedsResult(parseOptions(acquireSchema, opts))
  if (parsed.mode === 'perf') requireValidStubProfile()
  if (parsed.detach) return startAcquireInBackground(resolve(parsed.result))
  return acquireInThisProcess({ workspaceRoot, leasePath, parsed })
}

const runRelease = async ({ workspaceRoot, leasePath, opts }) => {
  const parsed = parseOptions(releaseSchema, opts)
  const outcome = await releaseStack({
    workspaceRoot,
    holder: parsed.holder,
    leasePath,
    logPath: join(logsDirFor(parsed.logs, workspaceRoot), 'lease-release.log'),
    force: parsed.force
  })
  const code = releaseFailureCode(outcome)
  return {
    ok: code === null,
    result: outcome,
    code,
    text: releaseText(outcome)
  }
}

const runStatus = async ({ leasePath }) => {
  const status = await stackStatus({ leasePath })
  const [workspace = null] = await stackOwners()
  return {
    ok: true,
    result: { ...status, workspace, leasePath },
    text: statusText({ ...status, workspace })
  }
}

const runPerf = (context) =>
  runAcquire({
    ...context,
    opts: {
      ...context.opts,
      holder: context.opts.holder ?? perfHolderFor(context.workspaceRoot),
      mode: 'perf'
    }
  })

/**
 * `tim docker perf`: take the stack lease in perf mode.
 *
 * @param {import('commander').Command} docker
 * @param {string} timVersion
 */
export const registerPerf = (docker, timVersion) =>
  docker
    .command('perf')
    .description(
      'Start the workspace stack as a performance target and lease it: published images, with both stubs answering at the latency profile in STUB_PROFILE (default sla). A stack somebody else holds, or one up with no lease, is refused and left alone. The build gate never uses this mode.'
    )
    .option(
      '--holder <text>',
      'Who takes the lease (default "perf <this clone’s path>")'
    )
    .option(
      '--logs <dir>',
      'Where starting the stack writes its log (default workareas/stack-logs in this clone)'
    )
    .addHelpText(
      'after',
      '\nExamples:\n  tim docker perf\n  STUB_PROFILE=zero-delay tim docker perf --json\n  tim docker lease release --holder "perf <this clone’s path>"'
    )
    .action(leaseAction(runPerf, timVersion))

/**
 * `tim docker lease acquire|release|status`: who holds the workspace stack.
 *
 * @param {import('commander').Command} docker
 * @param {string} timVersion
 */
export const registerLease = (docker, timVersion) => {
  const lease = docker
    .command('lease')
    .description(
      'Who holds the workspace stack. A build run takes the lease once, as its run id, when it starts, every stage and gate reuses it with that same holder, and the run gives it back when it ends, so a stack is never left up with nobody owning it. The lease file is per machine: TIM_STACK_LEASE, or tim/stack-lease.json under XDG_STATE_HOME (default ~/.local/state). Its logs are per clone, in workareas/stack-logs.'
    )

  lease
    .command('acquire')
    .description(
      'Take the lease. A stack that is down is started and leased to you; one you already hold is reused. A stack leased to anyone else, or up with no lease, is refused and left alone. Exits 1 with STACK_HELD and the holder when refused. On a Mac it stops the machine sleeping until it ends (caffeinate -s -i), so a cold start is not frozen half built.'
    )
    .option(
      '--holder <text>',
      'Who takes the lease, such as "<run> <increment> <stage>"'
    )
    .option(
      '--mode <mode>',
      'dev (build from local source), up (published images) or perf (published images, both stubs on the STUB_PROFILE latency profile, default sla)',
      'dev'
    )
    .option(
      '--logs <dir>',
      'Where starting the stack writes its log (default workareas/stack-logs in this clone)'
    )
    .option(
      '--force',
      'Take a lease your holder name holds from another clone of the workspace'
    )
    .option(
      '--domain <name>',
      'Start only the services this test domain needs. Repeat it to start what several need between them. Without it the whole stack starts. A stack already up for fewer domains is restarted. tim build stack-plan says which domains a backlog needs.',
      (name, named) => [...named, name],
      []
    )
    .option(
      '--for-workarea <path>',
      'Work the domains out from this workarea instead of naming them: the ones its unbuilt rows put in play, as tim build stack-plan reports. Cannot be given with --domain. A backlog needing every domain, or no stack, starts the whole stack.'
    )
    .option(
      '--e2e <mode>',
      "The run's --e2e mode, for --for-workarea: local (default) or targeted. Under targeted the gate runs only the specs a row changed, so a repo's tagged specs in other domains are left to the pull request and their services are not started."
    )
    .option(
      '--next-row',
      "With --for-workarea, size for the next buildable row alone rather than every row left, as tim backlog next derives it. A build run takes its lease this way: each row's gate asks for the domains its own specs run in, so a stack missing one is started again for that row."
    )
    .option(
      '--result <file>',
      'Also write the JSON result to this file when the acquire finishes, taken or not, for `tim build gate-wait` to pick up'
    )
    .option(
      '--detach',
      'Run the acquire in its own background process and return at once, printing its process id. It needs --result. A cold start from local source can take longer than one shell command may run: wait for it in slices with `tim build gate-wait <file>`. Its own output goes to the result file plus `.out`'
    )
    .addHelpText(
      'after',
      '\nExamples:\n  tim docker lease acquire --holder "ibl-20261001T090000Z" --json\n  tim docker lease acquire --holder "ibl-20261001T090000Z" --domain plants\n  tim docker lease acquire --holder "ibl-20261001T090000Z" --for-workarea shared/my-theme --e2e targeted\n  tim docker lease acquire --holder "ibl-20261001T090000Z" --json --result logs/lease-acquire-result.json --detach'
    )
    .action(leaseAction(runAcquire, timVersion))

  lease
    .command('release')
    .description(
      'Give the lease back: take down the stack you started, then clear the lease. Refuses a lease somebody else holds, and never takes down a stack nobody leases.'
    )
    .option('--holder <text>', 'Who gives the lease back')
    .option(
      '--logs <dir>',
      'Where taking the stack down writes its log (default workareas/stack-logs in this clone)'
    )
    .option(
      '--force',
      'Release a lease your holder name holds from another clone of the workspace'
    )
    .addHelpText(
      'after',
      '\nExample:\n  tim docker lease release --holder "ibl-20261001T090000Z" --json'
    )
    .action(leaseAction(runRelease, timVersion))

  lease
    .command('status')
    .description(
      'Say whether the workspace stack is up and who holds its lease'
    )
    .addHelpText('after', '\nExample:\n  tim docker lease status --json')
    .action(leaseAction(runStatus, timVersion))
}
