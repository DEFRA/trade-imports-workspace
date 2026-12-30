import { isAbsolute, join, normalize, sep } from 'node:path'
import { z } from 'zod'
import { readJsonFile } from '../backlog/io.js'
import { TimError } from '../errors.js'
import { loadPrScope, prScopeRuns } from './pr-scope.js'
import { changedScopeRuns } from './changed-scope.js'

export const GATES_PATH = join(
  '.claude',
  'skills',
  'requirements-pipeline',
  'references',
  'gates.json'
)

export const PHASES = ['unit', 'fit', 'e2e']

export const MVN_VERIFY = 'mvn verify'

export const TIM_DUPLICATION = 'tim build duplication'

export const TIM_COVERAGE = 'tim build coverage'

export const TIM_RUNGS = [TIM_DUPLICATION, TIM_COVERAGE]

const E2E_SCRIPT = /^test:docker-compose(:[a-z0-9-]+)*$/
const NPM_SCRIPT = /^[a-z0-9][a-z0-9:_-]*$/i
const RUNG_NAME = /^[a-z0-9][a-z0-9-]*$/
const MAX_PORT = 65535

const REMOTE_SEGMENTS = new Set([
  'cdp',
  'remote',
  'browserstack',
  'security',
  'zap',
  'perf',
  'publish',
  'probe',
  'purge'
])

/**
 * Whether a script name reads as one that reaches a remote or CDP
 * environment, from the words its `:` and `-` separated parts use.
 *
 * @param {string} script
 * @returns {boolean}
 */
export const looksRemote = (script) =>
  script
    .toLowerCase()
    .split(/[:-]/)
    .some((segment) => REMOTE_SEGMENTS.has(segment))

const isFolderInside = (path) => {
  const normalised = normalize(path).split(sep).join('/')
  return (
    !isAbsolute(path) &&
    normalised !== '.' &&
    normalised !== '..' &&
    !normalised.startsWith('../')
  )
}

const rungSchema = z
  .object({
    name: z
      .string()
      .regex(RUNG_NAME, 'A rung name is lowercase letters, digits and "-".'),
    phase: z.enum(PHASES),
    run: z.string().min(1),
    cwd: z
      .string()
      .min(1)
      .refine(
        isFolderInside,
        'A rung cwd is a folder inside the repo, such as "tim".'
      )
      .optional(),
    scope: z.array(z.string().min(1)).optional(),
    scopeFrom: z.literal('gate').optional(),
    ports: z.array(z.number().int().min(1).max(MAX_PORT)).optional(),
    forRepos: z.array(z.string().min(1)).min(1).optional(),
    exclusive: z.boolean().optional()
  })
  .strict()

const repoGatesSchema = z
  .object({
    remoteScripts: z.array(z.string().min(1)).default([]),
    rungs: z.array(rungSchema).min(1)
  })
  .strict()

const rungProblems = (rung, remoteScripts) => {
  const { name, phase, run, scope, scopeFrom, ports, forRepos, exclusive } =
    rung
  const isMaven = run === MVN_VERIFY
  const isTimRung = TIM_RUNGS.includes(run)
  return [
    !isMaven && !isTimRung && !NPM_SCRIPT.test(run)
      ? `"${run}" is not an npm script name, "${MVN_VERIFY}" or one of ${TIM_RUNGS.map((rung) => `"${rung}"`).join(', ')}.`
      : null,
    isTimRung && phase !== 'unit' ? `"${run}" runs in the unit phase.` : null,
    looksRemote(run) || remoteScripts.includes(run)
      ? `"${run}" runs against a remote or CDP environment. The gate only runs local checks.`
      : null,
    phase === 'e2e' && !E2E_SCRIPT.test(run)
      ? `An e2e rung runs a test:docker-compose script against the workspace stack, not "${run}".`
      : null,
    phase === 'e2e' && !forRepos
      ? 'An e2e rung names the repos it covers in forRepos.'
      : null,
    phase !== 'e2e' && forRepos ? 'Only an e2e rung takes forRepos.' : null,
    phase !== 'e2e' && scopeFrom ? 'Only an e2e rung takes scopeFrom.' : null,
    scope && scopeFrom ? 'A rung names scope or scopeFrom, not both.' : null,
    phase !== 'fit' && ports ? 'Only a fit rung takes ports.' : null,
    phase !== 'e2e' && exclusive
      ? 'Only an e2e rung can be exclusive: an exclusive rung runs against the workspace stack on its own, after every other rung has finished.'
      : null
  ]
    .filter(Boolean)
    .map((message) => `rung "${name}": ${message}`)
}

