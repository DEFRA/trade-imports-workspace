import { mkdirSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { runStreamed } from '../exec/exec.js'
import { stackContainers } from '../exec/stack.js'
import { DOMAIN_NAMES, servicesForDomain } from './definition.js'
import { stopStack } from './down.js'
import { startStack } from './start.js'

/** Where a verify run keeps each phase's Playwright report. */
export const VERIFY_REPORT_DIR = join('workareas', 'domain-verify')

const TESTS_REPO = join('repos', 'trade-imports-ins-tests')

/** The npm script in trade-imports-ins-tests that runs one domain's suite. */
export const suiteScriptFor = (domain) => `test:docker-compose:${domain}`

const specsIn = (suite, { file: parentFile, titles = [] } = {}) => {
  const file = suite.file ?? parentFile
  const under = (spec) => [file, ...titles, spec.title].join(' > ')
  return [
    ...(suite.specs ?? []).map((spec) => ({
      id: under(spec),
      status: (spec.tests ?? []).some((test) => test.status !== 'skipped')
        ? spec.ok
          ? 'passed'
          : 'failed'
        : 'skipped'
    })),
    ...(suite.suites ?? []).flatMap((inner) =>
      specsIn(inner, {
        file,
        titles: inner.title ? [...titles, inner.title] : titles
      })
    )
  ]
}

/**
 * What one Playwright JSON report says happened, as a count per outcome and
 * one entry per spec. A spec is named by its file, the describes around it
 * and its own title, because a title alone repeats across the cases of a
 * parameterised describe.
 *
 * @param {object} report - A parsed Playwright JSON report
 * @returns {{counts: {passed: number, failed: number, flaky: number, skipped: number}, specs: {id: string, status: string}[]}}
 */
export const outcomesOf = (report) => {
  const specs = (report.suites ?? []).flatMap((suite) => specsIn(suite))
  const stats = report.stats ?? {}
  return {
    counts: {
      passed: stats.expected ?? 0,
      failed: stats.unexpected ?? 0,
      flaky: stats.flaky ?? 0,
      skipped: stats.skipped ?? 0
    },
    specs: specs.sort((left, right) => (left.id < right.id ? -1 : 1))
  }
}

/**
 * Whether a domain's services were enough for its suite, from the run
 * against them alone: no spec failed. A skipped spec is not a failure —
 * a suite skips the cases its environment does not offer, such as the
 * animals specs that only run with the frontend in stub mode, and those say
 * nothing about which services were up.
 *
 * A failure is evidence the domain is missing a service its specs reach,
 * but it is not proof — the spec may be broken on any stack. `full` settles
 * that, when a control run against the whole stack is given.
 *
 * @param {object} opts
 * @param {object} opts.subset - outcomesOf the run against the domain's services
 * @param {object} [opts.full] - outcomesOf a control run against the whole stack
 * @returns {{sufficient: boolean, failed: string[], onlyOnFullStack: string[], brokenOnBoth: string[]}}
 */
export const compareOutcomes = ({ subset, full }) => {
  const failedOn = (outcomes) =>
    outcomes.specs
      .filter(({ status }) => status === 'failed')
      .map(({ id }) => id)
  const failed = failedOn(subset)
  if (!full) {
    return {
      sufficient: failed.length === 0,
      failed,
      onlyOnFullStack: [],
      brokenOnBoth: []
    }
  }
  const alsoFailedOnFull = new Set(failedOn(full))
  const onlyOnFullStack = failed.filter((id) => !alsoFailedOnFull.has(id))
  return {
    sufficient: onlyOnFullStack.length === 0,
    failed,
    onlyOnFullStack,
    brokenOnBoth: failed.filter((id) => alsoFailedOnFull.has(id))
  }
}

const summaryLine = ({ domain, comparison }) => {
  if (!comparison.sufficient) {
    return `${comparison.failed.length} spec(s) did not pass against the ${domain} services:`
  }
  if (comparison.brokenOnBoth.length > 0) {
    return `No spec failed for want of a service. The ${domain} services are enough for its suite.`
  }
  return `Every spec passed. The ${domain} services are enough for its suite.`
}

/**
 * The lines a verify result prints, in GDS plain English.
 *
 * @param {object} result - What {@link verifyDomain} returned
 * @returns {string[]}
 */
export const verifyLines = ({
  domain,
  services,
  comparison,
  ranAgainstFull
}) => [
  `Domain ${domain}: ${services.length} services`,
  summaryLine({ domain, comparison }),
  ...(comparison.sufficient ? [] : comparison.failed.map((id) => `  ${id}`)),
  ...(comparison.onlyOnFullStack.length > 0
    ? [
        'These pass on the whole stack, so the domain is missing a service they reach:',
        ...comparison.onlyOnFullStack.map((id) => `  ${id}`),
        'Add it to DOMAIN_SERVICES in tim/src/stack/definition.js.'
      ]
    : []),
  ...(comparison.brokenOnBoth.length > 0
    ? [
        'These fail on the whole stack too, so the domain is not what broke them:',
        ...comparison.brokenOnBoth.map((id) => `  ${id}`)
      ]
    : []),
  ...(!comparison.sufficient && !ranAgainstFull
    ? [
        'Run again with --against-full to find out whether the domain or the spec is at fault.'
      ]
    : [])
]

/**
 * The `tim docker up` arguments a verify phase starts its stack with. A null
 * domain starts the whole stack; `dev` builds the repo-backed services from
 * local source, so the run proves the working tree.
 *
 * @param {{domain: string|null, dev?: boolean}} phase
 * @returns {string[]}
 */
export const stackArgsFor = ({ domain, dev }) => [
  ...(domain ? ['--domain', domain] : []),
  ...(dev ? ['--dev'] : [])
]

/**
 * @throws {Error} when any workspace stack container is running
 * @throws {TimError} as stackContainers does
 */
export const assertStackIsDown = async () => {
  const running = await stackContainers()
  if (running.length === 0) return
  const containers = running.length === 1 ? 'container' : 'containers'
  throw new Error(
    `The workspace stack is already up (${running.length} running ${containers}). Services outside the domain would answer its specs, so the run would prove nothing. Run tim docker down, which wipes its data, then verify again.`
  )
}

/**
 * Start the stack for one phase, run the domain's suite against it with the
 * JSON reporter, then take the stack down whatever the suite did, and come
 * back with the parsed report. A null domain starts the whole stack.
 *
 * @param {object} opts
 * @param {string} opts.workspaceRoot
 * @param {string|null} opts.domain
 * @param {string} opts.script - The npm script that runs the suite
 * @param {import('./services.js').StackOutput} opts.output
 * @param {string} [opts.workers] - Passed to Playwright as --workers
 * @param {boolean} [opts.dev] - Build the repo-backed services from local source
 * @returns {Promise<object>} The parsed Playwright JSON report
 * @throws {Error} when the stack will not start, or the suite wrote no report
 */
export const runSuiteAgainstStack = async ({
  workspaceRoot,
  domain,
  script,
  output,
  workers,
  dev
}) => {
  const reportDir = join(workspaceRoot, VERIFY_REPORT_DIR)
  const reportPath = join(reportDir, `${domain ?? 'full-stack'}.json`)
  mkdirSync(reportDir, { recursive: true })
  rmSync(reportPath, { force: true })
  output.heading(
    `Starting the stack for ${domain ? `domain ${domain}` : 'the whole stack'}...`
  )
  const started = await startStack({
    workspaceRoot,
    args: stackArgsFor({ domain, dev }),
    output
  })
  if (started.exitCode !== 0) {
    throw new Error(
      `the stack for ${domain ?? 'the whole stack'} exited ${started.exitCode}`
    )
  }
  try {
    output.heading(`Running ${script}...`)
    await runStreamed(
      'npm',
      [
        'run',
        script,
        '--',
        '--reporter=json',
        ...(workers ? [`--workers=${workers}`] : [])
      ],
      {
        cwd: join(workspaceRoot, TESTS_REPO),
        env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_NAME: reportPath },
        reject: false
      }
    )
  } finally {
    await stopStack({ workspaceRoot, output })
  }
  try {
    return JSON.parse(readFileSync(reportPath, 'utf8'))
  } catch {
    throw new Error(
      `${script} wrote no report to ${reportPath}, so the run proved nothing`
    )
  }
}