const duplicateNames = (rungs) =>
  rungs
    .map(({ name }) => name)
    .filter((name, index, names) => names.indexOf(name) !== index)

export const gatesSchema = z
  .object({
    $comment: z.string().optional(),
    parallelRepos: z.number().int().positive().optional(),
    stackAfterLocal: z.boolean().optional(),
    repos: z.record(z.string().min(1), repoGatesSchema)
  })
  .strict()
  .superRefine(({ repos }, context) => {
    for (const [repo, { remoteScripts, rungs }] of Object.entries(repos)) {
      const problems = [
        ...rungs.flatMap((rung) => rungProblems(rung, remoteScripts)),
        ...duplicateNames(rungs).map(
          (name) => `two rungs are called "${name}".`
        )
      ]
      for (const message of problems) {
        context.addIssue({
          code: 'custom',
          path: ['repos', repo],
          message
        })
      }
    }
  })

/**
 * Check a parsed gates.json against the schema and the remote-script rules.
 *
 * @param {unknown} value
 * @param {string} [source] - Where the value came from, for the message
 * @returns {object} The gates, with defaults filled in
 * @throws {TimError} PARSE — naming every problem found
 */
export const parseGates = (value, source = 'gates.json') => {
  const result = gatesSchema.safeParse(value)
  if (result.success) return result.data
  const problems = result.error.issues.map(
    ({ path, message }) => `  ${path.join('.') || 'gates.json'}: ${message}`
  )
  throw new TimError(
    'PARSE',
    [`${source} has problems:`, ...problems].join('\n')
  )
}

/**
 * Read and check the workspace's gates.json.
 *
 * @param {string} workspaceRoot
 * @returns {object}
 * @throws {TimError} NOT_FOUND or PARSE
 */
export const loadGates = (workspaceRoot) => {
  const path = join(workspaceRoot, GATES_PATH)
  return parseGates(readJsonFile(path), path)
}

const selectedPhases = (phase) => (phase === 'all' ? PHASES : [phase])

// Under a narrowed run a rung proves what its OWN repo changed, so a repo the
// change never touched plans no run: its suite would prove only what the pull
// request's whole-suite run proves anyway. A rung that names its own scope, such
// as the k6 performance suite, keeps that scope when its repo did change — it
// has no finer granularity to narrow to.
const narrowedRunsOf = (rung, repo, e2eScope) => {
  const covered = e2eScope.coveredSpecsByRepo?.[repo.key] ?? []
  if (!rung.scopeFrom) {
    // A rung with its own scope has no finer granularity to narrow to, so it
    // runs whole or not at all, by whether its repo changed.
    const changed = e2eScope.changedByRepo[repo.key] ?? []
    return changed.length === 0 ? [] : [{ suffix: '', args: rung.scope ?? [] }]
  }
  return changedScopeRuns({
    specs: e2eScope.specsByRepo[repo.key] ?? [],
    coveredSpecs: covered
  })
}

const scopeRunsOf = (rung, repo, folders, workspaceRoot, e2eScope) => {
  if (e2eScope && rung.phase === 'e2e') {
    return narrowedRunsOf(rung, repo, e2eScope)
  }
  if (!rung.scopeFrom) return [{ suffix: '', args: rung.scope ?? [] }]
  const services = folders.filter((folder) => folder !== repo.folder)
  return prScopeRuns(loadPrScope(workspaceRoot), services)
}

const planned = (repo, rung, folders, workspaceRoot, e2eScope) =>
  scopeRunsOf(rung, repo, folders, workspaceRoot, e2eScope).map(
    ({ suffix, args }) => ({
      repo: repo.folder,
      path: rung.cwd ? join(repo.path, rung.cwd) : repo.path,
      name: `${rung.name}${suffix}`,
      phase: rung.phase,
      run: rung.run,
      scope: args,
      ports: rung.ports ?? [],
      exclusive: rung.exclusive ?? false,
      refusal: null
    })
  )

const refused = (repo, name, phase, refusal) => ({
  repo,
  path: null,
  name,
  phase,
  run: null,
  scope: [],
  ports: [],
  exclusive: false,
  refusal
})

const coversBuiltRepo = (rung, folders) =>
  rung.phase !== 'e2e' || rung.forRepos.some((repo) => folders.includes(repo))

const repoPlan = (gates, repo, phase, folders, workspaceRoot, e2eScope) => {
  const inPhase = gates.repos[repo.folder].rungs.filter(
    (rung) => rung.phase === phase
  )
  const covering = inPhase.filter((rung) => coversBuiltRepo(rung, folders))
  if (phase === 'e2e' && inPhase.length > 0 && covering.length === 0) {
    return [
      refused(
        repo.folder,
        'e2e',
        'e2e',
        `No e2e rung in gates.json covers ${folders.join(', ')}.`
      )
    ]
  }
  return covering.flatMap((rung) =>
    planned(repo, rung, folders, workspaceRoot, e2eScope)
  )
}

const firstSelectedPhase = (phase) => selectedPhases(phase)[0]

/**
 * The rungs a gate runs, in order: every repo's rungs for one phase before
 * the next phase starts, repos in backlog order, rungs in gates.json order.
 * A repo with no rungs, or an e2e suite with nothing covering the built
 * repos, comes back as a refused entry — never left out. One phase that
 * none of the repos has rungs for, when they have rungs in another phase,
 * comes back empty; repos with no rungs in any phase are refused.
 *
 * @param {object} args
 * @param {object} args.gates - A parsed gates.json
 * @param {{folder: string, path: string, gatedForOwnChanges?: boolean}[]} args.repos - The backlog's repos, in order.
 *   A repo with `gatedForOwnChanges` runs its own rungs, but neither counts
 *   as built for an e2e rung's `forRepos` nor adds to its pull request scope
 * @param {'unit'|'fit'|'e2e'|'all'} [args.phase]
 * @param {string} [args.workspaceRoot] - Needed only for a scopeFrom rung that
 *   is not narrowed by e2eScope
 * @param {object} [args.e2eScope] - Narrows every e2e rung to what its own repo
 *   changed, instead of its repos' whole suites. Each map is keyed by repo
 *   folder, so a repo's paths never reach another repo's rung. Without it an
 *   e2e rung runs its own scope, or what the pull requests run.
 * @param {Record<string, string[]>} args.e2eScope.changedByRepo - Every file
 *   each repo changed; a repo with none plans no e2e rung
 * @param {Record<string, string[]>} args.e2eScope.specsByRepo - The spec files
 *   each repo changed
 * @param {Record<string, string[]>} [args.e2eScope.coveredSpecsByRepo] - Specs
 *   to run whether or not that repo changed them
 * @returns {object[]}
 */
export const planRungs = ({
  gates,
  repos,
  phase = 'all',
  workspaceRoot,
  e2eScope
}) => {
  const folders = repos.map(({ folder }) => folder)
  const builtFolders = repos
    .filter(({ gatedForOwnChanges }) => !gatedForOwnChanges)
    .map(({ folder }) => folder)
  const missing = repos
    .filter(({ folder }) => !gates.repos[folder])
    .map(({ folder }) =>
      refused(
        folder,
        'rungs',
        firstSelectedPhase(phase),
        `gates.json has no rungs for ${folder}. Add them before building this repo.`
      )
    )
  const known = repos.filter(({ folder }) => gates.repos[folder])
  const rungs = selectedPhases(phase).flatMap((selected) =>
    known.flatMap((repo) =>
      repoPlan(gates, repo, selected, builtFolders, workspaceRoot, e2eScope)
    )
  )
  const plan = [...missing, ...rungs]
  if (plan.length > 0) return plan
  const someRepoHasRungs = known.some(
    ({ folder }) => gates.repos[folder].rungs.length > 0
  )
  if (phase !== 'all' && someRepoHasRungs) return []
  return [
    refused(
      folders.join(', ') || 'none',
      phase,
      firstSelectedPhase(phase),
      `No repo in the backlog has ${phase === 'all' ? 'any' : phase} rungs in gates.json.`
    )
  ]
}