/**
 * Run one domain's suite against its own services, and optionally against
 * the whole stack, then say whether the domain's services were enough.
 *
 * `runPhase` owns starting the stack, running the suite and taking the
 * stack down; it comes back with the suite's parsed Playwright JSON report.
 *
 * @param {object} opts
 * @param {string} opts.domain - One of {@link DOMAIN_NAMES}
 * @param {boolean} [opts.againstFull=false] - Also run the control against the whole stack
 * @param {(phase: {domain: string|null, script: string}) => Promise<object>} opts.runPhase
 * @returns {Promise<{domain: string, services: string[], comparison: object, ranAgainstFull: boolean}>}
 * @throws {RangeError} when the domain is not one of {@link DOMAIN_NAMES}
 */
export const verifyDomain = async ({
  domain,
  againstFull = false,
  runPhase
}) => {
  if (!DOMAIN_NAMES.includes(domain)) {
    throw new RangeError(
      `unknown domain '${domain}'; valid: ${DOMAIN_NAMES.join(', ')}`
    )
  }
  const script = suiteScriptFor(domain)
  const subset = outcomesOf(await runPhase({ domain, script }))
  const full = againstFull
    ? outcomesOf(await runPhase({ domain: null, script }))
    : undefined
  return {
    domain,
    services: servicesForDomain(domain),
    comparison: compareOutcomes({ subset, full }),
    ranAgainstFull: againstFull
  }
}
