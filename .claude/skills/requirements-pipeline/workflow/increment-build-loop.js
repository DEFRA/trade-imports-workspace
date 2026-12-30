export const meta = {
  name: 'increment-build-loop',
  description:
    'Build backlog increments one at a time, each through a full ticket-to-merge lifecycle: raise the ticket → cut the branch → plan the decisions, homes and owners against the live tree → lint the plan for code text and review it before any code exists, stopping only on a structural finding → implement the plan and every detail finding the plan review left open and keep the Behaviour Spec current → style review + code review + consistency review → verify findings by kind (functional ones refuted by default, code-quality ones real by default) → judge, with the row\'s `rigour` deciding how much of the planning and reading it gets, and whether a verifier runs before the judge or the judge verifies the findings itself → fix → style re-review of the fix → the plan\'s ladder → commit → PR → CI, with a style review of every CI fix → the signed-off merge gate, where a change to a signed-off scenario raises a ticket, turns the PRs back into drafts and holds the row while the loop carries on → merge → close the ticket → once a theme\'s last row lands, check the spec under every prefix it touched and, on a branch run, review the whole theme and then check it for signed-off changes, turning its pull requests into drafts when it finds any',
  whenToUse:
    'Running any increment backlog under workareas/ in the one backlog shape (fields defined in .claude/skills/requirements-pipeline/references/backlog.schema.json): each row is a requirement, and the loop plans the how just in time. One invocation drains the backlog, deriving its own next increment and building each one with a full multi-agent quality pass, until stopAfter increments have landed or something stops it. Pass the configuration as args, an object or a JSON string. Every key this workflow needs is required, and a missing one stops the run before any agent starts. planOnly:true writes the plan and stops. lifecycle:"full" runs the ticket-to-merge lifecycle; lifecycle:"branch" builds straight onto an existing long-lived branch, raising no ticket and merging nothing, finding the open PRs rather than raising them. Before any row, either lifecycle assigns the run\'s ticket (config.epic, or the key in a branch run\'s branch name) to the person running it and moves it onto the board, leaving it alone where both are already so.',
  phases: [
    { title: 'Start' },
    { title: 'Derive' },
    { title: 'Branch' },
    { title: 'Resume' },
    { title: 'Baseline' },
    { title: 'Plan' },
    { title: 'Implement' },
    { title: 'Review' },
    { title: 'Verify findings' },
    { title: 'Judge' },
    { title: 'Fix' },
    { title: 'Ladder' },
    { title: 'Land' },
    { title: 'Pull request' },
    { title: 'CI' },
    { title: 'Signed off' },
    { title: 'Merge' },
    { title: 'Done' },
    { title: 'Theme review' },
  ],
}

// >>> args-contract: byte-identical in every workflow script (.claude/workflows/*.js, .claude/skills/*/workflow/*.js), checked by tim/src/backlog/workflow-contract.test.js
const parseArgs = (workflowName, rawArgs) => {
  if (typeof rawArgs !== 'string') return rawArgs
  try {
    return JSON.parse(rawArgs)
  } catch (error) {
    throw new Error(`${workflowName}: args arrived as a string that is not JSON (${error.message})`)
  }
}

const missingKeys = (config, keys) =>
  keys.filter((key) => config === null || typeof config !== 'object' || Array.isArray(config) || config[key] === undefined)

const requireKeys = (workflowName, config, keys) => {
  const missing = missingKeys(config, keys)
  if (missing.length === 0) return
  const noun = missing.length === 1 ? 'key' : 'keys'
  throw new Error(`${workflowName}: args is missing required ${noun} ${missing.join(', ')}. Pass every one in args: this workflow has no defaults`)
}

const logResolvedConfig = (workflowName, config) => log(`${workflowName}: resolved configuration ${JSON.stringify(config)}`)
// <<< args-contract

const WORKFLOW_NAME = 'increment-build-loop'
const ALWAYS_REQUIRED = [
  'workarea',
  'branch',
  'lifecycle',
  'scope',
  'executor',
  'planOnly',
  'repos',
  'models',
  'increments',
  'stopAfter',
  'jiraProject',
  'epic',
  'jiraInDevStatus',
  'jiraDoneStatus',
  'jiraBoard',
  'ciFixAttempts',
  'ciWatchMinutes',
  'requireApproval',
  'approvalWaitMinutes',
  'e2e',
  'resumeFrom',
  'rigour',
  'workspace'
]
const CFG = parseArgs(WORKFLOW_NAME, args)
requireKeys(WORKFLOW_NAME, CFG, ALWAYS_REQUIRED)
logResolvedConfig(WORKFLOW_NAME, CFG)

if (typeof CFG.workarea !== 'string') {
  throw new Error(
    'increment-build-loop: config.workarea is required — a path relative to workareas/, e.g. "shared/plant-products-ched-pp"'
  )
}
const WORKAREA_REL = CFG.workarea.replace(/^\/+|\/+$/g, '')
const CONFIGURED_WORKSPACE = CFG.workspace
if (CONFIGURED_WORKSPACE !== null && (typeof CONFIGURED_WORKSPACE !== 'string' || !CONFIGURED_WORKSPACE.startsWith('~/'))) {
  throw new Error(
    `${WORKFLOW_NAME}: config.workspace must be the workspace root as a tilde path: the clone this session runs in, written with a leading ~/. A /Users/... path is denied in Bash. Pass null to resolve the root from the session folder. Got ${JSON.stringify(CONFIGURED_WORKSPACE)}`
  )
}
const CONFIGURED_ROOT = CONFIGURED_WORKSPACE === null ? null : CONFIGURED_WORKSPACE.replace(/\/+$/, '')
const SCOPE = CFG.scope
if (typeof SCOPE !== 'string' || !SCOPE.trim()) {
  throw new Error(
    'increment-build-loop: config.scope is required — a non-empty conventional-commit scope, e.g. "plant-products"'
  )
}
const BASE_BRANCH = CFG.branch
const EXECUTOR = CFG.executor
const JIRA_PROJECT = CFG.jiraProject
const EPIC = CFG.epic
const STATUS_IN_DEV = CFG.jiraInDevStatus
const STATUS_DONE = CFG.jiraDoneStatus
const JIRA_BOARD = CFG.jiraBoard
const CI_FIX_ATTEMPTS = CFG.ciFixAttempts
const CI_WATCH_MINUTES = CFG.ciWatchMinutes
const REQUIRE_APPROVAL = CFG.requireApproval
const APPROVAL_WAIT_MINUTES = CFG.approvalWaitMinutes
const PLAN_ONLY = CFG.planOnly
const STOP_AFTER = CFG.stopAfter

const E2E_LOCATIONS = ['local', 'targeted', 'ci']
const E2E = CFG.e2e
if (!E2E_LOCATIONS.includes(E2E)) {
  throw new Error(
    `${WORKFLOW_NAME}: config.e2e must be "local" (the whole suite against the local stack), "targeted" (the specs this change reaches against the local stack, the whole suite on the pull requests) or "ci" (let the pull requests prove all of it) — got ${JSON.stringify(E2E)}`
  )
}
// Every stage that needs a running stack treats targeted as local: it still runs
// an E2E rung, under the run's own lease. Only the baseline and the width of
// that rung differ, and the gate decides the width from the same `--e2e` value.
const E2E_IS_LOCAL = E2E !== 'ci'

const ATTEMPT_STAGES = ['implement', 'review', 'ladder']
const RESUME_FROM_VALUES = ['build', ...ATTEMPT_STAGES]
const RESUME_FROM = CFG.resumeFrom
if (RESUME_FROM !== null && !RESUME_FROM_VALUES.includes(RESUME_FROM)) {
  throw new Error(
    `${WORKFLOW_NAME}: config.resumeFrom must be null to take it from the row, or one of ${RESUME_FROM_VALUES.join(', ')} — the stage the FIRST row this run builds enters at. Got ${JSON.stringify(RESUME_FROM)}`
  )
}
if (RESUME_FROM !== null) {
  log(
    `${WORKFLOW_NAME}: resumeFrom ${RESUME_FROM} — the first row this run builds enters there at the earliest, and later rows take their own stage from the backlog`
  )
}

const RIGOUR_PRESETS = ['full', 'standard', 'fast']
const RIGOUR = CFG.rigour
if (!RIGOUR_PRESETS.includes(RIGOUR)) {
  throw new Error(
    `${WORKFLOW_NAME}: config.rigour must be one of ${RIGOUR_PRESETS.join(', ')} — how much of the pipeline every row of this run gets, which a row's own \`rigour\` may change. Got ${JSON.stringify(RIGOUR)}`
  )
}

const CI_WATCH_WINDOWS = Math.max(1, Math.ceil(CI_WATCH_MINUTES / 10))

const APPROVAL_POLLS = Math.max(1, Math.ceil(APPROVAL_WAIT_MINUTES / 2))

const AGENT_CAP = 1000
const BUDGETED_CI_FIX_ATTEMPTS = 3
const AGENTS_PER_INCREMENT_AT_BUDGETED_CI_FIXES = { claude: 76, codex: 84 }
const AGENTS_PER_CI_FIX_ATTEMPT = 4
const AGENTS_PER_GATE_FIX_ATTEMPT = 4
const STARTUP_AGENTS = 5
const agentsPerIncrement = () =>
  AGENTS_PER_INCREMENT_AT_BUDGETED_CI_FIXES[EXECUTOR] +
  Math.max(0, CI_FIX_ATTEMPTS - BUDGETED_CI_FIX_ATTEMPTS) * (AGENTS_PER_CI_FIX_ATTEMPT + AGENTS_PER_GATE_FIX_ATTEMPT)
const agentsThrough = (increments) => STARTUP_AGENTS + increments * agentsPerIncrement()

if (!WORKAREA_REL) {
  throw new Error(
    'increment-build-loop: config.workarea is required — a path relative to workareas/, e.g. "shared/plant-products-ched-pp"'
  )
}
if (!BASE_BRANCH) {
  throw new Error(
    `increment-build-loop: config.branch is required — the BASE branch increments of the "${WORKAREA_REL}" programme cut off and merge back into, normally "main"`
  )
}
if (EXECUTOR !== 'claude' && EXECUTOR !== 'codex') {
  throw new Error(`increment-build-loop: unknown executor "${EXECUTOR}" — expected "claude" or "codex"`)
}
const LIFECYCLE = CFG.lifecycle
const LIFECYCLES = ['full', 'branch']
if (!LIFECYCLES.includes(LIFECYCLE)) {
  throw new Error(
    `${WORKFLOW_NAME}: config.lifecycle must be "full" (ticket, own branch, PR, merge, ticket done) or "branch" (build onto an existing branch, raising no ticket and merging nothing) — got ${JSON.stringify(LIFECYCLE)}`
  )
}
const IS_BRANCH = LIFECYCLE === 'branch'

// The baseline can only read a pull request where one already exists for the
// branch the row is built on, which is the branch lifecycle: it refuses to start
// without one per repo. The full lifecycle cuts a fresh branch per increment and
// raises its pull requests after the build, so at baseline time there is nothing
// to read and the row keeps its local gate, narrowed by the same `--e2e` value.
const BASELINE_FROM_PULL_REQUESTS = E2E === 'targeted' && IS_BRANCH

// Carrying a row on past a check the base branch fails the same way is a branch
// lifecycle answer only. The full lifecycle MERGES each row, so a red check
// there must keep blocking the merge however it got red: the run stops instead,
// at once rather than after spending every fix attempt on a fixer that has been
// told to change nothing.
const CARRY_ON_PAST_BASE_RED = IS_BRANCH

const UNUSED_ON_BRANCH_KEYS = [
  'jiraProject',
  'epic',
  'jiraInDevStatus',
  'jiraDoneStatus',
  'jiraBoard',
  'requireApproval',
  'approvalWaitMinutes'
]
const PROTECTED_BRANCHES = ['main', 'master']

if (IS_BRANCH) {
  const givenUnused = UNUSED_ON_BRANCH_KEYS.filter((key) => CFG[key] !== null)
  if (givenUnused.length > 0) {
    throw new Error(
      `${WORKFLOW_NAME}: lifecycle "branch" raises no ticket and merges nothing, so ${givenUnused.join(', ')} must be null — got ${givenUnused.map((key) => `${key}=${JSON.stringify(CFG[key])}`).join(', ')}`
    )
  }
  if (PROTECTED_BRANCHES.includes(BASE_BRANCH)) {
    throw new Error(
      `${WORKFLOW_NAME}: lifecycle "branch" commits and pushes straight onto config.branch, so it refuses ${PROTECTED_BRANCHES.join(' and ')}. Name the long-lived working branch — got "${BASE_BRANCH}"`
    )
  }
}

if (!IS_BRANCH && (typeof EPIC !== 'string' || !/^[A-Z]+-\d+$/.test(EPIC))) {
  throw new Error(
    `increment-build-loop: config.epic is required — the parent epic every raised ticket hangs off, e.g. "${JIRA_PROJECT}-20628". Got "${EPIC}"`
  )
}
if (!IS_BRANCH && (typeof STATUS_IN_DEV !== 'string' || !STATUS_IN_DEV.trim() || typeof STATUS_DONE !== 'string' || !STATUS_DONE.trim())) {
  throw new Error(
    `increment-build-loop: config.jiraInDevStatus and config.jiraDoneStatus must both name a real status on the board. Confirm them with \`tim jira transition <ANY-KEY> --list\`. Got "${STATUS_IN_DEV}" and "${STATUS_DONE}"`
  )
}
if (!IS_BRANCH && !/^\d+$/.test(String(JIRA_BOARD))) {
  throw new Error(
    `increment-build-loop: config.jiraBoard is required — the numeric id of the board raised tickets are moved onto, e.g. 13780 for EUDPA. Without it every ticket is raised into the board's backlog and stays there, which no status change fixes. Got "${JIRA_BOARD}"`
  )
}
if (!Number.isInteger(CI_FIX_ATTEMPTS) || CI_FIX_ATTEMPTS < 0) {
  throw new Error(`increment-build-loop: config.ciFixAttempts must be a non-negative integer — got "${CI_FIX_ATTEMPTS}"`)
}
if (!Number.isInteger(CI_WATCH_MINUTES) || CI_WATCH_MINUTES <= 0) {
  throw new Error(`increment-build-loop: config.ciWatchMinutes must be a positive integer — got "${CI_WATCH_MINUTES}"`)
}
if (!IS_BRANCH && (!Number.isInteger(APPROVAL_WAIT_MINUTES) || APPROVAL_WAIT_MINUTES <= 0)) {
  throw new Error(`increment-build-loop: config.approvalWaitMinutes must be a positive integer — got "${APPROVAL_WAIT_MINUTES}"`)
}
if (typeof PLAN_ONLY !== 'boolean') {
  throw new Error(`${WORKFLOW_NAME}: config.planOnly must be a boolean — got "${PLAN_ONLY}"`)
}
if (!IS_BRANCH && typeof REQUIRE_APPROVAL !== 'boolean') {
  throw new Error(`increment-build-loop: config.requireApproval must be a boolean — got "${REQUIRE_APPROVAL}"`)
}
const EXPLICIT_IDS = CFG.increments
const idListOk =
  Array.isArray(EXPLICIT_IDS) && EXPLICIT_IDS.length > 0 && EXPLICIT_IDS.every((id) => typeof id === 'string' && id.trim())
if (EXPLICIT_IDS !== null && !idListOk) {
  throw new Error(
    `${WORKFLOW_NAME}: config.increments must be null to drain the backlog, or a non-empty list of increment ids — got ${JSON.stringify(EXPLICIT_IDS)}`
  )
}
if (STOP_AFTER !== 'all' && (!Number.isInteger(STOP_AFTER) || STOP_AFTER <= 0)) {
  throw new Error(
    `${WORKFLOW_NAME}: config.stopAfter must be a positive integer or "all" — it counts increments that LANDED. Got ${JSON.stringify(STOP_AFTER)}`
  )
}
if (PLAN_ONLY && EXPLICIT_IDS === null) {
  throw new Error(
    `${WORKFLOW_NAME}: config.planOnly needs an explicit config.increments list. A plan does not change what \`tim backlog next\` returns, so a planOnly drain would plan the same increment for ever`
  )
}

const REPOS = CFG.repos
const WORKSPACE_KEY = 'workspace'
const WORKSPACE_PATH = '.'
const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

const configuredKeys = isPlainObject(REPOS) ? Object.keys(REPOS) : []
const malformedRepoKeys = configuredKeys.filter((key) => !/^[a-z]+$/.test(key))
if (configuredKeys.length === 0 || malformedRepoKeys.length > 0) {
  const keyRule = IS_BRANCH ? 'a lower-case word' : `a lower-case word, "${WORKSPACE_KEY}" for the workspace repo itself`
  throw new Error(
    `${WORKFLOW_NAME}: config.repos must map at least one repo key to its "path" and "github", copied from the backlog envelope's repos. Each key is ${keyRule} — got ${JSON.stringify(REPOS)}`
  )
}
if (IS_BRANCH && configuredKeys.includes(WORKSPACE_KEY)) {
  throw new Error(
    `${WORKFLOW_NAME}: lifecycle "branch" never branches the workspace repo, so config.repos must not name "${WORKSPACE_KEY}". Drop it from three places that have to agree: config.repos, the backlog envelope's repos, and every row's repos. The spec still lands on this branch without it — the land stage commits \`openspec/\` on whatever branch the workspace is on. Anything else a row writes in the workspace is gated with tim's own rungs and committed and pushed with the row by the done stage`
  )
}

const REPO_KEYS = configuredKeys

const repoPathOk = (key, path) =>
  typeof path === 'string' && (key === WORKSPACE_KEY ? path === WORKSPACE_PATH : /^repos\/[^/]+$/.test(path))

for (const key of REPO_KEYS) {
  const entry = REPOS[key]
  const pathOk = repoPathOk(key, entry?.path)
  const githubOk = typeof entry?.github === 'string' && /^[^/\s]+\/[^/\s]+$/.test(entry.github)
  if (!pathOk || !githubOk) {
    throw new Error(
      `increment-build-loop: config.repos.${key} must give a workspace-relative "path" like "repos/trade-imports-animals-frontend" ("." for the "${WORKSPACE_KEY}" key alone) and a "github" owner/name slug like "DEFRA/trade-imports-animals-frontend" — got ${JSON.stringify(entry)}`
    )
  }
  const approval = entry.requireApproval
  if (approval !== undefined && typeof approval !== 'boolean') {
    throw new Error(
      `${WORKFLOW_NAME}: config.repos.${key}.requireApproval must be true or false, or left out — got ${JSON.stringify(approval)}`
    )
  }
  if (IS_BRANCH && approval === true) {
    throw new Error(
      `${WORKFLOW_NAME}: config.repos.${key}.requireApproval gates a merge, and lifecycle "branch" merges nothing. Leave it out`
    )
  }
}

const WORKSPACE_CONFIGURED = REPO_KEYS.includes(WORKSPACE_KEY)
const APPROVAL_REPO_KEYS = REPO_KEYS.filter((key) => REPOS[key].requireApproval === true)

const LEGACY_REPO_KEYS = ['frontend', 'backend', 'tests']
const IS_LEGACY_KEYS =
  REPO_KEYS.length === LEGACY_REPO_KEYS.length && LEGACY_REPO_KEYS.every((key) => REPO_KEYS.includes(key))

const FRONTEND_CHANGE_SETS = {
  'repos/trade-imports-animals-frontend': [
    { set: 'sets/live-animals', prefix: 'live-animals' },
    { set: 'sets/germinal-products', prefix: 'germinal-products' }
  ],
  'repos/trade-imports-plants-frontend': [{ set: 'sets/high-risk-plants', prefix: 'plants' }]
}
const FRONTEND_CHANGE_PATHS = Object.keys(FRONTEND_CHANGE_SETS)
const FRONTEND_CHANGE_KEYS = REPO_KEYS.filter((key) => FRONTEND_CHANGE_PATHS.includes(REPOS[key].path))

const TESTS_REPO_PATH = 'repos/trade-imports-ins-tests'
const TESTS_IMAGE_WORKFLOW = 'publish-branch.yml'
const TESTS_KEY = REPO_KEYS.find((key) => REPOS[key].path === TESTS_REPO_PATH)

const MODEL_DEFAULTS = { think: 'opus', code: 'sonnet', light: 'haiku' }
const MODEL_TIERS = Object.keys(MODEL_DEFAULTS)
const KNOWN_MODEL_ALIASES = ['opus', 'sonnet', 'haiku']

const RAW_MODELS = CFG.models
if (RAW_MODELS === null || typeof RAW_MODELS !== 'object' || Array.isArray(RAW_MODELS)) {
  throw new Error(`${WORKFLOW_NAME}: config.models must be an object, {} for the recommended default on every tier — got ${JSON.stringify(RAW_MODELS)}`)
}

const MODEL_KEYS = [...MODEL_TIERS, 'heavy']
const unknownModelKeys = Object.keys(RAW_MODELS).filter((key) => !MODEL_KEYS.includes(key))
if (unknownModelKeys.length > 0) {
  throw new Error(`${WORKFLOW_NAME}: config.models has no tier named ${unknownModelKeys.join(', ')} — the tiers are think, code, light, plus the deprecated alias heavy`)
}

for (const key of MODEL_KEYS) {
  const value = RAW_MODELS[key]
  if (value === undefined) continue
  if (value === 'inherit' || KNOWN_MODEL_ALIASES.includes(value)) continue
  throw new Error(`${WORKFLOW_NAME}: config.models.${key} must be one of ${KNOWN_MODEL_ALIASES.join(', ')}, or "inherit" for the session model — got ${JSON.stringify(value)}`)
}

const givenModel = (tier) => RAW_MODELS[tier] ?? (tier !== 'light' ? RAW_MODELS.heavy : undefined) ?? MODEL_DEFAULTS[tier]

const RESOLVED_MODELS = Object.fromEntries(
  MODEL_TIERS.map((tier) => {
    const given = givenModel(tier)
    return [tier, given === 'inherit' ? null : given]
  })
)

log(
  `${WORKFLOW_NAME}: models — think ${RESOLVED_MODELS.think ?? 'inherit (session model)'}, code ${RESOLVED_MODELS.code ?? 'inherit (session model)'}, light ${RESOLVED_MODELS.light ?? 'inherit (session model)'}`
)

const withTier = (tier) => (opts) => (RESOLVED_MODELS[tier] ? { ...opts, model: RESOLVED_MODELS[tier] } : opts)
const think = withTier('think')
const code = withTier('code')
const light = withTier('light')

const RIGOUR_RULES = {
  full: {
    planTier: 'think',
    planReview: 'twice',
    styleReviewers: true,
    reviewScope: 'group',
    consistencyReview: true,
    verifyFindings: true
  },
  standard: {
    planTier: 'think',
    planReview: 'structural',
    styleReviewers: false,
    reviewScope: 'group',
    consistencyReview: true,
    verifyFindings: true
  },
  fast: {
    planTier: 'code',
    planReview: 'none',
    styleReviewers: false,
    reviewScope: 'whole',
    consistencyReview: false,
    verifyFindings: false
  }
}

const rulesOf = (rigour) => (IS_BRANCH ? RIGOUR_RULES[rigour] : { ...RIGOUR_RULES[rigour], styleReviewers: true })

const rigourSummary = (rigour) => {
  const planReviewPhrases = {
    twice: 'reviewed and revised, then its findings re-checked',
    structural: 'reviewed once, and its findings re-checked when one is structural or the review names none',
    none: 'no plan review'
  }
  const rules = rulesOf(rigour)
  return [
    `a ${rules.planTier}-tier plan, ${planReviewPhrases[rules.planReview]}`,
    rules.styleReviewers ? 'style reviewers' : "no style reviewers on the row but one across the theme's whole change",
    rules.reviewScope === 'whole' ? 'one reviewer across the whole change' : 'a code reviewer per (repo, language) group',
    rules.consistencyReview ? 'a consistency review' : 'no consistency review',
    rules.verifyFindings ? 'and findings verified before the judge' : 'and findings verified by the judge itself'
  ].join(', ')
}

log(`${WORKFLOW_NAME}: rigour ${RIGOUR} — ${rigourSummary(RIGOUR)}`)

const RUN_WITH_BASH = `- The Bash tool is loaded in every stage. Run each command your task names with it. Never report the result of a
  command you have not run, and never report Bash or any tool as missing without first calling it.`

const FALLBACK_WORKSPACES = [
  '~/git/defra/trade-imports-workspace',
  '~/git/defra/trade-imports-animals-workspace',
  '~/git/defra/trade-imports-animals'
]
const WORKSPACE_SOURCES = ['config', 'session', 'project', 'fallback']
const LOOP_SCRIPT = '.claude/skills/requirements-pipeline/workflow/increment-build-loop.js'

const workspaceCheckStep = (root) =>
  `then \`ls ${root}/${LOOP_SCRIPT}\`, which must exit zero, or that folder is not the workspace`

const configuredWorkspaceSteps = (root) =>
  `config.workspace names the workspace, so use that and nothing else:
1. \`git -C ${root} rev-parse --show-toplevel\`, ${workspaceCheckStep(root)}.
Report \`abs\` as exactly what git printed, \`tilde\` as \`${root}\` and \`from\` as "config".
If either command fails, report ok:false. Do NOT try any other folder.`

const resolvedWorkspaceSteps = () =>
  `Try each of these in order and stop at the first that works:
1. From the folder this session started in, with no -C: \`git rev-parse --show-toplevel\`, ${workspaceCheckStep('<the ~/ form of what it printed>')}. \`from\` is "session".
2. \`printenv CLAUDE_PROJECT_DIR\`; when it prints a folder, \`git -C "$CLAUDE_PROJECT_DIR" rev-parse --show-toplevel\`, ${workspaceCheckStep('<the ~/ form of what it printed>')}. \`from\` is "project".
${FALLBACK_WORKSPACES.map((c, i) => `${i + 3}. \`git -C ${c} rev-parse --show-toplevel\`, ${workspaceCheckStep(c)}. \`from\` is "fallback".`).join('\n')}
For steps 1 and 2, run \`printenv HOME\` once: the ~/ form is what git printed with that home folder replaced by \`~\`.
A folder outside the home folder has no ~/ form, so that step does not work: go on to the next.
Report \`abs\` as exactly what git printed and \`tilde\` as the ~/ form (for steps 3 onward, the path you passed to -C).`

const STARTED_AT_FORMAT = /^\d{8}T\d{6}Z$/

const WORKSPACE_SCHEMA = {
  type: 'object',
  required: ['ok', 'abs', 'tilde', 'from', 'startedAt', 'machineConfig', 'workers', 'summary'],
  properties: {
    ok: { type: 'boolean' },
    abs: { type: 'string', description: 'Absolute path of the workspace checkout, starting with /' },
    tilde: { type: 'string', description: 'The SAME root written with a leading ~/ — this one goes in Bash commands' },
    from: { type: 'string', enum: WORKSPACE_SOURCES, description: 'Which step found the workspace' },
    startedAt: { type: 'string', description: 'Exactly what `date -u +%Y%m%dT%H%M%SZ` printed, such as 20261001T091500Z' },
    machineConfig: {
      type: ['string', 'null'],
      description: '`result.config` from `tim build workers --json`, exactly as printed: a path, or null'
    },
    workers: {
      type: 'object',
      additionalProperties: { type: 'integer' },
      description: '`result.workers` from `tim build workers --json`, copied key for key: {} when it printed {}'
    },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const workspace = await agent(
  `Resolve THIS machine's workspace root and report it, with the time. That is your whole job.
ONE Bash call per command.
${CONFIGURED_ROOT === null ? resolvedWorkspaceSteps() : configuredWorkspaceSteps(CONFIGURED_ROOT)}
tilde MUST begin with \`~/\`, because a literal /Users/... path in a Bash command is DENIED.
Then run \`date -u +%Y%m%dT%H%M%SZ\` and report exactly what it printed as \`startedAt\`.
Then run \`tim build workers --workspace <tilde> --json\` and copy its \`result.config\` as
\`machineConfig\` and its \`result.workers\` as \`workers\`, every key and number exactly as printed. If it exits
non-zero, report ok:false and quote its error message in your summary.
If none of them works, report ok:false. Do NOT guess a path and do NOT invent a home directory.
No Grep/Glob tools. One command per Bash call.
${RUN_WITH_BASH}`,
  light({ label: 'workspace', phase: 'Baseline', schema: WORKSPACE_SCHEMA })
)

if (!workspace || !workspace.ok || !workspace.abs?.startsWith('/') || !workspace.tilde?.startsWith('~/')) {
  throw new Error(
    `${WORKFLOW_NAME}: could not resolve the workspace root. Launch from the workspace clone, or pass config.workspace as its tilde path. ${workspace ? workspace.summary : 'the resolver agent failed'}`
  )
}
if (!STARTED_AT_FORMAT.test(workspace.startedAt ?? '')) {
  throw new Error(
    `${WORKFLOW_NAME}: the workspace agent reported no start time in the form 20261001T091500Z — got ${JSON.stringify(workspace.startedAt)}. The run's id, which every stack lease names, comes from it`
  )
}

const ABS = workspace.abs.replace(/\/+$/, '')
const TILDE = CONFIGURED_ROOT ?? workspace.tilde.replace(/\/+$/, '')
log(`${WORKFLOW_NAME}: workspace ${TILDE}, from ${CONFIGURED_ROOT === null ? workspace.from : 'config'}`)

const RUNG_KEY = /^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/
const badWorkerEntries = Object.entries(workspace.workers ?? {}).filter(
  ([rung, count]) => !RUNG_KEY.test(rung) || !Number.isInteger(count) || count < 1
)
if (typeof workspace.workers !== 'object' || workspace.workers === null || badWorkerEntries.length > 0) {
  throw new Error(
    `${WORKFLOW_NAME}: the workspace agent relayed this machine's worker counts in the wrong shape — got ${JSON.stringify(workspace.workers)}. Run \`tim build workers --json\` by hand to see what it should have copied`
  )
}
const MACHINE_WORKERS = workspace.workers

const RUN_ID = `ibl-${workspace.startedAt}`
log(`${WORKFLOW_NAME}: run ${RUN_ID}`)
log(
  `${WORKFLOW_NAME}: this machine's worker counts, from ${workspace.machineConfig ?? 'no settings file'}: ${JSON.stringify(MACHINE_WORKERS)}`
)

const WORKAREA = `${ABS}/workareas/${WORKAREA_REL}`
const WORKAREA_TILDE = `${TILDE}/workareas/${WORKAREA_REL}`
const BACKLOG = `${WORKAREA}/backlog.json`
const BACKLOG_TILDE = `${WORKAREA_TILDE}/backlog.json`
const PLANS = `${WORKAREA}/plans`

const setRow = (id, flags) => `tim backlog set ${WORKAREA_REL} ${id} ${flags} --workspace ${TILDE} --json`
const SET_ROW_RULE = `WRITING TO THE BACKLOG: never Edit ${BACKLOG} by hand. Every write is one \`tim backlog set\` call, shown
where it is needed. It exits non-zero and says why if the write is refused — report that, do not work around it.`
const SKILLS = ABS + '/.claude/skills'
const BRIEFS = ABS + '/.claude/skills/requirements-pipeline/workflow/codex'
const BRIEFS_TILDE = TILDE + '/.claude/skills/requirements-pipeline/workflow/codex'
const jiraTransition = (key, statusOrList) => `tim jira transition ${key} ${statusOrList} --workspace ${TILDE} --json`

const REPO_PATH = Object.fromEntries(REPO_KEYS.map((key) => [key, REPOS[key].path]))
const GH_REPO = Object.fromEntries(REPO_KEYS.map((key) => [key, REPOS[key].github]))

const isWorkspaceRepo = (key) => REPO_PATH[key] === WORKSPACE_PATH
const repoTilde = (key) => (isWorkspaceRepo(key) ? TILDE : `${TILDE}/${REPO_PATH[key]}`)
const repoAbs = (key) => (isWorkspaceRepo(key) ? ABS : `${ABS}/${REPO_PATH[key]}`)

const repoTable = Object.entries(REPO_PATH)
  .map(([k, v]) => (isWorkspaceRepo(k) ? `${k}=${v} (the workspace root, \`${TILDE}\`)` : `${k}=${v}`))
  .join(', ')
const ghTable = Object.entries(GH_REPO)
  .map(([k, v]) => `${k}=${v}`)
  .join(', ')

const LEGACY_ITS_REPOS = `ITS REPOS: the increment's \`repos\` list. Where it has none, an older backlog's \`repo\` field: \`both\` means backend,
frontend and tests; any other value means that repo plus tests. Where it has neither, all three: ${REPO_KEYS.join(', ')}.`

const KEYED_ITS_REPOS = `ITS REPOS: the increment's \`repos\` list, in the order it is written: that order is the increment's MERGE ORDER.
Where it has none, an older backlog's \`repo\` field: a configured key means that repo alone, and \`both\` means every
configured repo. Where it has neither, every configured repo, in this order: ${REPO_KEYS.join(', ')}.`

const FULL_REPO_RULE = `REPO PATHS: ${repoTable}. An increment is a full-stack slice: it is built, reviewed and proved in
every repo it touches at once, on the SAME branch name in each (CLAUDE.md rule 2, cross-repo branch parity).
${IS_LEGACY_KEYS ? LEGACY_ITS_REPOS : KEYED_ITS_REPOS}
Listing a repo the change leaves alone costs nothing — no change means no commit and no PR.`

const BRANCH_REPO_RULE = `REPO PATHS: ${repoTable}. This run builds straight onto \`${BASE_BRANCH}\`, which already exists in
every one of them with an open pull request. No stage creates a branch or a pull request.
ITS REPOS: the increment's \`repos\` list, exactly as written. \`[]\` means it changes no backlog repo: its output is in
the workspace repo itself (under workareas/), which is not a backlog repo and which the done stage commits. Where the
row has no \`repos\` at all, every configured repo: ${REPO_KEYS.join(', ')}.
THE WORKSPACE'S OWN CODE: any row may change the workspace repo as well — tim, docs, skills. Leave those edits in the
working tree, never staged or committed, and report each as \`${WORKSPACE_KEY}:<path relative to the workspace root>\`.
Every gate command carries \`--with-workspace-changes\`, so the gate runs tim's own rungs whenever the workspace has a
change of its own, and the done stage commits and pushes every file \`tim build workspace-changes\` lists with the row.`

const REPO_RULE = IS_BRANCH ? BRANCH_REPO_RULE : FULL_REPO_RULE

let workspaceInIncrement = null
const buildsWorkspace = () => workspaceInIncrement !== null

const workspaceCarriedFrom = (started) => {
  const named = started.preexistingDirty ?? []
  const summary = started.preexistingDirtySummary
  return {
    carried: named,
    outsideWorkareas: summary?.outsideWorkareas ?? named.length,
    underWorkareas: summary?.underWorkareas ?? 0,
    listedIn: summary?.listedIn ?? null
  }
}

const carriedNamedInFull = () => workspaceInIncrement.carried.length >= workspaceInIncrement.outsideWorkareas

const carriedListFile = () => `${TILDE}/${workspaceInIncrement.listedIn}`

const carriedList = (carried) => (carried.length > 0 ? carried.map((path) => `  - ${path}`).join('\n') : '  (none)')

const carriedRest = () => {
  const { carried, outsideWorkareas, underWorkareas, listedIn } = workspaceInIncrement
  const unnamed = outsideWorkareas - carried.length
  const lines = [
    unnamed > 0 ? `  - and ${unnamed} more outside \`workareas/\`` : null,
    underWorkareas > 0 ? `  - and ${underWorkareas} under \`workareas/\`, which the rule above already covers` : null
  ].filter(Boolean)
  if (lines.length === 0 || !listedIn) return ''
  return `\n${lines.join('\n')}\n  \`${carriedListFile()}\` lists every one of them. Read it with \`grep\` for the paths you mean to touch; never print it whole.`
}

const workspaceCleanLine = () =>
  carriedNamedInFull()
    ? `lists nothing outside \`workareas/\` and that list`
    : `lists nothing outside \`workareas/\`, that list and the file that lists the rest`

const workspaceRepoRule = () =>
  buildsWorkspace()
    ? `
THE WORKSPACE REPO is one of this increment's repos, under the key \`${WORKSPACE_KEY}\`. Its repo path is the workspace
root itself, \`${TILDE}\` (\`.\` in the repo table): \`git -C ${TILDE} ...\`, \`npm --prefix ${TILDE}/tim ...\`. It is on
\`${workspaceInIncrement.branch}\` like the others, but it is never clean, because it carries this run's own state and
somebody's work in progress across every branch switch. In the workspace repo:
- Never edit, stage, commit, stash, restore or delete anything under \`workareas/\` — this run's backlog, plans and logs
  live there — unless the increment's row names that exact path.
- Never edit, stage, commit, stash, restore or delete any of these files. They were uncommitted before the increment
  started and are not its work:
${carriedList(workspaceInIncrement.carried)}${carriedRest()}
- Its tree counts as clean when \`git -C ${TILDE} status --short\` ${workspaceCleanLine()}.
- Stage and commit only by explicit path: \`git -C ${TILDE} add -- <path>\` and \`git -C ${TILDE} commit -m "<message>" -- <paths>\`.
  Never \`add -A\`, \`add .\`, \`commit -a\` or a commit without a pathspec: the index may already hold somebody else's file.
- Never edit this loop's own script, \`${LOOP_SCRIPT}\`, unless the row names it. A running loop never re-reads it, so a
  change there takes effect from the next launch only: a planner says so under risks.
- A change to tim, gates.json or the stack scripts takes effect at once: every tim call and gate run for the rest of this
  increment uses the copy on this branch.`
    : ''

const ciFixerWorkspaceRule = () =>
  buildsWorkspace()
    ? ''
    : `
THE WORKSPACE REPO (\`${TILDE}\`) always carries uncommitted files that are not this increment's: this run's backlog, plans
and logs under \`workareas/\`, and often somebody's work in progress. If your fix must change it:
- Never edit, stage, commit, stash, restore or delete anything under \`workareas/\`, or any file that was already
  uncommitted before you started — \`git -C ${TILDE} status --short\` shows them; note them before you edit anything.
- Stage and commit only the files you changed, by explicit path: \`git -C ${TILDE} add -- <path>\` and
  \`git -C ${TILDE} commit -m "<message>" -- <paths>\`. Never \`add -A\`, \`add .\`, \`commit -a\` or a commit without a pathspec.
- Never edit this loop's own script, \`${LOOP_SCRIPT}\`.`

const repoStateLog = (id, stage) => `${WORKAREA_TILDE}/logs/${id}-${stage}-repo-state.json`

const repoStateCommand = (keys, { branch, logFile }) =>
  `tim workspace repo-state --repos ${keys.map((key) => `${key}:${REPO_PATH[key]}`).join(',')}${branch ? ` --branch ${branch}` : ''} --workspace ${TILDE} --json > ${logFile} 2> ${logFile.replace(/\.json$/, '.err')}`

const REPO_STATE_FIELDS = `It is one JSON line. \`result.repos[]\` gives each repo's \`key\`, \`path\`, \`branch\`, \`dirty\`, \`changed\` (each
path with its two \`git status\` letters), \`staged\` and \`merging\`, and with --branch \`onBranch\`, \`head\` and \`branchHead\`.
Decide from those fields. Never run \`git status\` or \`rev-parse\` to decide which repos changed or which branch one is on.`

const changedReposRule = (id, stage, branch) => {
  const keys = REPO_KEYS.filter((key) => key !== WORKSPACE_KEY || buildsWorkspace())
  const workspaceLine = buildsWorkspace()
    ? `\nIn the workspace repo, only changes THE WORKSPACE REPO rule leaves to this increment count.`
    : WORKSPACE_CONFIGURED
      ? `\nThe workspace repo is not one of this increment's repos: leave it alone, except as THE BEHAVIOUR SPEC says.`
      : ''
  return `WHICH REPOS: read every configured repo's state from tim, once:
\`${repoStateCommand(keys, { branch, logFile: repoStateLog(id, stage) })}\`
Read that file once. ${REPO_STATE_FIELDS}
Act on each repo whose \`dirty\` is true.${workspaceLine}`
}

const SPEC_RULE = `THE BEHAVIOUR SPEC: an increment may also change \`${TILDE}/openspec/\`, the workspace repo's own spec and
coverage, which every row's spec sync writes and leaves uncommitted. The workspace is not a configured repo and is never
branched: act on \`openspec/\` ONLY, on whatever branch the workspace is on, and never on anything else in the
workspace — not the backlog, not the plans, not the logs. See what it holds with
\`git -C ${TILDE} status --short -- openspec/\`.`

// >>> house-rules
const HOUSE_RULES = `**Comments**

- Write code that needs no comment. If a name or an extracted function can say it, rename or extract instead.
- A comment describes only the lines directly below it. Never describe callers, other modules, the backend, a library, the UI or a test. No counts: "the one row", "the only caller".
- Rationale goes in the repo's \`docs/\` or the behaviour spec, never in code.
- A comment that explains a name means the name is wrong. Rename, then delete the comment in the same change.
- When a comment is stale, delete it. Do not reword it.
- A marker that a test or tool reads is not a comment to delete.
- Doc comments (JSDoc, Javadoc) only state the contract of an exported public API. None on internal helpers.
- Config files (\`application*.yml\`, \`.env\`, compose files) are the exception to keeping rationale in \`docs/\`: a short comment may say why a value is set, or warn against changing it, when the key cannot say so. It must be true of the lines below it, and the full reasoning still lives in \`docs/\`.
- Bad: \`// Hapi validates the full payload before route handlers run, so the token is guaranteed present.\` Good: no comment. The route's \`validate.payload\` schema already says it.

**Ids and history**

- No ticket keys (\`EUDPA-565\`), backlog, ruling or acceptance-criteria ids (\`c-201\`, \`inc-010\`), release names ("Design Release 2.1") or session words ("the real service") in code, comments or test titles.
- No history. No before/after narration, no "renamed from", no \`REMOVED_*\` constants, no names like \`…WhenTheDocumentWasWrittenBeforeTheChange\`. Code states how things are now; git holds how they were.
- Prove a removal with an exact positive assertion. Bad: \`expect(page.getByText(REMOVED_INTERNAL_REFERENCE_LIMIT)).toHaveCount(0)\`. Good: \`expect(field).toHaveAccessibleDescription(copy.internalReference.hint)\`.

**Names**

- A name predicts what the code returns and what it changes. Read the body, then check the name told you both.
- A name's value word covers every value the code can return. Bad: \`countryNameOf(countries, code)\`, which can return a code. Good: \`countryLabelOf\`, the label shown: the name, else the code.
- Nothing (null or undefined) and an expected error, such as not found, are not part of a name. No suffix names them or a fallback: not \`…OrNull\`, \`…OrUndefined\`, \`…OrNotFound\` or \`…OrAddressBook\`. Bad: \`addressFieldTextOrNull\`, \`liveAddressOrNotFound\`. Good: \`addressFieldText\`, \`loadLiveAddress\`.
- Rename only when the name mispredicts. A name whose value word covers what the code returns, and that says what it changes, stays, even when another name would read better.
- Name a parameter or local for what it holds at that point. Bad: \`id\` and \`returnTo\` for an address id and a return that has passed its checks. Good: \`addressId\` and \`honouredReturn\`.
- Bad: \`// c-201: an amendment opens with no errors; Continue refused shows them.\` above \`const holdsSilently = readOnly || (isAmend && !refused)\`. Good: no comment, and a name that says the page hides answer errors for submitted, template and unrefused amend states.
- Bad: \`linesDroppedBy(lines, type)\` returning \`{ kept, removed }\`. Good: \`keepLinesAllowedBy(lines, type)\`.
- Bad: \`report()\` that also clears expired faults. Good: clear them where a name says so, and let \`report()\` only read.
- No metaphors. Bad: \`lightenRemote()\`. Good: \`excludeGhPagesFromFetch()\`.
- No positional boolean flags. Bad: \`saveActions(true, false)\`. Good: \`saveActions({ readOnly: true })\`.
- One concept, one name, from request header to repository and across twin repos. Bad: \`User-Id\`, \`userId\`, \`ownerId\` and "actor id" for one person.
- A rename covers the concept's whole vocabulary: keys, variables, copy keys, test titles. Search for the concept word, not only the old identifier.

**Structure**

- One rule, one owner: each display or business rule lives in one function, mirrored in each twin repo. Bad: three formatters for one port label.
- Extend the mechanism that exists. Do not add a second one beside it. When a new class or path mirrors one you are editing, extract the shared part in the same change.
- Pages belong to their set. Each set (live animals, germinal products, plants) keeps its own full copy of every page it shows: controller, template, copy and validation. Keep the copy even when two sets' pages are identical, so one set's page can change without touching the other. Never extract a page that two sets show into \`shared/\` with a per-set binding, flag or branch. That grows into one page with a conditional for every flow. Only the framework every set runs on is shared, and it knows nothing about a set: the engine, flow, kit, layout and error templates, paths, paging, the generic validators and test plumbing (sign-in, the accessibility check, base page objects). Anything that carries a page, page wording, a business rule or a page-specific test helper stays inside its set, even when it looks set-neutral: an arrival date window, upload limits, an address summary, a totals card, action slugs. The rule above on extracting a shared part applies inside one set, and to the framework. Bad: \`shared/origin-page/controller.js\` bound by each set. Good: \`sets/live-animals/…/origin/\` and \`sets/germinal-products/…/origin/\`, each complete.
- A pipeline whose callbacks branch or take several steps gets named helpers, so the top function reads as a few named steps.
- Build only what this change makes reachable.
- A literal value used by one function lives in that function. Module scope is for values the module shares, and for module set-up such as a logger, a template path or a value a test imports.
- A scope you are given limits which files you open, never which lines of an opened file you fix. Every file you touch meets these rules in full.

**Design**

- Build copy, layout and components as the design source sets them: the prototype, a design release or a ticket's acceptance criteria. Code that differs from its design source is a correctness finding.
- A review raises a \`design\` finding, the question for the designer and never a code fix, when a guide such as the GDS style guide disagrees with what the design source sets, when the design source sets two different things for one element (two labels for one field on two pages), or when the code had to choose copy, layout or a component for a case the design source does not show.
- Read the design source before you raise or judge a \`design\` finding. A backlog row's \`sources\` name it and the workarea's \`sources.json\` gives its location and the commit to read it at. "I could not confirm what the design source sets" never raises one and never refutes one: read it.
- A \`design\` finding carries everything the designer decides from: the design source quoted at file:line, as a permalink at the commit read when it is a public repo; the code quoted at file:line; the guide's rule with a link, when a guide disagrees; and the question with the options it leaves, such as "keep 'X', or change to 'Y'?".
- Bad: "The edit label may differ from the prototype. I could not confirm which label it sets." Good: "The prototype labels the name field 'Name or organisation' on the add page (\`consignment-manual-address-fields.html:9\`) and 'Name or organisation name' on the edit page (\`address-book-manual-address-fields.html:9\`), and the code copies both (\`copy.en.js:54\`, \`:36\`). For the designer: should both pages use one label, and which?"

**Tests**

- Set-up used by two tests goes in the shared test helper. Promoting a helper deletes the local copies.
- A test title states what its assertions prove. Bad: titled "flips status to submitted" while asserting \`SUBMITTED_ACTION_REQUIRED\`.
- A test must fail without the change it covers.
- Test behaviour through inputs and outputs. Mock only at the boundary the code does not own: the network, the database, the filesystem, the clock. Never mock your own modules. No spy assertions (\`toHaveBeenCalledWith\`) unless the call is itself the external side effect.
- Fix a flaky assertion. Never delete or loosen it, and never add a test only to raise coverage.

**Logging and errors**

- Every branch that changes an outcome (refusal, redirect, retry, fallback, state switch) logs once, with the ids support searches by. A user's own input error shown back on the form is not one: do not log it. Another service refusing what this one accepted is: log it at warn.
- The message is fixed text. Put each piece of context in the field \`docs/best-practices/logging.md\` maps for it, and a value no field holds in \`tenant.message\`. Bad: \`log.warn("Message {} left for retry", messageId)\`. Good: a fixed "Message left for retry" with the message id in \`tenant.message\`.
- Log the throwable (Java) or \`{ err }\` (pino), never only its message, unless the failure is rethrown and logged in full where it is handled: then the line that rethrows it carries only \`error.type\` and \`error.message\` (\`docs/best-practices/java/spring-boot.md\` §15). Bad: \`log.atWarn().addKeyValue(LogFields.ERROR_MESSAGE, classified.getMessage()).log("Retryable error, message left for retry")\`. Good: \`LogFields.withTenantMessage(log.atWarn(), NamedValuesText.of("messageId", messageId)).setCause(classified).log("Retryable error, message left for retry")\`.
- No personal or sensitive data, bodies included, in any field at any level, apart from the excerpt \`docs/best-practices/logging.md\` Rule 6 allows.
- No empty catch. \`.catch(() => undefined)\` hides the failure it swallows.`
// <<< house-rules

const HOUSE_RULES_FILE = `${TILDE}/.claude/rules/code-quality.md`

const houseRulesFor = (duty) => `THE HOUSE RULES bind ${duty}. They win over any guide, exemplar, recipe, plan or neighbouring file
that says otherwise. A breach is a defect to fix in this change: "taste", "pre-existing", "out of scope" and "a nearby
file does it" are never reasons to keep one. The full rules and their detail: ${HOUSE_RULES_FILE} — read it in full.
${HOUSE_RULES}
`

const HOUSE_RULES_TO_WRITE = houseRulesFor('every line of code, comment, name, test title and log line you write')
const HOUSE_RULES_TO_PLAN = houseRulesFor(
  'the code this plan leads to: every decision, home and owner it records, and every test it asks for'
)
const HOUSE_RULES_TO_JUDGE = houseRulesFor('every line of code, comment, name, test title and log line you judge')
const HOUSE_RULES_TO_REPAIR = houseRulesFor(
  'every repair you make: every line of code, comment, name, test title and log line you write'
)

const SPEC_PREFIXES = ['live-animals', 'germinal-products', 'plants', 'ins', 'admin']

const SPEC_SET_NAMES = {
  'live-animals': 'animals',
  'germinal-products': 'germinal',
  plants: 'plants',
  ins: 'ins',
  admin: 'admin'
}

const SPEC_PREFIXES_BY_REPO_PATH = {
  'repos/trade-imports-animals-frontend': ['live-animals', 'germinal-products'],
  'repos/trade-imports-animals-backend': ['live-animals', 'germinal-products'],
  'repos/trade-imports-plants-frontend': ['plants'],
  'repos/trade-imports-plants-backend': ['plants'],
  'repos/trade-imports-ins-frontend': ['ins'],
  'repos/trade-imports-ins-backend': ['ins'],
  'repos/trade-imports-address-book': ['ins'],
  'repos/trade-imports-ins-administration': ['admin']
}

const SPEC_WHOLE_CAPABILITY = `Validation and lint judge the WHOLE capability, not only your lines, so a failure in a
   capability this row writes is this row's to fix even where it predates the row: an over-long requirement, a scenario
   missing, a lint finding. Fix it in place by ${ABS}/openspec/config.yaml's rules, keeping the behaviour it states:
   tighten the wording, or move examples and edge cases into scenarios. Never delete or weaken a requirement to make it
   pass, and never report such a failure as pre-existing and leave it.`

const SPEC_PREFIX_TABLE = `WHICH PREFIX, by repo and set:
- \`trade-imports-animals-frontend\`: a change under \`sets/live-animals\` → \`live-animals/\`; under \`sets/germinal-products\`
  → \`germinal-products/\`. They are sibling sets: never spec germinal behaviour under \`live-animals/\`, or the reverse,
  even where a germinal page began as a copy.
- \`trade-imports-plants-frontend\` and \`trade-imports-plants-backend\` → \`plants/\`.
- \`trade-imports-ins-frontend\`, \`trade-imports-ins-backend\` and \`trade-imports-address-book\` → \`ins/\`.
- \`trade-imports-ins-administration\` → \`admin/\`.
- \`trade-imports-animals-backend\` → the prefix of the journey whose notification it changes (\`live-animals/\` or
  \`germinal-products/\`), or \`admin/\` for what an operator sees.
- Any other repo — reference data, the gateway, a stub, the schemas — → the prefix whose observable behaviour the change
  alters, or none. A tests-repo change adds or moves coverage links; it changes no spec text on its own.`

const SPEC_RECORDS = `WHAT THE SPEC RECORDS (${ABS}/openspec/config.yaml owns this): observable behaviour only — what a user, an
operator or another system sees. That is each page's exact title (its H1, from the \`title\` key in its copy files,
not its legend), the question it asks and the controls it offers, any wording a requirement or scenario quotes (a hint,
an error message, a caption, a button), which pages are offered and in what order (journey-flow), which questions apply
given earlier answers (journey-obligations), task-list rows and section captions, the browser page title, and the
dashboard, lifecycle, event and API behaviour a capability states. It never records selectors, routes, CSS classes,
files, modules or test names. So a WORDING change is spec'd wherever a title, a Purpose, a requirement or a scenario
states that wording; a CONTENT change is spec'd when it changes what a page shows or asks; a LAYOUT change is spec'd
when it changes page order, what a page offers or groups, or a caption — and pure styling (spacing, colour, a class)
that changes none of those is not.`

const SPEC_SYNC_LINE = `\`Spec sync: <capability path> (<n> scenarios), … — validate green, lint clean\`, naming
   every capability written and each one removed as \`deleted: <capability path>\`, or \`Spec sync: none — <reason>\``

const specSkillStep = () =>
  FRONTEND_CHANGE_KEYS.length
    ? `Where the change was made through ${SKILLS}/frontend-change/SKILL.md, its Step 5 is how the spec is written:
   follow it, as the line about that skill above says, then run step 3's lint as well. Otherwise do`
    : 'Do'

const SPEC_SYNC_REASON_CHECKED_BY_REVIEWER =
  'The consistency reviewer checks that reason and the ladder validates the write again.'

const SPEC_SYNC_REASON_CHECKED_BY_LADDER = 'The ladder checks that reason and judges the write.'

const specSyncDuty = (rigour) => `
THE BEHAVIOUR SPEC — EVERY ROW KEEPS IT CURRENT, whatever its repos. It lives in the workspace repo, \`${TILDE}/openspec/\`.
${SPEC_RECORDS}
${SPEC_PREFIX_TABLE}
1. Work out which observable behaviour this row changed, from the plan's section 8 and your own diff.
2. ${specSkillStep()} the work yourself: read ${ABS}/openspec/config.yaml and
   ${SKILLS}/frontend-change/references/SPEC_SYNC.md in full — the merge technique, the capability lookup and the file
   shapes — then find each capability under \`${TILDE}/openspec/specs/<prefix>/\` with \`grep -rln\` and merge into its
   \`spec.md\` and \`${TILDE}/openspec/coverage/<path>/coverage.json\`. A genuinely new capability gets its row in
   \`${TILDE}/openspec/coverage/AREAS.md\` first. Link only tests this row wrote or changed, read from their bodies.
3. Validate, in the FOREGROUND: run \`tim spec lint --capability <prefix> --workspace ${TILDE} --json\` once per
   prefix you wrote under. A capability you deleted is not validated: confirm it is gone with
   \`ls ${TILDE}/openspec/specs/<capability path>\`, which must fail. A non-zero exit means the row is NOT complete:
   fix the write, or report ok:false saying what failed. Never report ok:true over a red validation.
   ${SPEC_WHOLE_CAPABILITY}
4. Leave \`openspec/\` uncommitted: the land stage commits it.
5. Put one line in notes, on a line of its own: ${SPEC_SYNC_LINE} when the row changes no behaviour the spec records.
   ${rulesOf(rigour).consistencyReview ? SPEC_SYNC_REASON_CHECKED_BY_REVIEWER : SPEC_SYNC_REASON_CHECKED_BY_LADDER}`

const SPEC_SYNC_FIX_LINE = `THE BEHAVIOUR SPEC: a fix that changes observable behaviour keeps \`${TILDE}/openspec/\` in step, by the same
duty the implementor followed — update what it wrote, validate it again with
\`tim spec lint --capability <prefix> --workspace ${TILDE} --json\` (a capability it deletes is marked \`deleted:\` and
confirmed gone with \`ls\`, not validated), and put your own \`Spec sync:\` line in notes.
${SPEC_WHOLE_CAPABILITY}`

const specSyncPlanSection = () => `   8. Spec sync — every row has one, whatever its repos. Name the prefix each changed behaviour belongs to, by WHICH
      PREFIX below, then each capability under \`${TILDE}/openspec/specs/<prefix>/\` it touches and the requirement and
      scenario to add, change or delete there, by ID where one exists (find them with \`grep -rln\`), any new capability
      and the AREAS.md row it needs, and the coverage links the plan's tests will give it.${
        FRONTEND_CHANGE_KEYS.length ? ' For a row routed through\n      frontend-change, its Step 5 makes these writes: name what it will write.' : ''
      } Where the row changes no
      behaviour the spec records, write "none — <reason>": reviewers check that reason.
      A check that a scenario is covered names \`tim spec gaps --none\`, never the unfiltered query: \`partial\` is a
      conservative strength grade a link carries until a mutation probe proves its test fails without the change,
      and hundreds of scenarios across the spec carry it, so demanding none of them is a check no row can pass.
${SPEC_RECORDS}
${SPEC_PREFIX_TABLE}`

const SPEC_SYNC_PATTERN = /^[ \t>*_`+-]*(?:\d+[.)][ \t]+)?[*_`]*Spec sync[*_`]*:[*_`]*(.*)$/gim
const specSyncLinesIn = (text) =>
  [...String(text ?? '').matchAll(SPEC_SYNC_PATTERN)].map(([, rest]) => `Spec sync: ${rest.trim()}`.trimEnd())

const reportedSpecSync = (notes) => specSyncLinesIn(notes).join('\n   ') || '(none reported)'

const completionLinePattern = (label) =>
  new RegExp(`^[ \\t>*_\`+-]*(?:\\d+[.)][ \\t]+)?[*_\`]*${label}[*_\`]*:[*_\`]*(.*)$`, 'gim')

const completionLinesIn = (label, text) =>
  [...String(text ?? '').matchAll(completionLinePattern(label))].map(([, rest]) => `${label}: ${rest.trim()}`.trimEnd())

const reportedCompletionLine = (label, notes) =>
  completionLinesIn(label, notes).join('\n   ') || `${label}: (none reported)`

const COMPLETION_LABELS = ['Probes', 'Docs updated']

const E2E_PROBE_LINE = E2E_IS_LOCAL
  ? `
  An end-to-end link is probed against the leased stack as it is: the stack runs in dev mode, serving each frontend
  from its repo's src and restarting it on a change, so nothing is rebuilt. Give \`tim build probe\` the frontend's
  \`--reload-url\` (http://localhost:3000/health for animals, http://localhost:3003/health for plants) and run the
  spec after \`--\` with \`npm --prefix ${TILDE}/repos/trade-imports-ins-tests run test:docker-compose -- <spec file>
  -g '<test name>'\`. Running a spec against the stack is using it, not rebuilding it. Never leave a link partial
  because probing it "needs the stack rebuilt" or "only the gate may": probe it.`
  : ''

const COMPLETION_LINES_DUTY = `
PROBES AND DOCS — two more lines in notes, each on a line of its own, whatever the row's repos:
- \`Probes: <n> full links, <n> red then green\`, adding \`; partial: <ids and why>\` for any link left partial, or
  \`Probes: none — <reason>\` when this row writes or upgrades no coverage link to "full". A link is "full" only once
  you have inverted the production line its test depends on, seen the test fail, restored the line and seen it pass,
  by ${SKILLS}/frontend-change/references/SPEC_SYNC.md "The red probe", with \`tim build probe\`. The leased stack holds
  each frontend's default port, so a FIT test runs as \`npm --prefix ${TILDE}/<repoPath> run test:fit:ci -- <spec file>\`,
  never \`test:fit\`, with this machine's \`--workers\` count from GUARD RAILS after the spec file.${E2E_PROBE_LINE}
- \`Docs updated: <paths>\`, or \`Docs updated: none — searched <terms> in <dirs>\`. Search the changed repos' \`docs/\`,
  the recipes, the JSDoc and Javadoc of every function you changed, comments within ten lines of every hunk, and
  convention test names, for the behaviour you changed. Every one that now states the old way is part of this change:
  edit it, or delete a stale comment.`

const COMPLETION_LINES_FIX = `PROBES AND DOCS: a fix that writes or upgrades a "full" coverage link, or makes a doc, recipe, JSDoc or
comment untrue, reports its own \`Probes:\` or \`Docs updated:\` line in notes, by the same duty the implementor followed.`

const completionReviewRule = (implementorNotes) => `PROBES AND DOCS are part of the change. The implementor reported:
   ${COMPLETION_LABELS.map((label) => reportedCompletionLine(label, implementorNotes)).join('\n   ')}
Each of these is a finding: a missing \`Probes:\` or \`Docs updated:\` line; a coverage link written "full" that the
\`Probes:\` line does not account for; a \`Docs updated: none\` whose search misses a doc, recipe, JSDoc, comment or
test name the change makes untrue, inside the diff or outside it. A stale comment's fix is to delete it.`

const COMPLETION_LINES_LEFT_TO_REVIEWER = 'Run nothing more here: the consistency reviewer has judged what the lines claim.'

const COMPLETION_LINES_TO_JUDGE_HERE = `No reviewer judges what the lines claim at this row's rigour, so judge them against
   every hunk in \`git -C ${TILDE}/<repoPath> diff --staged\` for each repo with staged changes. Each of these is a
   failure you repair: a coverage link this row wrote or upgraded to "full" that the \`Probes:\` line does not account
   for; a \`Docs updated: none\` whose search misses a doc, recipe, JSDoc, comment or test name the change makes
   untrue, inside the diff or outside it — search the changed repos' \`docs/\`, the recipes, the doc comments of every
   function the change touched, the comments within ten lines of every hunk, and convention test names. A stale
   comment's fix is to delete it.`

const RESTORED_NOTES_OPENING = 'This attempt was restored rather than built here'

const isRestoredWork = (implementorNotes) => String(implementorNotes ?? '').startsWith(RESTORED_NOTES_OPENING)

const RESTORED_LINES_RULE = `This work was restored from an earlier attempt, so no implementor reported these lines
   here, and a missing line is not a failure. Judge the work itself instead.`

const ladderCompletionStep = (implementorNotes, fixerNotes, rigour) =>
  isRestoredWork(implementorNotes)
    ? `2b. PROBES AND DOCS. ${RESTORED_LINES_RULE} ${COMPLETION_LINES_TO_JUDGE_HERE}`
    : `2b. PROBES AND DOCS. Every row reports a \`Probes:\` and a \`Docs updated:\` line. The implementor's:
   ${COMPLETION_LABELS.map((label) => reportedCompletionLine(label, implementorNotes)).join('\n   ')}
   The fixer's: ${
     fixerNotes === null
       ? '(no fix stage ran)'
       : COMPLETION_LABELS.map((label) => reportedCompletionLine(label, fixerNotes)).join('; ')
   }
   When NEITHER the implementor NOR the fixer reported one of these lines, that is a failure: put "no <label> line
   reported" in failures[], naming the label. A fixer with no line is normal when the implementor reported one.
   ${rulesOf(rigour).consistencyReview ? COMPLETION_LINES_LEFT_TO_REVIEWER : COMPLETION_LINES_TO_JUDGE_HERE}`

const specPrefixesIn = (text) => {
  const lines = specSyncLinesIn(text).join('\n')
  return SPEC_PREFIXES.filter((prefix) => new RegExp(`(^|[^a-z-])${prefix}/`).test(lines))
}

const inPrefixOrder = (prefixes) => SPEC_PREFIXES.filter((prefix) => prefixes.includes(prefix))

const specReviewRule = (implementorNotes) => `THE SPEC SYNC is part of the change. The implementor reported:
   ${reportedSpecSync(implementorNotes)}
See the write with \`git -C ${TILDE} status --short -- openspec/\` and \`git -C ${TILDE} diff HEAD -- openspec/\`, and Read
a new file under it in full. Judge it against the plan's section 8 and ${ABS}/openspec/config.yaml. Each of these is a
finding, its \`file\` written \`${WORKSPACE_KEY}:openspec/<path>\`: a behaviour change in the diff that no scenario records; a scenario the diff
does not implement; a coverage link to a test the change does not hold; a write under the wrong prefix (germinal
behaviour under \`live-animals/\`, or the reverse); a \`Spec sync: none\` whose reason does not hold against the plan's
behaviour changes, wording, content and layout included where the spec records them; and no \`Spec sync:\` line at all.`

const SPEC_SYNC_LEFT_TO_REVIEWERS = `A line that
   reads \`Spec sync: none — <reason>\` runs nothing here: the reviewers have judged the reason.`

const SPEC_SYNC_TO_JUDGE_HERE = `The write is yours to judge too.
   No reviewer does that at this row's rigour, so judge it against the plan's section 8 and ${ABS}/openspec/config.yaml:
   see it with \`git -C ${TILDE} status --short -- openspec/\` and \`git -C ${TILDE} diff HEAD -- openspec/\`, Read a new
   file under it in full, and read the code it records with \`git -C ${TILDE}/<repoPath> diff --staged\` for each repo
   with staged changes. Each of these is a failure you repair: a behaviour change in the diff that no scenario records;
   a scenario the diff does not implement; a coverage link to a test the change does not hold; a write under the wrong
   prefix (germinal behaviour under \`live-animals/\`, or the reverse); and a \`Spec sync: none — <reason>\` whose reason
   does not hold against the plan's behaviour changes, wording, content and layout included where the spec records
   them.`

const restoredSpecStep = (id) => `2a. THE SPEC SYNC. ${RESTORED_LINES_RULE} Find the capabilities the plan's section 8 writes,
   and any \`git -C ${TILDE} status --short -- openspec/\` shows changed. Run
   \`tim spec lint --capability <prefix> --workspace ${TILDE} --json > ${WORKAREA_TILDE}/logs/${id}-ladder-spec-lint-<prefix>.log 2>&1\`
   once per prefix they sit under, reading each log ONCE. A non-zero exit is a failure you repair. A capability section 8
   writes that holds none of the plan's behaviour is a failure you repair too. ${SPEC_SYNC_TO_JUDGE_HERE}
   ${SPEC_WHOLE_CAPABILITY}`

const ladderSpecStep = (id, implementorNotes, fixerNotes, rigour) =>
  isRestoredWork(implementorNotes)
    ? restoredSpecStep(id)
    : `2a. THE SPEC SYNC. Every row reports a \`Spec sync:\` line. The implementor's:
   ${reportedSpecSync(implementorNotes)}
   The fixer's: ${fixerNotes === null ? '(no fix stage ran)' : reportedSpecSync(fixerNotes)}
   When NEITHER the implementor NOR the fixer reported a \`Spec sync:\` line, that is a failure: put "no spec sync
   reported" in failures[]. A fixer with no line is normal when the implementor reported one: a fixer reports a line
   only when its fix changed behaviour. A path the lines mark \`deleted:\` is not validated: confirm it is gone with
   \`ls ${TILDE}/openspec/specs/<capability path>\`, which must fail — one that still exists is a failure. Then run
   \`tim spec lint --capability <prefix> --workspace ${TILDE} --json > ${WORKAREA_TILDE}/logs/${id}-ladder-spec-lint-<prefix>.log 2>&1\`
   once per prefix the lines write under, reading each log ONCE. A non-zero exit is a failure, which you repair like
   any other: the spec write is this increment's, and a row whose spec does not validate is not complete. ${
     rulesOf(rigour).consistencyReview ? SPEC_SYNC_LEFT_TO_REVIEWERS : SPEC_SYNC_TO_JUDGE_HERE
   }
   ${SPEC_WHOLE_CAPABILITY}`

const SPEC_IN_WORKSPACE = `THE BEHAVIOUR SPEC: \`${TILDE}/openspec/\` is part of the workspace repo, one of this increment's
repos, so a change under it is this increment's like any other file there, under THE WORKSPACE REPO rule.`

const specLandStep = () => {
  if (buildsWorkspace()) return `4a. ${SPEC_IN_WORKSPACE} It goes in the workspace repo's commit, staged by explicit path.`
  if (WORKSPACE_CONFIGURED) {
    return `4a. ${SPEC_RULE} If it has changes, report landed:false naming them, and commit nothing anywhere: this programme
   builds the workspace as a repo of its own, so a spec change belongs to an increment that names \`${WORKSPACE_KEY}\`.`
  }
  return `4a. ${SPEC_RULE} If it has changes, they are part of this increment: commit them in the workspace with the same
   subject and trailer, and nothing else from the workspace. Two commands, the pathspec on both:
   \`git -C ${TILDE} add -- openspec/\` then \`git -C ${TILDE} commit -m "<message>" -- openspec/\`.
   The pathspec on the commit is load-bearing: anything else staged in the workspace stays out of it. Do NOT push
   the workspace. Name the spec commit in your summary, separately from the repo commits.`
}

const specPreserveStep = (id, branch) =>
  buildsWorkspace()
    ? `6a. ${SPEC_IN_WORKSPACE} It goes in the wip commit with the rest of the workspace repo's work.`
    : `6a. ${SPEC_RULE} If it has changes, they cannot go on \`${branch}\` — the workspace is not on it — so stash them.
   ${FREE_STASH_NAME_RULE}
   Free the name with \`${freeStashNameCommand(`failed-${id}`, '<the workspace branch>')}\`, then
   \`git -C ${TILDE} stash push -u -m "failed-${id}" -- openspec/\`, then confirm
   \`git -C ${TILDE} status --short -- openspec/\` is empty. Name the stash ref in the note below.`

const specBaselineLine = () =>
  buildsWorkspace()
    ? `   For the workspace repo, clean is as THE WORKSPACE REPO rule says, \`openspec/\` included.`
    : `   ${SPEC_RULE} It too must be clean before the increment starts: the land stage commits everything under it as
   this increment's, so anything already there would go in with it. If it is dirty, report ok:false naming the files.`

const GATE_PHASES = ['unit', 'fit', 'e2e']
const OFFERED_GATE_PHASES = E2E_IS_LOCAL ? GATE_PHASES : GATE_PHASES.filter((name) => name !== 'e2e')
const WHOLE_GATE = 'all'
const gateLogs = (id, stage) => `${WORKAREA_TILDE}/logs/${id}-${stage}`

const RUN_HOLDER = RUN_ID

const gateResultFile = (phase, logs) => `${logs}/gate-result-${phase}.json`
const repoFlags = (repoKeys) => (repoKeys ?? []).map((key) => ` --repo ${key}`).join('')
const WORKSPACE_CHANGES_FLAG = IS_BRANCH ? ' --with-workspace-changes' : ''
const WORKSPACE_CHANGES_COMMAND = `tim build workspace-changes --workspace ${TILDE} --json`
// What a row has changed, wherever that work sits, which differs by lifecycle
// because a failed attempt is preserved differently in each.
//
// Branch lifecycle: every row shares one branch, and a preserved attempt is
// patches re-applied to the working tree, so the row's change is what is not
// committed — HEAD. origin/<branch> would also hold the rows that landed before
// this one.
//
// Full lifecycle: the increment's branch is cut fresh off the base and holds
// nothing but this row, and a preserved attempt is a pushed wip commit, so HEAD
// would see none of a resumed row's work. The base branch is the row.
const ROW_CHANGE_BASE = IS_BRANCH ? 'HEAD' : `origin/${BASE_BRANCH}`

const gateCommand = (
  phase,
  logs,
  repoKeys,
  base = ROW_CHANGE_BASE,
  { narrowStack = false } = {}
) =>
  `tim build gate ${WORKAREA_REL} --phase ${phase} --e2e ${E2E}${E2E === 'targeted' ? ` --base ${base}` : ''} --workspace ${TILDE} --json --logs ${logs} --holder "${RUN_HOLDER}"${repoFlags(repoKeys)}${WORKSPACE_CHANGES_FLAG}${narrowStack ? ' --narrow-stack' : ''} --result ${gateResultFile(phase, logs)} --detach`
const MAX_GATE_WAITS = 20
const GATE_WAIT_RULE = `WAITING FOR THE GATE. Every gate command carries \`--detach\`: it starts the gate in its own background
  process and returns at once, printing \`result.detached\` true and the gate's \`pid\`. The gate is now running: never
  kill it and never run the command again. Wait for it with ONE FOREGROUND Bash call, \`timeout\` 600000:
  \`tim build gate-wait <the --result file of that command> --workspace ${TILDE} --json\`
  It prints the gate's own JSON line once the gate finishes, and exits as the gate did. If it prints
  \`STILL_RUNNING\` instead, make the same call again, up to ${MAX_GATE_WAITS} times. If it prints \`DIED_WITHOUT_RESULT\`, the
  gate's process stopped without a result: that gate is RED, reported as "the gate died", with the error's message
  copied word for word. A gate that has still written no result after the last wait is RED, reported as "the gate did
  not finish". Never use run_in_background, a trailing \`&\` or \`sleep\` for any of this: each wait returns by itself.`
const gateCommandList = (phases, logs, repoKeys, base, options) =>
  phases.map((phase, index) => `   ${index + 1}. \`${gateCommand(phase, logs, repoKeys, base, options)}\``).join('\n')

const owesWholeGate = (phases) => GATE_PHASES.every((phase) => phases.includes(phase))

const STACK_HELD_LINE = `return \`stackHeld\` with \`holder\` (null when it is null) and \`detail\`
  copied word for word. Never wait for it, retry, work round it, or take the stack down: the loop decides what happens next.`

const DUPLICATION_REPAIR = `A red \`duplication\` rung names test set-up copied into a changed test file. Repair it by
moving that set-up into the shared test helper and deleting every copy, never by rewording a copy until it no longer
matches.`

const GATE_RULE = `THE GATE owns every repo's own rungs. \`tim build gate\` runs the rungs
listed for each backlog repo in ${ABS}/.claude/skills/requirements-pipeline/references/gates.json — format check,
lint, typecheck, unit tests, \`mvn verify\`, the duplication check on changed test files, FIT and the local-stack E2E
suite — each to its own
\`gate-<repo>-<rung>.log\` under the --logs folder. Every gate command names this run's lease holder,
\`${RUN_HOLDER}\`: the workspace stack is already up under that lease, and the gate's E2E phase uses it as it is,
rebuilding only what changed. The gate refuses a stack leased to anybody else or up with no lease at all. So:
- Run every gate command exactly as written, character for character: never drop, add or reorder a flag.
- Never pick, add, drop or substitute a script for a repo's own rungs, and never run one by hand.
- Never start or stop the workspace stack, and never drive \`docker\` yourself. A stack that is up is not in your way:
  leave it as it is.
- Run each gate command in the FOREGROUND, then wait for it as below. The wait prints the gate's one JSON line:
  \`ok\`, then \`result.green\` and \`result.rungs[]\`, each with \`repo\`, \`name\`, \`phase\`, \`ok\`, \`log\` and \`reason\`.
  It exits 1 unless every rung passed. A phase whose \`result.rungs\` is empty has nothing to run for these repos:
  tim reports it green, so say so and go on. A gate command or wait that errors before running any rung
  (\`ok\` false with an \`errors[]\` entry and no \`result\`) is RED: report its error verbatim.
- ${GATE_WAIT_RULE}
- A gate command whose \`result.stack.held\` is not null found the workspace stack in somebody else's hands. Stop
  there, run nothing more, and ${STACK_HELD_LINE}
- A red rung's evidence is its \`log\`: read that file once. For a Playwright failure read
  \`test-results/*/error-context.md\` in the tests repo as well. ${DUPLICATION_REPAIR}
- An e2e rung that went red, or passed only on a retry, also carries \`stackLogs\`: each stack container's own log,
  written before the stack could go. A 500 page, a dropped socket or a test timeout is explained there: read the log of
  the service the failure points at and name its cause. Never call a failure transient without it.`

const RUN_STACK_RULE = `THE WORKSPACE STACK is already up, leased to this run as \`${RUN_HOLDER}\` for every increment it builds. A
check that needs it up uses it as it is. Never acquire or release its lease, and never start, stop, restart or rebuild
it: the run took it before its first increment and gives it back after its last. If a check that needs it cannot reach
it, run \`tim docker lease status --workspace ${TILDE} --json\` once. Where \`result.lease\` is null or its \`holder\` is not
\`${RUN_HOLDER}\`, the stack is no longer this run's: run nothing more that needs it, and return \`stackHeld\` with
\`holder\` copied from \`result.lease.holder\` (null when there is no lease) and \`detail\` saying whether \`result.up\` is
true and who, if anybody, holds the lease. Never wait for it, retry, work round it, or take the stack down: the loop
decides what happens next. Where the lease is still this run's but \`result.up\` is false, the stack went down under
the run (Docker Desktop quit, say): run nothing more that needs it, and return \`stackDown\` with \`detail\` saying what
could not reach it. Never start it yourself: the loop takes the lease again and runs this stage once more. Where the
lease is still this run's and \`result.up\` is true, the check failed for a reason of its own: report it.`

const BUILDER_PHASES = ['unit', 'fit']

const builderGateRule = (id, stage, phases = BUILDER_PHASES, repoKeys) =>
  `${
    phases.length === 0
      ? `CHECKING YOUR OWN WORK: this row's gatePhases runs neither the gate's unit nor its FIT phase, so run no gate phase
yourself. Never run the gate's E2E phase, never start or stop the workspace stack, and never pick a script by hand for a
repo's own rungs.`
      : `CHECKING YOUR OWN WORK: a repo's own rungs belong to \`tim build gate\`. Run its ${phases.length === BUILDER_PHASES.length ? 'unit and\nFIT phases' : `${phases[0] === 'fit' ? 'FIT' : phases[0]} phase`} yourself, one Bash call each, in the FOREGROUND with the Bash tool's \`timeout\` set to 600000:
${gateCommandList(phases, gateLogs(id, stage), repoKeys)}
Each starts its gate and returns at once; the wait below prints the gate's one JSON line, and a red rung names its \`log\` —
read that file once.
${GATE_WAIT_RULE}
To repair a red format rung, run the
repo's \`format\` script, then the unit phase again. ${DUPLICATION_REPAIR} Never run the gate's E2E phase — the ladder does, after review —
never start or stop the workspace stack, and never pick a script by hand for a repo's own rungs. A gate command whose
\`result.stack.held\` is not null found the stack in somebody else's hands: ${STACK_HELD_LINE}`
  }
The plan's sections 5 and 6 checks are yours to run as the plan writes them.
${RUN_STACK_RULE}`

const codexGateUnit = (id, stage, repoKeys) =>
  `tim build gate ${WORKAREA_REL} --phase unit --workspace ${ABS} --json --logs ${WORKAREA}/logs/${id}-${stage} --holder "${RUN_HOLDER}"${repoFlags(repoKeys)}${WORKSPACE_CHANGES_FLAG}`

const CODEX_NO_GATE = 'none'
const codexGateBinding = (id, stage, phases, repoKeys) =>
  phases.includes('unit') ? codexGateUnit(id, stage, repoKeys) : CODEX_NO_GATE

// A rung is a gate phase, or `ci` for a pull request's own check, which is what
// the pull-request baseline reports in place of a gate it did not run.
const RUNG_PHASES = [...GATE_PHASES, 'ci']

// Whose failure a red check is. Every prompt told to decide it answers in a
// schema carrying these two, which is why they live here rather than inside one
// of them: the baseline and all three CI watches share the question.
const NOT_OURS_PROPERTY = {
  type: 'array',
  description:
    'Every failing spec that fails the same way on the base branch itself, so this branch did not cause it. Leave empty when there are none',
  items: {
    type: 'object',
    required: ['repo', 'spec', 'evidence', 'baseRunId', 'baseRunEvent', 'baseRunResolvedBranch', 'prRunIds'],
    properties: {
      repo: { type: 'string' },
      spec: { type: 'string', description: 'The spec path, or the job name where the failure is not a spec' },
      evidence: { type: 'string', description: 'The base branch run that fails the same way, as a URL, and its conclusion' },
      baseRunId: { type: 'number', description: "The databaseId of that base branch run, as gh run list printed it" },
      baseRunEvent: { type: 'string', description: "That base branch run's event, exactly as gh run list printed it: push, schedule, workflow_dispatch, workflow_run or another" },
      baseRunResolvedBranch: {
        type: 'string',
        description:
          'For a workflow_dispatch run, the branch its own log says it tested, copied from its "Workspace ref:" line: "main" only when the line reads exactly `Workspace ref: main`. "unread" when you did not read it. For a push or schedule run, "main"'
      },
      prRunIds: {
        type: 'array',
        items: { type: 'number' },
        description: "Every run id linked from a failing check of every pull request in this row, in every repo, read from the links gh pr checks prints"
      }
    },
    additionalProperties: false
  }
}

const ONLY_NOT_OURS_PROPERTY = {
  type: 'boolean',
  description:
    "True when the checks are red and EVERY red thing left is in notOurs — nothing still failing is this branch's doing. False whenever any failure is this branch's, and when everything is green"
}

const GATE_RUNG_SCHEMA = {
  type: 'object',
  required: ['repo', 'name', 'phase', 'ok'],
  properties: {
    repo: { type: 'string' },
    name: { type: 'string' },
    phase: { type: 'string', enum: RUNG_PHASES },
    ok: { type: 'boolean' },
    log: { type: 'string' },
    reason: { type: 'string' }
  },
  additionalProperties: false
}

const describeGateRung = ({ repo, name, phase, ok, log: rungLog, reason }) =>
  `   ${repo} ${name} (${phase}): ${ok ? 'green' : `RED — ${reason ?? 'no reason given'}`}${rungLog ? ` — ${rungLog}` : ''}`

const baselineRungList = (baseline) =>
  (baseline?.rungs ?? []).map(describeGateRung).join('\n') || '   (the baseline reported no rungs)'

const REVIEW_GROUP_CAP = 12
const DOCS_LANGUAGE = 'docs'
const LANGUAGE_BY_EXTENSION = {
  java: 'java',
  js: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'javascript',
  njk: 'nunjucks',
  html: 'nunjucks',
  scss: 'styles',
  css: 'styles',
  md: DOCS_LANGUAGE,
  json: DOCS_LANGUAGE,
  yaml: DOCS_LANGUAGE,
  yml: DOCS_LANGUAGE,
  txt: DOCS_LANGUAGE
}

const repoKeyOfPath = (repoPath) => REPO_KEYS.find((key) => REPO_PATH[key] === repoPath)

const FILE_REPO_KEYS = [...new Set([...REPO_KEYS, WORKSPACE_KEY])]

const repoOfFile = (file) => {
  const prefixed = /^([a-z]+):/.exec(file)
  if (prefixed && FILE_REPO_KEYS.includes(prefixed[1])) return prefixed[1]
  const underRepos = /^repos\/[^/]+/.exec(file)
  return (underRepos && repoKeyOfPath(underRepos[0])) ?? 'unknown'
}

const languageOfFile = (file) => {
  const extension = /\.([A-Za-z0-9]+)$/.exec(file)?.[1]?.toLowerCase()
  return LANGUAGE_BY_EXTENSION[extension] ?? 'other'
}

const splitIntoParts = (items, cap) => {
  const partCount = Math.ceil(items.length / cap)
  const partSize = Math.ceil(items.length / partCount)
  return Array.from({ length: partCount }, (_, index) => items.slice(index * partSize, (index + 1) * partSize))
}

const groupByReviewKey = (items, fileOf) => {
  const byKey = new Map()
  for (const item of items) {
    const key = `${repoOfFile(fileOf(item))}/${languageOfFile(fileOf(item))}`
    byKey.set(key, [...(byKey.get(key) ?? []), item])
  }
  return byKey
}

const partName = (repo, language, index, partCount) =>
  partCount > 1 ? `${repo}-${language}-${index + 1}` : `${repo}-${language}`

const reviewGroupsOf = (items, fileOf) =>
  [...groupByReviewKey(items, fileOf).entries()].flatMap(([key, groupItems]) => {
    const [repo, language] = key.split('/')
    const parts = splitIntoParts([...new Set(groupItems.map(fileOf))], REVIEW_GROUP_CAP)
    return parts.map((part, index) => ({
      repo,
      language,
      files: part,
      items: groupItems.filter((item) => part.includes(fileOf(item))),
      name: partName(repo, language, index, parts.length)
    }))
  })

const WHOLE_CHANGE = '(whole change)'
const findingFile = (finding) => finding.file || WHOLE_CHANGE

const groupFilesForReview = (fileList) => reviewGroupsOf(fileList, (file) => file)
const groupFindingsForVerification = (findings) => reviewGroupsOf(findings, findingFile)

const isWorkspaceGroup = (group) => group.repo === WORKSPACE_KEY && !buildsWorkspace()

const groupRepoPath = (group) => {
  if (isWorkspaceGroup(group)) return TILDE
  return REPO_PATH[group.repo] ? repoTilde(group.repo) : `${TILDE}/<repoPath>`
}
const groupFileList = (group) => group.files.map((file) => `- ${file}`).join('\n')

const groupDiffCommand = (group) =>
  isWorkspaceGroup(group)
    ? `\`git -C ${TILDE} diff HEAD -- <path>\` (a new, untracked file shows in no diff: Read it in full)`
    : `\`git -C ${groupRepoPath(group)} diff --staged -- <path>\``

const MERGE_RANK = { backend: 0, tests: 1, frontend: 2 }
const UNRANKED = Number.MAX_SAFE_INTEGER
const WORKSPACE_RANK = Number.POSITIVE_INFINITY
const rankInRow = (rowRepos, repo) => (rowRepos.includes(repo) ? rowRepos.indexOf(repo) : UNRANKED)
const mergeRankOf = (rowRepos, repo) => {
  if (repo === WORKSPACE_KEY) return WORKSPACE_RANK
  return IS_LEGACY_KEYS ? (MERGE_RANK[repo] ?? UNRANKED) : rankInRow(rowRepos, repo)
}
const sortForMerge = (list, rowRepos) =>
  [...list].sort((a, b) => mergeRankOf(rowRepos, a.repo) - mergeRankOf(rowRepos, b.repo))

const LEGACY_MERGE_ORDER = `MERGE ORDER for a cross-repo increment: BACKEND FIRST, THEN TESTS, THEN FRONTEND. The
backend is the provider and the frontend the consumer, so \`${BASE_BRANCH}\` is never left holding a frontend that
calls an endpoint which is not there yet; and CDP runs the tests repo's suite against the deployed frontend, so a
frontend merged ahead of its own test fixes is exercised by stale specs and CDP goes red.`

const KEYED_MERGE_ORDER = `MERGE ORDER for a cross-repo increment: the order the increment's \`repos\` list names them. The
backlog writes that list provider before consumer — a service before the frontend that calls it, a stub before the
service that calls it, and a tests or performance-tests repo after every service it exercises — so
\`${BASE_BRANCH}\` is never left holding a consumer of something that is not there yet. A pull request in a repo the list
does not name merges last.`

const WORKSPACE_MERGE_ORDER = WORKSPACE_CONFIGURED
  ? `
The workspace repo's pull request merges after every other one, wherever the list names it: it is the factory the next
increment runs on, never deployed, so it changes only once everything built alongside it is on \`${BASE_BRANCH}\`.`
  : ''

const MERGE_ORDER_RULE = `${IS_LEGACY_KEYS ? LEGACY_MERGE_ORDER : KEYED_MERGE_ORDER}${WORKSPACE_MERGE_ORDER}
EVERY PR of the increment must be GREEN — AND, where the approval gate is on, APPROVED — BEFORE ANY ONE OF THEM
MERGES. Half an increment on \`${BASE_BRANCH}\` is the failure this ordering exists to prevent, and nothing
auto-reverts it.`

const PLAN_MERGE_ORDER = IS_LEGACY_KEYS
  ? 'in merge order: backend, then tests, then frontend'
  : `in merge order: the order the increment's \`repos\` list gives them, which is the order the merge stage merges in.
That order must put a provider before its consumer — a service before a frontend that calls it, a stub before the
service that calls it, and a tests or performance-tests repo after every service it exercises. Where the row's
order does not, keep the row's order in repos and say so under risks, naming the order it should have${WORKSPACE_CONFIGURED ? `. Whatever the order, the workspace repo merges last, after every other` : ''}`

const hardStop = (r) => Boolean(r && r.blocked && r.blocked !== 'none')

// The pull requests are red, and every red thing left fails the same way on the
// base branch, so no commit on this branch can clear it. Under the branch
// lifecycle the theme carries on unmerged, and the person merging it rules on
// the base's own failure. The full lifecycle merges each row, so there it stops
// the run instead — at once, rather than after spending every fix attempt.
const MAIN_STARTED_EVENTS = ['push', 'schedule']

const ranForMain = ({ baseRunEvent, baseRunResolvedBranch }) =>
  MAIN_STARTED_EVENTS.includes(baseRunEvent) ||
  (baseRunEvent === 'workflow_dispatch' && baseRunResolvedBranch === 'main')

const ranForBase = (entry) => ranForMain(entry) && !(entry.prRunIds ?? []).includes(entry.baseRunId)

const unprovenNotOurs = (r) => (r?.notOurs ?? []).filter((entry) => !ranForBase(entry))

const STOP_REASONS_A_BASE_CLAIM_GIVES = [undefined, 'none', 'pr-red', 'base-branch-red']

const blockedOnUnprovenBase = (r) =>
  Boolean(r?.onlyNotOurs && unprovenNotOurs(r).length > 0 && STOP_REASONS_A_BASE_CLAIM_GIVES.includes(r.stopReason))

const stopsBeforeAFix = (r) => hardStop(r) && !blockedOnUnprovenBase(r)

const baseRedOnly = (r) =>
  Boolean(r && !r.green && r.onlyNotOurs && (r.notOurs ?? []).length > 0 && unprovenNotOurs(r).length === 0)

const onlyNotOurs = (r) => CARRY_ON_PAST_BASE_RED && baseRedOnly(r)

const notOursLines = (r) =>
  (r?.notOurs ?? []).map(({ repo, spec, evidence }) => `${repo} ${spec} — ${evidence}`)

const redChecksOf = (r) => [
  ...(r?.failures ?? []),
  ...notOursLines({ notOurs: unprovenNotOurs(r) }).map(
    (line) => `${line} — no run main itself started shows this red, so it is this branch's`
  )
]

const logUnprovenBaseClaims = (id, r) => {
  const unproven = unprovenNotOurs(r)
  if (unproven.length === 0) return
  log(`${id}: no run main itself started shows ${unproven.length} failure(s) the watcher put on the base branch — the fixer gets them`)
}

const describeStackHolder = (holder) =>
  holder ? `"${holder}"` : 'nobody: no lease names it, so somebody released this run\'s lease or started the stack by hand'

const stackHeldDetail = (id, stage, held) =>
  `${id} ${stage}: the workspace stack is held by ${describeStackHolder(held.holder)}. ${held.detail}`

const RUN_LEASE_LOGS = `${WORKAREA_TILDE}/logs/${RUN_ID}-lease`
const RUN_LEASE_RESULT = `${RUN_LEASE_LOGS}/lease-acquire-result.json`
const MAX_LEASE_WAITS = 8

const RUN_LEASE_ACQUIRE_SCHEMA = {
  type: 'object',
  required: ['acquired', 'refused', 'holder', 'summary'],
  properties: {
    acquired: { type: 'boolean', description: "tim's `ok`: true when the lease is this run's" },
    refused: {
      type: 'boolean',
      description: "true only when tim refused the lease because somebody else has the stack (errors[0].code STACK_HELD)"
    },
    holder: {
      type: ['string', 'null'],
      description: "Who holds the workspace stack when refused, copied from tim's result.holder. null otherwise, or when nobody leases it"
    },
    summary: { type: 'string', description: "tim's errors[0].message word for word when ok is false; otherwise what it did" }
  },
  additionalProperties: false
}

const RUN_LEASE_RELEASE_SCHEMA = {
  type: 'object',
  required: ['ok', 'summary'],
  properties: {
    ok: { type: 'boolean' },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const acquireRunLease = () =>
  agent(
    `You are the LEASE TAKER for build run ${RUN_ID}. You take the workspace stack's lease for the whole run, before
its first increment. That is your whole job.
${leaseGuardrails('acquire')}
Run exactly one command:
\`tim docker lease acquire --holder "${RUN_HOLDER}" --mode dev --workspace ${TILDE} --for-workarea ${WORKAREA_REL} --e2e ${E2E} --next-row --json --logs ${RUN_LEASE_LOGS} --result ${RUN_LEASE_RESULT} --detach\`
A cold start builds every service from local source and can run longer than one Bash call may, so \`--detach\` runs the
acquire in its own background process and returns at once, printing \`result.detached\` true and its \`pid\`. The
acquire is now running: never kill it and never run the command again. Wait for it with ONE FOREGROUND Bash call,
\`timeout\` 600000:
\`tim build gate-wait ${RUN_LEASE_RESULT} --workspace ${TILDE} --json\`
It prints the acquire's own JSON line once it finishes, and exits as the acquire did. If it prints
\`STILL_RUNNING\` instead, make the same call again, up to ${MAX_LEASE_WAITS} times. If it prints \`DIED_WITHOUT_RESULT\`, the
acquire stopped without a result: acquired:false, refused:false, with that message word for word. Still no result
after the last wait is acquired:false, refused:false, "the stack did not start in time". Never use run_in_background,
a trailing \`&\` or \`sleep\`: each wait returns by itself.
It works the domains out from the backlog itself: the services the NEXT BUILDABLE ROW puts in play, which under
\`--e2e targeted\` leaves out the domains whose specs run on the pull request rather than in this run's gate. Each
row's own gate then asks for the domains its specs run in, and a stack missing one is started again for that row, so
the run never holds services no row needs. A backlog needing every domain, or no stack, starts the whole stack as
before. You pass no \`--domain\`.
Report from the acquire's own JSON line, the one the wait printed. Report acquired:true only when it is ok:true, whether
the acquire started the stack or found it already leased to \`${RUN_HOLDER}\`. When it is ok:false, report
acquired:false with \`errors[0].message\` word for word as summary; set refused:true only when \`errors[0].code\` is
STACK_HELD, and copy \`result.holder\` into holder. A command that prints no JSON is acquired:false, refused:false, with
what it printed. Run nothing else, and never start or stop the stack any other way.
Return the structured output only.`,
    light({ label: 'run lease:acquire', phase: 'Baseline', schema: RUN_LEASE_ACQUIRE_SCHEMA })
  )

const releaseRunLease = () =>
  agent(
    `You are the LEASE RELEASER for build run ${RUN_ID}. The run has ended, and you give back the workspace stack's
lease it held as \`${RUN_HOLDER}\`. That is your whole job.
${leaseGuardrails('release')}
Run exactly one command, in the FOREGROUND with the Bash tool's \`timeout\` set to 600000:
\`tim docker lease release --holder "${RUN_HOLDER}" --workspace ${TILDE} --json --logs ${RUN_LEASE_LOGS}\`
It prints one JSON line. Report ok:true only when it exited 0 and printed ok:true — which it also does when there
was no lease to give back. Otherwise report ok:false with \`errors[0].message\` word for word. Run nothing else, and
never take the stack down any other way.
Return the structured output only.`,
    light({ label: 'run lease:release', phase: 'Done', schema: RUN_LEASE_RELEASE_SCHEMA })
  )

const BRANCH_TICKET_KEY = /^(?:feat|chore|fix)\/([A-Z][A-Z0-9]*-\d+)(?:-|$)/
const RUN_TICKET = IS_BRANCH ? (BASE_BRANCH.match(BRANCH_TICKET_KEY)?.[1] ?? null) : EPIC
const RUN_TICKET_SOURCE = IS_BRANCH ? `the branch name ${BASE_BRANCH}` : 'config.epic'

const COMMAND_OUTPUT_SCHEMA = {
  type: 'object',
  required: ['exitCode', 'stdout'],
  properties: {
    exitCode: { type: 'number', description: 'The exit code the command finished with' },
    stdout: { type: 'string', description: 'Everything the command printed, word for word' }
  },
  additionalProperties: false
}

const TICKET_CLAIM_SCHEMA = {
  type: 'object',
  required: ['assign', 'moveToBoard'],
  properties: { assign: COMMAND_OUTPUT_SCHEMA, moveToBoard: COMMAND_OUTPUT_SCHEMA },
  additionalProperties: false
}

const ticketClaimCommands = (key) => ({
  assign: `tim jira assign ${key} me --confirm --workspace ${TILDE} --json`,
  moveToBoard: [`tim jira move-to-board ${key}`, IS_BRANCH ? null : `--board ${JIRA_BOARD}`, `--confirm --workspace ${TILDE} --json`]
    .filter(Boolean)
    .join(' ')
})

const claimRunTicket = (key) => {
  const commands = ticketClaimCommands(key)
  return agent(
    `You are the TICKET CLAIM for build run ${RUN_ID}. Before any increment, you give this run's ticket ${key} to the
person running it and put it on the board. That is your whole job.
${guardrails()}
Run exactly these two commands, one Bash call each, in the FOREGROUND with the Bash tool's \`timeout\` set to 600000,
the second even when the first fails:
1. \`${commands.assign}\`
2. \`${commands.moveToBoard}\`
Each prints one JSON line. Report each one's exit code, and in \`stdout\` everything it printed, word for word. Never
summarise it, correct it or run it again, whatever it says, and run nothing else. The loop reads the JSON itself.
Return the structured output only.`,
    light({ label: 'ticket claim', phase: 'Baseline', schema: TICKET_CLAIM_SCHEMA })
  )
}

const claimStepReport = (output) => {
  const envelope = jsonEnvelopeOf(output?.stdout)
  if (envelope?.ok && envelope.result?.mode) return { mode: envelope.result.mode, problem: null }
  const why =
    envelope?.errors?.[0]?.message ??
    `printed no JSON (exit ${output?.exitCode ?? 'unknown'}): ${String(output?.stdout ?? '').slice(0, 300)}`
  return { mode: null, problem: why }
}

const ticketClaimOf = (key, answer) => {
  if (!answer) {
    return { key, assign: null, moveToBoard: null, problems: ['the ticket claim agent died'] }
  }
  const assign = claimStepReport(answer.assign)
  const moveToBoard = claimStepReport(answer.moveToBoard)
  return {
    key,
    assign: assign.mode,
    moveToBoard: moveToBoard.mode,
    problems: [
      assign.problem ? `assigning ${key} to you failed: ${assign.problem}` : null,
      moveToBoard.problem ? `moving ${key} onto the board failed: ${moveToBoard.problem}` : null
    ].filter(Boolean)
  }
}

const runTicketClaim = async () => {
  if (RUN_TICKET === null) {
    log(`${WORKFLOW_NAME}: no ticket to claim — ${RUN_TICKET_SOURCE} names no Jira key`)
    return null
  }
  const claim = ticketClaimOf(RUN_TICKET, await claimRunTicket(RUN_TICKET))
  log(
    claim.problems.length === 0
      ? `${WORKFLOW_NAME}: ${RUN_TICKET}, from ${RUN_TICKET_SOURCE}: assignee ${claim.assign}, board ${claim.moveToBoard}`
      : `${WORKFLOW_NAME}: COULD NOT CLAIM ${RUN_TICKET} — ${claim.problems.join('; ')}. The run carries on`
  )
  return claim
}

const FULL_PUSH_GUARD = `- Never \`git push --force\`. Never merge a PR that is not green.
- NEVER push to \`${BASE_BRANCH}\`. Nothing in this loop writes to the base branch except the merge stage, and it
  does it by merging an approved PR. Every other push in every other stage goes to a work branch, always with the
  fully-qualified refspec form given below. A push that updates \`${BASE_BRANCH}\` has bypassed CI, review and the
  approval gate at once.`

const BRANCH_PUSH_GUARD = `- Never \`git push --force\`. Never create, edit, retitle, un-draft, close or merge a pull request: every PR on
  \`${BASE_BRANCH}\` belongs to a human, and so does its title, its body and its draft state. The one exception is
  the theme's signed-off hold, and only where its own task says so: it marks a PR draft and comments on it. Nothing
  in this run ever takes a PR out of draft.
- NEVER push to ${PROTECTED_BRANCHES.map((name) => `\`${name}\``).join(' or ')}. Every push in every stage goes to \`${BASE_BRANCH}\`, the branch this run
  builds on, always with the fully-qualified refspec form given below. Never create a branch.
- A repo may be MID-MERGE by design (\`git -C ${TILDE}/<repoPath> rev-parse --verify --quiet MERGE_HEAD\` prints a SHA). Never
  commit, continue, abort or reset that merge unless your own task below tells you to.`

const OTHER_COMPOSE_GUARD = `- A command that starts any other Docker Compose project — \`docker compose run\` also starts the services in its
  \`depends_on\` and leaves them running — is followed, before you return, by that repo's own script that takes the
  project down. Leave nothing running that you started.`

const STACK_GUARD = `- THE WORKSPACE STACK IS LEASED TO THIS RUN, with \`tim docker lease\`, as \`${RUN_HOLDER}\`. The run takes it
  once, before its first increment, and gives it back once, at the end. Never start, stop, restart or rebuild it — no
  \`tim docker up\`, \`dev\` or \`down\`, no \`tim docker lease acquire\` or \`release\`, no
  \`docker compose\` against it. The gate is the only thing that rebuilds it. You need no
  rebuild to test a change against it: it runs in dev mode, serving each frontend from its repo's src and restarting
  it a few seconds after a file there changes. Running a tests-repo spec against it, or \`tim build probe\` with
  \`--reload-url\`, is using it as it is.
${OTHER_COMPOSE_GUARD}`

// Under `e2e: "ci"` the run takes no lease and the stack is deliberately down, so
// STACK_GUARD's opening promise would be false. A stage told the stack is leased
// to the run goes looking for that lease, finds none, and reports `stackHeld` —
// which is how one plan naming a local end-to-end check stopped a whole run.
const NO_STACK_GUARD = `- THERE IS NO WORKSPACE STACK IN THIS RUN, and that is deliberate: its end-to-end behaviour is
  proved by each repo's own pull request in CI, so the run takes no \`tim docker lease\` and the stack stays down.
  Never start it — no \`tim docker up\`, \`dev\` or \`down\`, no \`tim docker lease acquire\` or \`release\`, no
  \`docker compose\` against it.
- SKIP any check that needs the stack up: anything driving a browser against it, and anything calling a service over
  \`localhost\`. Say in your summary which you skipped and why. Its absence is NOT a finding, and a stack that is
  down is NOT \`stackHeld\` or \`stackDown\` — never report either, whatever \`tim docker lease status\` says. The
  unit and FIT phases, which need no stack, still run and still have to pass.
${OTHER_COMPOSE_GUARD}`

const leaseStackGuard = (verb) => `- THE WORKSPACE STACK: your task below is to ${verb === 'acquire' ? 'take' : 'give back'} its lease for this run, as
  \`${RUN_HOLDER}\`, with \`tim docker lease ${verb}\`. Run that command exactly as given: it is the one stack command
  you run${verb === 'acquire' ? ', and `tim build gate-wait` only waits for it' : ''}. Never start, stop, restart or rebuild the stack any other way — no \`tim docker up\`, \`dev\` or \`down\`, no
  \`docker compose\` against it.
${OTHER_COMPOSE_GUARD}`

const SECTION_5_STACK_LINE = E2E_IS_LOCAL
  ? `A section 5 check that needs the workspace stack up runs against the
stack the run already holds, as THE WORKSPACE STACK below says.`
  : `Skip a section 5 check that needs the workspace stack up — one that drives a browser against it,
or calls a service over \`localhost\`. This run proves its end-to-end behaviour on each repo's pull request instead,
so the stack is deliberately down. Say which checks you skipped and why; their absence is not a finding.`

const LADDER_STACK_LINE = E2E_IS_LOCAL
  ? `A check that needs the workspace stack up runs against the stack the run holds, as THE WORKSPACE STACK below
   says, after the gate.`
  : `SKIP a check that needs the workspace stack up — one that drives a browser against it, or calls a service over
   \`localhost\`. This run takes no stack and proves end-to-end behaviour on each repo's own pull request instead, so a
   stack that is down is neither \`stackHeld\` nor \`stackDown\`, and a check you skipped for it is NOT a failure:
   never put one in failures[]. Name each one you skipped in your summary, and CARRY ON through every rung below —
   a skipped check never ends the ladder.`

const CODEX_SECTION_5_STACK_LINE = E2E_IS_LOCAL
  ? `A section 5 check that needs the workspace stack up runs against
the stack as it is: it is already up, leased to this run as \`${RUN_HOLDER}\`. Never acquire or release that lease, and
never start, stop or rebuild the stack. Skip a check that launches a browser, or one that cannot reach the stack: the
gate's E2E phase proves it, after review. Its absence is not a finding.`
  : `This run takes no stack lease and the stack is deliberately down: its end-to-end behaviour is
proved by each repo's own pull request in CI. Never start the stack and never acquire a lease. Skip every section 5
check that needs it up — one launching a browser against it, or calling a service over \`localhost\` — and say which
you skipped. Its absence is not a finding, and a stack that is down is not \`stackHeld\` or \`stackDown\`.`

const DENIED_PROGRAMS = [
  'bash',
  'sh',
  'zsh',
  'nohup',
  'eval',
  'exec',
  'node',
  'python',
  'python3',
  'perl',
  'ruby',
  'osascript',
  'deno',
  'bun',
  'bunx',
  'tsx',
  'ts-node',
  'php',
  'curl',
  'wget',
  'chmod',
  'env',
  '/usr/bin/env'
]
const ENV_ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/

const firstWordOf = (command) => command.trim().replace(/^`+/, '').trim().split(/\s+/)[0] ?? ''

const FIT_ON_STACK_PORT = /\brun test:fit(?!:)/

const isDeniedCommand = (command) => {
  const firstWord = firstWordOf(command)
  return ENV_ASSIGNMENT.test(firstWord) || DENIED_PROGRAMS.includes(firstWord) || FIT_ON_STACK_PORT.test(command)
}

const DENIED_FORMS_LINE = `- DENIED, so never run them and never write them into a plan: ${DENIED_PROGRAMS.map((program) => `\`${program}\``).join(', ')}
  as a command, and any \`VAR=value\` prefix on one. That covers \`bash <script>\`, \`bash -n\`, \`sh <script>\`, bare \`node\` and
  \`node -e\`, and \`curl\` or \`wget\` against the stack. Wrap a script in an npm script. NEVER run \`sonar\` (not
  allowlisted; it is a milestone gate the human runs).`

const PLAN_CHECK_FORMS = `CHECK COMMANDS. Every check in sections 5 and 6 must be a command the workspace lets an agent run. A check
in a denied form cannot run, so the ladder stops the increment red with nothing broken. A check takes one of these forms:
  - the repo's own npm script: \`npm --prefix ${TILDE}/<repoPath> run <script>\` or \`npm --prefix ${TILDE}/<repoPath> test -- <file>\`;
  - \`mvn -f ${TILDE}/<repoPath>/pom.xml <goal>\`;
  - a \`tim\` command;
  - a k6 run through the repo's own npm script, which reads its endpoints itself;
  - \`git -C\`, \`jq\`, \`grep\`, \`ls\` or \`find\` over files.
The workspace stack is up for every check, and its frontends hold their own ports (3000 for animals, 3003 for plants
and so on), so a check that starts a frontend on its default port cannot run. A FIT check therefore runs the script
gates.json names for that repo's \`fit\` rung, which serves on a port clear of the stack, with the spec file after it:
\`npm --prefix ${TILDE}/<repoPath> run test:fit:ci -- <spec file>\`. Never \`test:fit\`. Write no worker count into
a plan: whoever runs the check adds this machine's \`--workers\` from GUARD RAILS.
An END-TO-END check names its spec files too:
\`npm --prefix ${TILDE}/repos/trade-imports-ins-tests run test:docker-compose -- <spec file>\`. Never the bare
script, a folder (\`tests/animals/\`) or a \`--grep\` over a tag: each of those runs hundreds of specs this row did not
change, takes tens of minutes, and competes with the stack for this machine. The whole suite is the pull request's
job, never a plan check's.
A check never takes a form GUARD RAILS lists as DENIED: no \`curl\` or \`wget\`, no \`env\` or \`VAR=value\` prefix, no
\`bash <script>\`, \`bash -n\` or \`sh <script>\`, no bare \`node\` or \`node -e\`, no python.
Where a check must read a live endpoint on the stack, name the npm script or test that already makes that read. Where
none does, add a small test or npm script that makes it to the plan's own work (section 2 or 3, in that service's repo
or the performance-tests repo) and name that as the check. To prove a script runs, run the npm script that calls it.
To vary a script's behaviour, use an npm script or a flag the script takes, never a variable prefix.`

const workerCountLines = Object.entries(MACHINE_WORKERS).map(
  ([rung, count]) => `    ${rung.replace(/\/(\w+)$/, ' $1')}: \`--workers=${count}\``
)

const TEST_WORKERS_LINE =
  workerCountLines.length === 0
    ? ''
    : `- THIS MACHINE'S TEST WORKERS. Every FIT or E2E command you run yourself, outside \`tim build gate\` (a probe, a
  plan check, a reviewer's or fixer's check, a single spec), ends with this machine's worker count, after the spec
  files, so it drives the machine no harder than the gate does. The scripts' own default can start a browser per core
  and push this machine into swap. Per repo and rung:
${workerCountLines.join('\n')}
  So: \`npm --prefix ${TILDE}/repos/<repo> run test:fit:ci -- <spec file> --workers=<n>\` for FIT, and
  \`npm --prefix ${TILDE}/repos/trade-imports-ins-tests run test:docker-compose -- <spec file> --workers=<n>\` for E2E. A repo not listed keeps its
  script's own count. Run one FIT or E2E command at a time: never two repos' suites at once.
  ALWAYS name the spec files. Never run one of these scripts bare, over a folder, or with a \`--grep\` over a tag:
  that is hundreds of specs, tens of minutes, and the whole suite is the pull request's job.
`

const WATCH_LOOP_EXCEPTION = `The ONE exception to the single-command and no-sleep rules is the \`for try in ...; done\` checks watch loop that a
  WAIT ON ITS CHECKS step gives you: run it as one Bash call, exactly as written, \`;\`, \`||\` and \`sleep 30\` included. Never
  split it into separate calls, never drop its loop, and never write a sleep of your own anywhere else.`

const baseGuardrails = (stackGuard) => `
GUARD RAILS (mandatory, every step):
${RUN_WITH_BASH}
${TEST_WORKERS_LINE}
- NEVER use the Grep or Glob TOOLS — they are not allowlisted and will prompt the user. Use Bash \`grep -rn\` / \`find\` / \`ls\` / \`jq\`.
- Bash hygiene: ONE command per Bash call. No \`&&\`, no \`;\`, no \`|\`, no \`cd\`, no trailing \`echo $?\`. Use \`git -C\`, \`npm --prefix\`, \`mvn -f\`. Output redirection (\`> file 2>&1\`) IS allowed.
- In Bash ALWAYS use tilde paths \`${TILDE}/...\` — a literal /Users/... path in Bash is DENIED.
- For the Read/Write/Edit TOOLS use absolute paths \`${ABS}/...\`.
${DENIED_FORMS_LINE}
- Tests go TO A FILE under \`${WORKAREA_TILDE}/logs/\` and you read that file ONCE. Never grep streaming output, never re-run a suite to see it again.
- For Playwright failures read \`test-results/*/error-context.md\`, do not grep the tail of the run.
- Rollback is ALWAYS \`git stash push -u\` — NEVER \`reset --hard\` or \`clean -fd\`.
- NEVER sleep-poll. Foreground \`sleep\` is denied. Wait on CI by BLOCKING on \`gh pr checks --watch\` or
  \`gh run watch --exit-status\`, with the Bash tool's \`timeout\` parameter set to 600000 (its ceiling).
  A watch that hits that timeout has NOT gone green — treat it as unresolved, never as a pass.
  ${WATCH_LOOP_EXCEPTION}
- NEVER background a command: no trailing \`&\`, no run_in_background. Every command is a foreground call that
  returns by itself — a backgrounded one is one whose result you never read.
${stackGuard}
${IS_BRANCH ? BRANCH_PUSH_GUARD : FULL_PUSH_GUARD}
- Headless: never ask a question. Decide, record the decision, keep going.
`

const BASE_GUARDRAILS = baseGuardrails(E2E_IS_LOCAL ? STACK_GUARD : NO_STACK_GUARD)

const guardrails = () => `${BASE_GUARDRAILS}${workspaceRepoRule()}`

const leaseGuardrails = (verb) => `${baseGuardrails(leaseStackGuard(verb))}${workspaceRepoRule()}`

const HEAD_BRANCH_CHECK = `\`git -C ${TILDE}/<repoPath> rev-parse --abbrev-ref HEAD\``

const BRANCH_PUSH_RULE = `HOW TO PUSH — the exact form, every time, no variations:
\`git -C ${TILDE}/<repoPath> push origin refs/heads/${BASE_BRANCH}:refs/heads/${BASE_BRANCH}\`
Never \`--force\`. Never a bare \`git push\`. Never \`push origin ${BASE_BRANCH}\` — that leaves git to work out the
destination from the branch's upstream, and the fully qualified \`refs/heads/X:refs/heads/X\` can only ever update X.
A push rejected as non-fast-forward means somebody else pushed to \`${BASE_BRANCH}\`: stop and report it, never force.

BEFORE ANY COMMIT OR PUSH, prove you are on the branch you think you are:
${HEAD_BRANCH_CHECK}
If that prints anything other than \`${BASE_BRANCH}\` — ${PROTECTED_BRANCHES.map((name) => `\`${name}\``).join(' or ')} above all — STOP and report ok:false.
Do not commit "just this once" and sort the branch out afterwards.`

const PUSH_RULE = IS_BRANCH ? BRANCH_PUSH_RULE : `HOW TO PUSH — the exact form, every time, no variations:
\`git -C ${TILDE}/<repoPath> push -u origin refs/heads/<branch>:refs/heads/<branch>\`
Never \`--force\`. Never a bare \`git push\`. Never \`push origin <branch>\` — that leaves git to work out the
destination, and in a repo configured \`push.default=tracking\` (the animals tests and backend repos are) it resolves to the
branch's upstream, which is how a commit once landed on \`${BASE_BRANCH}\` with no PR behind it. The fully
qualified \`refs/heads/X:refs/heads/X\` can only ever update branch X.

BEFORE ANY COMMIT OR PUSH, prove you are on the branch you think you are:
${HEAD_BRANCH_CHECK}
If that prints anything other than the work branch — \`${BASE_BRANCH}\` above all — STOP and report ok:false.
Do not commit "just this once" and sort the branch out afterwards.`

const WORKSPACE_PUSH = `git -C ${TILDE} push origin refs/heads/${BASE_BRANCH}:refs/heads/${BASE_BRANCH}`

const workspaceOnGitHubStep = () => `THE WORKSPACE BRANCH ON GITHUB. CI builds every pull request's stack from the workspace's \`${BASE_BRANCH}\` on GitHub,
   not from this machine. A workspace commit that is only here, a main merge above all, runs every pull request on a
   stale stack. In the workspace repo (\`${TILDE}\`), one Bash call per command:
   a. \`git -C ${TILDE} rev-parse --abbrev-ref HEAD\` must print \`${BASE_BRANCH}\`. Otherwise report it and push nothing.
   b. \`git -C ${TILDE} fetch origin ${BASE_BRANCH}\`
   c. \`git -C ${TILDE} rev-list --left-right --count origin/${BASE_BRANCH}...HEAD\` prints two counts: commits only on
      GitHub, then commits only here.
      - \`0 0\` → GitHub holds what is here. Nothing to push.
      - only the second above 0 → push it: \`${WORKSPACE_PUSH}\`. Never \`--force\`, never a bare \`git push\`.
      - the first above 0 → somebody else pushed the workspace branch. Push nothing and report it: a person reconciles it.`

const testsImageFirstRule = (id, branch) => {
  if (!TESTS_KEY) return ''
  const ghRepo = REPOS[TESTS_KEY].github
  return `
TESTS REPO FIRST. Every other repo's pull request runs its E2E with the tests image tagged for \`${branch}\` when one
is published, and with \`trade-imports-ins-tests:latest\` when not ("Tests image: latest (no branch tag)" in its log),
which runs the wrong specs. The tests repo publishes that image from its own pull request, in its
\`${TESTS_IMAGE_WORKFLOW}\` run. So whenever you push ${TESTS_KEY} and any other repo:
a. Push ${TESTS_KEY} before every other repo, whatever order a list gives. The publish runs only for an open pull
   request on \`${branch}\`, so where your task registers ${TESTS_KEY}'s pull request, do that before step b too.
b. Its pushed commit: \`git -C ${TILDE}/${TESTS_REPO_PATH} rev-parse HEAD\`.
c. \`gh run list --repo ${ghRepo} --workflow ${TESTS_IMAGE_WORKFLOW} --commit <sha> --json databaseId,status,conclusion --limit 5\`
   An empty list means GitHub has not started it yet: run the same list again, at most 5 times in all.
d. BLOCK on that run, with the Bash tool's \`timeout\` set to 600000, at most ${CI_WATCH_WINDOWS} times:
   \`gh run watch <run-id> --repo ${ghRepo} --exit-status > ${WORKAREA_TILDE}/logs/${id}-tests-image.log 2>&1\`
e. Only then push the other repos. A publish that failed, never started or never finished does not stop you: push the
   others and name it in your summary. The tests pull request's own checks show it, and the CI stage deals with it.
${testsE2eAfterOthersStep('f', branch)}
Steps a to e do not apply when you push ${TESTS_KEY} alone, or do not push it. Step f applies whenever you push any
other repo while ${TESTS_KEY} has an open pull request on \`${branch}\`, whether or not you pushed ${TESTS_KEY}.`
}

const testsE2eAfterOthersStep = (step, branch) => {
  if (!TESTS_KEY) return ''
  const ghRepo = REPOS[TESTS_KEY].github
  return `${step}. THEN MAKE ${TESTS_KEY}'S OWN E2E RUN AGAINST THE OTHER REPOS' NEW CODE. Its "E2E Tests" check starts as
   soon as its own image is published, and runs every other repo's branch image as it is at that moment, so it tests the
   images from before the push you just made. For each other repo you pushed:
   - its pushed commit: \`git -C ${TILDE}/<repoPath> rev-parse HEAD\`
   - \`gh run list --repo <ghRepo> --workflow "Publish Branch Image" --commit <sha> --json databaseId,status,conclusion,updatedAt --limit 5\`
     (empty means not started yet: list again, at most 5 times in all)
   - block on it as in step d: \`gh run watch <run-id> --repo <ghRepo> --exit-status > ${WORKAREA_TILDE}/logs/<id>-<repoKey>-image.log 2>&1\`
   Then read ${TESTS_KEY}'s check: \`gh pr checks <its pull request on ${branch}> --repo ${ghRepo} --json name,state,startedAt,link\`,
   the entry named "E2E Tests". When it started before the last of those publish runs finished, re-run it. Its run id is
   in its check run's summary: \`gh api repos/${ghRepo}/check-runs/<id from its link> --jq .output.summary\` names
   ".../actions/runs/<run-id>". A run still in progress is cancelled first, \`gh run cancel <run-id> --repo ${ghRepo}\`,
   and watched until it reports cancelled. Then \`gh run rerun <run-id> --repo ${ghRepo}\`. This re-run does refresh the
   check, because the run belongs to ${TESTS_KEY} itself. Name it in your summary.`
}

const attemptRecordStep = (id, { stage, outcome, planReviewed }, step, work) => {
  if (stage === null) return ''
  const record = `{"stage":"${stage}","reason":"${outcome}","at":"<the time now>","planReviewed":${planReviewed},"work":${work}}`
  return `
${step}. RECORD HOW FAR THIS ATTEMPT GOT, so the next run resumes here rather than rebuilding it from the top.
   The time now, as its own Bash call: \`date -u +%Y-%m-%dT%H:%M:%SZ\`. Then:
   \`${setRow(id, `--attempt '${record}'`)}\`
   Write the JSON exactly as above, filling in only the bracketed parts. Do NOT change the stage or the reason: the
   loop settled those from the stage that failed, and a stage you choose yourself would resume this increment in the
   wrong place. Where you saved nothing at all, write \`"work":{"kind":"none"}\`.`
}

const STEPS_IN_NOTE_RULE = `<steps done and next step> is the EVIDENCE's own sentence naming the steps done and the next
   step, copied word for word, so the next attempt carries on from that step. Where the EVIDENCE names none, write
   \`steps not named\`.`

const preserveWork = (id, branch, reason, evidence, record) =>
  `Attempt at increment ${id} failed: ${reason}. PRESERVE THE WORK so it survives this machine.
${guardrails()}
${REPO_RULE}
${PUSH_RULE}
EVIDENCE: ${evidence}
TASK — the work goes onto its own branch, not into a stash. A stash ref does not travel; a pushed branch does.
1. ${changedReposRule(id, 'preserve', branch)} A repo whose \`dirty\` is true and whose \`onBranch\` is false is a stop:
   report ok:false naming it, and change nothing in it.
2. For EACH repo with changes, stage what the increment produced — but NOTHING under logs/, no coverage output, no
   test-results/, no Playwright artefacts.
3. Commit it on \`${branch}\`, marked as failing: subject \`wip(${SCOPE}): <increment title> — ${reason}\`,
   body naming exactly what went red, then <steps done and next step> as step 7 says, and the usual trailer.
4. \`git -C ${TILDE}/<repoPath> push -u origin refs/heads/${branch}:refs/heads/${branch}\` — never \`--force\`.
   That is what lets another engineer fetch the attempt and see what was tried.
5. Do NOT open a pull request. This work does not pass its ladder and must not look reviewable.
6. Confirm each tree is clean: \`git -C ${TILDE}/<repoPath> status --short\`.
${specPreserveStep(id, branch)}
7. Record it: \`${setRow(id, "--note 'ATTEMPT FAILED: <what went red>; <steps done and next step>; branch <branch>; wip <sha>'")}\`.
   ${STEPS_IN_NOTE_RULE}
   Write the text inside those single quotes, and write any ' in it as \`'\\''\` — backticks and $ are then safe.
   Do NOT record a commit — the increment is not built, and a recorded commit would make the next attempt skip
   the build.${attemptRecordStep(id, record, 8, `{"kind":"wip","branch":"${branch}","sha":"<the wip SHA, or several in the order of the configured repos, space separated>"}`)}
The next attempt branches from here and builds on top; the squash merge collapses the wip commit.
NEVER \`reset --hard\`, NEVER \`clean -fd\`.
Report the branch name and the wip SHA.
Return the structured output only.`

const preserveWorkOnBranch = (id, branch, reason, evidence, record) =>
  `Attempt at increment ${id} failed: ${reason}. PRESERVE THE WORK WITHOUT COMMITTING ANY OF IT.
${guardrails()}
${REPO_RULE}
EVIDENCE: ${evidence}
\`${branch}\` is a shared branch with open pull requests. NOTHING from a failed attempt may be committed or pushed to
it. Your own task below is the one place you ARE told to abort a merge, and to move \`${branch}\` back with
\`reset --soft\`.
TASK:
0. COMMITS A STAGE MADE. No stage commits: only landing does, and it pushes at once. So a configured repo on \`${branch}\`
   whose \`git -C ${TILDE}/<repoPath> rev-list --count origin/${branch}..HEAD\` prints more than 0 holds this attempt's
   work in local commits (overview and review inc-107 left one, and the next run's baseline went red on it). Check
   EVERY configured repo — ${REPO_KEYS.filter((key) => key !== WORKSPACE_KEY).map((key) => `\`${repoTilde(key)}\``).join(', ')} — even one whose status is clean. Skip a repo that is not on \`${branch}\`: its commits
   are not this attempt's. For each with a count above 0:
   \`git -C ${TILDE}/<repoPath> log --oneline origin/${branch}..HEAD > ${WORKAREA_TILDE}/logs/${id}-preserve-<repoKey>.commits.txt\`
   \`git -C ${TILDE}/<repoPath> format-patch --stdout --binary origin/${branch}..HEAD > ${WORKAREA_TILDE}/logs/${id}-preserve-<repoKey>.commits.patch\`
   then \`git -C ${TILDE}/<repoPath> reset --soft origin/${branch}\`, which leaves those commits' changes staged for the steps
   below to save and stash. Name the commits' SHAs in your note. Never \`reset --hard\`, and never push.
1. ${changedReposRule(id, 'preserve', branch)} Also act on every repo whose \`merging\` is true, even where \`dirty\` is false.
   A repo whose \`dirty\` or \`merging\` is true and whose \`onBranch\` is false is a stop: report ok:false naming it, and
   change nothing in it.
2. For EACH such repo, save the attempt under ${WORKAREA_TILDE}/logs/, one Bash call each, output redirected:
   \`git -C ${TILDE}/<repoPath> diff --staged --binary > ${WORKAREA_TILDE}/logs/${id}-preserve-<repoKey>.staged.patch\`
   \`git -C ${TILDE}/<repoPath> diff --binary > ${WORKAREA_TILDE}/logs/${id}-preserve-<repoKey>.unstaged.patch\`
   \`git -C ${TILDE}/<repoPath> diff --name-only --diff-filter=U > ${WORKAREA_TILDE}/logs/${id}-preserve-<repoKey>.unresolved.txt\`
   \`git -C ${TILDE}/<repoPath> status --short > ${WORKAREA_TILDE}/logs/${id}-preserve-<repoKey>.status.txt\`
3. MID-MERGE repos only: note the ref being merged (\`git -C ${TILDE}/<repoPath> rev-parse MERGE_HEAD\`), then
   \`git -C ${TILDE}/<repoPath> merge --abort\`. Never \`git commit\`, never \`merge --continue\`: a commit now would
   put a half-resolved merge on \`${branch}\`.
${FREE_STASH_NAME_RULE}
4. If a repo is still not clean (\`git -C ${TILDE}/<repoPath> status --short\` prints anything — work outside a merge,
   or untracked files a merge left behind), free the name with
   \`${freeStashNameCommand(`failed-${id}`, branch, `${TILDE}/<repoPath>`)}\`, then
   \`git -C ${TILDE}/<repoPath> stash push -u -m "failed-${id}"\` and note the stash ref. Never \`reset --hard\`, never
   \`clean -fd\`.
5. Confirm each tree is clean and no merge is in progress: \`git -C ${TILDE}/<repoPath> status --short\` prints nothing and
   \`git -C ${TILDE}/<repoPath> rev-parse --verify --quiet MERGE_HEAD\` prints nothing.
5a. ${SPEC_RULE} If it has changes, stash them. Free the name with
   \`${freeStashNameCommand(`failed-${id}`, '<the workspace branch>')}\`, then
   \`git -C ${TILDE} stash push -u -m "failed-${id}" -- openspec/\`, then confirm
   \`git -C ${TILDE} status --short -- openspec/\` is empty. Name the stash ref in the note below.
5b. THE WORKSPACE'S OWN CODE. This is the one other change you act on in the workspace. Run
   \`${WORKSPACE_CHANGES_COMMAND}\`. Its \`result.paths\` are the attempt's changes to tim, docs and skills: the main
   sync found none at the start of the row. When it lists any, save them first, one Bash call each, output redirected:
   \`git -C ${TILDE} diff HEAD --binary -- <every listed path> > ${WORKAREA_TILDE}/logs/${id}-preserve-workspace.patch\`
   \`git -C ${TILDE} status --short -- <every listed path> > ${WORKAREA_TILDE}/logs/${id}-preserve-workspace.status.txt\`
   then free the name with \`${freeStashNameCommand(`failed-${id}-workspace`, '<the workspace branch>')}\`
   and stash them,
   \`git -C ${TILDE} stash push -u -m "failed-${id}-workspace" -- <every listed path>\`, and confirm
   \`${WORKSPACE_CHANGES_COMMAND}\` now lists nothing, so the next row's main sync finds the workspace clean. Name the
   stash ref in the note below. When it lists nothing, there is nothing to save.
6. Record it: \`${setRow(id, "--note 'ATTEMPT FAILED: <what went red>; <steps done and next step>; merge of <ref> aborted in <repo>; local commits <SHAs or none> moved back from <repo>; patches and unresolved paths at <the logs files>; stash <ref or none>; workspace stash <ref or none>'")}\`.
   ${STEPS_IN_NOTE_RULE}
   Write the text inside those single quotes, and write any ' in it as \`'\\''\` — backticks and $ are then safe.
   Do NOT record a commit — the increment is not built.${attemptRecordStep(id, record, 7, '{"kind":"patches","stashBranch":"<the branch the workspace is on>","files":[<every .staged.patch and .unstaged.patch you wrote in step 2, each as "logs/<its name>", comma separated>]}')}
   The branch the workspace is on, as its own Bash call: \`git -C ${TILDE} branch --show-current\`. Read it here even
   when no step stashed anything, and write exactly what it prints. It is the branch FREE THE NAME FIRST read for
   steps 5a and 5b, and the restore finds their stashes by it.
   Name only the \`.staged.patch\` and \`.unstaged.patch\` files: step 0's \`.commits.patch\` is a mailbox that \`git apply\`
   cannot take, and step 0's \`reset --soft\` already left its changes staged, so the staged patch holds them.
   Leave out any patch file that is empty (0 bytes, \`test -s <file>\` fails): there was no work of that kind, and
   \`git apply\` refuses an empty patch, so naming one would make the restore fail over nothing.
Do NOT commit, do NOT push, do NOT open or edit a pull request.
Report the patch files, the stash refs and which merges you aborted.
Return the structured output only.`

const RESUME_STAGE_OF_PRESERVING_PHASE = {
  Implement: 'implement',
  Review: 'review',
  'Verify findings': 'review',
  Fix: 'review',
  Land: 'ladder'
}

const preserveAttempt = async ({ id, ticket, workBranch, phaseName, reason, evidence, outcome, detail, planReviewed }) => {
  log(`${id}: ${outcome.toUpperCase()} — preserving the attempt. ${detail}`)
  const record = {
    stage: RESUME_STAGE_OF_PRESERVING_PHASE[phaseName] ?? null,
    outcome,
    planReviewed: planReviewed === true
  }
  const kept = await agent(
    (IS_BRANCH ? preserveWorkOnBranch : preserveWork)(id, workBranch, reason, evidence, record),
    light({ label: `${id} preserve`, phase: phaseName, schema: incrementSchema })
  )
  return {
    id,
    ticket: ticket?.key,
    branch: workBranch,
    outcome,
    detail,
    preserved: kept?.summary
  }
}

const RESTORE_SCHEMA = {
  type: 'object',
  required: ['restored', 'green', 'rungs', 'changedFiles', 'summary'],
  properties: {
    restored: {
      type: 'boolean',
      description:
        "The preserved work is in the trees: every recorded commit is in its repo's history, or every patch applied cleanly. false when it is not here at all"
    },
    green: {
      type: 'boolean',
      description: 'Every gate phase that had rungs came back green. false whenever restored is false'
    },
    rungs: {
      type: 'array',
      items: GATE_RUNG_SCHEMA,
      description: 'Every rung from every gate phase, copied from the JSON tim printed'
    },
    changedFiles: {
      type: 'array',
      items: { type: 'string' },
      description: 'Every file the restored work touches, each written `<repoKey>:<repo-relative path>`'
    },
    summary: { type: 'string' },
    repoState: {
      type: 'string',
      description: 'When restored is false after putting back patches: the repo-state file from your last tim run, word for word'
    }
  },
  additionalProperties: false
}

const capitalised = (text) => text.charAt(0).toUpperCase() + text.slice(1)

const conflictRules = ({ newer, older }) => {
  const Newer = capitalised(newer)
  const Older = capitalised(older)
  return `- Both sides state something true and they do not contradict → keep both. A documentation paragraph, a list, a table.
- ${Newer} carries a value with an owner or an expiry ${older} predates, such as an audit allowlist entry → take ${newer}'s.
- A lockfile → take ${newer}'s, then re-run the repo's install so the lockfile matches its package file.
- ${Older}'s own feature work against a refactor on ${newer} → keep ${older}'s behaviour expressed the way ${newer} now
  writes it. Never drop either side's behaviour to make the conflict go away.`
}

const restoreDriftRule = (at) => `DRIFT. A conflict while putting the work back means the branch moved after the work was saved. Resolve it the
way the main sync resolves one. Read BOTH sides before you write anything: \`git -C <tree> diff -- <path>\` shows the
conflict, and what HEAD changed the file for is in \`git -C <tree> log --oneline <result.ref>^1..HEAD -- <path>\` for a
stash (its first parent is the commit it was saved on), or \`git -C <tree> log --oneline --since=${at ?? '<when the attempt stopped>'} -- <path>\`
for a patch. Then lay the saved work onto HEAD's version:
${conflictRules({ newer: 'HEAD', older: 'the saved work' })}
Then \`git -C <tree> add -- <path>\` for each path you resolved, so \`git -C <tree> diff --name-only --diff-filter=U\`
prints nothing, name each in your summary with what each side said, and carry on to the restore gate. Only a conflict
these rules cannot settle is restored:false, naming the path and quoting both sides.`

const restoreStateCommand = (id, rowRepos) => {
  const repoEntries = branchRepoKeys(rowRepos).map((key) => `${key}:${REPO_PATH[key]}`)
  const entries = WORKSPACE_CONFIGURED ? repoEntries : [...repoEntries, `${WORKSPACE_KEY}:${WORKSPACE_PATH}`]
  const logFile = repoStateLog(id, 'restore')
  return `tim workspace repo-state --repos ${entries.join(',')} --workspace ${TILDE} --json > ${logFile} 2> ${logFile.replace(/\.json$/, '.err')}`
}

const restoreFailedStateStep = (id, rowRepos) => `5. WHEN restored IS FALSE, whatever the reason, read every tree's state from tim, last of all:
   \`${restoreStateCommand(id, rowRepos)}\`
   and put that file's contents, word for word, in \`repoState\`. The loop reads it: a tree still dirty stops the row,
   because building from the top needs clean trees.`

const isWorkspaceTree = (key) => key === WORKSPACE_KEY || isWorkspaceRepo(key)

const uncommittedEntriesOf = (state) =>
  (state.changed ?? []).filter(({ status }) => status !== '??' || !isWorkspaceTree(state.key))

const dirtyTreeReport = (restored) => {
  const states = repoStatesIn(restored?.repoState)
  if (states === null) return 'the restore stage reported no repo-state, so its trees are unproven'
  const dirty = states
    .map((state) => ({ key: state.key, paths: uncommittedEntriesOf(state).map(({ path }) => path) }))
    .filter(({ paths }) => paths.length > 0)
  if (dirty.length === 0) return null
  return dirty.map(({ key, paths }) => `${key} has ${paths.length} uncommitted path(s), ${paths.slice(0, 5).join(', ')}`).join('; ')
}

const TREE_CHECK_SCHEMA = {
  type: 'object',
  required: ['repoState'],
  properties: {
    repoState: { type: 'string', description: 'The repo-state file tim wrote, word for word' }
  },
  additionalProperties: false
}

const treeCheckKeys = (rowRepos) =>
  (IS_BRANCH ? branchRepoKeys(rowRepos) : rowRepos).filter((key) => !isWorkspaceTree(key))

const treeCheckPrompt = (id, stage, slug, keys) => `You are the TREE CHECK for increment ${id}, run after its ${stage} committed. Read every repo's state from
tim and report it. That is your whole job: change nothing.
${BASE_GUARDRAILS}
1. \`${repoStateCommand(keys, { logFile: repoStateLog(id, `tree-check-${slug}`) })}\`
2. Read that file once, and put its contents, word for word, in \`repoState\`. Never summarise, sort, filter or correct
   it, and run nothing else.
Return the structured output only.`

const trackedChangesIn = (states) =>
  states
    .map((state) => ({
      key: state.key,
      paths: (state.changed ?? []).filter(({ status }) => status !== '??').map(({ path }) => path)
    }))
    .filter(({ paths }) => paths.length > 0)

const leftUncommittedAfter = async (id, { stage, slug, phaseName, rowRepos }) => {
  const keys = treeCheckKeys(rowRepos ?? [])
  if (keys.length === 0) return null
  const checked = await agent(
    treeCheckPrompt(id, stage, slug, keys),
    light({ label: `${id} tree check:${slug}`, phase: phaseName, schema: TREE_CHECK_SCHEMA })
  )
  const states = repoStatesIn(checked?.repoState)
  if (states === null) {
    return `the tree check after the ${stage} read no repo-state, so whether it left a change uncommitted is unproven`
  }
  const left = trackedChangesIn(states)
  if (left.length === 0) return null
  return `uncommitted after the ${stage}: ${left.map(({ key, paths }) => `${key} still holds ${paths.join(', ')}`).join('; ')}`
}

const leftUncommittedStop = ({ id, ticket, branch, commit, left, prs, findings }) => {
  const detail = `${id}: ${left}. The next row's branch stage would refuse these trees. Commit each change on ${branch} or put it back, by hand, then run again`
  log(`${id}: LEFT UNCOMMITTED — ${detail}`)
  return {
    result: {
      id,
      ticket: ticket ?? null,
      branch,
      outcome: 'left-uncommitted',
      commit,
      ...(prs ? { prs } : {}),
      detail,
      findings
    },
    stopped: { reason: 'left-uncommitted', detail }
  }
}

const restoreCommitsStep = (branch, work) => `1. PUT THE WORK BACK. It is already committed: the preserve stage
   committed it on \`${branch}\` and pushed it, so nothing is applied here. You CHECK it is there.
   THE RECORDED COMMITS: ${work.sha ?? '(the record names none)'}
   a. For EACH of the increment's repos, \`git -C ${TILDE}/<repoPath> status --short\` must print nothing. A dirty tree
      here is somebody else's work: report restored:false naming the repo, and change nothing in it.
   b. For EACH recorded commit, find the repo it is in: in each of the increment's repos, run
      \`git -C ${TILDE}/<repoPath> merge-base --is-ancestor <sha> HEAD\` (exit 0 means it is in that repo's history).
      Every recorded commit must be an ancestor of HEAD in exactly one of them. One that is in none is not on this
      machine: report restored:false naming it.
   Never \`checkout\`, \`reset\`, \`cherry-pick\`, \`revert\` or commit anything.`

const preservedStashCommand = (name, stashBranch) =>
  `tim build preserved-stash --name ${name} --branch ${stashBranch} --workspace ${TILDE} --json`

const freeStashNameCommand = (name, stashBranch, repoPath) =>
  `tim build preserved-stash --name ${name} --branch ${stashBranch}${repoPath ? ` --repo ${repoPath}` : ''} --relabel-earlier --workspace ${TILDE} --json`

const FREE_STASH_NAME_RULE = `FREE THE NAME FIRST. An earlier failed attempt at this row may have left a stash of the name you are about to use,
   and two stashes of one name stop the restore. So before each \`stash push\` below, run the \`--relabel-earlier\`
   command it gives: tim stores every earlier stash of that name on that branch again as \`<name>-attempt-<n>\`, keeping
   its work, so the stash you save is the only one with the plain name. Never drop or rename a stash yourself. When tim
   exits non-zero, stash nothing in that tree: report ok:false quoting tim. A workspace stash is saved on the branch the
   workspace is on: read it once, as its own Bash call, \`git -C ${TILDE} branch --show-current\`, and write it wherever
   <the workspace branch> appears.`

const PRESERVED_STASH_RULE = `A PRESERVED STASH is found by \`tim build preserved-stash\` alone, never by reading \`git stash list\` yourself:
   row ids repeat across programmes, so another branch's stash can carry the same name. tim matches only the stash
   whose subject is exactly \`On <branch>: <name>\`, so a stash from another branch, or one whose name only starts with
   this one, is never it. Apply only the \`result.ref\` it prints. When it exits non-zero for any reason (more than one
   stash matches, a usage error, an unknown failure), report restored:false quoting tim, which names every ref it
   found, and apply nothing more.`

const restorePatchesStep = (id, branch, work, at) => {
  const stashBranch = work.stashBranch || branch
  const files = work.files ?? []
  if (files.length === 0) {
    return `1. PUT THE WORK BACK. The record names no patch file, so there is nothing to restore: report restored:false
   and green:false, run no gate command, and report changedFiles as [].`
  }
  return `1. PUT THE WORK BACK. The preserve stage saved it as patches, because the branch is shared and nothing from a
   failed attempt may be committed to it. Apply them.
   THE SAVED PATCHES, each relative to ${WORKAREA_TILDE}:
${files.map((file) => `   - ${file}`).join('\n')}
   a. For EACH of the increment's repos, \`git -C ${TILDE}/<repoPath> status --short\` must print nothing. A dirty tree
      here is an earlier attempt nobody cleared: report restored:false naming the repo, and change nothing in it.
   b. A patch is named \`${id}-preserve-<repoKey>.staged.patch\` or \`.unstaged.patch\`: the repoKey in the name says
      which repo it belongs to. For each repo, apply its staged patch first, then its unstaged one:
      \`git -C ${TILDE}/<repoPath> apply --index ${WORKAREA_TILDE}/<the .staged.patch>\`
      \`git -C ${TILDE}/<repoPath> apply ${WORKAREA_TILDE}/<the .unstaged.patch>\`
      First check each named patch with \`test -s ${WORKAREA_TILDE}/<the patch>\`. One that is on disk but empty
      (0 bytes) holds no work: skip it, and it still counts as put back. Never pass \`--allow-empty\`.
   c. A patch that is not on disk is restored:false naming it. A patch git refuses is drift: the repo moved after the
      patch was saved. Apply it once more with \`--3way\` added, which leaves conflicts in the files for DRIFT below
      to resolve. A patch that \`--3way\` refuses too is restored:false naming it and quoting git. Never add
      \`--reject\` or \`--exclude\`, and never edit a patch to make it apply: a half-applied tree is a tree nobody
      wrote, and the gate would measure it as though somebody had.
   ${PRESERVED_STASH_RULE}
   d. PUT THE SPEC BACK. The attempt's \`openspec/\` writes live in the workspace, which is no repo of this row, so
      no patch above holds them: the preserve stage stashed them instead, on \`${stashBranch}\`. Find the stash with
      \`${preservedStashCommand(`failed-${id}`, stashBranch)}\`, and apply it with
      \`git -C ${TILDE} stash apply <result.ref>\`. Then \`git -C ${TILDE} status --short -- openspec/\` must print the
      spec and coverage files it restored. A \`result.ref\` of null means the attempt wrote no spec change: say so and
      carry on. A conflict is drift: resolve it as DRIFT below. Leave the stash in place.
   e. PUT THE WORKSPACE'S OWN CODE BACK. The attempt's changes to tim, docs and skills live in the workspace too, and
      the preserve stage stashed them on \`${stashBranch}\` as \`failed-${id}-workspace\`. First \`${WORKSPACE_CHANGES_COMMAND}\` must list
      nothing: a change there now is somebody else's, so report restored:false naming it, and apply nothing. Then
      find the stash with \`${preservedStashCommand(`failed-${id}-workspace`, stashBranch)}\` and apply it with
      \`git -C ${TILDE} stash apply <result.ref>\`. A \`result.ref\` of null means the attempt changed no workspace
      code: say so and carry on. A conflict is drift: resolve it as DRIFT below. Leave the stash in place.
   f. WHEN restored IS FALSE, LEAVE CLEAN TREES. The loop then builds the row from the top, and its main sync refuses
      a dirty tree. Put back to clean HEAD every tree steps b, d and e changed, and nothing else.
      FIRST prove the record of the work is still there, because once the trees are clean it is the only copy: every
      patch file step b applied passes \`test -s\` again, and every stash steps d and e applied is found again by its
      \`tim build preserved-stash\` command, printing the same \`result.ref\`. When any piece is missing, change
      nothing and say so in your summary: the trees are then the only copy of the work, and the loop stops on them.
      THEN, for each repo step b changed (step a proved it clean, so every change in it now is the attempt's):
      \`git -C ${TILDE}/<repoPath> add -- .\`
      \`git -C ${TILDE}/<repoPath> restore --source=HEAD --staged --worktree -- .\`
      For the workspace, only the paths of each stash you applied. First add its untracked files, the paths
      \`git -C ${TILDE} stash show --name-only --only-untracked <result.ref>\` lists, so restore can remove them:
      \`git -C ${TILDE} add -- <those untracked paths>\`
      Then restore every path \`git -C ${TILDE} stash show --name-only --include-untracked --no-renames <result.ref>\`
      lists (\`--no-renames\`, or a renamed file's old path is left out), leaving out a path git says matches nothing:
      \`git -C ${TILDE} restore --source=HEAD --staged --worktree -- <those paths>\`
      Then \`git -C ${TILDE}/<repoPath> status --short\` must print nothing in each repo, and
      \`git -C ${TILDE} status --short --untracked-files=no\` nothing in the workspace. Never drop or pop a stash, and
      never delete a patch: they stay the record of the work.
   Apart from steps b, d, e and f, and \`git add\` as DRIFT says, never \`checkout\`, \`reset\`, \`restore\`, \`stash\`
   or commit anything.
${restoreDriftRule(at)}`
}

const restoreWorkStep = (id, branch, work, at) => {
  if (work.kind === 'wip') return restoreCommitsStep(branch, work)
  if (work.kind === 'patches') return restorePatchesStep(id, branch, work, at)
  return `1. PUT THE WORK BACK. The preserve stage saved nothing for this attempt, so there is nothing to restore:
   report restored:false and green:false, run no gate command, and report changedFiles as [].`
}

const restoreAttempt = (id, branch, attempt, phases, repos) =>
  agent(
    `You are the RESTORE STAGE for increment ${id}. Its last attempt reached the ${attempt.stage} stage and stopped at
${attempt.reason}. The work was preserved. Put it back, prove it, and report what it touches. You plan nothing, you
write no code, and you repair nothing.
${guardrails()}
${REPO_RULE}
${GATE_RULE}
${restoreWorkStep(id, branch, attempt.work ?? {}, attempt.at)}
2. WHAT IT TOUCHES. For EACH of the increment's repos, two Bash calls:
   \`git -C ${TILDE}/<repoPath> diff --staged --name-only\`
   \`git -C ${TILDE}/<repoPath> diff --name-only\`
   ${attempt.work?.kind === 'wip' ? `Both print nothing for this attempt: its work is committed and pushed, so the tree is clean and \`origin/${branch}\`\n   already holds it. What the attempt changed is its branch against the base:\n   \`git -C ${TILDE}/<repoPath> diff --name-only origin/${BASE_BRANCH}...HEAD\`\n   ` : ''}Report every path once in changedFiles, each written \`<repoKey>:<repo-relative path>\` with the repo keys
   ${REPO_KEYS.join(', ')}. The review stages are grouped from this list, so a path left out is a file nobody reads.${IS_BRANCH ? `
   Add every path \`${WORKSPACE_CHANGES_COMMAND}\` lists, each written \`${WORKSPACE_KEY}:<path>\`.` : ''}
${localGateStep(phases, gateLogs(id, 'resume'), branchGateRepoKeys(repos))}
4. REPORT what tim printed, not your reading of it. rungs[]: every rung from every phase, each with the \`repo\`,
   \`name\`, \`phase\`, \`ok\`, \`log\` and \`reason\` tim gave it. restored:true only when step 1 put every piece back.
   green:true only when every phase that had rungs came back green, and false whenever restored is false, whatever
   else ran. Put each red rung's reason in your summary, word for word.
A RED RUNG IS NOT YOURS TO FIX. The loop reads green:false and sends the work to the implementor, which is the stage
that repairs code. Apart from resolving a conflict as DRIFT says in step 1, never edit a file, never weaken a test,
and never attempt a repair.
${attempt.work?.kind === 'patches' ? `${restoreFailedStateStep(id, repos)}\n` : ''}${RUN_STACK_RULE}
Return the structured output only.`,
    code({ label: `${id} restore`, phase: 'Resume', schema: withStackHeld(RESTORE_SCHEMA) })
  )

const LANDED_RESUME_POINTS = ['pr', 'ci', 'done']

const enteredAfterRestore = (id, stage, restored) => {
  if (!restored?.restored) {
    log(`${id}: the attempt that reached the ${stage} stage is not here — building it from the top`)
    return 'build'
  }
  if (!restored.green) {
    log(`${id}: the restored attempt is red on the cheap gate phases — resuming at implement rather than ${stage}`)
    return 'implement'
  }
  log(`${id}: resuming at ${stage} — ${(restored.changedFiles ?? []).length} file(s) restored`)
  return stage
}

const restoredImpl = (attempt, restored, files) => ({
  ok: true,
  summary: `This work comes from an earlier attempt that reached the ${attempt.stage} stage and stopped at ${attempt.reason}. The restore stage put it back and proved it: ${restored.summary}`,
  notes: `${RESTORED_NOTES_OPENING}, so the implementor's own notes are not available — read the diff, and the row's notes in the backlog for what the preserve stage recorded. What ended the earlier attempt: ${attempt.reason}.`,
  changedFiles: files
})

const restoreEvidence = (id, restored, phases) => `THE RESTORE GATE, run on the restored work before this ladder — every rung below was green then, so a rung red now
is this increment's to fix. Its logs are in ${gateLogs(id, 'resume')}/, named \`gate-<repo>-<rung>.log\`:
${baselineRungList(restored)}
This row was built on an earlier attempt and restored, so there is no pre-change baseline from this launch. The restore
gate ran ${phases.join(' and ') || 'no phase'}, and that is the comparison point for those phases; any other phase has none here. A rung with no
comparison point is still yours to diagnose and name — never to call pre-existing.`

const guardedRepoKeys = (branchedRepos) =>
  branchedRepos
    ? REPO_KEYS.filter((key) => branchedRepos.includes(key) || key !== WORKSPACE_KEY)
    : REPO_KEYS

const GUARDED_SCOPE = IS_BRANCH ? 'the rows still to build, this row included' : 'the increment'

const outsideRepoRule = (branchedRepos) => {
  const outsideRepos = REPO_KEYS.filter((key) => key !== WORKSPACE_KEY && !branchedRepos.includes(key))
  if (outsideRepos.length === 0) return ''
  return `
- The repos outside ${GUARDED_SCOPE}: ${outsideRepos.join(', ')}. One of them is a repo to check only when its \`dirty\` is
  true. A clean repo outside ${GUARDED_SCOPE} is fine on ANY branch. Do not check its branch, and leave it out of your
  summary and your ok decision.`
}

const reposToCheckRule = (branchedRepos) =>
  branchedRepos
    ? `WORK OUT THE REPOS TO CHECK from that file, before you look at any branch:
- The repos of ${GUARDED_SCOPE}: ${branchedRepos.join(', ')}. Every one is a repo to check.${outsideRepoRule(branchedRepos)}
THEN check the branch of each repo to check, and of no other repo.`
    : `CHECK every configured repo in that file.`

const BRANCH_GUARD_SCHEMA = {
  type: 'object',
  required: ['ok', 'summary'],
  properties: {
    ok: { type: 'boolean' },
    summary: { type: 'string' },
    repoState: { type: 'string', description: 'The repo-state file from your last tim run, word for word' }
  },
  additionalProperties: false
}

const branchGuardPrompt = (id, stageName, branch, branchedRepos) => {
  const command = repoStateCommand(guardedRepoKeys(branchedRepos), { branch, logFile: repoStateLog(id, `branch-guard-${stageName}`) })
  return `You are the BRANCH GUARD for increment ${id}, run after the ${stageName} stage. Every repo ${IS_BRANCH ? 'a row still to build works in, and every repo this row works in,' : 'this increment works\nin'} must be on \`${branch}\`. A stage that switched a repo to another branch, or cut a new one, leaves the work where
the land stage refuses it. You check, move a repo back where that is safe, and change nothing else.
${guardrails()}
FIRST, read every repo's state from tim:
\`${command}\`
Read that file once. ${REPO_STATE_FIELDS}
${reposToCheckRule(branchedRepos)}
For EACH repo to check:
1. \`onBranch\` is true → that repo is fine; go to the next.
2. \`onBranch\` is false → compare its \`head\` with its \`branchHead\`.
   - The same SHA → \`git -C <path> checkout ${branch}\`. The staged and unstaged work travels with it, because the two
     branches point at the same commit. Say in your summary which repo you moved and from which branch. Leave that
     other branch where it is: do not delete it.
   - A different SHA, \`branchHead\` null, or a checkout that refuses → STOP: report ok:false naming the repo, its
     \`branch\` and both SHAs, and change nothing in it.
Never create a branch, and never commit, stash, reset or clean. You only ever move a repo back onto \`${branch}\`.${
    IS_BRANCH
      ? `
A repo whose \`merging\` is true is in that state by design: a later stage commits the merge. Never \`merge --abort\`,
\`merge --continue\` or check out in it. If \`onBranch\` is true it is fine; if not, STOP and report ok:false naming it.`
      : ''
  }
If you moved any repo, run the same tim command again and read the file again.
Report ok:true only when every repo you checked has \`onBranch\` true in the last file you read, and put that file's
contents, word for word, in \`repoState\`.
Return the structured output only.`
}

const repoStatesIn = (text) => {
  const repos = jsonEnvelopeOf(text)?.result?.repos
  return Array.isArray(repos) ? repos : null
}

const strayRepos = (states, branchedRepos) =>
  states.filter(
    (state) => (branchedRepos === null || branchedRepos.includes(state.key) || state.dirty === true) && state.onBranch !== true
  )

const describeStray = (state) => `${state.key} is on ${state.branch ?? 'no branch'}`

const guardVerdict = (guard, branchedRepos) => {
  const states = repoStatesIn(guard?.repoState)
  if (!guard || states === null) return guard
  const stray = strayRepos(states, branchedRepos)
  if (stray.length === 0) return { ...guard, ok: true }
  return { ...guard, ok: false, summary: `${stray.map(describeStray).join('; ')}, by tim workspace repo-state. ${guard.summary}` }
}

const branchGuard = async (id, stageName, phaseName, branch, branchedRepos) =>
  guardVerdict(
    await agent(
      branchGuardPrompt(id, stageName, branch, branchedRepos),
      light({ label: `${id} branch-guard:${stageName}`, phase: phaseName, schema: BRANCH_GUARD_SCHEMA })
    ),
    branchedRepos
  )

const incrementSchema = {
  type: 'object',
  required: ['ok', 'summary'],
  properties: {
    ok: { type: 'boolean' },
    summary: { type: 'string' },
    changedFiles: { type: 'array', items: { type: 'string' } },
    notes: { type: 'string' }
  },
  additionalProperties: false
}

const STACK_HELD_PROPERTY = {
  type: 'object',
  required: ['holder', 'detail'],
  properties: {
    holder: {
      type: ['string', 'null'],
      description: 'Who holds the workspace stack, copied from tim. null when tim said nobody leases it'
    },
    detail: { type: 'string', description: "tim's refusal, word for word" }
  },
  additionalProperties: false,
  description: 'ONLY when tim showed the workspace stack in somebody else\'s hands, not this run\'s. Leave it out otherwise'
}

const STACK_DOWN_PROPERTY = {
  type: 'object',
  required: ['detail'],
  properties: {
    detail: { type: 'string', description: 'What could not reach the stack, and what tim said' }
  },
  additionalProperties: false,
  description: "ONLY when the lease is still this run's but tim's result.up is false: the stack went down under the run. Leave it out otherwise"
}

const withStackHeld = (schema) => ({
  ...schema,
  properties: { ...schema.properties, stackHeld: STACK_HELD_PROPERTY, stackDown: STACK_DOWN_PROPERTY }
})

const LEASE_OWNER_SCHEMA = {
  type: 'object',
  required: ['ok', 'holder', 'summary'],
  properties: {
    ok: { type: 'boolean', description: "tim's `ok`" },
    holder: { type: ['string', 'null'], description: "result.lease.holder, copied; null when result.lease is null" },
    summary: { type: 'string' }
  }
}

const readLeaseOwner = (id, stage) =>
  agent(
    `Report who holds the workspace stack's lease. Run exactly one command and read it:
\`tim docker lease status --workspace ${TILDE} --json\`
Return ok as tim's \`ok\`, holder as \`result.lease.holder\` (null when \`result.lease\` is null), and a one-line summary.
${RUN_WITH_BASH}
Do not do anything else. One Bash call, no Grep/Glob tools, tilde paths only.`,
    light({ label: `${id} ${stage} lease check`, phase: 'Baseline', schema: LEASE_OWNER_SCHEMA })
  )

const checkStackHeld = async (id, stage, result) => {
  if (!result?.stackHeld) return { result, leaseGone: false }
  const owner = await readLeaseOwner(id, stage)
  if (owner?.ok && owner.holder === RUN_HOLDER) {
    log(`${id}: the ${stage} stage reported the stack held (${result.stackHeld.detail}), but the lease is still this run's — ignoring that report`)
    return { result: { ...result, stackHeld: undefined }, leaseGone: false }
  }
  return { result, leaseGone: owner?.ok === true && owner.holder === null }
}

const whyRetakeRunLease = (stage, { result, leaseGone }) => {
  if (result?.stackDown) return `the workspace stack went down under the run at ${stage} — ${result.stackDown.detail}`
  if (leaseGone) return `the run's lease on the workspace stack was gone at ${stage}, and nobody else holds it — ${result.stackHeld.detail}`
  return null
}

const recoverRunStack = async (id, stage, runStage) => {
  const first = await checkStackHeld(id, stage, await runStage())
  const why = whyRetakeRunLease(stage, first)
  if (!why) return first.result
  // A run that never holds a lease has no lease to take again, so a stage
  // reporting the stack down or held is reporting the state this run chose. Under
  // `e2e: "ci"` the stack is MEANT to be absent, and acquiring a lease here would
  // start the whole stack from local source and build every repo-backed image —
  // the opposite of what ci promises, off the back of one stage's report.
  if (!E2E_IS_LOCAL) {
    log(
      `${id}: ${why}. This run holds no stack lease (e2e is proved by the pull requests), so the stack being absent is this run's own choice, not a fault: ignoring that report and leaving the stack down. The end-to-end proof is the pull request's own CI run`
    )
    return { ...first.result, stackHeld: undefined, stackDown: undefined }
  }
  log(`${id}: ${why}. Taking the lease again and running ${stage} once more`)
  const retaken = await acquireRunLease()
  if (!retaken?.acquired) {
    const refusal = (retaken?.summary ?? 'the lease agent died').replace(/\.$/, '')
    log(`${id}: could not take the lease again — ${refusal}`)
    return first.result
  }
  return (await checkStackHeld(id, stage, await runStage())).result
}

const CI_FIX_COMMITS_PROPERTY = {
  type: 'array',
  description: 'Every commit you made and pushed, one entry each. Empty when you pushed none',
  items: {
    type: 'object',
    required: ['repo', 'sha'],
    properties: {
      repo: { type: 'string', description: 'The repo key' },
      sha: { type: 'string' }
    },
    additionalProperties: false
  }
}

const CI_FIX_SCHEMA = {
  type: 'object',
  required: ['ok', 'summary'],
  properties: {
    ok: { type: 'boolean' },
    summary: { type: 'string' },
    changedFiles: { type: 'array', items: { type: 'string' } },
    notes: { type: 'string' },
    commits: CI_FIX_COMMITS_PROPERTY,
    newPrs: {
      type: 'array',
      description:
        'Every PR you opened in a repo that had none for this branch. Empty if you only pushed to branches that already had one.',
      items: {
        type: 'object',
        required: ['repo', 'url'],
        properties: {
          repo: { type: 'string' },
          url: { type: 'string' },
          number: { type: 'number' }
        },
        additionalProperties: false
      }
    }
  },
  additionalProperties: false
}

const FUNCTIONAL_CATEGORIES = ['correctness', 'security', 'error-handling', 'coverage-gap']
const CODE_QUALITY_CATEGORIES = ['naming', 'comments', 'structure', 'duplication', 'logging', 'test-readability', 'history']
const DESIGN_CATEGORIES = ['design']
const FINDING_CATEGORIES = [...FUNCTIONAL_CATEGORIES, ...CODE_QUALITY_CATEGORIES, ...DESIGN_CATEGORIES]

const isCodeQuality = (finding) => CODE_QUALITY_CATEGORIES.includes(finding.category)
const isDesign = (finding) => DESIGN_CATEGORIES.includes(finding.category)
const kindOf = (finding) => {
  if (isCodeQuality(finding)) return 'code quality'
  if (isDesign(finding)) return 'design'
  return 'functional'
}
const quotedList = (words) => words.map((word) => `\`${word}\``).join(', ')

const CATEGORY_RULE = `CATEGORY. Give every finding exactly one \`category\`:
- functional: ${quotedList(FUNCTIONAL_CATEGORIES)}. Behaviour, a performance or scope defect and a broken contract
  between repos are \`correctness\`; how an error is handled is \`error-handling\`; a behaviour no test proves is
  \`coverage-gap\`.
- code quality: ${quotedList(CODE_QUALITY_CATEGORIES)}. Formatting, idiom, convention and the wrong layer are
  \`structure\`; a test title that claims more than its assertions prove is \`test-readability\`; an id, ticket key or
  before-and-after narration in code is \`history\`.
- design: ${quotedList(DESIGN_CATEGORIES)}. Copy, layout or a component where the design source (the prototype, a design
  release, the acceptanceCriteria) is disagreed with by a guide such as the GDS style guide, sets two different things
  for one element, or does not show the case the code had to handle. Read the design source first: the row's
  \`sources\` name it, and the workarea's \`sources.json\` gives its location and commit. In \`why\`, quote the design
  source at file:line (a permalink at that commit for a public repo), the code at file:line, and the guide's rule with
  a link when a guide disagrees. In \`fix\`, write the question for the designer with the options it leaves. Code that
  differs from its design source is \`correctness\`, not \`design\`.
`

const CODE_REVIEW_LENS = `- NAMING, predict then compare: for each function, method, parameter, variable and test the change adds or alters, read its
  name, predict the value it returns and what it changes, then read its body. A value its value word does not cover (a
  name that can return a code) or a change it hides is a \`naming\` finding. Nothing (null or undefined) and an expected
  error such as not found are not mismatches, and a suffix that names them or a fallback (…OrNull, …OrNotFound) is
  itself a \`naming\` finding. A name that predicts the value and the change is not a finding, even when another name
  would read better.
- OPERABILITY: a branch that changes an outcome (a refusal, a redirect, a retry, a fallback, a state switch) with no
  log, or with a log support cannot search by: no ids, no cause, only an error's message. "Support cannot tell
  <what> during an incident" is a full failure scenario for a \`logging\` finding.
- DUPLICATION: a second copy of a rule or of test set-up, and a second mechanism beside one the repo already has.
  Name both places.
- TEST TRUTH: a test whose title claims more than its assertions check, and a test that cannot fail because it still
  passes with the production line it covers removed. Strengthen the assertion or delete the test.
`

const CHANGE_MAKES_FALSE_RULE = `WHAT THE CHANGE MAKES FALSE is in scope. A comment, doc comment or recipe line anywhere in a changed file that the
change makes false is a \`comments\` finding, whether or not the diff touches its line. Its fix is to delete it.
`

const SPEC_IS_THE_CONTRACT = `THE BEHAVIOUR SPEC SETTLES WHAT THE CODE SHOWS. Before you raise a finding whose fix would change any
user-visible string, label, copy, page title, row key, error message or behaviour — including one that unifies two
spellings of what looks like the same thing — read the page's spec under ${TILDE}/openspec/specs/ and quote the line
you are relying on. The spec sets different wording in different places on purpose: the same animal is titled by its
scientific name on one page, keyed by its common name on another, and given its full species label on a third. Two
spellings the spec sets are not duplication, and "one concept, one name" never overrides them. A finding that would
make the code contradict its spec is not a finding; where you judge the spec itself wrong, say so as a finding
against the spec, quoting it, and never as a code fix.
`

const OUTSIDE_THE_DIFF = `a rule the change alters that a doc, recipe, JSDoc or test name OUTSIDE the diff still states the old way. Grep the
changed repos for the behaviour's own words, not only its identifiers. Each one is in scope: report it at its file:line,
and its fix is to update it or delete it`

const CROSS_FILE_HUNT = `the same concept named two ways, a pattern the repo already has reimplemented rather than
reused, registration in one place but not its twin, the contract between repos, and an acceptance criterion nothing
in the change proves`

const REPO_DOCS_STEP = `THE REPO'S DOCS AND RECIPES. Run \`tim backlog standards --files <repoKey>:<path> --workspace ${TILDE} --json\` once,
with --files repeated for every changed file, and read in full every repoDocs file it lists:
the repo's architecture docs and its add-a-* recipes.
`

const findingsSchemaOf = (categories) => ({
  type: 'object',
  required: ['findings'],
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        required: ['file', 'severity', 'category', 'what', 'why', 'fix'],
        properties: {
          file: { type: 'string' },
          line: { type: 'number' },
          severity: { type: 'string', enum: ['blocker', 'major', 'minor', 'nit'] },
          category: { type: 'string', enum: categories },
          what: { type: 'string', description: 'The defect, one sentence' },
          why: { type: 'string', description: 'Concrete failure scenario or rule broken' },
          fix: { type: 'string', description: 'The specific change to make' }
        },
        additionalProperties: false
      }
    }
  },
  additionalProperties: false
})

const FINDINGS_SCHEMA = findingsSchemaOf(FINDING_CATEGORIES)
const CODE_QUALITY_FINDINGS_SCHEMA = findingsSchemaOf(CODE_QUALITY_CATEGORIES)

const VERDICT_SCHEMA = {
  type: 'object',
  required: ['verdicts'],
  properties: {
    verdicts: {
      type: 'array',
      description: 'One entry per finding you were given, same numbering. Omit none.',
      items: {
        type: 'object',
        required: ['n', 'real', 'reasoning'],
        properties: {
          n: { type: 'number', description: 'The finding number exactly as numbered in the list you were given' },
          real: { type: 'boolean' },
          reasoning: { type: 'string', description: 'Evidence for or against, citing file:line' },
          quote: {
            type: 'string',
            description:
              'A refuted code-quality finding only: the code, quoted with its file:line, that shows the finding is factually wrong'
          }
        },
        additionalProperties: false
      }
    }
  },
  additionalProperties: false
}

const VERIFY_BY_KIND = `Each finding names its category and its kind, and the kind sets your default.
FUNCTIONAL (${quotedList(FUNCTIONAL_CATEGORIES)}): your job is to REFUTE it. Default to refuted unless the evidence is
clear — a wrong functional finding that survives costs more than a real one that is missed, because it drives a
pointless edit to working code. real:false if it is wrong, already handled elsewhere, out of the increment's scope, or
a matter of taste dressed as a defect. Check it against the conventions the repo actually follows: find a comparable
file and compare, because "unconventional" is only a finding if the convention really exists here.
CODE QUALITY (${quotedList(CODE_QUALITY_CATEGORIES)}): default to real. real:false ONLY when the code shows the finding
is factually wrong: the copies differ, the name does predict what the code returns and what it changes, the comment is
accurate and describes only the lines below it, the branch does log once with the ids support searches by. Put that
code in \`quote\`, with its file:line. A refutation with no quote leaves the finding standing. "Taste", "pre-existing",
"out of the increment's scope", "a comparable file does it", "feature folders are independent" and the like are never
grounds to refute one. A tool call that failed is not evidence: when you could not read the code, the finding is real.
A house-rule breach is never taste and never out of scope, whatever its kind.
One more thing refutes a code-quality finding: the behaviour spec. When its fix would change a user-visible string,
label, copy, page title, row key, error message or behaviour, read the page's spec under \`${TILDE}/openspec/specs/\`
before you judge it. The spec sets different wording in different places on purpose, so two spellings it sets are not
duplication and "one concept, one name" does not reach them. Quote the spec line in \`reasoning\` and set real:false.
Not finding a spec for the page is not a refutation, and not a confirmation: say which you looked for.
DESIGN (${quotedList(DESIGN_CATEGORIES)}): read the design source the finding cites, and the row's \`sources\` and the
workarea's \`sources.json\` when it cites none. The finding is real when the source does set what it says and a guide
rule does disagree, when the source sets two different things for one element, or when the source does not show the
case the code handles. Quote the source at file:line in \`reasoning\`. A source you did not read, or a finding that did
not read it, is never grounds to refute: read it. A real finding that lacks its evidence (the source and code at
file:line, the guide rule, the question and its options) is real: add the missing evidence in \`reasoning\`.`

const describeFindingKind = (finding) => `[${finding.category ?? 'no category'}, ${kindOf(finding)}]`

const UNQUOTED_REFUTATION = 'REFUTED WITH NO CODE QUOTED, so this code-quality finding stands'

const checkedFinding = (finding, verdict) => {
  if (!verdict) return { ...finding, verdict: 'NO VERDICT RETURNED — unrefuted, treat with caution' }
  if (verdict.real) return { ...finding, verdict: verdict.reasoning }
  if (isCodeQuality(finding) && !verdict.quote?.trim()) {
    return { ...finding, verdict: `${UNQUOTED_REFUTATION}: ${verdict.reasoning}` }
  }
  return { ...finding, refutedBecause: verdict.reasoning, refutingQuote: verdict.quote }
}

const DROPPED_BY_VERIFIER = 'verifier'
const DROPPED_BY_JUDGE = 'judge'

const refutedRecordOf = (id, { file, line, category, severity, what, refutedBecause, refutingQuote }) => ({
  id,
  file,
  ...(line === undefined ? {} : { line }),
  category: category ?? null,
  severity,
  what,
  reason: refutedBecause,
  droppedBy: DROPPED_BY_VERIFIER,
  ...(refutingQuote ? { quote: refutingQuote } : {})
})

const judgeRejectionRecord = (id, decision) => ({
  ...refutedRecordOf(id, { file: WHOLE_CHANGE, what: decision.what, refutedBecause: decision.reasoning }),
  droppedBy: DROPPED_BY_JUDGE
})

const describeRefuted = (record) =>
  `${record.file}${record.line ? `:${record.line}` : ''} [${record.category ?? 'no category'}] ${record.what} — refuted: ${record.reason}`

const whatDroppedThem = (refuted) => {
  const byJudge = refuted.filter((record) => record.droppedBy === DROPPED_BY_JUDGE).length
  const byVerifier = refuted.length - byJudge
  if (byVerifier === 0) return `The judge rejected ${byJudge} finding(s)`
  if (byJudge === 0) return `Review dropped ${byVerifier} finding(s) as refuted`
  return `Review dropped ${byVerifier} finding(s) as refuted and the judge rejected ${byJudge}`
}

const themeRefutedCheck = (id, theme, refuted, where = 'across its rows') => ({
  id,
  check: `Theme ${theme} is built. ${whatDroppedThem(refuted)} ${where}: read each one and confirm none was real.`,
  refuted
})

const TWIN_RULE_INTRO = `TWINS. A code-quality fix reaches every twin of the file, not only the repo the finding names. The
frontends trade-imports-animals-frontend, trade-imports-plants-frontend and trade-imports-ins-frontend each keep their own
copy of the server set-up, clients and feature folders, and the animals and plants frontends also share the journey
folders (model, bridge, engine, flow, sets). trade-imports-animals-backend and trade-imports-plants-backend are built on
one pattern. For each code-quality finding, Read the same path, or the file doing the same job, in each twin under
${TILDE}/repos/. Where the twin holds the same defect:`

const twinRule = (id, repoKeys) => `${TWIN_RULE_INTRO}
- in a repo this increment builds in (${repoKeys.length > 0 ? repoKeys.map((key) => `${key} = ${REPO_PATH[key]}`).join(', ') : 'none'}), the
  fixNow instruction names the same change in the twin too;
- in any other repo, record it so it is not lost, quoted as for a deferral: \`${setRow(id, "--open-question 'Twin fix: <twin repo and path> needs <the change>, as <the finding>'")}\`.`

const FIX_SCHEMA = {
  ...incrementSchema,
  properties: {
    ...incrementSchema.properties,
    treesBeforeFix: {
      type: 'array',
      description: 'One entry per repo you edited: the hash `git write-tree` printed before your first edit there',
      items: {
        type: 'object',
        required: ['repo', 'tree'],
        properties: {
          repo: { type: 'string', description: 'The repo key' },
          tree: { type: 'string' }
        },
        additionalProperties: false
      }
    }
  }
}

const TREES_BEFORE_FIX_DUTY = `BEFORE YOUR FIRST EDIT in each repo, run \`git -C <repoPath> write-tree\` there once, and report what it
printed in treesBeforeFix as { repo: <repoKey>, tree: <the hash> }. It records what was staged before you, so a
reviewer can read your own hunks apart from the implementor's.
`

const repoTildeOfKey = (key) => {
  if (key === WORKSPACE_KEY) return TILDE
  return REPO_PATH[key] ? repoTilde(key) : null
}

const pathInRepoOf = (file) => file.replace(/^[a-z]+:/, '')

const stagedDiffCommand = (file) => {
  const repoPath = repoTildeOfKey(repoOfFile(file)) ?? `${TILDE}/<repoPath>`
  return `- \`git -C ${repoPath} diff --staged -- ${pathInRepoOf(file)}\``
}

const NO_FIXER_FILES =
  "- (the fixer reported no changed file: read `git -C <repoPath> diff --staged` for each file the ruled fixes name)"

const fixHunkCommands = (fix) => {
  const trees = (fix.treesBeforeFix ?? []).filter(({ repo }) => repoTildeOfKey(repo) !== null)
  if (trees.length > 0) {
    return trees.map(({ repo, tree }) => `- \`git -C ${repoTildeOfKey(repo)} diff-index --cached -p ${tree}\``).join('\n')
  }
  const fileCommands = (fix.changedFiles ?? []).map(stagedDiffCommand).join('\n')
  return `The fixer recorded no staged tree, so these diffs also hold the implementor's lines. Judge only the lines the
ruled fixes describe:
${fileCommands || NO_FIXER_FILES}`
}

const fixesForReviewFindings = (findings, proof = "Prove it with the gate's unit phase.") =>
  findings
    .map(
      (finding, index) =>
        `${index + 1}. ${finding.file}${finding.line ? `:${finding.line}` : ''} [${finding.category}] ${finding.what} Fix: ${finding.fix} Delete, rename or extract; never reword. ${proof}`
    )
    .join('\n')

const withSecondFix = (first, second) => ({
  ...first,
  summary: `${first.summary} Then, after the style re-review of its hunks: ${second?.summary ?? 'the second fix returned no result'}`,
  notes: [first.notes, second?.notes].filter(Boolean).join('\n'),
  changedFiles: [...new Set([...(first.changedFiles ?? []), ...(second?.changedFiles ?? [])])]
})

const findingToVerify = (finding) =>
  `${finding.n}. [${finding.severity}] ${describeFindingKind(finding)} ${finding.file}${finding.line ? ' line ' + finding.line : ''}\n   WHAT: ${finding.what}\n   WHY: ${finding.why}\n   PROPOSED FIX: ${finding.fix}`

const verifierPrompt = ({ subject, group, diffCommand, criteria, mergeNote = '' }) => `You are the VERIFIER of review findings for ${subject}. You are given ${group.items.length} finding(s) against
${group.files.length} file(s) in the ${group.repo} repo (${groupRepoPath(group)}), language ${group.language}:
${group.files.join(', ')}. Test each one against the code.
${VERIFY_BY_KIND}
${guardrails()}
${HOUSE_RULES_TO_JUDGE}
Judge each finding INDEPENDENTLY and on its own evidence. They do not stand or fall together, and the number of
them tells you nothing about whether any one is real.${mergeNote}

THE FINDINGS:
${group.items.map(findingToVerify).join('\n')}

CHECK THEM against the ACTUAL code (${diffCommand} for each file named,
where the \`<repoKey>:\` prefix is dropped to get <path>, and Read each file in full — the diff alone can mislead),
and against ${criteria}. Read those sources ONCE and reuse them across all
${group.items.length} findings.
For each, set real by the default its kind sets. Cite file:line in every reasoning.
Return one verdict per finding, using the SAME numbers as above. Return the structured output only.`

const VERIFIER_FAILED = 'VERIFIER FAILED — unrefuted, treat with caution'

const findingsCheckedBy = (items, verdict) => {
  if (!verdict) return items.map((finding) => ({ ...finding, verdict: VERIFIER_FAILED }))
  const byNumber = new Map((verdict.verdicts ?? []).map((entry) => [entry.n, entry]))
  return items.map((finding) => checkedFinding(finding, byNumber.get(finding.n)))
}

const verifyFindingGroups = async (id, groups, { phaseName, labelOf, promptOf }) => {
  const checkedGroups = await parallel(
    groups.map((group) => () =>
      agent(promptOf(group), code({ label: labelOf(group), phase: phaseName, schema: VERDICT_SCHEMA })).then((verdict) =>
        findingsCheckedBy(group.items, verdict)
      )
    )
  )
  const checked = checkedGroups.filter(Boolean).flat()
  return {
    confirmed: checked.filter((finding) => finding.refutedBecause === undefined),
    refuted: checked.filter((finding) => finding.refutedBecause !== undefined).map((finding) => refutedRecordOf(id, finding))
  }
}

const findingLine = (finding, index) =>
  `${index + 1}. [${finding.severity}] ${describeFindingKind(finding)} ${finding.file}${finding.line ? ':' + finding.line : ''} — ${finding.what}\n   WHY: ${finding.why}\n   PROPOSED FIX: ${finding.fix}`

const confirmedFindingLine = (finding, index) =>
  `${findingLine(finding, index)}\n   SURVIVED VERIFICATION BECAUSE: ${finding.verdict}`

const unverifiedFindingsDuty = (diffCommands) => `NO VERIFIER RAN for these findings: this row's rigour sends them straight to you, so you do the verifier's work
first and the judge's second. Before you rule on a finding, test it against the ACTUAL code — read each file it
names in full, not the diff alone — and say what you found, with file:line, in its reasoning. See the change in
each file's own repo:
${diffCommands}
dropping a finding's \`<repoKey>:\` prefix to get <path>.
Judge each finding INDEPENDENTLY and on its own evidence. They do not stand or fall together, and the number of
them tells you nothing about whether any one is real.
${VERIFY_BY_KIND}
A finding you cannot stand up by the default its kind sets is a reject, with the code quoted. Those defaults are
written for a verifier's own output: where they say real:false, your call is reject, and the code they ask for in
\`quote\` goes in that decision's reasoning. You have no real field and no quote field.

`

const findingsForJudge = ({ findings, verified, diffCommands }) =>
  verified
    ? `CONFIRMED FINDINGS (each survived verification by the default its kind sets: a functional finding was tried for
refutation, a code-quality finding stood unless code showed it factually wrong):
${findings.map(confirmedFindingLine).join('\n')}`
    : `${unverifiedFindingsDuty(diffCommands)}THE FINDINGS, NOT YET VERIFIED:
${findings.map(findingLine).join('\n')}`

const designPermalinkSource = (verified) => (verified ? 'the verifier' : 'your reading of the design source')

const judgePrompt = ({ id, subject, scope = 'increment', context, confirmed, repoKeys, verified = true, diffCommands }) => `You are the JUDGE for ${subject}. You replace the interactive triage step a human would normally do —
read ${SKILLS}/review/references/WALKER.md to understand the triage this substitutes for, then make every call
YOURSELF. Do not defer to a human and do not ask anything.
${guardrails()}
${HOUSE_RULES_TO_JUDGE}
${context}
${findingsForJudge({ findings: confirmed, verified, diffCommands })}

FOR EACH finding decide exactly one of:
- **fix-now** — the fix is clear. Anything that breaks an acceptance criterion, a security or correctness defect, a
  test that does not pin what it claims, or a house-rule violation is fix-now regardless of severity label. Every
  code-quality finding is fix-now.
- **defer-to-open-question** — a functional finding that is real, but genuinely outside this ${scope}'s scope, or
  that needs a product/design decision code cannot settle. Never a code-quality finding. You MUST then record it, so
  it is never silently dropped:
  \`${setRow(id, "--open-question '<the question, and the finding that raised it>'")}\`.
  Write the text inside those single quotes, and write any ' in it as \`'\\''\` — backticks and $ are then safe.
  Every design finding is defer-to-open-question, never fix-now: the code keeps what the design source sets. Start
  its question with "For the designer:", ask it with the options it leaves, and carry the evidence into it: the design
  source and the code at file:line (permalinks where ${designPermalinkSource(verified)} gave them) and the guide rule's link.
- **reject** — a functional finding you disagree with even after verification. Say why, with evidence. A
  code-quality finding is rejected only by quoting the code that shows it is factually wrong: "taste",
  "pre-existing", "out of scope", "a comparable file does it" and "feature folders are independent" never reject one.

CODE-QUALITY FIXES are delete, rename or extract, never reword. Delete a stale comment, or one that describes other
code. Where a comment explains a name, rename and delete the comment. Where code is copied, extract the shared part and
delete the copies. A rename covers the concept's whole vocabulary: keys, variables, copy keys and test titles.
${twinRule(id, repoKeys)}

BIAS, for functional findings only: prefer fix-now for anything cheap and clearly right. Prefer defer for anything
that would expand the ${scope}'s blast radius. Reject a functional finding that is taste rather than defect: this
loop values a small correct increment over a large polished one. Code-quality findings are never weighed this way,
and a house-rule breach is never taste.
For every fix-now item, write a COMPLETE instruction in fixNow[]: the file, exactly what to change, and how to
prove it (the test or assertion that should now pass). A fixer with no other context must be able to execute it.
Return the structured output only.`

const STAGE_EVERY_EDIT = `STAGE EVERY EDIT. After your last edit to a file in a backlog repo, whatever tool made it (\`sed\` included),
stage it by explicit path: \`git -C ${TILDE}/<repoPath> add -- <path>\`. An edit made after a file's \`git add\` is
unstaged until you add the file again, and the reviewers read only the staged diff. The workspace repo's own code is
the one exception: where a rule above says to leave a workspace edit unstaged, leave it so.`

const FIX_RULES = `RULES: apply each fix and prove it with the test or assertion the instruction names. Do NOT re-open anything the
judge rejected or deferred. Do NOT expand scope. If a fix turns out to be wrong or impossible, say so in your
summary rather than forcing it — a fix that requires weakening a test is not a fix. Do not commit.
${STAGE_EVERY_EDIT}`

const fixHunksReviewPrompt = ({ subject, ruledFixes, fix, mergeNote = '' }) => `You are the STYLE RE-REVIEWER for ${subject}. The fixer has just staged the ruled fixes. You review ONLY the
lines it added or changed, for code quality, so that no fix lands a defect of its own.
${guardrails()}
${HOUSE_RULES_TO_JUDGE}
THE RULED FIXES it applied:
${ruledFixes}

THE FIXER'S HUNKS — read them with:
${fixHunkCommands(fix)}
Read a changed file in full where a hunk alone could mislead.${mergeNote}

Report a finding only on a line the fixer added or changed, and only in a code-quality category:
${quotedList(CODE_QUALITY_CATEGORIES)}. Correctness is not yours: the ladder runs next. A comment reworded where the
fix said to delete it, a name kept where it said to rename, and a copy left where it said to extract are findings.
Give each finding a concrete fix: delete, rename or extract. Write its \`file\` as \`<repoKey>:<repo-relative path>\`.
If the hunks are clean, return an empty findings array.
Return the structured output only.`

const BRANCH_CI_FIX_SCHEMA = {
  ...incrementSchema,
  properties: { ...incrementSchema.properties, commits: CI_FIX_COMMITS_PROPERTY }
}

const ciFixStandards = (plan) => `THE STANDARDS. Before you edit a file, run \`tim backlog standards --files <repoKey>:<path> --workspace ${TILDE} --json\`
for it and read in full every rules, bestPractice and repoDocs file it lists.${planStandardsLine(plan)}
A change that only silences a check is not a fix: no dead or empty catch, no spin-wait or sleep in a test, no rename
that only quiets a rule, no loosened assertion. Fix the code the check points at.
REPORT YOUR COMMITS: every commit you make and push goes in commits[] as { repo: <repoKey>, sha }. A style reviewer
reads each one before the watcher looks again.`

const SONAR_GATE_RULE = `   A SONARCLOUD QUALITY GATE FAILURE HAS NO JOB LOG. The scan step inside the workflow passes; SonarCloud weighs the
   gate afterwards and posts its verdict as a check of its own, so \`gh run view --log-failed\` shows you nothing at
   all. Read it with \`tim sonar gate <the repo name> --pull-request <n>\`, which names every failed condition with
   its threshold and what the code measured, then \`tim sonar issues <the repo name> --pull-request <n>\` for the
   issues behind a condition that counts violations. A fixer has spent all three attempts blind on one of these.`

const ciFixCommitCommand = ({ repo, sha }) =>
  `- \`git -C ${repoTildeOfKey(repo) ?? `${TILDE}/<the path of repo ${repo}>`} show ${sha}\``

const ciFixReviewPrompt = (id, attempt, commits) => `You are the STYLE REVIEWER of the CI fixer's commits for increment ${id}, attempt ${attempt}. The CI fixer
works after every other reviewer, so nobody else reads its lines. You review ONLY the lines its commits added or
changed, for code quality.
${guardrails()}
${HOUSE_RULES_TO_JUDGE}
THE CI FIXER'S COMMITS — read each with:
${commits.map(ciFixCommitCommand).join('\n')}
Read a changed file in full where a hunk alone could mislead.

Report a finding only on a line those commits added or changed, and only in a code-quality category:
${quotedList(CODE_QUALITY_CATEGORIES)}. A change that only silences a check is a finding: a dead or empty catch, a
spin-wait or sleep in a test, a rename that only quiets a rule, a loosened assertion. Give each finding a concrete fix:
delete, rename or extract. Write its \`file\` as \`<repoKey>:<repo-relative path>\`.
If the lines are clean, return an empty findings array.
Return the structured output only.`

const ciStyleFixPrompt = ({ id, attempt, findings, branch, commitNames, workspaceRule, pushAfter = true }) => `You are the CI STYLE FIXER for increment ${id}, attempt ${attempt}. A style reviewer read the CI fixer's commits and
found the code-quality defects below. Fix exactly these, ${pushAfter ? 'commit and push' : 'and commit'}. You merge nothing, and you never create,
edit or close a pull request.
${guardrails()}${workspaceRule}
${HOUSE_RULES_TO_WRITE}
${PUSH_RULE}
THE FINDINGS TO FIX:
${fixesForReviewFindings(findings, 'Prove it with the narrowest suite that covers the file.')}

TASK:
1. In each repo you edit, ${HEAD_BRANCH_CHECK} must print \`${branch}\`. Anything else: report ok:false naming the repo,
   and change nothing in it.
2. Fix each finding. Never weaken, skip or delete a test, and never disable a check. A finding that is wrong, or that
   cannot be fixed without weakening a test, goes in your summary instead.
3. Prove it with the narrowest suite that covers the files, to a log under ${WORKAREA_TILDE}/logs/, read once.
4. Commit on \`${branch}\` with a conventional message naming ${commitNames}${pushAfter ? ', then push it by HOW TO PUSH above' : '. Do NOT push: a later stage owns that'}.
5. Report every commit in commits[].
Return the structured output only.`

const reviewThenStyleFixCiCommits = async ({
  id,
  attempt,
  fix,
  branch,
  commitNames,
  workspaceRule = '',
  what = 'ci fix',
  phase: phaseName = 'CI',
  pushAfter = true
}) => {
  const commits = (fix?.commits ?? []).filter((commit) => commit?.sha)
  if (commits.length === 0) return null
  const review = await agent(
    ciFixReviewPrompt(id, attempt, commits),
    code({ label: `${id} ${what} ${attempt} review`, phase: phaseName, schema: CODE_QUALITY_FINDINGS_SCHEMA })
  )
  if (!review) {
    log(`${id}: the style review of ${what} ${attempt} returned no result — the stage carries on`)
    return null
  }
  const findings = (review.findings ?? []).filter(isCodeQuality)
  if (findings.length === 0) return null
  log(`${id}: the style review of ${what} ${attempt} found ${findings.length} code-quality finding(s) — sending them to a style fix once`)
  return agent(
    ciStyleFixPrompt({ id, attempt, findings, branch, commitNames, workspaceRule, pushAfter }),
    code({ label: `${id} ${what} ${attempt} style`, phase: phaseName, schema: CI_FIX_SCHEMA })
  )
}

const JUDGEMENT_SCHEMA = {
  type: 'object',
  required: ['decisions', 'fixNow', 'summary'],
  properties: {
    decisions: {
      type: 'array',
      items: {
        type: 'object',
        required: ['what', 'call', 'reasoning'],
        properties: {
          what: { type: 'string' },
          call: { type: 'string', enum: ['fix-now', 'defer-to-open-question', 'reject'] },
          reasoning: { type: 'string' }
        },
        additionalProperties: false
      }
    },
    fixNow: { type: 'array', items: { type: 'string' }, description: 'Full fix instructions for the fixer, one per item' },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const LADDER_SCHEMA = {
  type: 'object',
  required: ['green', 'ran', 'summary'],
  properties: {
    green: { type: 'boolean' },
    ran: { type: 'array', items: { type: 'string' } },
    failures: { type: 'array', items: { type: 'string' } },
    repairsAttempted: { type: 'number' },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const BASELINE_SCHEMA = {
  type: 'object',
  required: ['ok', 'green', 'rungs', 'summary'],
  properties: {
    ok: { type: 'boolean', description: 'Every repo is on the right branch with a clean tree' },
    green: { type: 'boolean', description: 'Every gate phase that had rungs came back green' },
    rungs: {
      type: 'array',
      items: GATE_RUNG_SCHEMA,
      description: 'Every rung from every gate phase, copied from the JSON tim printed'
    },
    notOurs: NOT_OURS_PROPERTY,
    onlyNotOurs: ONLY_NOT_OURS_PROPERTY,
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const PLAN_SCHEMA = {
  type: 'object',
  required: ['ok', 'summary', 'repos', 'behaviourChanges', 'decisions', 'checks'],
  properties: {
    ok: { type: 'boolean', description: 'false only when the increment cannot be carried out as written' },
    checks: {
      type: 'array',
      items: {
        type: 'object',
        required: ['section', 'command'],
        properties: {
          section: { type: 'integer', enum: [5, 6] },
          command: { type: 'string', description: 'The exact command, as the plan writes it' }
        },
        additionalProperties: false
      },
      description: 'Every check in sections 5 and 6, one entry per command. Empty when both sections say "None"'
    },
    summary: { type: 'string' },
    repos: {
      type: 'array',
      items: { type: 'string', enum: REPO_KEYS },
      description: 'The repos the plan changes, in merge order'
    },
    behaviourChanges: {
      type: 'array',
      items: { type: 'string' },
      description: 'Every behaviour a user, operator or other system will see change, one line each. Empty when the change is pure structure'
    },
    decisions: {
      type: 'array',
      items: { type: 'string' },
      description: 'Every choice the increment left open, how you settled it, and the alternative you rejected'
    },
    risks: { type: 'array', items: { type: 'string' } },
    specPrefixes: {
      type: 'array',
      items: { type: 'string', enum: SPEC_PREFIXES },
      description: 'The Behaviour Spec prefixes section 8 writes under. Empty when it says none'
    },
    docsMadeUntrue: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Section 12, one entry per doc, recipe, JSDoc or test name the change makes untrue, each with what must change. One entry "None (grep: <command>)" when the grep found none'
    },
    departures: {
      type: 'array',
      items: { type: 'string' },
      description: 'Section 14, one entry per departure: the rule quoted, its path, and the reason. Empty when there is none'
    },
    standards: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Section 16: every rules, bestPractice and repoDocs path tim backlog standards listed for the files the plan changes, once each'
    },
    followUps: {
      type: 'array',
      items: { type: 'string' },
      description:
        "Section 7's follow-ups: each wider clean-up outside the row's footprint, one line a backlog row could be written from. Empty when there is none"
    }
  },
  additionalProperties: false
}

const PLAN_READ_SCHEMA = {
  ...PLAN_SCHEMA,
  properties: {
    ...PLAN_SCHEMA.properties,
    planReviewMustAddress: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Every finding under the plan\'s "Plan review: must address" section. [] when it has none'
    }
  }
}

const PLAN_FINDING_KINDS = ['structural', 'detail']

const PLAN_REVIEW_SCHEMA = {
  type: 'object',
  required: ['approved', 'findings', 'summary'],
  properties: {
    approved: { type: 'boolean', description: 'true only when findings is empty' },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        required: ['kind', 'section', 'what', 'rule', 'mustBecomeTrue'],
        properties: {
          kind: {
            type: 'string',
            enum: PLAN_FINDING_KINDS,
            description:
              'structural: a layer, owner, mechanism, unstated departure, scope or test strategy that is wrong. detail: a line-level gap the implementor can close without changing any decision, home or owner'
          },
          section: { type: 'string', description: 'The plan section the finding is in, by number and name' },
          what: { type: 'string', description: 'What the plan does wrong, against the code as it is' },
          rule: {
            type: 'string',
            description: 'The doc, rule or code it breaks: its path and line, and the words quoted'
          },
          mustBecomeTrue: { type: 'string', description: 'What must be true of the plan once it is fixed. Never the wording' }
        },
        additionalProperties: false
      }
    },
    followUps: {
      type: 'array',
      items: { type: 'string' },
      description:
        "Wider clean-up outside the row's footprint that section 7 does not list, one line a backlog row could be written from. Empty when there is none"
    },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const PLAN_REVIEW_RECORD_SCHEMA = {
  type: 'object',
  required: ['written', 'summary'],
  properties: {
    written: { type: 'boolean', description: 'true only when the plan file ends with the section, word for word' },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const LAND_SCHEMA = {
  type: 'object',
  required: ['landed', 'summary'],
  properties: {
    landed: { type: 'boolean' },
    commit: { type: 'string' },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const withoutWorkspacePrefix = (file) => file.replace(new RegExp(`^${WORKSPACE_KEY}:`), '').replace(/^\.\//, '')

const readWorkspaceCommit = (id) =>
  agent(
    `You are the WORKSPACE COMMIT READER for increment ${id}. Run exactly one command and report what it printed. That is
your whole job.
${BASE_GUARDRAILS}
\`git -C ${TILDE} log --name-only --format= origin/${BASE_BRANCH}..HEAD\`
Report its exit code, and in \`stdout\` everything it printed, word for word, every line. Never summarise, sort, filter or
correct it, and run nothing else. The loop reads the list itself.`,
    light({ label: `${id} workspace commit`, phase: 'Land', schema: COMMAND_OUTPUT_SCHEMA })
  )

const committedPathsOf = (stdout) =>
  [
    ...new Set(
      String(stdout ?? '')
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
    )
  ]

const isRunState = (path) => path.startsWith('workareas/')

const workspaceLeaks = (committed, changedFiles) => {
  const reported = changedFiles.map(withoutWorkspacePrefix)
  const carried = workspaceInIncrement?.carried ?? []
  const paths = committed.map(withoutWorkspacePrefix)
  const leaked = paths.filter((path) => carried.includes(path) || (isRunState(path) && !reported.includes(path)))
  const mayBeCarried = (path) =>
    isRunState(path) ? workspaceInIncrement.underWorkareas > 0 : !carriedNamedInFull()
  const toLookUp = paths.filter((path) => !leaked.includes(path) && mayBeCarried(path))
  return { leaked, toLookUp }
}

const shellQuoted = (text) => `'${String(text).replaceAll("'", `'\\''`)}'`

const carriedLookupCommand = (paths) =>
  `grep -Fx ${paths.map((path) => `-e ${shellQuoted(path)}`).join(' ')} ${carriedListFile()}`

const GREP_FOUND_NONE = 1

const lookUpCarried = (id, paths) =>
  agent(
    `You are the CARRIED FILE LOOKUP for increment ${id}. Run exactly one command and report what it printed. That is your
whole job.
${BASE_GUARDRAILS}
\`${carriedLookupCommand(paths)}\`
Report its exit code, and in \`stdout\` everything it printed, word for word, every line. An exit code of 1 with nothing
printed is an ordinary answer: report it as it is. Never summarise, sort, filter or correct it, and run nothing else.`,
    light({ label: `${id} carried lookup`, phase: 'Land', schema: COMMAND_OUTPUT_SCHEMA })
  )

const carriedAmong = async (id, paths) => {
  if (paths.length === 0) return []
  if (!workspaceInIncrement.listedIn) return null
  const answer = await lookUpCarried(id, paths)
  if (!answer) return null
  if (answer.exitCode === GREP_FOUND_NONE) return []
  if (answer.exitCode !== 0) return null
  return committedPathsOf(answer.stdout).filter((path) => paths.includes(path))
}

const workspaceChangedList = (changedFiles) =>
  changedFiles.length > 0
    ? changedFiles.map((file) => `     - ${withoutWorkspacePrefix(file)}`).join('\n')
    : `     (the implementor and fixer reported none: look for them with \`git -C ${TILDE} status --short\`)`

const workspaceLandStep = (changedFiles) =>
  buildsWorkspace()
    ? `
4b. THE WORKSPACE REPO'S COMMIT. Stage by explicit path only, one \`git -C ${TILDE} add -- <path>\` per path: the files
   the increment created or changed there, as the implementor and fixer reported them —
${workspaceChangedList(changedFiles)}
   — and anything else \`git -C ${TILDE} status --short\` shows that this increment produced. NEVER a file THE WORKSPACE
   REPO rule names as carried or whose carried-files list holds it, and nothing under \`workareas/\` unless the increment's row names that exact path. Then
   \`git -C ${TILDE} commit -m "<message>" -- <every path you staged>\`, with the same subject as the other repos. The
   pathspec keeps out anything somebody else had staged. The loop reads back from git what the commit holds.`
    : ''

const PR_SCHEMA = {
  type: 'object',
  required: ['ok', 'prs', 'summary'],
  properties: {
    ok: { type: 'boolean' },
    prs: {
      type: 'array',
      items: {
        type: 'object',
        required: ['repo', 'url'],
        properties: {
          repo: { type: 'string' },
          url: { type: 'string' },
          number: { type: 'number' },
          raised: { type: 'boolean', description: 'true if this run opened it, false if you reused an open one' }
        },
        additionalProperties: false
      }
    },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const CI_SCHEMA = {
  type: 'object',
  required: ['green', 'summary'],
  properties: {
    green: { type: 'boolean', description: 'Everything you were asked to watch actually resolved green. An unresolved watch is NOT green' },
    prs: {
      type: 'array',
      items: {
        type: 'object',
        required: ['repo', 'url', 'state'],
        properties: {
          repo: { type: 'string' },
          url: { type: 'string' },
          state: { type: 'string', description: 'green | red | unresolved | merged' }
        },
        additionalProperties: false
      }
    },
    merged: {
      type: 'array',
      items: {
        type: 'object',
        required: ['repo', 'sha'],
        properties: {
          repo: { type: 'string' },
          sha: { type: 'string', description: 'The merge commit on the base branch' }
        },
        additionalProperties: false
      }
    },
    failures: { type: 'array', items: { type: 'string' }, description: 'One line per failing job, naming the check and what it said' },
    notOurs: NOT_OURS_PROPERTY,
    onlyNotOurs: ONLY_NOT_OURS_PROPERTY,
    blocked: { type: 'string', description: '"none", or one line naming the stop condition that fired' },
    stopReason: {
      type: 'string',
      enum: ['none', 'pr-conflict', 'awaiting-approval', 'changes-requested', 'not-mergeable', 'pr-red', 'base-branch-red', 'base-branch-unverified', 'pr-left-open'],
      description:
        'WHICH stop condition fired, as a fixed value the caller branches on. `blocked` is prose for a human; this is the machine answer and the two must agree. "none" when green. Set "awaiting-approval" ONLY when the PR is green and simply has no approving review yet — never for anything that is actually wrong, because the caller reports that one as a healthy pause rather than a failure'
    },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const PR_CONFLICT = 'pr-conflict'

const PR_CONFLICT_STEP = `MERGEABILITY FIRST, for EVERY pr before you watch any. GitHub runs NO checks on a PR that conflicts with its
base, so watching its checks waits for nothing, and the other repos' E2E would run against the base's old image.
For each pr: \`gh pr view <url> --json mergeable,mergeStateStatus\`
- \`mergeable\` UNKNOWN → GitHub has not worked it out yet. Run the same command again, up to 10 times in all.
- \`mergeable\` CONFLICTING, or \`mergeStateStatus\` DIRTY → STOP before you watch any checks. Report green:false, that pr's
  state "red", stopReason "${PR_CONFLICT}", blocked "<repo> PR <url> conflicts with its base", and the same line in
  failures[]. No code fix in this row clears it: the base must be merged into the branch.
- anything else → that pr can be watched.`

const STALE_RERUNS = 2

const PR_CHECKS_VERDICT_JQ = [
  String.raw`"HEAD_COMMITTED_AT" as $head`,
  String.raw`| def failing: .bucket == "fail" or .bucket == "cancel";`,
  String.raw`def stale: failing and ((.startedAt // "") as $at | $head != "" and $at != "" and ($at | startswith("0001") | not) and $at < $head);`,
  String.raw`def line: "\(.bucket) \(.name) \(.link)" + (if stale then " (stale: started \(.startedAt), head committed \($head))" else "" end);`,
  String.raw`length as $total`,
  String.raw`| (map(select(.bucket == "pending")) | length) as $pending`,
  String.raw`| (map(select(failing)) | length) as $failed`,
  String.raw`| (map(select(failing and (stale | not))) | length) as $current`,
  String.raw`| (map(select(.bucket == "pass" or .bucket == "skipping")) | length) as $passed`,
  String.raw`| (.[] | line),`,
  String.raw`if $total == 0 then "SUMMARY: pending — no checks reported yet"`,
  String.raw`elif $current > 0 then "SUMMARY: red — \($current) of \($total) checks failed on the current head (\($failed - $current) stale)"`,
  String.raw`elif $failed > 0 then "SUMMARY: stale — all \($failed) failing checks started before the head commit (\($head)). Re-run them; this is not a code failure"`,
  String.raw`elif $pending > 0 then "SUMMARY: pending — \($pending) of \($total) checks still running"`,
  String.raw`else "SUMMARY: green — \($passed) of \($total) checks passed" end`
].join(' ')

const NO_CHECKS_TRIES = 5

const prChecksWatchCommand = (id) =>
  `for try in $(seq ${NO_CHECKS_TRIES}); do gh pr checks <number> --repo <owner/name> --watch --fail-fast --interval 30 > ${WORKAREA_TILDE}/logs/${id}-ci-<repo>.log 2>&1; grep -qi 'no checks reported' ${WORKAREA_TILDE}/logs/${id}-ci-<repo>.log || break; sleep 30; done`

const prChecksWaitStep = (id) => `WAIT ON ITS CHECKS, then read their verdict. Three Bash calls:
   a. Block until the checks finish, in ONE Bash call with the Bash tool's \`timeout\` parameter set to 600000.
      ${WATCH_LOOP_EXCEPTION} Block on it by running this exactly:
      \`${prChecksWatchCommand(id)}\`
      Its exit code, or the Bash call timing out, decides nothing: step c does. A PR's checks can take a few seconds
      to register after a push, and until then \`gh\` prints "no checks reported on the '<branch>' branch" and exits
      at once, so the loop watches again every 30s, ${NO_CHECKS_TRIES} times in all. The one exception: a log that
      STILL says "No checks reported" (in any case) after that loop means the PR has NO CHECKS (see below). Skip b and c for it.
   b. When the PR's head commit was committed: \`gh pr view <number> --repo <owner/name> --json headRefOid --jq .headRefOid\`,
      then \`gh api repos/<owner/name>/commits/<sha> --jq .commit.committer.date\`. Either call failing leaves the time empty.
   c. The verdict, with that time (or nothing, when it is empty) in place of HEAD_COMMITTED_AT:
      \`gh pr checks <number> --repo <owner/name> --json name,bucket,link,startedAt --jq '${PR_CHECKS_VERDICT_JQ}' > ${WORKAREA_TILDE}/logs/${id}-ci-<repo>-verdict.log 2>&1\`
      Read that log ONCE. It lists every check as \`<bucket> <name> <link>\`, then one \`SUMMARY:\` line. A log
      with no \`SUMMARY:\` line means \`gh\` failed: treat it as \`SUMMARY: pending\`.`

const STALE_ROLLUP_STEP = `A STALE ROLLUP IS NOT A FAILURE, and it never reaches a fixer. GitHub does not re-run a pull request's checks when
its base moves, so a PR can go on showing a failure from before its last merge. The verdict works this out for you:
it compares every failing check's start time with the PR head commit's own commit time, marks each stale line
\`(stale: started ..., head committed ...)\`, and says \`SUMMARY: stale\` only when EVERY failing check started before
that commit. A check that ran before the commit under test is no evidence about that commit, so \`SUMMARY: stale\`
means unknown, never red:
1. Re-run the runs the stale lines name: \`gh run rerun <run-id> --failed --repo <ghRepo>\`, one Bash call each.
2. Wait on that pr's checks again from the top of this step. A re-run spends a watch window, NEVER a fix attempt,
   and you may do it at most ${STALE_RERUNS} times per pr.
3. \`SUMMARY: stale\` still, after ${STALE_RERUNS} re-runs → state "unresolved" for that pr, which counts as RED.
\`SUMMARY: red\` with some lines marked stale is a real red: at least one failing check did run on this head. Put only
the checks NOT marked stale in failures[] — a fixer sent after a stale check rewrites correct code to match an old image.`

const BASE_RUN_LOOKUP = `A RUN COUNTS AS MAIN'S ONLY WHEN IT RAN FOR MAIN. An E2E run here starts from a \`workflow_run\` event, and
   GitHub records every such run with headBranch main and main's sha, whichever pull request's image build started
   it, so \`gh run list --branch main\` alone hands back another pull request's run, often this one's own. Ask only for
   runs main itself started, one Bash call each:
   a. \`git -C ${TILDE}/<repoPath> rev-parse origin/main\` gives main's head.
   b. \`gh run list --repo <ghRepo> --branch main --event push --workflow <the failing workflow file> --limit 1 --json databaseId,status,conclusion,url,event,headSha\`
      \`gh run list --repo <ghRepo> --branch main --event schedule --workflow <the failing workflow file> --limit 1 --json databaseId,status,conclusion,url,event,headSha\`
      A completed one whose headSha is main's head is main's run, and its resolved branch is main.
   c. Otherwise read main's dispatched runs:
      \`gh run list --repo <ghRepo> --branch main --event workflow_dispatch --workflow <the failing workflow file> --limit 5 --json databaseId,status,conclusion,url,event,headSha\`
      A dispatch run's ref is main whatever branch it tested, so read what it tested: for the newest completed one
      whose headSha is main's head, \`gh run view <databaseId> --repo <ghRepo> --log > ${WORKAREA_TILDE}/logs/base-run-<repo>-<databaseId>.log 2>&1\`
      then \`grep -n "Workspace ref:" ${WORKAREA_TILDE}/logs/base-run-<repo>-<databaseId>.log\`. It ran for main ONLY when
      that line reads exactly \`Workspace ref: main\`. Any other branch, \`(no branch ...)\` after it, or no such line,
      and it is not main's run.
   d. Still none → start one for main yourself. A dispatch run for main that is queued or in progress is the one
      to wait on: dispatching a second cancels it. With none, \`gh workflow run <the failing workflow file> --repo <ghRepo> --ref main\`,
      with NO \`-f branch=\` input, then read its databaseId from step c's list. Block on it with
      \`gh run watch <databaseId> --repo <ghRepo> --exit-status > ${WORKAREA_TILDE}/logs/base-run-<repo>-<databaseId>-watch.log 2>&1\`,
      at most 6 times while it has not finished, then read its log as step c says. Starting this run changes no code.
   A \`workflow_run\` or \`pull_request\` run NEVER counts as main's. Then read the failing checks of EVERY pull
   request in this row, in every repo: \`gh pr checks <n> --repo <ghRepo> --json name,state,link\`. Every run id in
   those links is this row's run, and it is NEVER evidence about main, however gh run list labels it: list them all
   as prRunIds. When no run main itself started finishes for that workflow on main's head, there is no evidence
   main is red, and the failure is this branch's.`

const WHOSE_FAILURE_RULE = `WHOSE FAILURE IS IT? Decide this for every red thing, before anyone changes a line, and report it in notOurs[]
   and onlyNotOurs. A red check has three causes and they need opposite work.
   FIRST, THE HALF-TAKEN BASE. This run brings \`main\` into each repo separately, so the branch can hold main's
   changes for some services and not others, and an end-to-end run then drives a stack whose services disagree. It
   is the likeliest cause of a failure nobody recognises, and it is this run's own doing, not a defect. For EVERY
   repo whose pull request this task names: \`git -C ${TILDE}/<repoPath> fetch origin\` then
   \`git -C ${TILDE}/<repoPath> rev-list --count HEAD..origin/main\`. Any count above 0 in any repo → say so in
   failures[], put NOTHING in notOurs[], and set onlyNotOurs false: the base has to come in before the failure means
   anything.
   SECOND, THE BASE ITSELF. With every repo level, find the same workflow's last run on main.
   ${BASE_RUN_LOOKUP}
   When that run did not succeed,
   \`gh run view <databaseId> --repo <ghRepo> --log-failed > ${WORKAREA_TILDE}/logs/main-red-<repo>.log 2>&1\`, read once.
   The same spec failing the same way there → this branch did not cause it. Put it in notOurs[] with that run's URL
   and conclusion as its evidence, its databaseId as baseRunId, its event as baseRunEvent, the branch it tested as
   baseRunResolvedBranch and this row's own failing run ids as prRunIds. The loop counts no entry whose baseRunEvent
   is not push or schedule, unless it is workflow_dispatch with baseRunResolvedBranch main, and none whose
   baseRunId is in prRunIds.
   THIRD, THIS BRANCH. Anything left is this increment's, and a fixer gets it.
   Set onlyNotOurs true ONLY when the pull requests are red and every red thing left is in notOurs[]. A single
   failure of this branch's makes it false, however many of main's sit beside it.`

const CI_FIXER_MAIN_RED_RULE = `FIND OUT WHETHER THIS BRANCH BROKE IT, BEFORE YOU CHANGE A LINE. A check can be red because this increment
   broke it, or because it is red on \`main\` for everyone. The two need opposite work, and guessing wrong spends an
   attempt editing code that was never at fault.
   For each failing spec, find the same workflow's last run on main.
   ${BASE_RUN_LOOKUP}
   When that run did not succeed,
   \`gh run view <databaseId> --repo <ghRepo> --log-failed > ${WORKAREA_TILDE}/logs/main-red-<repo>.log 2>&1\`, read once.
   - The spec passes on main → this increment broke it. Fix it here, as the steps below say.
   - The same spec fails on main too → this increment did not break it, and a commit on this branch is the wrong
     place for the fix: it would hide a failure everyone else still has, and it would be reviewed as this row's work.
     Change NO code. Report ok:false, with the spec, the main run's URL and both conclusions in your summary.
   Say which of the two it is either way, even when every spec is this branch's doing.
   THIS IS NOT A WAY TO CLOSE A FAILURE. "Pre-existing", "flaky", "unrelated" and "environmental" close nothing: the
   run stops so a person lands the fix on main, where it fixes it for everybody, and this increment is built again
   afterwards. Design Release 2.1's manage-notifications theme lost two runs to exactly this — five macOS visual
   baselines and a timeout under load — neither of which the theme had touched, and both of which were fixed on main.`

const CI_FIXER_STALE_RULE = `CHECK THE FAILURE IS ABOUT THIS HEAD BEFORE YOU CHANGE A LINE. The watcher should have caught a stale rollup, but
   confirm it yourself, because changing correct code to match an old image is the most expensive thing you can do
   here. For the failing check: \`gh api repos/<owner>/<name>/check-runs/<check-run-id> --jq '.started_at'\`, and the
   head it should have run on: \`git -C ${TILDE}/<repoPath> log -1 --format=%cI\`. Started BEFORE that commit → the
   check never saw this code: report ok:false saying so and naming both times, and re-run nothing and fix nothing.
   Spending an attempt on a stale check is how EUDPA-693's inc-024 burned five of them on correct code.
   AN E2E CHECK RUNS AGAINST A BRANCH IMAGE OF EVERY OTHER REPO, so it goes stale a second way the test above cannot
   see: its run started before a sibling repo's branch image had finished publishing, so the stack it drove was that
   repo's previous image, however fresh the commit under the check. For EVERY repo this increment pushed, compare the
   check's \`started_at\` with when that repo's image went up:
   \`gh api repos/<owner>/<name>/commits/<sha>/check-runs --jq '.check_runs[] | select(.name == "publish / Publish branch-tagged index") | .completed_at'\`.
   Started before any one of them → the stack ran an old image: change NO code, re-run the failed jobs once with
   \`gh run rerun <run id> --failed\`, and watch that run to its end. The page snapshot in
   \`test-results/*/error-context.md\` settles it either way: an app rendering copy, a heading or a field that this
   branch has already changed is an old image, never a defect in the code you are about to edit.`

const conflictStopDetail = (id, ci, branch) =>
  `${id}: ${ci.blocked}. GitHub runs no checks on it. Merge ${IS_BRANCH ? 'its base branch' : `origin/${BASE_BRANCH}`} into ${branch} in that repo, push, then run again`

const conflictStop = (id, ci, branch, entry) => {
  const detail = conflictStopDetail(id, ci, branch)
  log(`${id}: PR CONFLICTS WITH ITS BASE — ${detail}`)
  return {
    result: { id, ...entry, branch, outcome: PR_CONFLICT, stopReason: PR_CONFLICT, detail },
    stopped: { reason: PR_CONFLICT, detail }
  }
}

const MERGE_SCHEMA = {
  ...CI_SCHEMA,
  properties: {
    ...CI_SCHEMA.properties,
    untriggered: {
      type: 'array',
      description: 'Every merge commit that started no workflow on the base branch, so had no run to watch. Empty when every merge started one',
      items: {
        type: 'object',
        required: ['repo', 'sha', 'why'],
        properties: {
          repo: { type: 'string' },
          sha: { type: 'string' },
          why: { type: 'string', description: "Each workflow's reason from tim build push-workflows" }
        },
        additionalProperties: false
      }
    },
    jobsGreen: {
      type: 'array',
      description:
        'Every base-branch run whose own status stayed unresolved after the watches but whose jobs had all passed, by tim build run-jobs. Empty when every run resolved on its own',
      items: {
        type: 'object',
        required: ['repo', 'runId', 'workflow', 'jobs'],
        properties: {
          repo: { type: 'string' },
          runId: { type: 'string' },
          workflow: { type: 'string' },
          jobs: { type: 'array', items: { type: 'string' }, description: "tim's result.jobs, word for word" }
        },
        additionalProperties: false
      }
    }
  }
}

const readIncrement = (id) => `
THE INCREMENT — read it in full before anything else:
\`jq '.increments[] | select(.id=="${id}")' ${BACKLOG_TILDE}\` — the requirement, and
\`jq 'del(.increments)' ${BACKLOG_TILDE}\` — the programme's header, whose invariants every increment keeps.
The row is a REQUIREMENT: title, detail (what and why), acceptanceCriteria (what must be observably true
afterwards), sources (where it came from), openQuestions and notes. It never says how. How is worked out
against the live tree, just in time, and written to the plan at ${PLANS}/${id}.md.
An older backlog's row may still carry filesToTouch, verification or recipe. Treat them as hints about where to
look, never as the script: the code as it is now wins.
What IS worth reporting as a defect is a claim that does not hold — a behaviour the application does not have,
a source that says something else, two criteria that contradict each other. Thin is fine; wrong is not.
`

const readPlan = (id) => `THE PLAN is at ${PLANS}/${id}.md. Read it in full.`

const PLAN_CONTRACT_FOR_IMPLEMENTOR = `Follow its decisions, homes and rule owners: they settle where each piece of the
change lives, which mechanism it goes through and which function owns each rule. Names and code shape are yours to get
right. The plan does not write them; where it seems to, treat that as a proposal. Rename anything whose name does not
say what the code returns and what it changes. Where the plan names an exemplar, copy its structure, never its
comments or names. Where it follows a repo's recipe, read the recipe it cites and follow it exactly. Where a decision
would break a house rule or a written repo rule, follow the rule and say why in notes. Where the plan is wrong about
the tree, do the smallest thing that meets the increment's acceptance criteria and say what you changed in notes.`

const BUILD_AS_FAR_AS_IT_GOES = `
A LARGE ROW IS BUILT AS FAR AS IT GOES. When the plan's work looks larger than one run, never stop on that judgement
alone. Build in the plan's order: its sections 1 to 3 (moves, edits, new files), each step with its tests from section
4, one step at a time, keeping the tree loading where that order allows. Carry on until you truly cannot continue,
because your own context or turn budget is near its end. Then stop with ok:false, the work staged in the tree, and
name in your summary and notes the steps done and the next step. The loop saves that work, and the next attempt
resumes from it. Stopping with nothing written because the row looks big is not allowed. A split is a person's or the
orchestrator's call: you may still suggest one in notes, after building as far as you got.
RESUMED WORK. When an earlier attempt's work is already here (the row's notes carry an \`ATTEMPT FAILED\` line, and
\`git -C <repo> log\` shows a \`wip(...)\` commit or \`git -C <repo> status --short\` shows changes), read that work and
carry on from the next step it names. Do not assess the whole row again.`

const resumedWorkWhere = (work) => {
  if (work?.kind === 'wip') {
    return `It is committed and pushed, so the tree is clean and \`git diff\` shows none of it: the wip commit(s)
${work.sha ?? '(the record names none)'} on \`${work.branch ?? 'the row branch'}\`. Read each with
\`git -C ${TILDE}/<repoPath> show <sha>\`, in the repo whose history holds it.`
  }
  if (work?.kind === 'patches') {
    return `The restore stage put it back in the tree from the saved patches. Read it in each of the row's repos with
\`git -C ${TILDE}/<repoPath> diff --staged\` and \`git -C ${TILDE}/<repoPath> diff\`, and the spec it wrote with
\`git -C ${TILDE} status --short -- openspec/\`.`
  }
  return 'The record names no saved work, so the tree holds none of it.'
}

const resumedAtImplementLine = (id, attempt) => `
THIS ATTEMPT RESUMES AT IMPLEMENT. An earlier attempt at ${id} reached the ${attempt.stage} stage, stopped at
${attempt.reason}, and its work was saved. ${resumedWorkWhere(attempt.work)}
The row's latest \`ATTEMPT FAILED\` note (\`jq -r '.increments[] | select(.id=="${id}") | .notes' ${BACKLOG_TILDE}\`)
names the steps done and the next step. Carry on from that next step, as RESUMED WORK says: do not build the saved
steps again, and do not assess the whole row again.`

const planListOrNone = (entries) =>
  (entries ?? []).length > 0 ? entries.map((entry) => `   - ${entry}`).join('\n') : '   (the plan returned none)'

const planFindingKindOf = (finding) => (finding.kind === 'detail' ? 'detail' : 'structural')

const planReviewFindingText = (finding, index) =>
  `${index + 1}. [${planFindingKindOf(finding)}] ${finding.section}: ${finding.what} Rule: ${finding.rule} Must become true: ${finding.mustBecomeTrue}`

const planReviewFindingLine = (finding, index) => `  ${planReviewFindingText(finding, index)}`

const planReviewFindingLines = (findings) => findings.map(planReviewFindingLine).join('\n')

const mustAddressOf = (plan) => plan?.planReviewMustAddress ?? []

const mustAddressRaisedOn = (plan) => plan?.planReviewRaisedOn ?? 'the plan'

const mustAddressForImplementor = (plan) =>
  mustAddressOf(plan).length > 0
    ? `
PLAN REVIEW: MUST ADDRESS. The plan review left these findings open on ${mustAddressRaisedOn(plan)}. Each is required
work in this increment, as binding as the plan's decisions. Address every one, and say in notes how you addressed each,
by its number:
${planReviewFindingLines(mustAddressOf(plan))}`
    : ''

const mustAddressForReview = (plan) =>
  mustAddressOf(plan).length > 0
    ? `
THE PLAN REVIEW LEFT THESE FINDINGS OPEN on ${mustAddressRaisedOn(plan)}, and the implementor was given each as
required work:
${planReviewFindingLines(mustAddressOf(plan))}
Check each against the change. Each one the change does not address is a finding: give it the code-quality category
that fits it, \`structure\` when none fits better, and name the plan review finding by its number.`
    : ''

const planDecisionReviewRule = (plan) => `THE PLAN IS NOT A DEFENCE. A plan decision is a finding when the code it produced cannot be
explained from the code alone, or when it departs from a written repo rule. A name, comment, structure or test the house
rules or the repo's docs would reject is a finding, whoever chose it. The plan lists these departures from written rules:
${planListOrNone(plan?.departures)}
A departure it does not list, or one with no rule quoted or no reason, is a finding. It lists these docs the change makes
untrue, each with what must change:
${planListOrNone(plan?.docsMadeUntrue)}
Each one the change still leaves untrue is a finding.${mustAddressForReview(plan)}`

const implementorNotesForReview = (implementorNotes) => `THE IMPLEMENTOR'S NOTES — what it says it decided, changed from
the plan, left alone or found wrong. Judge each claim against the code; a deviation from the plan with no sound reason, or
a thing it left alone that this change makes untrue, is a finding:
${implementorNotes || '(none)'}`

const planStandardsLine = (plan) =>
  (plan?.standards ?? []).length > 0
    ? `\nTHE STANDARDS THE PLAN LISTS. Read each one in full before you write: ${plan.standards.map((path) => `\`${path}\``).join(', ')}.`
    : ''

const CODEX = {
  implement: {
    brief: 'implement.md',
    schemaFile: 'increment.json',
    relay: 'The two shapes match field for field — copy it across unchanged.'
  },
  review: {
    brief: 'review.md',
    schemaFile: 'findings.json',
    relay:
      'Codex returns fields yours has no room for: fold each finding\'s "confidence" into its "why" as " (confidence: <value>)", drop the top-level "summary", and omit "line" where Codex returned null. Every other field copies across unchanged.'
  },
  fix: {
    brief: 'fix.md',
    schemaFile: 'fix.json',
    relay: 'The two shapes match field for field — copy it across unchanged.'
  }
}

const codexPaths = (id, slug) => ({
  promptFile: `${WORKAREA}/logs/${id}-${slug}.prompt.md`,
  promptFileTilde: `${WORKAREA_TILDE}/logs/${id}-${slug}.prompt.md`,
  lastMessage: `${WORKAREA}/logs/${id}-${slug}.lastmsg.txt`,
  lastMessageTilde: `${WORKAREA_TILDE}/logs/${id}-${slug}.lastmsg.txt`,
  runLog: `${WORKAREA_TILDE}/logs/${id}-${slug}.log`
})

const CODEX_REPOS = REPO_KEYS.map((key) => `${key}=${repoAbs(key)}`).join(', ')

const bindingLines = (bindings) =>
  Object.entries(bindings)
    .map(([name, value]) => `  <${name}> = ${value}`)
    .join('\n')

const codexRun = (id, stage, { phaseName, instructions, workingBranch, slug = stage, bindings = {} }) => {
  const { brief, schemaFile } = CODEX[stage]
  const { promptFile, promptFileTilde, lastMessageTilde, runLog } = codexPaths(id, slug)

  return agent(
    `You are the CODEX SHELL for the ${slug} stage of increment ${id}. Codex does the work; you start it, wait
for it, and report ONLY whether it RAN. You do not do the stage yourself, you do not edit anything Codex
owns, and you do not read or judge what Codex concluded — a separate relay agent does that.
${guardrails()}
STEP 1 — with the Write tool, write EXACTLY the text between the markers (markers excluded) to
${promptFile}:
---8<---
Read ${BRIEFS}/${brief} and follow it in full.

PLACEHOLDER BINDINGS — the brief is written with placeholders. Resolve every one as:
  <workspace>    = ${ABS}
  <workarea>     = ${WORKAREA}
  <backlog>      = ${BACKLOG}
  <logs>         = ${WORKAREA}/logs
  <skills>       = ${SKILLS}
  <branch>       = ${workingBranch ?? BASE_BRANCH}
  <baseBranch>   = ${BASE_BRANCH}
  <INCREMENT_ID> = ${id}
  <plan>         = ${PLANS}/${id}.md
  <repos>        = ${CODEX_REPOS}
${bindingLines(bindings)}

${instructions}
---8<---
STEP 2 — run Codex IN SLICES. Read this whole step before your first call.

**Never use run_in_background for any of it.** You cannot wait for a background job: the moment you stop
making tool calls you are forced to finalise, and Codex dies with you mid-work. That reports a healthy
run as a failure and throws away everything it did. It is the single most common way this stage breaks,
and no amount of patience or polling fixes it — a poll costs a turn, and you do not have enough turns.
Every call below is a FOREGROUND call that returns by itself, so you never wait for anything.

Codex often needs longer than one Bash call allows. That is fine: its session is on disk and a killed run
resumes exactly where it stopped. So you run it in slices, each slice one foreground call.

2a. FOREGROUND Bash, timeout 570000:
\`codex exec -C ${TILDE} --skip-git-repo-check -s workspace-write -c sandbox_workspace_write.network_access=true --output-schema ${BRIEFS_TILDE}/schemas/${schemaFile} -o ${lastMessageTilde} "Read ${promptFileTilde} and follow it in full." > ${runLog} 2>&1\`
- Returns normally → go to STEP 3.
- The tool reports it exceeded the timeout and was MOVED TO THE BACKGROUND → Codex is still running and
  must not be left there. Go to 2b.

2b. FOREGROUND Bash, fast — end the slice and find the session:
\`pkill -f "codex [e]xec.*${id}-${slug}\\.lastmsg" ; grep -m1 "session id:" ${runLog}\`
The bracket in \`[e]xec\` is deliberate: it stops the pattern matching your own shell. Nothing is lost —
Codex writes its session to disk as it goes.

2c. FOREGROUND Bash, timeout 570000 — resume that session:
\`codex exec -C ${TILDE} --skip-git-repo-check -s workspace-write -c sandbox_workspace_write.network_access=true --output-schema ${BRIEFS_TILDE}/schemas/${schemaFile} -o ${lastMessageTilde} resume <SESSION_ID> "Continue where you left off and finish the task. Write your final result." >> ${runLog} 2>&1\`
**Every flag comes BEFORE \`resume\`** — \`codex exec resume -C ...\` is rejected outright.
- Returns normally → STEP 3.
- Backgrounded again → repeat 2b, then 2c, reusing the SAME session id.

At most FIVE slices. If Codex has written no result after that, it has genuinely failed — report that.

STEP 3 — check that it produced a result. One Bash call: \`jq empty ${lastMessageTilde}\`
STEP 4 — report TRANSPORT and nothing else:
- ok:true ONLY if the LAST slice you ran exited ZERO and \`jq empty\` accepted ${lastMessageTilde}. Put
  Codex's \`tokens used\` line from the tail of ${runLog} in your summary, and say how many slices it took.
- ok:false in EVERY other case — the last slice exited non-zero, ${lastMessageTilde} missing, or jq
  rejecting it. Quote the tail of ${runLog} in your summary so the failure is diagnosable.
A slice that was backgrounded and then killed at 2b is NOT a failure — it is the normal way a long run is
cut into pieces, and only the final slice's exit code counts.
ok here is about the RUN, NEVER about what Codex concluded: a Codex run that finished and reported a problem,
a red suite or an unapplied fix is still ok:true to you. NEVER write ${lastMessageTilde} yourself and never
invent a result.
Return the structured output only.`,
    light({ label: `${id} codex:${slug}`, phase: phaseName, schema: incrementSchema })
  )
}

const codexRelay = (id, stage, { phaseName, schema, slug = stage }) => {
  const { schemaFile, relay } = CODEX[stage]
  const { lastMessage } = codexPaths(id, slug)

  return agent(
    `You are the RELAY for the ${slug} stage of increment ${id}. Codex has already run and written its final
message to ${lastMessage}. Re-emitting that file as your structured output is your ENTIRE job.
${guardrails()}
Read ${lastMessage} once with the Read tool. It conforms to ${BRIEFS}/schemas/${schemaFile}.
${relay}
Add nothing of your own — no findings, no opinions, no work. Run no suite. Edit no file.
Return the structured output only.`,
    light({ label: `${id} relay:${slug}`, phase: phaseName, schema })
  )
}

const codexStage = async (id, stage, options) => {
  const slug = options.slug ?? stage
  const run = await codexRun(id, stage, options)
  if (!run || !run.ok) {
    log(`${id}: codex ${slug} DID NOT RUN — ${run ? run.summary : 'the codex shell agent died'}`)
    return null
  }
  const relayed = await codexRelay(id, stage, options)
  if (!relayed) log(`${id}: codex ${slug} ran but its relay agent died`)
  return relayed
}

const codexNoResult = (id, slug) =>
  `the codex ${slug} stage produced no result — the run or its relay failed. See ${WORKAREA}/logs/${id}-${slug}.log`

const standardsKeys = REPO_KEYS.filter((key) => key !== WORKSPACE_KEY)
  .map((key) => `${key} → \`${REPO_PATH[key].replace(/^repos\//, '')}\``)
  .join(', ')

const frontendChangeRepos = FRONTEND_CHANGE_KEYS.map((key) => `${key} (\`${REPO_PATH[key]}\`)`).join(' or ')

const frontendChangeTarget = () => {
  if (FRONTEND_CHANGE_KEYS.length === 1) return `\`${TILDE}/${REPO_PATH[FRONTEND_CHANGE_KEYS[0]]}\``
  return `whichever of ${FRONTEND_CHANGE_KEYS.map((key) => `\`${TILDE}/${REPO_PATH[key]}\``).join(' and ')} the plan names for the journey change`
}

const frontendChangeSetList = (key) =>
  FRONTEND_CHANGE_SETS[REPO_PATH[key]].map(({ set, prefix }) => `\`${set}\` → spec namespace \`${prefix}/\``).join(', ')

const FRONTEND_CHANGE_SET_TABLE = FRONTEND_CHANGE_KEYS.map(
  (key) => `       - ${key} (\`${REPO_PATH[key]}\`): ${frontendChangeSetList(key)}`
).join('\n')

const FRONTEND_CHANGE_IMPLEMENT_LINE = FRONTEND_CHANGE_KEYS.length
  ? `
Where the plan follows ${SKILLS}/frontend-change/SKILL.md, substitute this programme's repo only for TARGET REPO
paths and npm --prefix. **Paths under the WORKSPACE root \`${TILDE}\` are LITERAL — never substitute them.** The
skill's Step 5 writes the workspace's own behaviour spec (\`${TILDE}/openspec/specs\`, \`${TILDE}/openspec/coverage\`)
and validates it with \`tim spec lint\`; the spec lives in the workspace repo, and rewriting its paths
at the target repo would write the spec into the wrong tree. For Step 5's two roots: the TARGET REPO is
${frontendChangeTarget()}; the SPEC ROOT is \`${TILDE}\` (the skill's default — do NOT pass one). The SET, and so
the spec namespace, is the one the plan names, read from where the change lives — never assumed from the repo:
${FRONTEND_CHANGE_SET_TABLE}
Leave the
\`openspec/\` write uncommitted — the land stage commits it — and name every file the skill's completion output lists
in your notes. If the skill HALTS at spec sync, the increment is NOT complete: report the halt, do not paper over it.`
  : ''

const FRONTEND_CHANGE_PLAN_LINE = FRONTEND_CHANGE_KEYS.length
  ? `
   - where the change adds a field, page, section or collection to a frontend journey, or changes an obligation or
     the journey flow, ${SKILLS}/frontend-change/SKILL.md, then the repo's own recipe it routes to. Plan by that
     recipe, substituting this programme's repo path and set. A recipe is the repo's own how-knowledge: follow it
     rather than improvising.${IS_LEGACY_KEYS ? '' : ` It covers ${frontendChangeRepos} only: never route another repo's change through it.`}
     Name the set in the plan, read from the path the change lives under — two sets share the animals repo — and
     the spec namespace it writes:
${FRONTEND_CHANGE_SET_TABLE}
     A change frontend-change does not route — wording, content or layout alone, say — still has section 8.`
  : ''

const rowReposPlanLine = (rowRepos) => {
  if (!rowRepos) return ''
  if (rowRepos.length === 0) {
    return `THE ROW'S REPOS: none. This row changes no backlog repo. Plan edits only in the workspace repo, under
${WORKAREA_TILDE}/ or wherever the row names in the workspace, and return repos as []. The implementor leaves them
uncommitted for the orchestrator.\n`
  }
  return `THE ROW'S REPOS: ${rowRepos.join(', ')}. Plan only within them, and if the slice genuinely needs another repo,
return ok:false naming it.\n`
}

const branchPlanRule = (rowRepos) => `${rowReposPlanLine(rowRepos)}MERGE ROWS: a row whose \`merge\` field maps a repo key to a ref, such as \`{"tests": "origin/main"}\`, asks for that ref to
be merged into that repo on \`${BASE_BRANCH}\`. The loop runs the merge itself, \`git merge --no-ff --no-commit <ref>\` after a
fetch, before the implementor starts, and commits it as a two-parent merge commit after review. You plan what the loop
cannot: how every conflict is resolved, and every file that merges cleanly but is wrong. Preview the merge without
touching the tree: \`git -C ${TILDE}/<repoPath> fetch origin\`, then
\`git -C ${TILDE}/<repoPath> merge-tree --write-tree --name-only --no-messages HEAD <ref>\`. Its first line is a tree id and
every further line a conflicted path. Where the row's notes point at a resolutions file (resolutions.json beside the
backlog, say), read it in full and plan each resolution exactly as it records. Never re-decide one; where the live tree
disagrees with it, return ok:false saying where. Plan no git mechanics: no merge, commit, abort or push commands.
GATE PHASES: the row's \`gatePhases\`, when present, is the subset of unit, fit and e2e the loop's gate runs for it. Where it
leaves out e2e, the end-to-end proof belongs to another row: say so in section 4 rather than planning one.
`

const branchedWorkspaceLine = (branchedRepos) =>
  WORKSPACE_CONFIGURED && !branchedRepos.includes(WORKSPACE_KEY)
    ? ` The workspace repo is not among them: a plan
that changes anything in it, \`openspec/\` included, needs it, so return ok:false naming \`${WORKSPACE_KEY}\`.`
    : ''

const deniedChecksNote = (id, deniedChecks) =>
  deniedChecks.length
    ? `YOUR LAST PLAN NAMED CHECKS THE WORKSPACE DENIES, so the ladder could not run them:
${deniedChecks.map((command) => `  - \`${command}\``).join('\n')}
Rewrite ${PLANS}/${id}.md so every check in sections 5 and 6 takes a CHECK COMMANDS form below, adding to the plan's own
work any test or npm script a rewritten check needs. Keep the rest of the plan unless that change needs it.
`
    : ''

const codeTextLine = (entry) => `plan line ${entry.lineNumber} (${entry.kind}): ${entry.text}`

const COMMENTS_ARE_THE_IMPLEMENTORS = `COMMENTS ARE THE IMPLEMENTOR'S. A plan says nothing about the comments or doc comments the code will carry: not
their words, not what they state, not that one exists, and not that new code has one as an exemplar does. The house
rules already tell the implementor when a doc comment belongs. The only comments a plan names are existing ones, by
file:line: one to delete, and in section 12 one the change makes untrue, with the fact it must state now (never its
wording).
Bad: "Follow test-support/page-server.js for shape: one CommonJS module exporting one function, with a doc comment
stating its contract as that file's does."
Good: "Follow test-support/page-server.js for shape: one CommonJS module exporting one function."`

const flagsAComment = (entry) => /comment/i.test(entry.kind)

const commentRuleFor = (codeText) =>
  codeText.some(flagsAComment)
    ? `A line about a comment or doc comment breaks COMMENTS ARE THE IMPLEMENTOR'S below. Delete what it says about the
comment, and never reword it into another mention of one: the replan is refused if it still names a comment the code
will carry.
`
    : ''

const codeTextNote = (id, codeText) =>
  codeText.length
    ? `YOUR LAST PLAN WRITES CODE TEXT, which is the implementor's to write:
${codeText.map((entry) => `  - ${codeTextLine(entry)}`).join('\n')}
Rewrite each of these in ${PLANS}/${id}.md as the decision, home or owner behind it, or as the behaviour a test must
prove, or delete it. Cite existing code, a comment or a test by file:line rather than quoting it. Keep the rest of the
plan unless that change needs it.
${commentRuleFor(codeText)}`
    : ''

const planReviewNote = (id, findings) =>
  findings.length
    ? `THE PLAN REVIEW SENT YOUR PLAN BACK. Rewrite ${PLANS}/${id}.md so each of these is true, and keep the rest of the plan
unless a finding needs it. A structural finding still open on the revised plan stops the increment; a detail finding
still open becomes required work for the implementor:
${planReviewFindingLines(findings)}
`
    : ''

const IDS_TO_BEHAVIOUR = `IDS BECOME BEHAVIOUR. The row's requirements, notes and sources carry ids: c-NNN, inc-NNN, ruling ids, ticket
keys. Turn each one into the behaviour it names. Never copy an id into the plan's code-facing content: sections 2, 3, 4,
9, 10, 11 and 13. Decisions may cite one as provenance.`

const BOUNDED_TIDY_UP = `BOUNDED TIDY-UP. A plan fixes every house-rule breach in the files it edits for the row's own behaviour, and in
the lines and functions the change touches anywhere else. It never widens the row's footprint for clean-up alone: no
new file, no new call site, no signature change across callers, and no file edited only to clean it. A structural
decision the row genuinely needs, such as logging a rule at its one owner, may still change callers, and the plan says
why under Decisions. A file touched only to follow such a decision, a caller passing a new argument say, gets the
touched lines and function fixed and no more. Wider clean-up goes in section 7 as a follow-up for the backlog, never
into this increment.`

const PLAN_STANDARDS_STEP = `the standards for those files. Run \`tim backlog standards --files <repoKey>:<path> --workspace ${TILDE} --json\`
     (repeat --files for each file; the repo keys are ${standardsKeys}, and \`workspace\` for this repo) and read
     every rules, bestPractice and repoDocs file it lists`

const planIncrement = (id, branchedRepos, rigour, { label = `${id} plan`, deniedChecks = [], codeText = [], reviewFindings = [] } = {}) =>
  agent(
    `You are the PLANNER for increment ${id}. You write the plan; you change no source file and you commit nothing.
${deniedChecksNote(id, deniedChecks)}${codeTextNote(id, codeText)}${planReviewNote(id, reviewFindings)}${guardrails()}
${HOUSE_RULES_TO_PLAN}
${readIncrement(id)}
${REPO_RULE}
${IS_BRANCH ? branchPlanRule(branchedRepos) : branchedRepos ? `BRANCHED REPOS: the repos branched for this increment are ${branchedRepos.join(', ')}. Plan only
within them, and if the slice genuinely needs another repo, return ok:false naming it.${branchedWorkspaceLine(branchedRepos)}\n` : ''}
WHAT A PLAN IS: the decisions, homes and owners the change needs. The increment says what must be true afterwards
and why. Against the code as it is now, you decide where each piece of the change lives, which existing mechanism it
goes through, which one function owns each rule, and what each test must prove. You never write code text: no names
for new things, no comment or doc comment text, no test titles or bodies, no log wording, no code bodies. Names and
code shape are the implementor's to get right. A plan review checks your plan before any code exists.
${COMMENTS_ARE_THE_IMPLEMENTORS}
${IDS_TO_BEHAVIOUR}
${BOUNDED_TIDY_UP}

1. PIN THE TREE. For each of the increment's repos, record its branch and HEAD in the plan:
   \`git -C ${TILDE}/<repoPath> rev-parse --abbrev-ref HEAD\` and \`git -C ${TILDE}/<repoPath> rev-parse --short HEAD\`.
2. READ, IN FULL, with the Read tool:
   - the files the change will touch, and the nearest existing feature that already does something similar — the
     exemplar whose structure the implementor will follow;
   - the existing mechanism each new piece will go through, and what its comments, doc comments and the repo's docs
     say about its design;
   - each changed repo's own docs (\`docs/\`, and \`src/server/app/docs/\` where it exists), the layer rules above all;
   - ${PLAN_STANDARDS_STEP};${FRONTEND_CHANGE_PLAN_LINE}
3. CHECK THE CLAIMS. Test each thing the increment asserts about the application against the live tree. Where one
   is wrong, record it under Decisions and plan against reality. If the increment cannot be carried out at all,
   return ok:false saying exactly why.
4. WRITE ${PLANS}/${id}.md with the Write tool. Open with a table of the repos: path, branch, HEAD. Then:
   0. Decisions — every choice the increment left open, how you settled it, and the alternative you rejected.
   1. Moves — every file that moves or is deleted, from → to. "None" is an answer.
   2. Edits — for each file that changes, what must change in it and why, as behaviour, homes and owners. Name an
      exemplar where its structure helps (its structure, never its comments). Never the code.
   3. New files — what each one owns, why it is not part of an existing file, and the file whose structure to follow
      (its structure, never its comments).
   4. Tests — each test that changes or is new, stated as the behaviour it must prove and the production line
      (file:line, or the edit in section 2 or 3) whose removal turns it red. Never a title or a body. Prove a removal
      with an exact positive assertion of what shows now, never by absence. Where the slice changes anything a user
      or another system can see, include the INTEGRATION PROOF: an E2E or contract test in the tests repo that
      exercises the slice through the real stack.
   5. Invariants to prove — one runnable check per acceptance criterion where practical, with its expected result,
      plus any programme invariant this change could break. Other stages run these checks. Mark a check that needs
      the workspace stack up "needs the workspace stack": the run holds the stack's lease and keeps it up for every
      increment, and the stage that runs the check uses it as it is, so never write how to start or stop the stack
      here — no \`tim docker up\`, \`dev\` or \`down\`, or \`tim docker lease\`.
      The integration proof is still the gate's E2E phase: for a criterion only the whole slice running end to end can prove, name the E2E rung from
      gates.json that carries it, as the check.
   6. Increment-specific checks beyond the gate. \`tim build gate\` already runs every repo's own rungs from
      gates.json — format check, lint, typecheck, unit tests, \`mvn verify\`, the duplication check on changed test
      files, FIT and the tests repo's local-stack E2E suite, which carries the integration proof — so never list
      those here. List only what this increment
      needs proved on top of them and section 5, one command each in a CHECK COMMANDS form below, with tilde
      paths, and what each proves. One that needs the workspace stack up is marked "needs the
      workspace stack", as in section 5, and runs under the run's lease; the slice's integration proof still
      belongs in the tests repo's E2E suite, which the gate runs. A check that starts a
      Docker Compose project of its own (\`docker compose run\` starts its \`depends_on\` services) is followed by the
      repo's script that takes that project down, as a check of its own. "None" is an answer.
      Sections 5 and 6 check behaviour: what a page, a test or the spec does. Never a check that a file stays
      untouched or unchanged: scope is a decision (section 0 or 7), not a test, and a later stage may depart from it
      for a stated reason.
   7. Out of scope — what the implementor must leave alone, including neighbouring open questions. Then
      "Follow-ups:", each wider clean-up you noticed outside the row's footprint as one line a backlog row could be
      written from. "None" is an answer.
${specSyncPlanSection()}
   9. Homes — every new constant, registry entry, argument, field or helper: the existing mechanism it goes
      through, as file:line. Where you depart from that code's stated design (a comment, a doc comment, a repo
      doc), quote it and say why. A second mechanism beside one that exists is not a home.
   10. Rule owners — every display or business rule the change adds or alters: the one function that owns it, as
      file:line or the new file, in each twin repo the row builds. One rule, one owner.
   11. Test support — the shared helper each new test's set-up extends (\`engine/test-support.js\`,
      \`fit/<set>-journey.js\`, \`flows/<domain>/journey.ts\`, a Java IT base class), and what it gains. Set-up used by
      two tests goes there. Name any local helper to promote, and the copies that promoting it deletes.
   12. Docs this makes untrue — the behaviour grep you ran over the changed repos' docs, recipes, JSDoc and Javadoc,
      and invariant and convention test names, written as the command. Then each hit the change makes untrue, by
      file:line, with what must change: a stale comment is deleted, and a doc, recipe or doc comment names the fact
      it must state now, never its new wording. "None (grep: <command>)" is an answer.
   13. Operability — every branch the change adds or alters that changes an outcome (a refusal, a redirect, a
      retry, a fallback, a state switch): the log it needs, and what that line must let support find — which ids,
      which cause. Never its wording. "None — <why no branch changes an outcome>" is an answer.
   14. Departures from written rules — each place the plan departs from a house rule, a best-practice guide, a
      recipe or a repo doc: the rule quoted, its path, and the reason. "None" is an answer.
   15. Reachability — build only what is reachable once this increment lands. For anything that is not yet (a branch
      for a state that cannot occur, an option nothing passes), name the backlog row that reaches it, or leave it out.
   16. Standards — every rules, bestPractice and repoDocs path \`tim backlog standards\` listed for the files the plan
      changes. The implementor reads each in full.
   The plan never covers lifecycle: no commit messages, branches, pushes or pull requests. Later stages own those.
   The increment is one full-stack slice. Plan every repo it needs in this one plan; never leave "the tests half"
   or "the backend half" for another increment.
${PLAN_CHECK_FORMS}
Return ok, summary, repos (the repos the plan changes${IS_BRANCH ? '' : `, ${PLAN_MERGE_ORDER}`}), behaviourChanges, decisions, risks,
followUps (section 7's follow-ups, [] for none), specPrefixes (the prefixes section 8 writes under, [] for none),
docsMadeUntrue (section 12), departures (section 14), standards (section 16) and checks: every command in sections 5
and 6, exactly as the plan writes it. The loop reads
checks[] and sends back a plan that names a denied form. It also reads the plan file for code text, and sends back a
plan that writes some.
Return the structured output only.`,
    withTier(rulesOf(rigour).planTier)({ label, phase: 'Plan', schema: PLAN_SCHEMA })
  )

const deniedChecksOf = (plan) =>
  (plan?.checks ?? []).map((check) => check.command).filter(isDeniedCommand)

const PLAN_LINT_PREFILTER = '^## |comment|jsdoc|javadoc|docblock|arrange|title|test name|should |log|warn|describe\\(|it\\(|test\\('

const COMMENT_WORDS = '(comments?|jsdoc|javadoc|doc comments?|docblocks?)'

const PULL_REQUEST_WORDS = '(pull requests?|PRs?|issues?)'

const PULL_REQUEST_NOUN_END = '(?=$|[.,;:)]|\\s+#\\d|\\s+(with|pointing|saying|that|which|and|so|when)\\b)'

const CODE_COMMENT_WORDS = `(?<!\\b(${PULL_REQUEST_WORDS}|review|gh pr) )${COMMENT_WORDS}\\b(?!\\s+(on|to)\\s+(the |a |an |its |each |that |this )?([^ .;:]+ ){0,2}${PULL_REQUEST_WORDS}${PULL_REQUEST_NOUN_END})`

const NOT_IN_A_RELATIVE_CLAUSE = '(?<!\\b(what|which|whatever|how|why|where|who|whose)( [^ .;:]+){0,2} )'

const OPEN_QUOTE = `["“\`']`

const QUOTED_TEXT = '(["“][A-Za-z]+ [A-Za-z][^"”]*["”]|(?<!\\w)`[A-Za-z]+ [A-Za-z][^`]*`|(?<![A-Za-z`])\'[A-Za-z]+ [A-Za-z][^\']*\')'

const SOURCE_REFERENCE =
  '(\\S+\\.(md|js|mjs|ts|java|njk|json|ya?ml)(:\\d+(-\\d+)?)?`?|§ ?\\d+\\w*`?|\\b(house rules?|rules?|guides?|standards?|best[- ]practices?)\\b)'

const CITED_QUOTE = new RegExp(
  `${SOURCE_REFERENCE}(,\\s*which\\s+(already\\s+)?(logs|warns)\\s*|[^"“”.;]{0,40}?([:(—–]|\\b(says|states|exempts|reads|log text|log message))\\s*|\\s+)["“][^"”]*["”]`,
  'gi'
)

const CHECK_COMMAND_SPAN =
  /`(\$ )?(grep|rg|jq|tim|npm|npx|node|git|mvn|\.\/mvnw|sed|awk|curl|find|bash|docker|make|wc|head|tail|cat)\b[^`]*`/g

const CHECK_COMMAND_LINE = /^([-*]|\d+\.|\|)?\s*(\$\s*)?(grep|rg|jq|tim|npm|npx|node|git|mvn|curl|docker|bash)\s/

const EXISTING_TEST_REFERENCE =
  /\b(existing|already|current|currently|today|they name)\b|\bon this branch\b|\b(is|are|was|were)( still| now)? (titled|named|called)\b|\b(test|spec)s? at (line )?[`:]*\d+|\.(test|spec|fit\.spec)\.[a-z]+:\d+|\bcoverage\b|`(partial|full|none)`/i

const DICTATED_TITLE = new RegExp(
  `\\b(rename|renames|renamed|renaming|retitle|retitles|retitled|retitling)\\b[^.;"“]{0,80}?\\s*:?\\s*${OPEN_QUOTE}|\\b(new|added)\\b[^.;"“]{0,40}?\\b(titled|named|called)\\b|\\b(should|must|will|to) be (titled|named|called)\\b`,
  'i'
)

const SENTENCE_BREAK = /(?<=[.;!?])\s+/

const describesAnExistingTest = (sentence) =>
  EXISTING_TEST_REFERENCE.test(sentence) && !DICTATED_TITLE.test(sentence)

const CODE_TEXT_DIRECTIVES = [
  {
    kind: 'a comment or doc comment to add, keep, copy or reword',
    pattern: new RegExp(
      `\\b(add|adds|adding|write|writes|insert|inserts|put|keep|keeps|carry|carries|copy|copies|mirror|mirrors|rewrite|rewrites|reword|rewords)( [^ .;:,]+){0,4} ${NOT_IN_A_RELATIVE_CLAUSE}${CODE_COMMENT_WORDS}|(?<!\\b(pull requests?|PRs?) )\\bwith (a|an|one) ([^ .;:]+ )?${CODE_COMMENT_WORDS}|\\b(add|adds|adding|write|writes|insert|inserts|put|keep|keeps)\\b[^.;]{0,80}?\\band (a|an) ([^ .;:]+ )?${CODE_COMMENT_WORDS}`,
      'i'
    )
  },
  {
    kind: 'dictated comment or doc comment text',
    dictation: true,
    pattern: new RegExp(
      `\\b(update|updates|change|changes|edit|edits|correct|corrects|amend|amends|fix|fixes|extend|extends|expand|expands)\\b[^;]{0,60}?\\b${NOT_IN_A_RELATIVE_CLAUSE}${CODE_COMMENT_WORDS}[^;]{0,80}?\\b(to say|saying|to read|to explain|explaining|to state|stating|to note|noting|to mention|mentioning|to describe|describing)\\b`,
      'i'
    )
  },
  {
    kind: 'Arrange/Act/Assert comments or a dictated test body',
    dictation: true,
    pattern: /\barrange[ ,/&-]+act[ ,/&-]+assert\b/i
  },
  {
    kind: 'a prescribed test title',
    pattern: new RegExp(
      `\\b(it|test|describe)\\(\\s*${OPEN_QUOTE}|\\b(tests?|specs?|scenarios?|cases?)\\b[^.;"“]{0,20}?\\b(titled|named|called|retitled|renamed)( to)?\\s*:?\\s*${OPEN_QUOTE}|\\b(retitle|retitles)\\b[^.;"“]{0,60}?\\bto\\s*:?\\s*${OPEN_QUOTE}|\\b(rename|renames)\\b[^.;"“]{0,60}?\\b(tests?|specs?|scenarios?|cases?|titles?)\\b[^.;"“]{0,40}?\\bto\\s*:?\\s*${OPEN_QUOTE}|\\b(tests?|specs?|scenarios?|cases?)\\b[^.;"“]{0,40}?\\b(rename|renames)\\b[^.;"“]{0,20}?\\bto\\s*:?\\s*${OPEN_QUOTE}|\\b(test title|test name)\\s*:?\\s*${OPEN_QUOTE}|\\b(add|adds|adding|write|writes|writing|new|rename|renames|retitle|retitles|titled|named|called)\\b[^.;"“]{0,40}?${OPEN_QUOTE}should [a-z]+ [a-z]+`,
      'i'
    ),
    excusedIn: describesAnExistingTest
  },
  {
    kind: 'a quoted log message',
    dictation: true,
    pattern: new RegExp(
      `(\\blogger\\.\\w+\\([^"“\`')]{0,60}?|\\b(log|logs|logged|warn|warns)\\b(\`s)?(?!\\s+(shows?|showed|names?|named|lists?|listed|has|had|holds?|records?|recorded)\\b)[^"“\`'.;:()]{0,30}?\\s*(:|saying|reading|that (reads|says)|with (the )?(message|text|wording)|as)?\\s*)${QUOTED_TEXT}`,
      'i'
    )
  }
]

const DELETION_DIRECTIVE =
  /\b(delete|deletes|deleting|deleted|remove|removes|removing|removed|drop|drops|strip|strips|never|without)\b|\bno (comments?|jsdoc|javadoc|doc comments?)\b/i

const NEGATED_COMMENT_WORDS = new RegExp(
  `\\b(none|no|not|nothing|nor|don't|doesn't|do not|does not)\\b( [^ .;:]+){0,5} ${COMMENT_WORDS}\\b`,
  'i'
)

const isInstructionNotToWrite = (text) => DELETION_DIRECTIVE.test(text) || NEGATED_COMMENT_WORDS.test(text)

const COMMENTS_GO = new RegExp(
  `(?<!\\bwhere )\\b(every|each|all|the|its|their|these|those)( [^ .;:]+){0,3} ${COMMENT_WORDS}\\b((?!\\bwhere\\b)[^.;]){0,60}?\\b(goes|go|comes out|come out)(?=\\s*([:.,;)]|$))`,
  'gi'
)

const CONTRACT_ONLY_ALLOWANCE = new RegExp(
  `\\b((may|can|might) )?(keep|keeps) (a|an|its|one) (contract-only ${COMMENT_WORDS}|${COMMENT_WORDS} that states? (only )?(its|the) contract( only)?)\\b(?=\\s*([.;]|$))`,
  'gi'
)

const withoutDeletionsAndContractOnlyAllowances = (text) =>
  text.replace(COMMENTS_GO, ' ').replace(CONTRACT_ONLY_ALLOWANCE, ' ')

const withoutCheckCommands = (text, checkCommands) =>
  checkCommands
    .filter(Boolean)
    .reduce((remaining, command) => remaining.replaceAll(command, ' '), text)
    .replace(CHECK_COMMAND_SPAN, ' ')

const withoutCitedQuotes = (text) => text.replace(CITED_QUOTE, (cited) => cited.replace(/["“][^"”]*["”]$/, '"…"'))

const proseOf = (text, checkCommands) =>
  withoutDeletionsAndContractOnlyAllowances(withoutCitedQuotes(withoutCheckCommands(text, checkCommands)))

const writesCodeText = ({ pattern, excusedIn }, prose) =>
  excusedIn
    ? prose.split(SENTENCE_BREAK).some((sentence) => pattern.test(sentence) && !excusedIn(sentence))
    : pattern.test(prose)

// Two sections report code text that is already there rather than writing any: what the row leaves alone, and the doc
// comments and test titles its change makes untrue. A comment a template already carries, or the words an existing
// test is titled with, is those sections doing their job, so only a dictated form counts in them. The lint sees one
// grep line at a time, so a bullet the plan hard-wrapped loses the file reference that would excuse its quote anyway.
const REPORTS_EXISTING_TEXT_SECTION = /^##\s+\d*\.?\s*(out of scope|docs this makes untrue)\b/i

const PLAN_SECTION_HEADING = /^\d+:\s*(##\s+[^#].*)$/

const DICTATION_DIRECTIVES = CODE_TEXT_DIRECTIVES.filter((directive) => directive.dictation)

const directivesFor = (prose, reportsExistingText) =>
  reportsExistingText && !DICTATED_TITLE.test(prose) ? DICTATION_DIRECTIVES : CODE_TEXT_DIRECTIVES

const codeTextDirectiveOf = (grepLine, checkCommands, section = null) => {
  const [, lineNumber, text] = grepLine.match(/^(\d+):(.*)$/) ?? [null, '?', grepLine]
  if (CHECK_COMMAND_LINE.test(text.trim())) return null
  const prose = proseOf(text, checkCommands)
  if (isInstructionNotToWrite(prose)) return null
  const reportsExistingText = REPORTS_EXISTING_TEXT_SECTION.test(section ?? '')
  const directive = directivesFor(prose, reportsExistingText).find((candidate) => writesCodeText(candidate, prose))
  return directive ? { lineNumber, kind: directive.kind, text: text.trim(), section } : null
}

const codeTextDirectivesIn = (stdout, checkCommands = []) => {
  let section = null
  return String(stdout ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const heading = line.match(PLAN_SECTION_HEADING)
      if (!heading) return codeTextDirectiveOf(line, checkCommands, section)
      section = heading[1].trim()
      return null
    })
    .filter(Boolean)
}

const planLintCommand = (id) => `grep -n -i -E ${shellQuoted(PLAN_LINT_PREFILTER)} ${WORKAREA_TILDE}/plans/${id}.md`

const readPlanLintLines = (id, label) =>
  agent(
    `You are the PLAN LINT READER for increment ${id}. Run exactly one command and report what it printed. That is your
whole job.
${BASE_GUARDRAILS}
\`${planLintCommand(id)}\`
Report its exit code, and in \`stdout\` everything it printed, word for word, every line. An exit code of 1 with nothing
printed is an ordinary answer: report it as it is. Never summarise, sort, filter or correct it, and run nothing else.
The loop reads the lines itself.`,
    light({ label, phase: 'Plan', schema: COMMAND_OUTPUT_SCHEMA })
  )

const CODE_TEXT_VERDICT_SCHEMA = {
  type: 'object',
  required: ['verdicts', 'summary'],
  properties: {
    verdicts: {
      type: 'array',
      items: {
        type: 'object',
        required: ['lineNumber', 'dictates', 'reason'],
        properties: {
          lineNumber: { type: 'string', description: 'The plan line number, exactly as the flagged line gives it' },
          dictates: {
            type: 'boolean',
            description:
              'true when the line tells the implementor to add, copy or reword a comment or doc comment, or gives what one says, a test title or a log message to write'
          },
          reason: { type: 'string', description: 'One line: what the line does, in the words of the plan' }
        },
        additionalProperties: false
      }
    },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const flaggedLineText = (entry) =>
  `  - line ${entry.lineNumber}, under ${entry.section ? `"${entry.section}"` : 'no section heading'}, flagged as ${entry.kind}: ${entry.text}`

const confirmCodeText = (id, flagged, label) =>
  agent(
    `You are the CODE TEXT CONFIRMER for increment ${id}. A pattern match flagged the plan lines below as code text. You
decide, for each one, whether it really is. That is your whole job.
${BASE_GUARDRAILS}
1. Read ${PLANS}/${id}.md in full with the Read tool.
2. Read each flagged line with its section heading and the lines around it.
3. Decide whether the line dictates code text. Dictation, and dictates is true, is a line that:
   - tells the implementor to add, keep, copy or reword a code comment or doc comment, with or without its words
   - says the new code carries a comment or doc comment, such as "with a doc comment stating its contract as that
     file's does"
   - says what a comment or doc comment should say, in its words or in a paraphrase such as "saying it retries"
   - gives the title of a test, or the message of a log line, to write
   It is not dictation, and dictates is false, when the line:
   - describes text already in the code, such as a comment, test title or log line it cites by file:line
   - lists comments to delete, or says comments go
   - restates a house rule, a guide or a repo doc
   - uses the word in another sense, such as a comment on a pull request, a page title, a log file or UI copy
   A line that does both dictates.
Return one verdict for every flagged line: its lineNumber exactly as given, dictates, and a one-line reason. Never edit
the plan, and run nothing else.

Flagged lines:
${flagged.map(flaggedLineText).join('\n')}`,
    light({ label, phase: 'Plan', schema: CODE_TEXT_VERDICT_SCHEMA })
  )

const verdictFor = (verdicts, entry) =>
  verdicts.find((verdict) => String(verdict?.lineNumber) === String(entry.lineNumber))

const confirmedCodeText = async (id, label, flagged) => {
  if (flagged.length === 0) return flagged
  const answer = await confirmCodeText(id, flagged, label)
  if (!Array.isArray(answer?.verdicts)) {
    log(`${id}: the code text confirmer returned nothing, so every line the plan lint flagged counts.`)
    return flagged
  }
  return flagged.filter((entry) => {
    const verdict = verdictFor(answer.verdicts, entry)
    if (verdict?.dictates !== false) return true
    log(
      `${id}: the code text confirmer cleared plan line ${entry.lineNumber} (${entry.kind}), because ${verdict.reason}: ${entry.text}`
    )
    return false
  })
}

const codeTextOf = async (id, label, plan) => {
  const answer = await readPlanLintLines(id, label)
  if (!answer) return null
  if (answer.exitCode === GREP_FOUND_NONE) return []
  if (answer.exitCode !== 0) return null
  const flagged = codeTextDirectivesIn(
    answer.stdout,
    (plan?.checks ?? []).map((check) => check.command)
  )
  return confirmedCodeText(id, `${label} confirm`, flagged)
}

const planProblemsOf = async (id, plan, lintLabel) => ({
  deniedChecks: deniedChecksOf(plan),
  codeText: await codeTextOf(id, lintLabel, plan)
})

const hasPlanProblems = ({ deniedChecks, codeText }) => deniedChecks.length > 0 || codeText.length > 0

const planProblemList = ({ deniedChecks, codeText }, still) =>
  [
    deniedChecks.length
      ? `${still ? "the plan's checks still use" : 'the plan names checks in'} command forms the workspace denies, so the ladder could not run them: ${deniedChecks.join('; ')}`
      : null,
    codeText.length
      ? `${still ? 'the plan still writes' : 'the plan writes'} code text the implementor owns: ${codeText.map(codeTextLine).join('; ')}`
      : null
  ]
    .filter(Boolean)
    .join('; and ')

const unreadablePlan = (id, plan) => ({
  ...plan,
  ok: false,
  summary: `the plan lint could not read ${PLANS}/${id}.md, so the plan could not be checked for code text`
})

const refusedUnlessClean = async (id, plan, lintLabel) => {
  if (!plan?.ok) return plan
  const problems = await planProblemsOf(id, plan, lintLabel)
  if (problems.codeText === null) return unreadablePlan(id, plan)
  if (!hasPlanProblems(problems)) return plan
  return { ...plan, ok: false, summary: planProblemList(problems, true) }
}

const planPassingLint = async (id, branchedRepos, rigour) => {
  const plan = await planIncrement(id, branchedRepos, rigour, { label: `${id} plan` })
  if (!plan?.ok) return plan
  const problems = await planProblemsOf(id, plan, `${id} plan lint`)
  if (problems.codeText === null) return unreadablePlan(id, plan)
  if (!hasPlanProblems(problems)) return plan
  log(`${id}: ${planProblemList(problems, false)}. Sending the planner back once.`)
  const replan = await planIncrement(id, branchedRepos, rigour, { label: `${id} replan`, ...problems })
  return refusedUnlessClean(id, replan, `${id} replan lint`)
}

const HOUSE_RULES_TO_REVIEW_PLAN = houseRulesFor(
  'the plan you review: every decision, home, owner and test it records, and the code it leads to'
)

const PLAN_FINDING_KIND_RULE = `GIVE EACH FINDING A KIND. Report every finding you find, whatever its kind: the kind decides what happens to
   it, not whether it counts.
   - structural: the plan is built wrong. A piece in the wrong layer or with the wrong owner; a second mechanism
     beside one that exists; a decision that contradicts a written repo rule, house rule or guide with no departure
     stated in section 14; scope that falls short of the row's acceptance criteria or goes beyond them; a test
     strategy that cannot prove the criteria.
   - detail: a line-level gap the implementor can close without changing any decision, home or owner. A specific
     comment or doc comment to delete, a local copy of a shared helper at a file:line, a doc, recipe or reference to
     update, a grep hit a section misses, an entry a section leaves out.
   A structural finding still open on the revised plan stops the increment. A detail finding still open then is not
   dropped: it is written into the plan under "Plan review: must address", goes to the implementor as required work,
   and the consistency reviewer reports any the change does not address.`

const reviewPlan = (id, { label }) =>
  agent(
    `You are the PLAN REVIEWER for increment ${id}. No code exists yet: you review the plan before the implementor
starts. You change no file and you commit nothing.
${guardrails()}
${HOUSE_RULES_TO_REVIEW_PLAN}
${readIncrement(id)}
${REPO_RULE}
${readPlan(id)}
WHAT A PLAN IS: decisions, homes and owners. It records where each piece of the change lives, which existing
mechanism it goes through, which one function owns each rule, and what each test must prove. It never writes code
text: names, comment or doc comment text, test titles or bodies, log wording or code bodies. The implementor writes
those.
${BOUNDED_TIDY_UP}

1. READ, IN FULL, with the Read tool:
   - each changed repo's own docs: \`ls\` its \`docs/\` and \`src/server/app/docs/\` where they exist, and read the ones
     on its layers and on the areas the plan touches. The layer rules above all: the architecture doc, and the
     dependency-cruiser config where there is one;
   - the recipes the plan cites, and any recipe in those docs or in ${SKILLS}/frontend-change/ that covers the kind of
     change it makes;
   - ${PLAN_STANDARDS_STEP.replace('those files', 'every file the plan changes')};
   - the sibling code: each file:line the plan's Homes and Rule owners name, the code around it, and the nearest
     existing feature that does something similar.
2. CHECK THE PLAN against them. Each of these is a finding:
   - a section from 0 to 16 missing, or empty with no "None" and reason;
   - Homes: a new constant, registry entry, argument, field or helper with no existing mechanism named, or named
     without file:line; a second mechanism beside one that exists; a departure from that code's stated design that
     is not quoted;
   - Rule owners: a display or business rule with more than one owner, or not mirrored in a twin repo the row builds;
   - Layers: a piece placed where the repo's docs or layer rules keep it out — a set's codes or names in the
     platform layer, display logic in obligations or the model, an HTTP client in another concern's folder;
   - Test support: set-up two tests need that is not in the shared helper; a shared helper that exists and is not
     named; a local copy of a shared helper's body;
   - Tests: a test given as a title or a body rather than the behaviour it proves; one with no production line whose
     removal turns it red; a removal proved by absence; an acceptance criterion nothing proves;
   - Operability: a branch that changes an outcome with no log, or a log that would not let support find the ids
     and the cause;
   - Docs this makes untrue: no grep given, or a doc, recipe, JSDoc or test name the change makes untrue that the
     section misses. Run its grep yourself, and one of your own for the behaviour the change alters;
   - Departures: a departure from a written rule that is not listed, or one listed with no rule quoted or no reason;
   - Reachability: something built that nothing reaches once this increment lands, with no consumer row named;
   - Code text: a name, comment or doc comment text, test title or body, log wording or code body; any mention of a
     comment or doc comment the code will carry, even with no words; an id from the row (c-NNN, inc-NNN, a ruling
     id, a ticket key) in sections 2, 3, 4, 9, 10, 11 or 13;
   - Standards: a rules, bestPractice or repoDocs path tim lists for a changed file that section 16 leaves out;
   - Scope: a footprint widened for clean-up alone, against BOUNDED TIDY-UP above, or callers changed for a
     structural decision with no reason under Decisions;
   - House rules in the footprint: a breach BOUNDED TIDY-UP says the plan fixes, left unfixed. A breach outside the
     footprint is not a finding against this plan: put it in followUps, unless section 7 already lists it;
   - any decision that breaks a house rule, a best-practice guide or a repo doc.
3. ${PLAN_FINDING_KIND_RULE}
4. REPORT. approved: true only when you have no finding. Give each finding its kind, its section, what is wrong, the
   rule it breaks (path, line and the words quoted) and what must become true. Say what must become true, never the
   wording: the planner rewrites the plan.
Your review narrows nothing later. Every reviewer after you judges the code in full, whatever you approved.
Return the structured output only.`,
    think({ label, phase: 'Plan', schema: PLAN_REVIEW_SCHEMA })
  )

// The second pass re-checks the first pass's findings and nothing else. It used to review the whole plan again,
// which cost as much as the first pass — on EUDPA-693 the two passes together ran longer than the implementor, and
// their verdict was decided by this cap rather than by approval either way. The plan is reviewed in full once; the
// code it leads to is reviewed in full by every reviewer after it.
const recheckPlan = (id, { label, earlierFindings }) =>
  agent(
    `You are the PLAN RE-CHECKER for increment ${id}. The plan was reviewed, sent back once, and revised. Your whole
job is to say which of the review's findings are now closed and which are still open. You review nothing else, you
change no file and you commit nothing.
${guardrails()}
${readIncrement(id)}
${readPlan(id)}
THE FINDINGS THE REVIEW RAISED, and what each said must become true:
${planReviewFindingLines(earlierFindings)}

1. Read ${PLANS}/${id}.md in full with the Read tool. Read the increment's acceptance criteria.
2. TAKE EACH FINDING IN TURN, in the order above. For each, read only what that finding needs: the plan sections it
   names, and where it quotes a path and line, that file at that line. Decide one of two things:
   - CLOSED: what the finding said must become true is now true in the plan, in the plan's own words. Quote the words
     that close it.
   - STILL OPEN: it is not, or the plan answers a different point. Say what is still missing.
   A finding is closed only by the plan saying the thing. A plan that argues the finding was wrong has not closed it.
3. DO NOT REVIEW THE REST OF THE PLAN. You are not looking for new findings: the plan had its full review, and every
   reviewer after the implementor judges the code in full. If something else catches your eye, put one line in
   followUps[] and carry on — never in findings[].

REPORT:
- findings[]: the still-open findings from the list above, ONE ENTRY EACH, each keeping the KIND IT WAS GIVEN there
  (structural stays structural, detail stays detail — you do not re-grade them), with its section, what is still
  wrong, its rule, and what must become true. A closed finding does not appear.
- approved: true when findings[] is empty, false when it is not. Nothing else decides it. Do not report approved
  false while saying every finding is closed: if they are all closed, that is approved true.
- summary: one line per finding, closed or open, in the order above, so the record says what happened to each.
A structural finding still open stops the increment. A detail finding still open goes to the implementor as required
work and to the consistency reviewer to check. There is no third plan.
Return the structured output only.`,
    think({ label, phase: 'Plan', schema: PLAN_REVIEW_SCHEMA })
  )

const sendsPlanBack = (review) => !review.approved || (review.findings ?? []).length > 0

const isStructural = (finding) => planFindingKindOf(finding) === 'structural'

const noPlanReview = (plan) => ({
  ...plan,
  ok: false,
  summary: 'the plan reviewer returned no result, and an unreviewed plan is never built'
})

const withFollowUps = (plan, reviews) => ({
  ...plan,
  followUps: [...new Set([...(plan.followUps ?? []), ...reviews.flatMap((review) => review.followUps ?? [])])]
})

const planFindingSummary = (finding) => `${finding.section}: ${finding.what}`

const refusedAfterSecondReview = (plan, second) => {
  const structural = (second.findings ?? []).filter(isStructural)
  return {
    ...plan,
    ok: false,
    summary: structural.length
      ? `the revised plan still leaves structural plan-review findings open: ${structural.map(planFindingSummary).join(' | ')}`
      : `the revised plan still leaves plan-review findings open. Still open: ${second.summary}`
  }
}

const mustAddressSection = (findings, raisedOn) => `## Plan review: must address

The plan review left these findings open on ${raisedOn}. Each is required work for the implementor, and the
consistency reviewer reports any the change does not address.

${findings.map(planReviewFindingText).join('\n')}`

const recordMustAddress = (id, findings, raisedOn) =>
  agent(
    `You are the PLAN REVIEW RECORDER for increment ${id}. You add one section to the end of the plan and change nothing
else. That is your whole job.
${BASE_GUARDRAILS}
1. Read ${PLANS}/${id}.md in full with the Read tool.
2. With the Edit tool, append the section below after the file's last line: old_string is the file's last few lines,
   enough to be unique, and new_string is those same lines, one blank line, then the section, word for word.
3. Read the file again.
Report written: true only when the file now ends with the section, word for word, and everything above it is
unchanged. Never reword, sort or shorten the section.

${mustAddressSection(findings, raisedOn)}`,
    light({ label: `${id} plan review record`, phase: 'Plan', schema: PLAN_REVIEW_RECORD_SCHEMA })
  )

const withMustAddress = async (id, plan, findings, raisedOn) => {
  const record = await recordMustAddress(id, findings, raisedOn)
  if (!record?.written) {
    log(
      `${id}: the "Plan review: must address" section was not written to the plan — ${record?.summary ?? 'the recorder died'}. The implementor and the consistency reviewer still get each finding.`
    )
  }
  return { ...plan, planReviewMustAddress: findings, planReviewRaisedOn: raisedOn }
}

const detailFindingsOnly = (findings) => findings.length > 0 && !findings.some(isStructural)

const reviewsRevisedPlan = ({ planReview }, findings) => planReview === 'twice' || !detailFindingsOnly(findings)

const reviewedPlan = async (id, branchedRepos, rigour) => {
  const rules = rulesOf(rigour)
  const plan = await planPassingLint(id, branchedRepos, rigour)
  if (!plan?.ok) return plan
  if (rules.planReview === 'none') return plan
  const review = await reviewPlan(id, { label: `${id} plan review` })
  if (!review) return noPlanReview(plan)
  if (!sendsPlanBack(review)) return withFollowUps(plan, [review])
  const findings = review.findings ?? []
  log(`${id}: the plan review sent the plan back with ${findings.length} finding(s). Sending the planner back once.`)
  const revised = await refusedUnlessClean(
    id,
    await planIncrement(id, branchedRepos, rigour, { label: `${id} revise plan`, reviewFindings: findings }),
    `${id} revise plan lint`
  )
  if (!revised?.ok) return revised
  if (!reviewsRevisedPlan(rules, findings)) {
    const notReRead = 'not re-read'
    log(
      `${id}: one plan review runs at this row's rigour, so the revised plan is ${notReRead}. Building it, with its ${findings.length} finding(s) as required work.`
    )
    return withMustAddress(id, withFollowUps(revised, [review]), findings, `the plan, which was revised but ${notReRead}`)
  }
  const second = await recheckPlan(id, { label: `${id} plan review 2`, earlierFindings: findings })
  if (!second) return noPlanReview(revised)
  const reviewed = withFollowUps(revised, [review, second])
  if (!sendsPlanBack(second)) return reviewed
  const stillOpen = second.findings ?? []
  if (!detailFindingsOnly(stillOpen)) return refusedAfterSecondReview(reviewed, second)
  const revisedPlan = 'the revised plan'
  log(`${id}: ${revisedPlan} has ${stillOpen.length} detail finding(s) still open. Building it, with each as required work.`)
  return withMustAddress(id, reviewed, stillOpen, revisedPlan)
}

const planChecksPassed = (rigour) =>
  rulesOf(rigour).planReview === 'none' ? 'its lint' : 'its lint and its review'

const readReviewedPlan = (id, branchedRepos, rigour) =>
  agent(
    `Increment ${id} was planned on an earlier attempt, and that plan passed ${planChecksPassed(rigour)}. READ IT BACK.
You are not planning: you change nothing in the plan, you judge nothing in it, and you add nothing to it.
${guardrails()}
${readPlan(id)}
Report the plan's own words, section by section, in the structured output:
- repos: section 1's repos, in merge order${branchedRepos ? `, each one of ${branchedRepos.join(', ')}` : ''}
- behaviourChanges, decisions, risks, specPrefixes, docsMadeUntrue, departures, standards and followUps, each as its
  section writes them, and empty where the section says none
- checks: every check in sections 5 and 6, one entry per command, each with its section number and the command as the
  plan writes it
- planReviewMustAddress: every finding under "Plan review: must address", or [] when the plan has no such section
Report ok:false only when the file is missing or holds no plan. A section you cannot find is empty, not a failure.
Return the structured output only.`,
    code({ label: `${id} plan read`, phase: 'Resume', schema: PLAN_READ_SCHEMA })
  )

const ENVELOPE_REPO_SCHEMA = {
  type: 'object',
  required: ['key', 'path', 'github'],
  properties: {
    key: { type: 'string' },
    path: { type: ['string', 'null'] },
    github: { type: ['string', 'null'] },
    requireApproval: { type: 'boolean' }
  },
  additionalProperties: false
}

const PREFLIGHT_SCHEMA = {
  type: 'object',
  required: ['ok', 'summary', 'envelopeRepos'],
  properties: {
    ok: { type: 'boolean' },
    summary: { type: 'string' },
    envelopeRepos: {
      type: ['array', 'null'],
      items: ENVELOPE_REPO_SCHEMA,
      description: "The backlog envelope's repos exactly as the second command printed them, or null when it printed null"
    },
    branchStates: {
      type: 'array',
      items: {
        type: 'object',
        required: ['key', 'branch', 'openPr'],
        properties: {
          key: { type: 'string' },
          branch: { type: 'string', description: 'What rev-parse printed, word for word' },
          openPr: {
            type: 'boolean',
            description: `true when gh listed an open pull request for ${BASE_BRANCH}, false when it printed []`
          }
        },
        additionalProperties: false
      },
      description: `Branch lifecycle only: one entry for each configured repo, the branch it is checked out on and whether ${BASE_BRANCH} has an open pull request there`
    },
    unconfiguredWithoutPr: {
      type: 'array',
      items: { type: 'string' },
      description: `Branch lifecycle only: every workspace repo this run does not configure that is on ${BASE_BRANCH} with no open pull request for it, by its repo name, or [] when there is none`
    },
    e2ePhasesOwed: {
      type: 'boolean',
      description:
        "Whether any increment still to build owes the gate's e2e phase: true when a todo row's gatePhases names e2e, or is null or absent"
    },
    backlogCheckProblems: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Every problem tim backlog check named, verbatim, or [] when it exited 0. These are preconditions the run cannot build past: a split theme holding requirements a re-distil handed it, a dependency that does not exist, a cycle'
    },
    todoRows: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'repos'],
        properties: {
          id: { type: 'string' },
          repos: { type: ['array', 'null'], items: { type: 'string' } },
          rigour: { type: ['string', 'null'] }
        },
        additionalProperties: false
      },
      description:
        "Every todo increment's id, its repos list exactly as written ([] where it is empty, null where it has none) and its rigour (null where it sets none)"
    }
  },
  additionalProperties: false
}

const SERVICE_REPO_KEYS = REPO_KEYS.filter((key) => !isWorkspaceRepo(key))

const BRANCH_PR_STEP = IS_BRANCH
  ? `
3. For EACH of ${SERVICE_REPO_KEYS.map((key) => `${key} \`${repoTilde(key)}\` (${GH_REPO[key]})`).join(', ')}:
   \`git -C <path> rev-parse --abbrev-ref HEAD\`, then, whatever branch it printed,
   \`gh pr list --repo <github> --head ${BASE_BRANCH} --state open --json number\`. Put one entry for each repo in
   branchStates: its key, the branch rev-parse printed, and openPr true when gh listed a pull request, false when it
   printed \`[]\`.
   Then \`tim workspace status --workspace ${TILDE} --json\`. For every entry of \`result\` whose \`branch\` is
   \`${BASE_BRANCH}\` and whose \`repo\` is none of ${SERVICE_REPO_KEYS.map((key) => `\`${repoTilde(key).split('/').pop()}\``).join(', ') || 'none'}, run
   \`gh pr list --repo DEFRA/<repo> --head ${BASE_BRANCH} --state open --json number\`, with <repo> the entry's
   \`repo\`. Put every repo whose list prints \`[]\` in unconfiguredWithoutPr, and [] when there is none.`
  : ''

const E2E_PHASES_STEP = `
${IS_BRANCH ? 4 : 3}. \`jq -c '[.increments[] | select(.status=="todo") | (.gatePhases // ["e2e"])] | any(index("e2e") != null)' ${BACKLOG_TILDE}\``

const TODO_ROWS_STEP = `
${IS_BRANCH ? 5 : 4}. \`jq -c '[.increments[] | select(.status=="todo") | {id, repos, rigour}]' ${BACKLOG_TILDE}\``

const BACKLOG_CHECK_STEP = `
${IS_BRANCH ? 6 : 5}. \`tim backlog check ${WORKAREA_REL} --workspace ${TILDE} --json\`. It exits 1 when the backlog
   has a problem, which is expected — read its output either way. It prints one JSON line shaped
   \`{ok, schema_version, tim_version, result, errors, metadata}\`. On ok:false each entry of \`errors\` carries a
   \`message\` whose first line counts the problems and whose later lines are one problem each: copy those problem
   lines into backlogCheckProblems verbatim, leaving out the counting line. On ok:true put [].`

const preflight = await agent(
  `Report whether this run's backlog exists and is readable, which repos its envelope names, whether any
increment still to build owes the gate's e2e phase, which repos those increments name and what each asks of the
pipeline. Run exactly these commands, one Bash call each, and read their output:
1. \`jq -e '.increments | length' ${BACKLOG_TILDE}\`
2. \`jq -c '.repos | if . == null then null else to_entries | map({key, path: .value.path, github: .value.github, requireApproval: (.value.requireApproval // false)}) end' ${BACKLOG_TILDE}\`${BRANCH_PR_STEP}${E2E_PHASES_STEP}${TODO_ROWS_STEP}${BACKLOG_CHECK_STEP}
If the first prints a number, return ok:true with that number in summary. If the file is missing or is not valid
JSON, return ok:false quoting the error. Copy the second command's output into envelopeRepos exactly as printed:
the list, every entry and field as it is, or null when it printed null. Do not compare it with anything. Put the
gatePhases command's output in e2ePhasesOwed: true when it printed true, false when it printed false.
Copy the todoRows command's output into todoRows exactly as printed, every id, repos list and rigour as it is. Do
nothing else. No Grep/Glob tools, tilde paths only.
${RUN_WITH_BASH}`,
  light({ label: 'preflight', phase: 'Baseline', schema: PREFLIGHT_SCHEMA })
)

if (!preflight || !preflight.ok) {
  throw new Error(
    `increment-build-loop: no readable backlog at ${BACKLOG} (workarea "${WORKAREA_REL}") — ${preflight ? preflight.summary : 'preflight agent failed'}`
  )
}

const envelopeRepoProblems = (envelopeRepos) => {
  const envelopeKeys = envelopeRepos.map((entry) => entry.key)
  const shared = envelopeRepos.filter((entry) => REPO_KEYS.includes(entry.key))
  return [
    ...REPO_KEYS.filter((key) => !envelopeKeys.includes(key)).map((key) => `args name "${key}", which the envelope does not`),
    ...envelopeKeys.filter((key) => !REPO_KEYS.includes(key)).map((key) => `the envelope names "${key}", which the args do not`),
    ...shared
      .filter((entry) => entry.path !== REPO_PATH[entry.key])
      .map((entry) => `"${entry.key}" is at ${JSON.stringify(entry.path)} in the envelope and "${REPO_PATH[entry.key]}" in the args`),
    ...shared
      .filter((entry) => entry.github && entry.github !== REPOS[entry.key].github)
      .map((entry) => `"${entry.key}" is ${entry.github} on GitHub in the envelope and ${REPOS[entry.key].github} in the args`),
    ...shared
      .filter((entry) => typeof entry.requireApproval === 'boolean')
      .filter((entry) => entry.requireApproval !== (REPOS[entry.key].requireApproval ?? false))
      .map(
        (entry) =>
          `"${entry.key}" ${entry.requireApproval ? 'needs' : 'does not need'} approval in the envelope and ${REPOS[entry.key].requireApproval ? 'needs' : 'does not need'} it in the args`
      )
  ]
}

const backlogCheckProblems = preflight.backlogCheckProblems ?? []
if (backlogCheckProblems.length > 0) {
  throw new Error(
    `${WORKFLOW_NAME}: tim backlog check refuses ${WORKAREA_REL}, so the run built nothing — ${backlogCheckProblems.join('; ')}. Fix each one, then launch again. Where this is a split theme the parent has handed requirements, walk them with the skill's references/PREFLIGHT_WALKER.md rather than applying them silently`
  )
}

const ENVELOPE_REPOS = preflight.envelopeRepos ?? null
if (ENVELOPE_REPOS === null) {
  log(`${WORKFLOW_NAME}: the backlog envelope names no repos, so the args' repos cannot be checked against it. The gate needs them there`)
} else {
  const problems = envelopeRepoProblems(ENVELOPE_REPOS)
  if (problems.length > 0) {
    throw new Error(
      `${WORKFLOW_NAME}: config.repos does not match the repos the backlog envelope at ${BACKLOG} names — ${problems.join('; ')}. Copy the envelope's repos into args in full`
    )
  }
}

const rowRepoProblems = (rows) =>
  rows.flatMap(({ id, repos: rowRepos }) =>
    (rowRepos ?? [])
      .filter((key) => !REPO_KEYS.includes(key))
      .map((key) => `${id} names repo ${JSON.stringify(key)}, which config.repos does not configure`)
  )

const rowRigourProblems = (rows) =>
  rows
    .filter(({ rigour }) => rigour !== null && rigour !== undefined && !RIGOUR_PRESETS.includes(rigour))
    .map(({ id, rigour }) => `${id} sets rigour ${JSON.stringify(rigour)}, which is not one of ${RIGOUR_PRESETS.join(', ')}`)

const todoRows = preflight.todoRows ?? []
const repoProblems = rowRepoProblems(todoRows)
const rowProblems = [...repoProblems, ...rowRigourProblems(todoRows)]
if (rowProblems.length > 0) {
  const fix =
    repoProblems.length > 0
      ? 'Fix the rows, or add the repo to config.repos and the backlog envelope, then launch again'
      : 'Fix the rows, then launch again'
  throw new Error(`${WORKFLOW_NAME}: ${rowProblems.join('; ')}. ${fix}`)
}

const reposRowsWorkIn = (rows) => {
  const named = rows.some(({ repos: rowRepos }) => !Array.isArray(rowRepos))
    ? REPO_KEYS
    : rows.flatMap(({ repos: rowRepos }) => rowRepos)
  return REPO_KEYS.filter((key) => isWorkspaceRepo(key) || named.includes(key))
}

const TODO_REPO_KEYS = reposRowsWorkIn(todoRows)

const branchRepoKeys = (rowRepos = []) =>
  REPO_KEYS.filter((key) => TODO_REPO_KEYS.includes(key) || rowRepos.includes(key))

const E2E_SUITE_PATHS = [TESTS_REPO_PATH, 'repos/trade-imports-performance-tests']

const branchGateRepoKeys = (rowRepos = []) => {
  if (!IS_BRANCH) return undefined
  const keys = branchRepoKeys(rowRepos)
  if (E2E !== 'local') return keys
  return REPO_KEYS.filter((key) => keys.includes(key) || E2E_SUITE_PATHS.includes(REPOS[key].path))
}

const isLeftOnMain = (state) => state.branch === 'main' && state.openPr === false

const unreadyBranchRepos = (states, unconfiguredWithoutPr) => {
  const stateOf = (key) => states.find((state) => state.key === key)
  const required = TODO_REPO_KEYS.filter((key) => !isWorkspaceRepo(key))
  const others = states.filter((state) => !required.includes(state.key))
  return {
    offBranch: required
      .filter((key) => stateOf(key)?.branch !== BASE_BRANCH)
      .map((key) => `${key} (on ${stateOf(key)?.branch ?? 'a branch the preflight did not report'})`),
    withoutPr: required.filter((key) => stateOf(key)?.branch === BASE_BRANCH && stateOf(key)?.openPr !== true),
    misplaced: others
      .filter((state) => state.branch !== BASE_BRANCH && !isLeftOnMain(state))
      .map((state) => `${state.key} (on ${state.branch}${state.openPr ? `, with an open pull request for ${BASE_BRANCH}` : ''})`),
    leftAlone: [
      ...others.filter((state) => state.branch === BASE_BRANCH && state.openPr === false).map((state) => state.key),
      ...unconfiguredWithoutPr
    ]
  }
}

const isOrAre = (list) => (list.length === 1 ? 'is' : 'are')

const branchReadinessProblems = ({ offBranch, withoutPr, misplaced }) => [
  ...(misplaced.length > 0
    ? [
        `${misplaced.join(', ')} ${isOrAre(misplaced)} neither on ${BASE_BRANCH} nor on main with no open pull request for ${BASE_BRANCH}. No row still to build works there, so either will do, but no other: the theme-end signed-off check reads a repo on main as unchanged. Check out ${BASE_BRANCH} in each, or close its pull request and check out main`
      ]
    : []),
  ...(offBranch.length > 0
    ? [
        `${offBranch.join(', ')} ${isOrAre(offBranch)} not on ${BASE_BRANCH}, and a row still to build works there. Check out ${BASE_BRANCH} in each and open a draft pull request for it`
      ]
    : []),
  ...(withoutPr.length > 0
    ? [
        `${withoutPr.join(', ')} ${isOrAre(withoutPr)} on ${BASE_BRANCH} with no open pull request, so CI publishes no branch image there and its E2E runs that repo's :latest instead. A row still to build works there. Open a draft pull request for ${BASE_BRANCH} in each`
      ]
    : [])
]

if (IS_BRANCH) {
  const unready = unreadyBranchRepos(preflight.branchStates ?? [], preflight.unconfiguredWithoutPr ?? [])
  const problems = branchReadinessProblems(unready)
  if (problems.length > 0) {
    throw new Error(`${WORKFLOW_NAME}: ${problems.join('. ')}, then launch again`)
  }
  if (unready.leftAlone.length > 0) {
    log(
      `${WORKFLOW_NAME}: ${unready.leftAlone.join(', ')} ${isOrAre(unready.leftAlone)} on ${BASE_BRANCH} with no open pull request. No row still to build works there, so the run leaves it as it is: the local gate builds what is checked out, and CI's E2E runs its :latest`
    )
  }
}

const NEXT_SCHEMA = {
  type: 'object',
  required: ['ok', 'summary'],
  properties: {
    ok: { type: 'boolean' },
    next: { type: 'string', description: 'The increment id tim returned. Leave it out when result.next was null' },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const deriveNext = () =>
  agent(
    `Report the next buildable increment in this backlog. Run exactly one command and read its output:
\`tim backlog next ${WORKAREA_REL} --workspace ${TILDE} --json\`
It prints one JSON line shaped \`{ok, schema_version, tim_version, result: {path, next}, errors, metadata}\`.
Read \`result.next\` and nothing else:
- a string → that is the id. Return ok:true with it VERBATIM in \`next\`.
- \`null\` → nothing is buildable. Return ok:true, leave \`next\` out, and say so in summary.
If the command exits non-zero or prints no JSON, return ok:false quoting exactly what it said. Do NOT choose an
increment yourself, do NOT read the backlog, and do NOT judge whether the one tim named looks ready: buildability
is status and dependencies, which tim has already applied.
One Bash call, no Grep/Glob tools, tilde paths only.
${RUN_WITH_BASH}`,
    light({ label: 'derive next', phase: 'Derive', schema: NEXT_SCHEMA })
  )

const startCommand = (explicitId, lastId) =>
  [
    `tim build start ${WORKAREA_REL}`,
    explicitId ? `--id ${explicitId}` : null,
    lastId ? `--last ${lastId}` : null,
    `--base ${BASE_BRANCH}`,
    `--jira-project ${JIRA_PROJECT}`,
    `--epic ${EPIC}`,
    `--in-dev-status "${STATUS_IN_DEV}"`,
    `--done-status "${STATUS_DONE}"`,
    `--board ${JIRA_BOARD}`,
    `--repos ${REPO_KEYS.join(',')}`,
    `--workspace ${TILDE}`,
    '--json'
  ]
    .filter(Boolean)
    .join(' ')

const startIncrement = (explicitId, lastId) =>
  agent(
    `You are the START STAGE${explicitId ? ` for increment ${explicitId}` : ''}. Run exactly one command and report what it
printed. That is your whole job.
${guardrails()}
Run it ONCE, in the FOREGROUND with the Bash tool's \`timeout\` set to 600000:
\`${startCommand(explicitId, lastId)}\`
Report its exit code, and in \`stdout\` everything it printed, word for word: one JSON line. Never summarise it, correct
it, read anything into it or run it again, whatever it says, and run nothing else. The loop reads the JSON itself.`,
    light({ label: explicitId ? `${explicitId} start` : 'start next', phase: 'Start', schema: COMMAND_OUTPUT_SCHEMA })
  )

const lastJsonLine = (text) =>
  String(text ?? '')
    .trim()
    .split('\n')
    .reverse()
    .find((line) => line.trim().startsWith('{'))

const jsonEnvelopeOf = (text) => {
  const line = lastJsonLine(text)
  try {
    return line ? JSON.parse(line) : null
  } catch {
    return null
  }
}

const startReport = (answer) => {
  if (!answer) return { failedStep: 'derive', reason: 'the start agent died' }
  const envelope = jsonEnvelopeOf(answer.stdout)
  if (!envelope) {
    return {
      failedStep: 'derive',
      unparsed: true,
      reason: `tim build start printed no JSON (exit ${answer.exitCode}): ${String(answer.stdout ?? '').slice(0, 500)}`
    }
  }
  if (!envelope.result) {
    return { failedStep: 'derive', reason: envelope.errors?.[0]?.message ?? 'tim build start printed no result' }
  }
  return envelope.result
}

const repoPathList = (keys) => keys.map((key) => `${key} \`${repoTildeOfKey(key)}\``).join(', ')
const protectedBranchNames = PROTECTED_BRANCHES.map((name) => `\`${name}\``).join(' or ')
const MERGE_HEAD_CHECK = `\`git -C ${TILDE}/<repoPath> rev-parse --verify --quiet MERGE_HEAD\``
const UNRESOLVED_CHECK = `\`git -C ${TILDE}/<repoPath> diff --name-only --diff-filter=U\``

const BRANCH_ROW_SCHEMA = {
  type: 'object',
  required: ['ok', 'repos', 'merge', 'resumeAt', 'attempt', 'summary'],
  properties: {
    ok: {
      type: 'boolean',
      description: 'The envelope names exactly the configured repos, and every one is on the branch, clean, not mid-merge and fast-forwarded to its origin'
    },
    repos: {
      type: 'array',
      items: { type: 'string' },
      description: "The row's repos exactly as written, [] included. Every configured repo only when the row has no repos field"
    },
    merge: {
      type: 'array',
      description: "The row's merge field, one entry per key in the order written. [] when it is null or absent",
      items: {
        type: 'object',
        required: ['repo', 'ref'],
        properties: { repo: { type: 'string' }, ref: { type: 'string' } },
        additionalProperties: false
      }
    },
    gatePhases: {
      type: 'array',
      items: { type: 'string' },
      description: "The row's gatePhases verbatim. Leave it out when the row's is null or absent"
    },
    awaitCi: { type: 'boolean', description: "The row's awaitCi verbatim. Leave it out when the row's is null or absent" },
    rigour: {
      type: 'string',
      description: "The row's rigour verbatim. Leave it out when the row's is null or absent"
    },
    heads: {
      type: 'array',
      items: {
        type: 'object',
        required: ['repo', 'head'],
        properties: { repo: { type: 'string' }, head: { type: 'string' } },
        additionalProperties: false
      }
    },
    resumeAt: { type: 'string', enum: [...RESUME_FROM_VALUES, 'pr', 'ci'] },
    attempt: {
      type: ['object', 'null'],
      description:
        "The row's `attempt` object exactly as written, or null when it has none. Always report it, beside resumeAt: a resumeAt of implement, review or ladder is read FROM this object, so returning one without the other is a contradiction the loop cannot act on",
      additionalProperties: true
    },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const branchStageOthersRule = () => {
  const others = REPO_KEYS.filter((key) => !TODO_REPO_KEYS.includes(key))
  if (others.length === 0) return ''
  return `
No row still to build works in ${others.join(', ')}. The launch checked each is on ${BASE_BRANCH}, or on main with no open pull
request for ${BASE_BRANCH}: leave it as it is, and do not check, fetch or report it, unless this row's \`repos\` names it.`
}

const assertBranch = (id) =>
  agent(
    `You are the BRANCH STAGE for increment ${id}. This run builds straight onto \`${BASE_BRANCH}\`, which already exists in
every repo a row still to build works in. You CREATE NOTHING: no branch, no commit, no pull request. You check, fast-forward and report.
${guardrails()}
${REPO_RULE}
STEP 1 — THE ROW AND THE ENVELOPE. Two Bash calls:
\`jq -c '.increments[] | select(.id=="${id}") | {repos, merge, gatePhases, awaitCi, rigour, commit, prs, attempt}' ${BACKLOG_TILDE}\`
\`jq -c '.repos | keys' ${BACKLOG_TILDE}\`
The envelope's keys must be exactly ${[...REPO_KEYS].sort().join(', ')}: the repos this run was configured with. Any
difference is ok:false naming it, because the gate reads the envelope and this run reads its args.

STEP 2 — EVERY REPO A ROW STILL TO BUILD WORKS IN, not only this row's: ${repoPathList(TODO_REPO_KEYS) || 'none'}.
Add any repo of this row's \`repos\` from STEP 1 that list leaves out, and every configured repo,
${repoPathList(REPO_KEYS)}, when the row has no \`repos\` (null or absent).${branchStageOthersRule()}
For EACH repo to check:
1. ${HEAD_BRANCH_CHECK} must print \`${BASE_BRANCH}\`. Anything else, ${protectedBranchNames} above all, is ok:false naming the
   repo and the branch it is on. Never check out, never create a branch.
2. \`git -C ${TILDE}/<repoPath> status --short\` must print nothing, and ${MERGE_HEAD_CHECK} must print
   nothing. A dirty tree or a merge left in progress belongs to an earlier attempt: ok:false naming the repo and what you
   saw. Never stash, reset, abort or clean it.
3. \`git -C ${TILDE}/<repoPath> fetch origin\`
4. \`git -C ${TILDE}/<repoPath> merge --ff-only origin/${BASE_BRANCH}\` brings in anything already pushed. "Already up to
   date" is fine, and so is a local branch AHEAD of its origin: that is a push that failed, and the pull request stage
   pushes it. A refusal means the branch has diverged from its origin: ok:false naming the repo, because it needs a human.
5. \`git -C ${TILDE}/<repoPath> rev-parse --short HEAD\` into heads[].

STEP 3 — REPORT THE ROW'S FIELDS, copied from STEP 1, never interpreted:
- repos: the row's \`repos\` exactly as written, [] included. Only where the row has no \`repos\` (null or absent), every
  configured repo: ${REPO_KEYS.join(', ')}.
- merge: one {repo, ref} for each key of the row's \`merge\` object, in the order written. [] when it is null or absent.
- gatePhases: verbatim when it is a list, [] included. Leave it out when it is null or absent.
- awaitCi: verbatim when it is true or false. Leave it out when it is null or absent.
- rigour: verbatim when it is full, standard or fast. Leave it out when it is null or absent.
- attempt: the row's \`attempt\` object exactly as written, every field as it is. null when the row has none.
- resumeAt, from \`commit\`, \`prs\` and \`attempt\` alone. An \`attempt\` whose \`reason\` is "push-failed" wins over
  both of the others → its \`stage\`: the commit it records is on this machine and not on the branch, so the row has
  nothing for a pull request or CI to read yet. Otherwise \`prs\` non-empty → "ci". Otherwise \`commit\` set → "pr".
  Otherwise \`attempt\` set, with \`planReviewed\` true and a \`stage\` of implement, review or ladder → that stage.
  Otherwise "build". Never from anything else you can see in the repos: a dirty tree belongs to an earlier attempt and
  STEP 2 has already refused it.
Report ok:true only when STEP 1's keys matched and every repo passed STEP 2.
Return the structured output only.`,
    light({ label: `${id} branch`, phase: 'Branch', schema: BRANCH_ROW_SCHEMA })
  )

const duplicatesIn = (list) => list.filter((item, index) => list.indexOf(item) !== index)

const rowFieldProblems = ({ repos: rowRepos, merge = [], gatePhases, rigour }) => {
  const mergeRepos = merge.map((entry) => entry.repo)
  return [
    ...rowRepos.filter((key) => !REPO_KEYS.includes(key)).map((key) => `repos names "${key}", which is not a configured repo`),
    ...duplicatesIn(rowRepos).map((key) => `repos names "${key}" twice`),
    ...mergeRepos.filter((key) => !rowRepos.includes(key)).map((key) => `merge names "${key}", which is not in the row's repos`),
    ...merge.filter((entry) => !entry.ref?.trim()).map((entry) => `merge gives "${entry.repo}" no ref`),
    ...(gatePhases ?? []).filter((name) => !GATE_PHASES.includes(name)).map((name) => `gatePhases names "${name}"; use unit, fit and e2e`),
    ...duplicatesIn(gatePhases ?? []).map((name) => `gatePhases names "${name}" twice`),
    ...(rigour === undefined || rigour === null || RIGOUR_PRESETS.includes(rigour)
      ? []
      : [`rigour is "${rigour}"; use ${RIGOUR_PRESETS.join(', ')}`])
  ]
}

const MERGE_START_SCHEMA = {
  type: 'object',
  required: ['ok', 'merges', 'summary'],
  properties: {
    ok: { type: 'boolean', description: 'Every merge started, or the ref was already in the branch' },
    merges: {
      type: 'array',
      items: {
        type: 'object',
        required: ['repo', 'ref', 'alreadyMerged', 'conflicted'],
        properties: {
          repo: { type: 'string' },
          ref: { type: 'string' },
          mergeHead: { type: 'string', description: 'What MERGE_HEAD points at. Left out when alreadyMerged' },
          alreadyMerged: { type: 'boolean', description: 'true when git said "Already up to date" and started no merge' },
          conflicted: { type: 'array', items: { type: 'string' }, description: 'Every path git left unmerged' }
        },
        additionalProperties: false
      }
    },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const startMerges = (id, merges) =>
  agent(
    `You are the MERGE STAGE for increment ${id}. You START the merges the row asks for, and stop there: the implementor
resolves them and the land stage commits them. You resolve nothing and commit nothing.
${guardrails()}
THE MERGES, each into \`${BASE_BRANCH}\`:
${merges.map((entry) => `- ${entry.repo} (\`${TILDE}/${REPO_PATH[entry.repo]}\`): merge \`${entry.ref}\``).join('\n')}
For EACH, in that order:
1. ${HEAD_BRANCH_CHECK} must print \`${BASE_BRANCH}\`, and \`git -C ${TILDE}/<repoPath> status --short\` must print
   nothing. Otherwise ok:false naming the repo, and start nothing in it.
2. \`git -C ${TILDE}/<repoPath> fetch origin\`
3. \`git -C ${TILDE}/<repoPath> rev-parse --verify --quiet <ref>\` must print a SHA. Otherwise ok:false naming the ref.
4. \`git -C ${TILDE}/<repoPath> merge --no-ff --no-commit <ref>\`
   - It exits 1 and names conflicts → expected. The merge is in progress; carry on.
   - It says "Already up to date" → the ref is already in the branch and no merge started. Set alreadyMerged:true.
   - Anything else (it refuses to start, unrelated histories) → ok:false quoting what it said.
   Never add --squash, never add --ff-only, and never let it commit.
5. Unless alreadyMerged: ${MERGE_HEAD_CHECK} must print a SHA; put it in mergeHead.
6. ${UNRESOLVED_CHECK} into conflicted[]. [] is a clean merge.
Never resolve a conflict, never \`git add\`, never commit, never \`merge --abort\`, \`--continue\` or \`reset\`. If a merge
went wrong, report it: the loop's preserve step saves the attempt and aborts the merge.
Return the structured output only.`,
    light({ label: `${id} merge start`, phase: 'Implement', schema: MERGE_START_SCHEMA })
  )

const mergeNoteOf = (started) =>
  started.length === 0
    ? ''
    : `
A MERGE IS IN PROGRESS, by design. The loop started it; the land stage commits it as a two-parent merge commit:
${started
  .map(
    (entry) =>
      `- ${entry.repo} (\`${TILDE}/${REPO_PATH[entry.repo]}\`): \`${entry.ref}\` into \`${BASE_BRANCH}\`, ${entry.conflicted.length} conflicted path(s) when it started`
  )
  .join('\n')}
\`git -C <repoPath> diff --staged\` shows the merge result against the PRE-MERGE HEAD, so it carries every change the
merged ref brings as well as each resolution. \`git -C <repoPath> diff --staged <ref> -- <path>\` shows what the result
keeps over the merged ref. \`git -C <repoPath> diff --name-only --diff-filter=U\` lists the paths still unresolved.
The changes the merged ref brings were reviewed where they were written. What this increment owns is each RESOLUTION:
how a conflicted or clean-but-wrong file combines the two sides, judged against the plan and any resolutions file the
row's notes name. Never commit the merge, never \`git merge --abort\` or \`--continue\`, never \`reset\`.`

const implementMergeTask = (started, skipped) => {
  const skippedLine = skipped.length
    ? `\nALREADY MERGED, so no merge started: ${skipped.map((entry) => `${entry.repo} (${entry.ref})`).join(', ')}. Say so in notes.`
    : ''
  if (started.length === 0) return skippedLine
  return `${mergeNoteOf(started)}
THE MERGE IS YOURS TO RESOLVE. Resolve every conflicted path, and every file that merged cleanly but is wrong, exactly as
the plan says, then \`git -C <repoPath> add\` each one. Before you report, ${UNRESOLVED_CHECK} must print nothing in
every merging repo. List every path you resolved or edited in changedFiles.${skippedLine}`
}

const WORKSPACE_ONLY_TASK = `
THIS ROW CHANGES NO BACKLOG REPO. Its output is in the workspace repo, \`${TILDE}\`, where the plan puts it. Leave every
edit there in the working tree: never \`git add\`, commit or stash anything in the workspace. The done stage commits it.
Report each file as \`${WORKSPACE_KEY}:<path relative to the workspace root>\`.`

const WORKSPACE_REVIEW_LINE = `
This row changes no backlog repo: the whole change is in the workspace repo, left unstaged. See it with
\`git -C ${TILDE} diff HEAD -- <path>\` for each changed file, and Read any new, untracked file in full.`

const NO_GATE_STEP = "   None: this row's gatePhases is [], so the gate runs nothing for it. Report green:true with no rungs."

const prBaselineStep = (id, repoKeys) => {
  const named = (repoKeys ?? REPO_KEYS).map((key) => `${key} (${REPOS[key].github})`).join(', ')
  return `3. THE BASELINE IS EACH REPO'S OPEN PULL REQUEST, not a local gate. Run NO gate and no repo's own test, lint or
   build script: before this row edits anything, the branch holds only what is already on the pull request, and that
   pull request has already run every check against it — on CI's own machines, unloaded. Repeating them here proves
   the same thing more slowly, and a suite racing the workspace stack for this machine's memory fails in ways CI
   does not.
   For each of ${named}: find the open pull request on \`${BASE_BRANCH}\`
   (\`gh pr list --repo <github> --head ${BASE_BRANCH} --state open --json number\`). A repo whose pull request cannot
   be found is ok:false — this lifecycle never raises one.
   Then, for EACH pull request:
   ${prChecksWaitStep(id)}
   ${STALE_ROLLUP_STEP}
   \`SUMMARY: pending\` → wait again from the top of that step, at most ${CI_WATCH_WINDOWS} times per pull request in
   all. Still pending after that → ok:false naming the repo: an absence of evidence is not a green baseline.
   NO CHECKS at all, after the retry loop → ok:false naming the repo, for the same reason.
   ${WHOSE_FAILURE_RULE}
   Put EVERY check in rungs[], one each, with \`repo\` the repo key, \`name\` the check's name, \`phase\` "ci",
   \`ok\` true only when its bucket is pass, \`log\` its link and \`reason\` its bucket.
   green:true when every check of every repo passed, AND when the only ones that did not are in notOurs[] — a check
   the base branch fails the same way is not this branch's to answer for, and an earlier row of this very run may
   already have left it red for exactly that reason. Say which in your summary either way.`
}

const baselineReportStep = () =>
  BASELINE_FROM_PULL_REQUESTS
    ? `4. REPORT what \`gh\` printed, not your reading of it. green:true only if every check of every repo passed.
   ok:true only if steps 1 and 2 passed. Put each failed check's name, repo and link in your summary.`
    : `4. REPORT what tim printed, not your reading of it. rungs[]: every rung from every phase, each with the \`repo\`,
   \`name\`, \`phase\`, \`ok\`, \`log\` and \`reason\` tim gave it. green:true only if every phase that had rungs came back
   green. ok:true only if steps 1 and 2 passed. Put each red rung's reason in your summary, word for word.`

// The gate a stage runs itself, whatever `--e2e` is. The restore stage uses this
// directly: it has just put unpushed work back, so no pull request has seen it
// and only a local run says whether it stands.
const localGateStep = (phases, logs, repoKeys) => {
  if (phases.length === 0) return `3. THE GATE, for the phases this row owes.\n${NO_GATE_STEP}`
  if (owesWholeGate(phases)) {
    return `3. THE GATE, for the phases this row owes — every one, so it is ONE command, which runs unit, FIT and E2E
   side by side. Run it, and nothing else:
${gateCommandList([WHOLE_GATE], logs, repoKeys)}
   Its \`result.rungs[]\` holds every rung of every phase.`
  }
  return `3. THE GATE, for the phases this row owes. Run these, in this order, one Bash call each, and nothing else:
${gateCommandList(phases, logs, repoKeys)}
   Stop after the first one that comes back red: nothing is built on a red baseline, so a later phase proves nothing.`
}

const baselineGateStep = (phases, logs, { id, repoKeys, gateRepoKeys } = {}) =>
  BASELINE_FROM_PULL_REQUESTS
    ? prBaselineStep(id, repoKeys)
    : localGateStep(phases, logs, gateRepoKeys)

const ciE2eEvidenceStep = (repoKeys) => {
  if (E2E_IS_LOCAL) return ''
  const named = (repoKeys ?? REPO_KEYS).map((key) => `${key} (${REPOS[key].github})`).join(', ')
  return `3b. THE E2E EVIDENCE IS THIS BRANCH'S LAST COMPLETED PULL REQUEST CHECK RUN, not a local gate. This run holds no
   stack lease, so never run the gate's E2E phase, never start or stop the workspace stack, and never drive \`docker\`
   yourself. For each of ${named}, find the open pull request on \`${BASE_BRANCH}\`
   (\`gh pr list --repo <github> --head ${BASE_BRANCH} --state open --json number\`), then read its checks once:
   \`gh pr checks <number> --repo <github> --json name,state,workflow\`
   Report each repo's end-to-end job and the state it is in, word for word, in your summary. A pull request that has
   completed no end-to-end run yet is not red: say it is awaited. Add no rung for any of this — rungs[] is the gate's.`
}

const NARROW_AT_LADDER = { narrowStack: true }

const awakeCommand = (id, { release = false } = {}) =>
  `tim build awake ${gateLogs(id, 'ladder')}/awake.json${release ? ' --release' : ''} --workspace ${TILDE} --json`

const ladderAwakeStep = (id) => `0. KEEP THE MACHINE AWAKE. First of all, one Bash call: \`${awakeCommand(id)}\`
   On a Mac it stops the machine sleeping until you release it, as the LAST step below says: a Mac that sleeps
   mid-ladder freezes the stack and every check running against it, and turns the ladder red. It does nothing on
   another platform. It is not a check: whatever it prints, carry on.`

const ladderGateStep = (phases, logs, base, repoKeys) => {
  if (phases.length === 0) return `1. THE GATE.\n${NO_GATE_STEP}`
  if (owesWholeGate(phases)) {
    return `1. THE GATE. ONE command — the same one the baseline ran, into its own folder — which runs unit, FIT and E2E
   side by side:
${gateCommandList([WHOLE_GATE], logs, repoKeys, base, NARROW_AT_LADDER)}
   Its \`result.rungs[]\` holds every rung of every phase, red or green: you have the whole picture before you repair
   anything.`
  }
  return `1. THE GATE. These, in this order, one Bash call each — the same commands the baseline ran, into their own folder:
${gateCommandList(phases, logs, repoKeys, base, NARROW_AT_LADDER)}
   Run every one, even after a red one, so you have the whole picture before you repair anything.`
}

const MAIN_SYNC_SCHEMA = {
  type: 'object',
  required: ['ok', 'repos', 'summary'],
  properties: {
    ok: { type: 'boolean', description: 'Every repo is on the branch, clean, and now holds origin/main' },
    repos: {
      type: 'array',
      items: {
        type: 'object',
        required: ['repo', 'outcome'],
        properties: {
          repo: { type: 'string', description: 'The repo key, or "workspace"' },
          outcome: { type: 'string', enum: ['already-in', 'merged-clean', 'merged-after-conflicts', 'failed'], description: 'What the sync did' },
          commit: { type: 'string', description: 'The merge commit it made. Left out when already-in' },
          conflicted: { type: 'array', items: { type: 'string' }, description: 'Every path git left unmerged, before you resolved it' },
          resolutions: {
            type: 'array',
            items: {
              type: 'object',
              required: ['path', 'took', 'why'],
              properties: {
                path: { type: 'string' },
                took: { type: 'string', enum: ['main', 'branch', 'both'], description: 'Whose content the resolved file carries' },
                why: { type: 'string', description: 'One sentence a reviewer can check, naming what each side said' }
              },
              additionalProperties: false
            }
          },
          proof: { type: 'string', description: 'The command that proved the resolved tree, and what it printed. Left out when nothing conflicted' },
          reason: { type: 'string', description: 'Why it failed. Only when outcome is failed' }
        },
        additionalProperties: false
      }
    },
    loopScriptChanged: { type: 'boolean', description: 'Whether the merge changed the build loop\'s own script in the workspace repo' },
    workspacePushed: { type: 'boolean', description: 'The workspace branch on GitHub holds the workspace HEAD here, after the sync' },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const mainSyncPrompt = (id, repos) => `You are the MAIN SYNC for increment ${id}. Bring \`origin/main\` into \`${BASE_BRANCH}\` in every repo below,
BEFORE the baseline reads them, so this increment builds on what main says today. Drift found here costs a merge;
the same drift found at the pull request costs the whole increment.
${guardrails()}
THE REPOS:
${repos.map(({ label, tilde }) => `- ${label} (\`${tilde}\`)`).join('\n')}
For EACH, in that order, one Bash call per command:
1. ${HEAD_BRANCH_CHECK} must print \`${BASE_BRANCH}\`, and \`git -C <repo> status --short\` must print nothing.
   Otherwise outcome:failed for that repo, naming what it printed, and touch nothing in it.
   The workspace repo, \`${TILDE}\`, always carries untracked files that are no repo's work, this run's logs under
   workareas/ above all, and a merge refuses by itself when one is in its way. So for it alone the check is
   \`git -C ${TILDE} status --short --untracked-files=no\`, which must print nothing.${IS_BRANCH ? ` Then
   \`${WORKSPACE_CHANGES_COMMAND}\`, whose \`result.paths\` must be empty: an untracked file under tim, docs,
   \`.claude/\`, \`config/\` or \`tools/\` would otherwise be committed with this row's own workspace changes. When it
   lists any, outcome:failed naming them, and touch nothing.` : ''}
2. \`git -C <repo> fetch origin main\`
3. \`git -C <repo> merge-base --is-ancestor origin/main HEAD\` — exit 0 means main is already in: outcome:already-in,
   and go to the next repo without merging.
4. \`git -C <repo> merge --no-ff origin/main\`
   - It exits 0 → outcome:merged-clean. Record the commit from \`git -C <repo> rev-parse HEAD\`.
   - It exits 1 naming conflicts → resolve them yourself, below. Never \`--abort\` a conflict you can read.
   - It refuses to start (unrelated histories, a lock) → outcome:failed quoting what it said.
RESOLVING A CONFLICT. Read BOTH sides before you write anything: \`git -C <repo> diff\` shows the conflict, and
\`git -C <repo> log --oneline HEAD..origin/main -- <path>\` says what main changed it for. Then:
${conflictRules({ newer: 'main', older: 'this branch' })}
Record each one in resolutions[], with \`why\` naming what each side said. A reviewer reads that line instead of the diff.
PROVING IT. A repo you resolved a conflict in must be proved before you commit: run its checks
(\`npm --prefix <repo> test\`, or the repo's own, redirected to ${WORKAREA_TILDE}/logs/${id}-sync-<repo>.log) and put
the command and its last line in \`proof\`. Red → outcome:failed, naming the red test. Never weaken or skip a test.
COMMITTING. \`git -C <repo> add -A\` then \`git -C <repo> commit --no-edit\`, which keeps git's merge message and both
parents. Record the commit. Never \`--force\`, never rebase. Never push a repo other than the workspace: the land
stage pushes those.
PUSHING THE WORKSPACE, after every repo above, whatever the workspace's outcome except failed. Already-in counts too:
an earlier sync may have merged it here and never pushed it.
${workspaceOnGitHubStep()}
   GitHub holding the workspace HEAD afterwards → workspacePushed:true. Anything else → workspacePushed:false, saying why.
LAST, in the workspace repo only: \`git -C ${TILDE} diff --name-only HEAD@{1}..HEAD -- .claude/skills/requirements-pipeline/workflow/\`
Anything printed → loopScriptChanged:true. The loop running now was read before that merge, so it is the old one.
ok:true only when every repo is already-in, merged-clean or merged-after-conflicts, and workspacePushed is true.
Return the structured output only.`

const syncRepos = (rowRepos) => [
  ...branchRepoKeys(rowRepos).map((key) => ({ label: key, tilde: repoTilde(key) })),
  ...(REPO_KEYS.some(isWorkspaceRepo)
    ? []
    : [{ label: 'workspace', tilde: TILDE }])
]

const syncWithMain = (id, repos) =>
  agent(
    mainSyncPrompt(id, repos),
    code({
      label: `${id} main sync`,
      phase: 'Baseline',
      schema: MAIN_SYNC_SCHEMA
    })
  )

const resolutionsOf = (sync) =>
  (sync.repos ?? []).flatMap((entry) =>
    (entry.resolutions ?? []).map((resolution) => ({
      repo: entry.repo,
      ...resolution
    }))
  )

const logMainSync = (id, sync) => {
  const moved = (sync.repos ?? []).filter(
    (entry) => entry.outcome !== 'already-in'
  )
  if (moved.length === 0) {
    log(`${id}: main sync — every repo already holds origin/main`)
    return
  }
  log(
    `${id}: main sync brought origin/main into ${moved.map((entry) => `${entry.repo} (${entry.outcome})`).join(', ')}`
  )
  for (const resolution of resolutionsOf(sync)) {
    log(
      `${id}: main sync resolved ${resolution.repo}:${resolution.path} — took ${resolution.took}: ${resolution.why}`
    )
  }
  if (sync.loopScriptChanged === true) {
    log(
      `${id}: main sync changed the build loop's own script. This run is the one read before that merge, so a relaunch may need different args — read ALWAYS_REQUIRED before the next launch`
    )
  }
}

const baselineOthersRule = (branchedKeys) => {
  const others = REPO_KEYS.filter((key) => !branchedKeys.includes(key))
  if (others.length === 0) return ''
  return `
   No row still to build works in ${others.join(', ')}. Their branch is not checked here: the launch checked each is on
   \`${BASE_BRANCH}\`, or on main with no open pull request for it.`
}

const branchBaselinePrompt = (id, phases, branchedKeys) => `You are the BASELINE GUARD for increment ${id}. Establish that the tree is clean, on the right branch and
green BEFORE any edit, so a failure later in this increment is unambiguously ours. You run fixed commands and
report what they printed. You choose no test, script or suite: \`tim build gate\` does that.
${guardrails()}
${REPO_RULE}
${GATE_RULE}
TASK:
1. THE BRANCH. Every repo a row still to build works in, ${repoPathList(branchedKeys)}, must be on
   \`${BASE_BRANCH}\`: ${HEAD_BRANCH_CHECK}. Anything else, ${protectedBranchNames} above all, is ok:false naming the
   repo. Do not switch branches.${baselineOthersRule(branchedKeys)}
2. CLEAN TREES. For every configured repo, ${repoPathList(REPO_KEYS)}, \`git -C ${TILDE}/<repoPath> status --short\`
   must print nothing and ${MERGE_HEAD_CHECK} must print nothing. If any is dirty or mid-merge, stop and report ok:false.
   ${SPEC_RULE} It too must be clean before the increment starts: the land stage commits everything under it as
   this increment's, so anything already there would go in with it. If it is dirty, report ok:false naming the files.
${baselineGateStep(phases, gateLogs(id, 'baseline'), { id, repoKeys: branchedKeys, gateRepoKeys: branchGateRepoKeys(branchedKeys) })}
${ciE2eEvidenceStep(branchedKeys)}
${baselineReportStep()}
Return the structured output only.`

const PUSH_BLOCKED_KINDS = ['quality-gate', 'non-fast-forward', 'other']

const PUSH_BLOCKED_PROPERTY = {
  type: 'string',
  enum: PUSH_BLOCKED_KINDS,
  description:
    'Why the push did not go, when pushed is false. quality-gate: it was refused before git ran, by the workspace pre-push quality gate. non-fast-forward: git rejected it because the branch has moved. other: anything else. Leave it out when pushed is true'
}

const BLOCKED_REPOS_PROPERTY = {
  type: 'array',
  items: { type: 'string' },
  description: 'The repoKey of every repo whose push did not go. Leave it out when pushed is true'
}

const BRANCH_LAND_SCHEMA = {
  type: 'object',
  required: ['landed', 'pushed', 'summary'],
  properties: {
    landed: { type: 'boolean', description: 'Every repo with changes is committed, or no backlog repo had any' },
    pushed: { type: 'boolean', description: 'Every commit you made is pushed to the branch. true when you made none' },
    commit: { type: 'string', description: 'The SHA of each commit you made, space separated in the order of the configured repos' },
    pushBlocked: PUSH_BLOCKED_PROPERTY,
    blockedRepos: BLOCKED_REPOS_PROPERTY,
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const PUSH_RETRY_SCHEMA = {
  type: 'object',
  required: ['pushed', 'summary'],
  properties: {
    pushed: { type: 'boolean', description: 'Every repo you were given is pushed to the branch' },
    pushBlocked: PUSH_BLOCKED_PROPERTY,
    blockedRepos: BLOCKED_REPOS_PROPERTY,
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const pushBlockedStep = () => `SAY WHY A PUSH DID NOT GO. This workspace runs a quality gate before any \`git push\`: when the gate fails the push
   is refused before git runs at all, and the refusal names the gate and the project's SonarCloud dashboard. That is
   pushBlocked \`quality-gate\`. A push git itself rejected because the branch has moved is \`non-fast-forward\`.
   Anything else is \`other\`. Name every repo whose push did not go in blockedRepos, by its repoKey. Never fix a
   quality-gate refusal yourself and never push again after one: a later stage owns both.`

const stageTheWholeChangeStep = (step, producer) => `${step}. Every path in a repo's \`changed\` list is ${producer}'s, staged or not: an earlier stage's edit can be
   left unstaged, and a commit holds only what is staged. In each repo you commit in, other than the workspace repo,
   stage every path in its \`changed\` list by explicit path, \`git -C ${TILDE}/<repoPath> add -- <path>\`: modified and
   deleted files as well as untracked (\`??\`) ones. Stage NOTHING under logs/, no coverage output, no test-results/ and
   no .playwright artefacts. Then \`git -C ${TILDE}/<repoPath> diff --name-only\` must print nothing: a path it prints
   is a tracked change your commit would leave behind, so stage it, or report landed:false naming it.`

const branchLandPrompt = (id, behaviourChanges, started) => `Increment ${id} is implemented, reviewed, judged and verified green on \`${BASE_BRANCH}\`. COMMIT IT AND PUSH IT.
${guardrails()}
${REPO_RULE}
${PUSH_RULE}
${SET_ROW_RULE}${mergeNoteOf(started)}
TASK:
1. ${changedReposRule(id, 'land', BASE_BRANCH)} Also act on every repo whose \`merging\` is true, even where \`dirty\` is
   false. The increment's title, for the commit subject:
   \`jq -r '.increments[] | select(.id=="${id}") | .title' ${BACKLOG_TILDE}\`.
2. Every repo you are about to commit in must have \`onBranch\` true in that file. Where it is false, stop:
   landed:false naming the repo and its \`branch\`, and change nothing in it.
3. In a repo whose \`merging\` is true, \`unresolved\` must be empty. Otherwise landed:false naming the paths: a merge is
   never committed with a path unresolved.
${stageTheWholeChangeStep(4, 'the increment')}
5. Commit, one commit per repo, each with the same message: \`<type>(${SCOPE}): <increment title>\`, where the type is
   \`feat\` or \`fix\` when the behaviour changes below are not empty, otherwise the type the increment's \`kind\`
   implies; and a body saying what changed and naming the increment id (this run has no ticket). No trailer.
   Behaviour changes, from the plan: ${behaviourChanges?.length ? behaviourChanges.map((change) => `\n   - ${change}`).join('') : 'none'}
   In a repo MID-MERGE that same \`git commit\` concludes the merge, and git records the merged ref as the second parent.
   Never \`--squash\`, never \`merge --continue\`, never a commit that drops the second parent. Confirm it with
   \`git -C ${TILDE}/<repoPath> rev-list --parents -n 1 HEAD\`: it must print three SHAs, the merge and its two parents.
5a. ${SPEC_RULE} If it has changes, they are part of this increment: commit them in the workspace with the same
   subject and trailer, and nothing else from the workspace. Two commands, the pathspec on both:
   \`git -C ${TILDE} add -- openspec/\` then \`git -C ${TILDE} commit -m "<message>" -- openspec/\`.
   Do NOT push the workspace here: the pull request stage pushes it before CI is watched. Name the spec commit in
   your summary, separately from the repo commits.
   Anything else changed in the workspace, under workareas/ above all, is the done stage's to commit, once the backlog
   records the row: leave it exactly as it is.
6. Record the commit BEFORE you push: \`${setRow(id, '--commit "<sha, or several in the order of the configured repos, space separated>"')}\`.
   Leave the status alone.
7. Push every repo you committed in, by HOW TO PUSH above:
   \`git -C ${TILDE}/<repoPath> push origin refs/heads/${BASE_BRANCH}:refs/heads/${BASE_BRANCH}\`. A rejected push is
   pushed:false, saying which repo and what git said. Never \`--force\`.
   Push a repo on \`${BASE_BRANCH}\` whose branch is AHEAD OF ORIGIN too, even one you committed nothing in: an earlier
   attempt's commit that the quality gate refused is here and not on the branch. \`git -C ${TILDE}/<repoPath> status -sb\`
   names it as ahead. Leave a clean repo on any other branch alone: no row still to build works there.
7a. ${pushBlockedStep()}${testsImageFirstRule(id, BASE_BRANCH)}
8. When no backlog repo had changes, none was mid-merge and none on \`${BASE_BRANCH}\` is ahead of origin, commit nothing and push nothing:
   landed:true, pushed:true, no commit, and say so in your summary.
Report landed, pushed, the commit SHA or SHAs, and a summary.
Return the structured output only.`

const BRANCH_PR_SCHEMA = {
  type: 'object',
  required: ['ok', 'prs', 'missing', 'summary'],
  properties: {
    ok: { type: 'boolean' },
    prs: {
      type: 'array',
      items: {
        type: 'object',
        required: ['repo', 'url'],
        properties: { repo: { type: 'string' }, url: { type: 'string' }, number: { type: 'number' } },
        additionalProperties: false
      }
    },
    missing: {
      type: 'array',
      items: { type: 'string' },
      description: 'Every repo with no open pull request for the branch'
    },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const findPrsPrompt = (id, rowRepos) => `You are the PULL REQUEST STAGE for increment ${id} on \`${BASE_BRANCH}\`. You FIND the open pull request for the
branch in each repo; you never create, edit, retitle, un-draft, close, approve or merge one. Their titles, bodies and
draft state are a human's.
${guardrails()}
${PUSH_RULE}
REPOS: ${repoPathList(rowRepos)}. GitHub repos: ${rowRepos.map((key) => `${key}=${GH_REPO[key]}`).join(', ')}.
For EACH repo:
1. ${HEAD_BRANCH_CHECK} must print \`${BASE_BRANCH}\`. Otherwise ok:false naming the repo.
2. \`git -C ${TILDE}/<repoPath> fetch origin\`, then \`git -C ${TILDE}/<repoPath> rev-list --count origin/${BASE_BRANCH}..HEAD\`.
   Anything above 0 is a commit a stopped run never pushed: push it by HOW TO PUSH above. A rejected push is ok:false.
3. \`gh pr list --repo <ghRepo> --head ${BASE_BRANCH} --state open --json number,url,isDraft,title\`
   - exactly one → that is the repo's PR. Persist it at once: \`${setRow(id, `--pr '{"repo":"<repo>","url":"<url>","number":<n>}'`)}\`.
   - none → put the repo in missing[] and ok:false. Do NOT create one.
   - more than one → ok:false naming them all.
THEN, before CI is watched: ${workspaceOnGitHubStep()}
   A workspace that is not on \`${BASE_BRANCH}\`, a rejected push or commits only on GitHub → ok:false, saying which.
Report prs[] in the same order. ok:true only when every repo has exactly one open PR and GitHub holds the workspace HEAD.
Return the structured output only.`

const BRANCH_CI_SCHEMA = {
  ...CI_SCHEMA,
  properties: {
    ...CI_SCHEMA.properties,
    stopReason: {
      type: 'string',
      enum: ['none', 'pr-red', 'pr-conflict', 'mergeability-unknown', 'no-checks'],
      description: 'WHICH stop condition fired, as a fixed value the caller branches on. "none" when every PR is green'
    }
  }
}

const branchWatchPrompt = (id, prList) => `You are the CI WATCHER for increment ${id} on \`${BASE_BRANCH}\`. WAIT for the checks on every PR below to
resolve, and report what they did. You change no code, you merge nothing, and you edit no PR.
${guardrails()}
THE PULL REQUESTS:
${prList}

${PR_CONFLICT_STEP} A PR whose \`mergeable\` stays UNKNOWN after 10 reads: state "unresolved", a line in
failures[], stopReason "mergeability-unknown", and do not watch its checks.

Then, for EACH pr, in the order listed:
1. ${prChecksWaitStep(id)}
   \`SUMMARY: green\` → green. \`SUMMARY: red\` → RED: one line per failing check in failures[], naming the check and
   what it said. \`SUMMARY: pending\` → not resolved yet: wait again from a, at most ${CI_WATCH_WINDOWS} times per PR in
   all, then state "unresolved", which counts as RED. NO CHECKS at all: state "unresolved", blocked "no checks on
   <repo>", stopReason "no-checks". An absence of evidence is not green. \`SUMMARY: stale\` → by step 2 below.
2. ${STALE_ROLLUP_STEP}
3. For a RED check, name the failing job precisely enough for a fixer to act. Get the detail with
   \`gh run view <run-id> --repo <ghRepo> --log-failed\`, redirected to a log you read once. Where the failing
   job is Playwright, say so: its real evidence is \`test-results/*/error-context.md\`, not the run output.
   NAME THE FAILING SPEC FILES, one per failing spec, as the repo-relative paths Playwright printed in its own
   failure list (\`tests/<domain>/e2e/features/<name>.spec.ts\`), in failures[]. The fixer runs exactly those files
   and nothing else, so a job name alone leaves it to guess, and a guess is a folder of specs and twenty minutes.
   Where a job failed before any spec ran — an install, a build, a lint — say that instead of naming a spec.
4. ${WHOSE_FAILURE_RULE}

\`blocked\` is ONLY for something a code fix in this row cannot address: a conflict with the base, no checks, \`gh\`
refused, the PR is gone. Setting it stops the run outright. A failing test is NOT blocked: it is a red check, and a
fixer gets it. A failure on main too is NOT blocked either: it goes in notOurs[], and the loop carries the theme on. green:true ONLY if EVERY pr resolved green. stopReason "pr-red" for an ordinary red.
Return the structured output only.`

const branchCiFixPrompt = (id, attempt, prList, seen, plan) => `You are the CI FIXER for increment ${id}, attempt ${attempt} of ${CI_FIX_ATTEMPTS}.
CI is red on \`${BASE_BRANCH}\`. Fix the CODE, commit onto \`${BASE_BRANCH}\` and push. You do not merge, and you
never create, edit or un-draft a pull request.
${guardrails()}
${HOUSE_RULES_TO_WRITE}
${ciFixStandards(plan)}
${PUSH_RULE}${testsImageFirstRule(id, BASE_BRANCH)}
${readIncrement(id)}
THE PULL REQUESTS:
${prList}
WHAT THE WATCHER SAW:
${seen}

TASK:
0. FIRST, before you read a failure: ${workspaceOnGitHubStep()}
   When you pushed it, every red check ran on the old stack: re-run the failed jobs
   (\`gh run rerun <run-id> --repo <ghRepo> --failed\`), change no code, and report ok:true saying you pushed the
   workspace. Commits only on GitHub → ok:false saying so.
1. READ THE ACTUAL FAILURE, not a summary of it. \`gh pr checks <url> --repo <ghRepo>\` names the failing run;
   \`gh run view <run-id> --repo <ghRepo> --log-failed > ${WORKAREA_TILDE}/logs/${id}-ci-fail-${attempt}.log 2>&1\`
   gives you the log. Read that file ONCE.
   **For a Playwright failure the evidence is \`test-results/*/error-context.md\` in the repo, NOT the tail of the
   run log.** Go and read those files.
${SONAR_GATE_RULE}
2. ${CI_FIXER_STALE_RULE}
3. ${CI_FIXER_MAIN_RED_RULE}
4. KNOW WHAT A RE-RUN CAN AND CANNOT DO. Re-running a workflow does not refresh a check that another job posted: only a
   push that republishes it does. A \`workflow_run\` job runs the copy of its workflow on the default branch (main),
   never the branch's, so a fix to that workflow file on \`${BASE_BRANCH}\` changes nothing until it reaches main.
5. Fix the code. Never weaken, skip or delete a test to get green. Never disable a check. If the failure is a
   known-flaky journey spec with a transient 500 in beforeEach, say so explicitly and re-run rather than editing.
6. Prove it locally by running THE FAILING SPEC FILES THEMSELVES, named after \`--\`, never a folder, a bare
   script or a \`--grep\` over a tag, to a log under ${WORKAREA_TILDE}/logs/, read once. CI has already run
   everything else; re-running it here proves nothing it has not and costs tens of minutes.
7. Commit on \`${BASE_BRANCH}\` with a conventional message naming increment ${id}, then push by HOW TO PUSH above.
   ${HEAD_BRANCH_CHECK} must print \`${BASE_BRANCH}\` first. Never check out another branch, never create one.
8. A fix that belongs in a repo with no PR in the list above is outside what this run may do: report ok:false naming
   the repo. Never open a pull request.
9. If you cannot work out what is failing, or the fix would need work outside this increment's scope, report
   ok:false saying exactly that. An honest refusal is worth more than a speculative push.
Return the structured output only.`

const blockedReposLine = (repos) =>
  repos.length > 0
    ? repos.map((key) => `- ${key}, at ${repoTildeOfKey(key) ?? `<the path of repo ${key}>`}`).join('\n')
    : '- the land stage named none: find them yourself, as every repo whose branch `git status -sb` reports ahead of origin'

const gateFixPrompt = (id, attempt, repos, refusal, plan) => `You are the QUALITY GATE FIXER for increment ${id}, attempt ${attempt} of ${CI_FIX_ATTEMPTS}.
The increment is committed on \`${BASE_BRANCH}\` and the workspace's pre-push quality gate refused the push, so the
commit is here and nothing is on the branch. Fix what the gate named and commit it. You do not push — a later stage
owns that — you merge nothing, and you never create, edit or un-draft a pull request.
${guardrails()}
${HOUSE_RULES_TO_WRITE}
${ciFixStandards(plan)}
${readIncrement(id)}
THE REPOS WHOSE PUSH WAS REFUSED:
${blockedReposLine(repos)}
WHAT THE GATE SAID:
${refusal}

TASK:
1. READ THE GATE'S VERDICT, not its refusal line. The check that blocked the push ran the real scanner, so the
   analysis is on SonarCloud already: \`tim sonar gate <the repo name> --pull-request <n>\` names every failed
   condition with its threshold and what the code measured, and \`tim sonar issues <the repo name> --pull-request <n>\`
   names the issues behind a condition that counts violations. Find the number with
   \`gh pr list --repo <ghRepo> --head ${BASE_BRANCH} --json number\`; where the repo has no pull request yet, read the
   branch's own gate with \`--branch ${BASE_BRANCH}\` instead.
2. A \`new_coverage\` condition below its floor is MISSING TESTS and nothing else. The repo's own coverage output names
   which lines: \`coverage/lcov.info\` for a Node repo, \`target/site/jacoco/jacoco.xml\` for a Java one, both written
   by the suite the gate just ran. Test the behaviour those uncovered lines carry, each test stated as what it proves
   and red without the line it covers. Never add a test only to raise the number.
3. Every other condition is a code defect where the code is: a literal repeated until it should be named, a lambda
   holding two calls that can throw, an assertion that reads a value twice. Fix it there.
4. NEVER buy the gate off. No exclusion added to \`sonar-project.properties\`, a \`pom.xml\` or a quality profile, no
   floor lowered, no rule disabled, no test weakened, skipped or deleted, and no \`@SuppressWarnings\` or
   \`eslint-disable\` added to quiet a rule.
5. Prove it locally with the narrowest suite that covers what you changed, to a log under ${WORKAREA_TILDE}/logs/,
   read once. The gate itself runs again when a later stage pushes: that is its proof, not yours to repeat.
6. Commit on \`${BASE_BRANCH}\`, one commit per repo, with a conventional message naming increment ${id}.
   ${HEAD_BRANCH_CHECK} must print \`${BASE_BRANCH}\` first. Never check out another branch, never create one.
   Report every commit in commits[]. Do NOT push.
7. A condition you cannot clear without weakening a test or buying the gate off is ok:false saying exactly that. So is
   a fix that belongs outside this increment's repos. An honest refusal is worth more than a bought gate.
Return the structured output only.`

const pushRetryPrompt = (id, attempt, repos) => `Increment ${id} is committed on \`${BASE_BRANCH}\` and the quality gate refused its push. The gate fixer has just
committed what the gate named, on attempt ${attempt}. PUSH NOW. You change no file, you commit nothing, you merge
nothing, and you never \`--force\`.
${guardrails()}
${PUSH_RULE}${testsImageFirstRule(id, BASE_BRANCH)}
THE REPOS TO PUSH — each one's branch is ahead of origin, carrying the increment's commit and the fixer's:
${blockedReposLine(repos)}

TASK:
1. For each repo above, ${HEAD_BRANCH_CHECK} must print \`${BASE_BRANCH}\`. Anything else: pushed:false naming the
   repo, and touch nothing in it.
2. Push each one by HOW TO PUSH above. The quality gate runs again as you do: that is what proves the fix.
3. ${pushBlockedStep()}
Report pushed, and a summary saying what each repo did.
Return the structured output only.`

const pushPastTheQualityGate = async ({ id, land, plan }) => {
  let state = land
  let attempt = 0
  while (!state.pushed && state.pushBlocked === 'quality-gate' && attempt < CI_FIX_ATTEMPTS) {
    attempt += 1
    const repos = state.blockedRepos ?? []
    log(`${id}: PUSH REFUSED BY THE QUALITY GATE in ${repos.join(', ') || 'a repo it did not name'} — fix attempt ${attempt} of ${CI_FIX_ATTEMPTS}`)
    const fix = await agent(
      gateFixPrompt(id, attempt, repos, state.summary, plan),
      code({ label: `${id} gate fix ${attempt}`, phase: 'Land', schema: BRANCH_CI_FIX_SCHEMA })
    )
    if (!fix?.ok) {
      const why = fix ? `refused: ${fix.summary}` : 'died'
      log(`${id}: the quality gate fixer ${why}`)
      return { ...state, summary: `${state.summary} The quality gate fixer ${why}` }
    }
    await reviewThenStyleFixCiCommits({
      id,
      attempt,
      fix,
      branch: BASE_BRANCH,
      commitNames: `increment ${id}`,
      what: 'gate fix',
      phase: 'Land',
      pushAfter: false
    })
    const retry = await agent(
      pushRetryPrompt(id, attempt, repos),
      light({ label: `${id} push ${attempt + 1}`, phase: 'Land', schema: PUSH_RETRY_SCHEMA })
    )
    if (!retry) {
      log(`${id}: the push after gate fix ${attempt} died`)
      return { ...state, summary: `${state.summary} The push after gate fix ${attempt} died.` }
    }
    state = {
      ...state,
      pushed: retry.pushed,
      pushBlocked: retry.pushBlocked,
      blockedRepos: retry.blockedRepos ?? repos,
      summary: retry.summary
    }
  }
  if (state.pushed) log(`${id}: the quality gate passed after ${attempt} fix ${attempt === 1 ? 'attempt' : 'attempts'}`)
  return state
}

const recordBlockedAttempt = (id, commit, planReviewed) =>
  agent(
    `Increment ${id} is committed on \`${BASE_BRANCH}\` but its push was refused, so the work is here and nothing is on
the branch. Record how far the attempt got, so a relaunch runs its ladder and pushes rather than planning and
implementing it again. That is your whole job: change no file, commit nothing, push nothing.
${guardrails()}
${SET_ROW_RULE}
Run exactly one command, the attempt as one single-quoted JSON argument, with \`at\` the time
\`date -u +%Y-%m-%dT%H:%M:%SZ\` prints:
\`${setRow(id, `--attempt '{"stage":"ladder","reason":"push-failed","at":"<that time>","planReviewed":${planReviewed === true},"work":{"kind":"wip","branch":"${BASE_BRANCH}","sha":"${commit ?? ''}"}}'`)}\`
The row keeps the commit it already records: recording a commit clears an attempt, so this writes the attempt after it
and never a commit alongside it.
Report ok:true only when tim exited 0 and its JSON reports ok:true.
Return the structured output only.`,
    light({ label: `${id} attempt`, phase: 'Land', schema: incrementSchema })
  )

const BRANCH_DONE_SCHEMA = {
  type: 'object',
  required: ['ok', 'markedDone', 'summary'],
  properties: {
    ok: {
      type: 'boolean',
      description: "The row is marked done AND its record and the workspace's own changes are committed, and pushed when there were any"
    },
    markedDone: { type: 'boolean', description: "tim backlog set exited 0 and its JSON reports ok:true" },
    workspaceCommit: { type: 'string', description: 'The SHA of the workspace commit you made. Left out when you made none' },
    workspaceCodeCommit: {
      type: 'string',
      description: "The SHA of the commit of the workspace's own changes. Left out when tim build workspace-changes listed none"
    },
    workspacePushed: { type: 'boolean', description: 'git push of the workspace exited 0. Left out when nothing needed pushing' },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const rowRecordPaths = (id, workspaceEdits) => [
  `workareas/${WORKAREA_REL}/backlog.json`,
  `workareas/${WORKAREA_REL}/plans/${id}.md`,
  ...workspaceEdits.map(withoutWorkspacePrefix).filter(isRunState)
]

const reportedCodePaths = (workspaceEdits) =>
  workspaceEdits.map(withoutWorkspacePrefix).filter((path) => !isRunState(path))

const markDoneOnBranch = (id, commit, recordPaths, codePaths) =>
  agent(
    `Increment ${id} is built on \`${BASE_BRANCH}\` and pushed. Mark it done in the backlog, then commit the workspace's
own changes and the row's record, and push the workspace when it holds changes of its own. That is your whole job: this
run has no ticket, and nothing is merged.
${guardrails()}
${SET_ROW_RULE}
1. Run exactly one command: \`${setRow(id, commit ? `--status done --commit "${commit}"` : '--status done')}\`
   It leaves \`branch\`, \`commit\` and \`prs\` in place: they are the record of how it got there. markedDone is true only
   when tim exited 0 and its JSON reports ok:true. When it is false, stop here: ok:false, and commit nothing.
2. \`git -C ${TILDE} rev-parse --abbrev-ref HEAD\` must print \`${BASE_BRANCH}\`. Otherwise ok:false naming the branch,
   and commit nothing. In every step below, stage one \`git -C ${TILDE} add -- <path>\` per path, and never \`add -A\`,
   \`add .\` or \`commit -a\`: the workspace carries other people's work. \`git add\` of a deleted path stages its deletion.
3. COMMIT THE WORKSPACE'S OWN CHANGES. Run \`${WORKSPACE_CHANGES_COMMAND}\`. Its \`result.paths\` are the files changed
   in the workspace outside \`workareas/\` and \`openspec/\`, deletions included: every tracked change, and every untracked
   file under tim, docs, \`.claude/\`, \`config/\` or \`tools/\`. The main sync found none at the start of the row, so they
   are the row's. The gate already ran tim's rungs against them. ${codePaths.length > 0 ? `The implementor also reported these, which
   belong in the same commit wherever they are:
${codePaths.map((path) => `   - ${path}`).join('\n')}
   Take \`result.paths\` together with each reported path that \`git -C ${TILDE} status --short -- <path>\` lists.` : 'Take `result.paths`.'}
   Stage every one of them, then
   \`git -C ${TILDE} commit -m "<type>(${SCOPE}): <the increment's title> (${id})" -- <every path you staged>\`,
   with the title from \`jq -r '.increments[] | select(.id=="${id}") | .title' ${BACKLOG_TILDE}\`. Pick the type from
   \`git -C ${TILDE} diff --staged --stat\`: \`feat\` when it adds a tim command, option or skill step, \`fix\` when it
   corrects one, \`docs\` when every path is documentation, \`chore\` otherwise. Report its SHA as workspaceCodeCommit.
   When there is nothing to take, commit nothing here. When the command fails, ok:false with its error, and commit
   nothing.
4. COMMIT THE ROW'S RECORD, so the next row's main sync finds the workspace clean. These paths, relative to the
   workspace root, and no others:
${recordPaths.map((path) => `   - ${path}`).join('\n')}
   \`git -C ${TILDE} status --short -- ${recordPaths.join(' ')}\` lists the ones with changes. Stage each of them, then
   \`git -C ${TILDE} commit -m "chore(${SCOPE}): record ${id} as built, with its plan" -- <every path you staged>\`.
   The pathspec keeps out anything somebody else had staged. Report the commit's SHA as workspaceCommit. When the status
   lists nothing, commit nothing here.
5. PUSH, only when step 3 made a commit: \`git -C ${TILDE} push origin ${BASE_BRANCH}\`, so the workspace's pull request
   carries the code the row's other repos now depend on. The push carries step 4's record commit with it. Report
   workspacePushed. When step 3 made no commit, push nothing: the record stays local, as every row's does.
Report ok:true only when the row is marked done, every path from steps 3 and 4 with changes is committed, and the push
step 5 called for exited 0.
Return the structured output only.`,
    light({ label: `${id} done`, phase: 'Done', schema: BRANCH_DONE_SCHEMA })
  )

const noteNotOursOnPrs = (id, prs, lines) =>
  agent(
    `Increment ${id} is built and pushed to \`${BASE_BRANCH}\`, and its pull requests are red — but every red thing
left fails the same way on the base branch itself, so this increment did not cause any of it. Leave a note on each
pull request saying so, for whoever merges the theme. That is your whole job.
${guardrails()}
You NEVER merge, re-run, retitle, un-draft or close a pull request, and you change no code and no test. One comment
per pull request, and nothing else.
WHAT IS RED ON THE BASE BRANCH TOO:
${lines.map((line) => `- ${line}`).join('\n')}
THE PULL REQUESTS: ${prs.map(({ repo, url }) => `${repo} ${url}`).join(', ')}
For EACH pull request, post this comment with
\`gh pr comment <url> --body "<the text>"\`, written out in full with the lines above included:
  "Increment ${id} is pushed. These checks are red here and red the same way on the base branch, so they are not
  this increment's doing: <the lines above>. Nothing on this branch can clear them — the fix belongs on the base
  branch. Whoever merges this theme decides whether to wait for that fix or merge past it."
Report ok:true only when every pull request got its comment. A comment that failed to post goes in your summary with
the repo and what \`gh\` said.
Return the structured output only.`,
    light({ label: `${id} not-ours note`, phase: 'CI', schema: incrementSchema })
  )

const SIGNED_OFF_PHASE = 'Signed off'

const SIGNED_OFF_CHECK_PROPERTIES = {
  exitCode: { type: 'number', description: 'The exit code tim spec diff finished with. Left out when tim did not run' },
  changes: { type: 'integer', description: 'How many entries `result.signedOff` holds: 0 when tim exited 0' },
  summary: {
    type: 'string',
    description: 'Each change as `<change> <scenario id> <capability>`, or the error word for word when ok is false'
  }
}

const SIGNED_OFF_GATE_SCHEMA = {
  type: 'object',
  required: ['ok', 'held', 'changes', 'summary'],
  properties: {
    ok: {
      type: 'boolean',
      description: 'Every read worked and, for a row not held, tim exited 0, or exited 3 with `ok` true in its JSON envelope'
    },
    held: { type: 'boolean', description: 'The row records a signed-off hold on at least one of its pull requests' },
    prs: {
      type: 'array',
      description: 'held only: each pull request as GitHub reports it now',
      items: {
        type: 'object',
        required: ['url', 'state', 'isDraft'],
        properties: { url: { type: 'string' }, state: { type: 'string' }, isDraft: { type: 'boolean' } },
        additionalProperties: false
      }
    },
    ...SIGNED_OFF_CHECK_PROPERTIES
  },
  additionalProperties: false
}

const SIGNED_OFF_CHECK_SCHEMA = {
  type: 'object',
  required: ['ok', 'changes', 'summary'],
  properties: {
    ok: { type: 'boolean', description: 'tim exited 0, or exited 3 with `ok` true in its JSON envelope' },
    ...SIGNED_OFF_CHECK_PROPERTIES
  },
  additionalProperties: false
}

const SIGNED_OFF_TICKET_SCHEMA = {
  type: 'object',
  required: ['ok', 'summary'],
  properties: {
    ok: { type: 'boolean' },
    key: { type: 'string', description: 'The Jira key tim jira create raised or its receipt names' },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const SIGNED_OFF_HOLD_SCHEMA = {
  type: 'object',
  required: ['ok', 'drafted', 'problems', 'summary'],
  properties: {
    ok: { type: 'boolean', description: 'Every step worked' },
    drafted: { type: 'array', items: { type: 'string' }, description: 'The url of every pull request that is a draft now' },
    problems: { type: 'array', items: { type: 'string' }, description: 'One line per step that failed, with the error word for word' },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const signedOffLog = (name) => `${WORKAREA_TILDE}/logs/${name}-signed-off.json`
const signedOffDraftDir = (name) => `${WORKAREA}/logs/${name}-signed-off-ticket`
const signedOffDraftDirTilde = (name) => `${WORKAREA_TILDE}/logs/${name}-signed-off-ticket`
const signedOffCommentFile = (name) => `${WORKAREA}/logs/${name}-signed-off-comment.md`
const signedOffCommentFileTilde = (name) => `${WORKAREA_TILDE}/logs/${name}-signed-off-comment.md`

const singleQuoted = (text) => `'${text.replaceAll("'", "'\\''")}'`

const repoFolderOf = (key) => REPO_PATH[key].replace(/^repos\//, '')

const signedOffCommand = (name, repoKeys, { base, workspaceRange }) => {
  const repoFlags = repoKeys.filter((key) => !isWorkspaceRepo(key)).map((key) => `--repo ${repoFolderOf(key)}`)
  return [
    'tim spec diff --signed-off',
    workspaceRange ? `--range ${workspaceRange}` : null,
    ...repoFlags,
    repoFlags.length > 0 ? `--base origin/${base}` : null,
    `--workspace ${TILDE} --json > ${signedOffLog(name)} 2> ${signedOffLog(name).replace(/\.json$/, '.err')}`
  ]
    .filter(Boolean)
    .join(' ')
}

const signedOffReadSteps = (name) => `Read that file once with \`jq -c '{ok, signedOff: [.result.signedOff[]? | {change, id, capability}], errors}' ${signedOffLog(name)}\`.
   Report \`exitCode\` as tim's exit code.
   - 0 → nothing signed off changes: ok:true, changes 0.
   - 3 with \`ok\` true → ok:true, \`changes\` the number of entries in \`signedOff\`, and each one in your summary.
   - anything else, or 3 with \`ok\` false → ok:false, with \`errors[0].message\` word for word in your summary, or
     the \`.err\` file beside it when the JSON is empty.
Never judge whether a change is right: a person decides that.`

const branchCheckLines = (paths, { base, branch }) =>
  paths
    .map((path) => `   \`git -C ${path} fetch origin ${base}\`, then \`git -C ${path} rev-parse --abbrev-ref HEAD\` must print \`${branch}\``)
    .join('\n')

const repoPathsOf = (repoKeys) => repoKeys.filter((key) => !isWorkspaceRepo(key)).map(repoTilde)

const signedOffGatePrompt = (id, ticketKey, prList, { rowRepos, workBranch, buildsWorkspace }) => {
  const checkedPaths = [...(buildsWorkspace ? [TILDE] : []), ...repoPathsOf(rowRepos)]
  return `You are the SIGNED-OFF MERGE GATE for increment ${id} (${ticketKey}). Its pull requests are green and about to merge into
\`${BASE_BRANCH}\`. Say whether the row is already held for a ruling and, when it is not, whether it changes a signed-off
scenario in the Behaviour Spec or edits a test linked to one. You change nothing: no file, no commit, no backlog write,
no pull request.
${guardrails()}
THE PULL REQUESTS:
${prList}

STEP 1 — IS THE ROW HELD? One Bash call:
\`jq -c '[.increments[] | select(.id=="${id}") | .prs[]? | select(.signedOffHold == true) | .url]' ${BACKLOG_TILDE}\`
- It prints a list with any url in it → held:true. For EACH pull request above, one Bash call:
  \`gh pr view <url> --json url,state,isDraft\`, and put its {url, state, isDraft} in prs[]. Run nothing else: a
  person rules on a held row, not tim. ok:true when every read worked, changes 0, with a summary naming each draft.
  Stop here.
- \`[]\` → held:false. Go on.
STEP 2 — EVERY REPO ON THE ROW'S BRANCH, so tim compares the row's work. One Bash call each:
${branchCheckLines(checkedPaths, { base: BASE_BRANCH, branch: workBranch })}
   A repo on any other branch → ok:false naming it and its branch. Run nothing more.
STEP 3 — Run exactly one command, in the foreground:
   \`${signedOffCommand(id, rowRepos, { base: BASE_BRANCH, workspaceRange: buildsWorkspace ? `origin/${BASE_BRANCH}...HEAD` : null })}\`
   It compares ${buildsWorkspace ? `the workspace's commits on this branch with \`origin/${BASE_BRANCH}\`, and ` : ''}each of the row's repos,
   committed and uncommitted, with where it left \`origin/${BASE_BRANCH}\`.
STEP 4 — ${signedOffReadSteps(id)}
Return the structured output only.`
}

const signedOffTicketPrompt = (id, rowTicketKey) => `You are the SIGNED-OFF TICKET STAGE for increment ${id}. It changes behaviour that was signed off, so a person must
approve or refuse it before it merges. Raise the Jira ticket tim drafted. Change nothing else: no code, no commit, no
backlog write, no pull request.
${guardrails()}
1. \`mkdir -p ${signedOffDraftDirTilde(id)}\`
2. \`jq -r '.result.ticketDraft.description' ${signedOffLog(id)} > ${signedOffDraftDirTilde(id)}/description.txt\`
3. \`jq -r '.result.ticketDraft.summary' ${signedOffLog(id)}\` prints the ticket's summary. Write it, word for word, to
   ${signedOffDraftDir(id)}/summary.txt with the Write tool.
4. Write ${signedOffDraftDir(id)}/ticket.json with the Write tool:
   \`{"schema":"tim-ticket/1","project":"${JIRA_PROJECT}","type":"Task","summary":"<that summary, word for word>","descriptionFile":"description.txt","parent":"${EPIC}","relates":["${rowTicketKey}"]}\`
5. Check for a receipt: \`test -f ${signedOffDraftDirTilde(id)}/ticket.created.json\`. Where it exists, an earlier
   attempt raised the ticket: report the key \`jq -r '.key' ${signedOffDraftDirTilde(id)}/ticket.created.json\` prints,
   and skip steps 6 and 7.
6. Dry run: \`tim jira create --from ${signedOffDraftDirTilde(id)}/ticket.json --workspace ${TILDE} --json\`. Read
   \`result.planId\`.
7. \`tim jira create --from ${signedOffDraftDirTilde(id)}/ticket.json --confirm <that planId> --workspace ${TILDE} --json\`.
Report the key it created. ok:false, with tim's message word for word, when either call fails.
Return the structured output only.`

const APPROVE_BY_UNDRAFTING = 'To approve, take every one of its pull requests out of draft and set the row back to todo. To refuse, close them.'

const signedOffQuestion = (id, hold) => {
  if (hold.error) {
    return `The signed-off check could not run before the merge: ${hold.error}. Its pull requests are drafts, so nothing merges unchecked. Run tim spec diff --signed-off by hand. ${APPROVE_BY_UNDRAFTING}`
  }
  if (hold.key) {
    return `Awaiting a signed-off ruling on ${hold.key}: this row changes ${hold.changes} signed-off scenario(s), and its pull requests are drafts. ${APPROVE_BY_UNDRAFTING}`
  }
  return `Awaiting a signed-off ruling: this row changes ${hold.changes} signed-off scenario(s), and its pull requests are drafts. Its Jira ticket could not be raised (${hold.ticketProblem}): raise the one drafted in ${signedOffDraftDirTilde(id)}. ${APPROVE_BY_UNDRAFTING}`
}

const STILL_DRAFT_QUESTION = `Still awaiting a signed-off ruling: some of its pull requests are still drafts. ${APPROVE_BY_UNDRAFTING}`

const signedOffCommentText = (id, hold) =>
  hold.error
    ? `The build loop could not run its signed-off check before merging this pull request, so it is a draft again: ${hold.error}. A person takes every pull request of ${id} out of draft once the change is checked.`
    : `This pull request changes behaviour that was signed off: ${hold.summary}. It waits on ${hold.key ?? `the ticket drafted in ${signedOffDraftDirTilde(id)}`}, where a person approves or refuses the change. To approve, they take every pull request of ${id} out of draft.`

const draftAndCommentSteps = (commentFile, commentFileTilde, comment) => `1. Write this, word for word, to ${commentFile} with the Write tool:
   ${comment}
2. For EACH pull request: when it is not a draft yet, \`gh pr ready <url> --undo\`. Then
   \`gh pr comment <url> --body-file ${commentFileTilde}\`.`

const signedOffHoldPrompt = (id, prList, prUrls, hold) => `You are the SIGNED-OFF HOLD for increment ${id}. It ${hold.error ? 'could not be checked for changes to' : 'changes'} behaviour that was signed
off, so it must not merge until a person rules. Turn its pull requests into drafts, say why on each, and hold its row.
You never take a pull request out of draft, never edit its title or body, and never close or merge one.
${guardrails()}
${SET_ROW_RULE}
THE PULL REQUESTS:
${prList}

${draftAndCommentSteps(signedOffCommentFile(id), signedOffCommentFileTilde(id), signedOffCommentText(id, hold))}
3. Hold the row: \`${setRow(id, `--status blocked --open-question ${singleQuoted(signedOffQuestion(id, hold))}`)}\`
4. Record the hold on each pull request, one call each:
${prUrls.map((url) => `   \`${setRow(id, `--pr '{"url":"${url}","signedOffHold":true}'`)}\``).join('\n')}
A step that fails does not stop you: do every other step, and put one line per failure in problems[], with the error
word for word. drafted[] is the url of every pull request that is a draft when you finish.
Return the structured output only.`

const reholdPrompt = (id) => `Increment ${id} is held for a signed-off ruling, and some of its pull requests are still drafts. Hold its row again
so no later launch picks it up before a person rules. That is your whole job.
${guardrails()}
${SET_ROW_RULE}
Run exactly one command: \`${setRow(id, `--status blocked --open-question ${singleQuoted(STILL_DRAFT_QUESTION)}`)}\`
Report ok:true only when tim exited 0 and its JSON reports ok:true.
Return the structured output only.`

const themeSignedOffName = (theme) => `theme-${theme}`

const themeOthersCheck = () => {
  const others = REPO_KEYS.filter((key) => !isWorkspaceRepo(key) && !branchRepoKeys().includes(key))
  if (others.length === 0) return ''
  return `
   No row still to build works in the other repos, so each may be on \`${BASE_BRANCH}\`, or on \`main\` when
   \`${BASE_BRANCH}\` has no open pull request there. One Bash call each:
${others.map((key) => `   \`git -C ${repoTilde(key)} fetch origin main\`, then \`git -C ${repoTilde(key)} rev-parse --abbrev-ref HEAD\` must print \`${BASE_BRANCH}\` or \`main\`. Where it prints \`main\`, \`gh pr list --repo ${GH_REPO[key]} --head ${BASE_BRANCH} --state open --json number\` must print \`[]\``).join('\n')}
   A repo on any other branch, or on \`main\` with an open pull request for \`${BASE_BRANCH}\`, → ok:false naming it, its
   branch and the pull request. Run nothing more: the comparison below would read that pull request's changes as none.`
}

const themeSignedOffCheckPrompt = (id, theme) => {
  const name = themeSignedOffName(theme)
  return `You are the SIGNED-OFF CHECK for theme \`${theme}\`. Every row of the theme is built on \`${BASE_BRANCH}\`, and ${id} was its
last. Say whether \`${BASE_BRANCH}\` changes a signed-off scenario in the Behaviour Spec, or edits a test linked to one,
compared with \`main\`. You change nothing: no file, no commit, no backlog write, no pull request.
${guardrails()}
1. EVERY REPO A ROW STILL TO BUILD WORKS IN ON \`${BASE_BRANCH}\`, the workspace repo included, one Bash call each:
${branchCheckLines([TILDE, ...repoPathsOf(branchRepoKeys())], { base: 'main', branch: BASE_BRANCH })}
   A repo on any other branch → ok:false naming it and its branch. Run nothing more.${themeOthersCheck()}
2. Run exactly one command, in the foreground:
   \`${signedOffCommand(name, REPO_KEYS, { base: 'main', workspaceRange: 'origin/main...HEAD' })}\`
   It compares the workspace's commits on \`${BASE_BRANCH}\` with \`origin/main\`, and each repo, committed and
   uncommitted, with where it left \`origin/main\`.
3. ${signedOffReadSteps(name)}
Return the structured output only.`
}

const themeSignedOffHoldPrompt = (id, theme, changes) => {
  const name = themeSignedOffName(theme)
  const comment = `This branch changes behaviour that was signed off: ${changes}. It must not merge into main until a person approves. The ticket for that ruling is drafted in ${signedOffDraftDirTilde(name)}. To approve, raise it, and take every pull request on ${BASE_BRANCH} out of draft once it is approved.`
  return `You are the SIGNED-OFF HOLD for theme \`${theme}\`, after ${id}. \`${BASE_BRANCH}\` changes behaviour that was signed off,
so it must not merge into \`main\` until a person approves. THIS IS THE ONE STAGE OF THIS RUN ALLOWED TO CHANGE A PULL
REQUEST'S DRAFT STATE, and only one way: it marks a pull request draft and comments on it. Never take one out of draft,
edit its title or body, close it or merge it. Make no Jira call.
${guardrails()}
THE TICKET DRAFT, for a person to raise:
a. \`mkdir -p ${signedOffDraftDirTilde(name)}\`
b. \`jq -r '.result.ticketDraft.description' ${signedOffLog(name)} > ${signedOffDraftDirTilde(name)}/description.txt\`
c. \`jq -r '.result.ticketDraft.summary' ${signedOffLog(name)}\` prints its summary. Write it, word for word, to
   ${signedOffDraftDir(name)}/summary.txt with the Write tool.
THE PULL REQUESTS: for EACH of ${[...new Set([...REPO_KEYS.map((key) => GH_REPO[key]), WORKSPACE_GITHUB])].join(', ')}, one Bash call:
\`gh pr list --repo <ghRepo> --head ${BASE_BRANCH} --state open --json number,url,isDraft\`. Every one it lists is a pull
request to hold. None is fine.
${draftAndCommentSteps(signedOffCommentFile(name), signedOffCommentFileTilde(name), comment)}
A step that fails does not stop you: do every other step, and put one line per failure in problems[], with the error
word for word. drafted[] is the url of every pull request that is a draft when you finish.
Return the structured output only.`
}


const WORKSPACE_RETURN_SCHEMA = {
  type: 'object',
  required: ['ok', 'summary'],
  properties: {
    ok: { type: 'boolean', description: 'The workspace repo is on the base branch, at origin\'s tip' },
    head: { type: 'string', description: 'What `rev-parse --short HEAD` printed at the end' },
    summary: { type: 'string', description: "git's refusal word for word when ok is false; otherwise what you did" }
  },
  additionalProperties: false
}

const workspaceStaysNote = (branch) =>
  `The workspace repo stays on ${branch}, carrying this run's uncommitted programme files: put it back with \`git -C ${TILDE} switch ${BASE_BRANCH}\` once the increment is settled`

const returnWorkspaceToBase = async (id, branch) => {
  const back = await agent(
    `Increment ${id} is settled: merged, or held for a signed-off ruling. Put the workspace repo back on \`${BASE_BRANCH}\`
and bring it up to date, so the next increment runs on the merged factory: tim, gates.json and the stack scripts. That is
your whole job.
${BASE_GUARDRAILS}
The workspace repo carries uncommitted files across the switch — this run's backlog, plans and logs, and somebody's work
in progress. They travel with it. Never stash, reset, restore, clean, add or commit anything, and never delete
\`${branch}\`. Run exactly these, one Bash call each, in order, and stop at the first that fails:
1. \`git -C ${TILDE} switch ${BASE_BRANCH}\`
2. \`git -C ${TILDE} pull --ff-only origin ${BASE_BRANCH}\` — "Already up to date" is fine.
3. \`git -C ${TILDE} rev-parse --abbrev-ref HEAD\` must print \`${BASE_BRANCH}\`.
4. \`git -C ${TILDE} rev-parse --short HEAD\` into head.
A step that fails — git refusing because a carried file would be overwritten, say — is ok:false with git's message word
for word as summary. Change nothing to work round it: a person decides.
Return the structured output only.`,
    light({ label: `${id} workspace to base`, phase: 'Done', schema: WORKSPACE_RETURN_SCHEMA })
  )
  if (back?.ok) {
    workspaceLeftOn = null
    log(`${id}: the workspace repo is back on ${BASE_BRANCH} at ${back.head ?? 'its tip'}; the next increment runs on the merged factory`)
    return { ok: true }
  }
  const detail = `${id}: the workspace repo did not go back to ${BASE_BRANCH} — ${back?.summary ?? 'the agent died'}`
  log(detail)
  return { ok: false, detail }
}

const WORKSPACE_GITHUB = GH_REPO[WORKSPACE_KEY] ?? 'DEFRA/trade-imports-workspace'
const specDiffFile = (id) => `${WORKAREA_TILDE}/tickets/${id}-spec-diff.txt`
const specDiffLog = (id) => `${WORKAREA_TILDE}/logs/${id}-spec-diff.json`

const specDiffCommand = (id, sha) => `tim spec diff --commit ${sha} --workspace ${TILDE} --json > ${specDiffLog(id)} 2>&1`

const workspaceMergeLine = (id, sha) =>
  sha
    ? `THE WORKSPACE MERGE COMMIT on \`${BASE_BRANCH}\`: \`${sha}\`.`
    : `THE WORKSPACE MERGE COMMIT is not known to this run. Read the row's PRs with
\`jq -c '.increments[] | select(.id=="${id}") | .prs' ${BACKLOG_TILDE}\` and take the \`sha\` of the merged PR in
${WORKSPACE_GITHUB}. None there means the row changed nothing in the workspace repo, so nothing in the spec.`

const SPEC_DIFF_DRAFT_SCHEMA = {
  type: 'object',
  required: ['ok', 'file', 'added', 'changed', 'removed', 'summary'],
  properties: {
    ok: { type: 'boolean' },
    file: { type: 'string' },
    added: { type: 'number' },
    changed: { type: 'number' },
    removed: { type: 'number' },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const SPEC_DIFF_CHECK_SCHEMA = {
  type: 'object',
  required: ['ok', 'fixed', 'summary'],
  properties: {
    ok: { type: 'boolean', description: 'The comment file is now right' },
    fixed: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const SPEC_DIFF_POST_SCHEMA = {
  type: 'object',
  required: ['posted', 'detail'],
  properties: {
    posted: { type: 'boolean', description: 'true when posted, or when the ticket already had the same comment' },
    detail: { type: 'string', description: "The comment id, or tim's message word for word" }
  },
  additionalProperties: false
}

const SPEC_DIFF_RULES = `Jira wiki markup, never Markdown. Every paragraph is one unwrapped line. No {expand}. Plain English. No
backlog, requirement or ruling ids (inc-, c-, req-) anywhere.`

const specDiffDraftPrompt = (id, ticketKey, sha, prs) => `You are the SPEC DIFF WRITER for increment ${id}. Its work is merged to \`${BASE_BRANCH}\`. Write a Jira comment for
${ticketKey} saying what the Behaviour Spec (\`openspec/\` in the workspace repo) now says because of it. You write one file
and change nothing else.
${BASE_GUARDRAILS}
The row's title: \`jq -r '.increments[] | select(.id=="${id}") | .title' ${BACKLOG_TILDE}\`.
THE MERGED PULL REQUESTS:
${prs}
${workspaceMergeLine(id, sha)}
TASK:
1. \`git -C ${TILDE} fetch origin ${BASE_BRANCH}\`, then \`${specDiffCommand(id, '<that sha>')}\`. Read that file once.
   \`result.commits[0].scenarios\` lists every scenario the merge added, changed, removed or only re-proved
   (\`coverage\`), with its coverage after the merge.
2. Read each added or changed scenario IN FULL from \`origin/${BASE_BRANCH}\`:
   \`git -C ${TILDE} show origin/${BASE_BRANCH}:openspec/specs/<capability>/spec.md\`. For a changed one, read
   \`git -C ${TILDE} show <that sha> -- openspec/specs/<capability>/spec.md\` and say in one plain sentence what changed.
3. Write the comment with the Write tool to ${specDiffFile(id)}:
   - First line: \`h3. What the specification now says\`
   - One or two plain sentences: what changed for users, and that this comment is generated from the merged spec.
   - Per capability: \`h4. [<area or page name>|https://github.com/${WORKSPACE_GITHUB}/blob/${BASE_BRANCH}/openspec/specs/<capability>/spec.md]\`,
     then \`h5. Added: <scenario name>\` (or Changed, or Removed), then its GIVEN, WHEN, THEN and AND steps as
     \`* *GIVEN* …\` bullets, copied word for word. A removed scenario gets its name only.
   - One line on coverage: how many of the added and changed scenarios a test fully proves, partly proves, and does not
     prove yet, from their coverage, and how many scenarios the merge only newly proved.
   - Last, every merged PR above as \`[<repo> #<number>|<url>]\`.
   - No merge commit, or no scenario in the diff: a short comment saying the row changed code or tests only, with no
     change to the specified behaviour, then the PRs.
   ${SPEC_DIFF_RULES}
Return ok, the file, and how many scenarios you wrote up as added, changed and removed.
Return the structured output only.`

const specDiffCheckPrompt = (id, ticketKey, sha, prs) => `You are the SPEC DIFF CHECKER for increment ${id}. Check the Jira comment at ${specDiffFile(id)}, written for
${ticketKey}, against what merged to \`${BASE_BRANCH}\`. You may edit only that file.
${BASE_GUARDRAILS}
THE MERGED PULL REQUESTS:
${prs}
${workspaceMergeLine(id, sha)}
Run \`${specDiffCommand(id, '<that sha>')}\` yourself and read it once. Then check:
- every scenario it lists as added, changed or removed is in the comment, and nothing is there that it does not list;
- each scenario's steps match \`git -C ${TILDE} show origin/${BASE_BRANCH}:openspec/specs/<capability>/spec.md\` word for word;
- the coverage line matches the coverage it lists, and every merged PR is linked;
- each link names a path that exists on \`origin/${BASE_BRANCH}\`;
- ${SPEC_DIFF_RULES}
Fix anything wrong in the file. Return ok (true when the file is now right), and what you fixed.
Return the structured output only.`

const specDiffPostPrompt = (id, ticketKey) => `You are the SPEC DIFF POSTER for increment ${id}. Post the checked comment at ${specDiffFile(id)} to ${ticketKey}.
${BASE_GUARDRAILS}
1. Dry run: \`tim jira comment ${ticketKey} --file ${specDiffFile(id)} --workspace ${TILDE} --json\`. Check it targets
   ${ticketKey} with the file's text.
2. Then: \`tim jira comment ${ticketKey} --file ${specDiffFile(id)} --confirm --workspace ${TILDE} --json\`.
A ticket that already has the same comment is left alone, and that counts as posted. Return posted, and the comment id or
tim's message word for word.
Return the structured output only.`

const postSpecDiffComment = async (id, ticketKey, mergedCommits, prs) => {
  const sha = mergedCommits.find((entry) => entry.repo === WORKSPACE_KEY)?.sha ?? null
  const prLines = prs.map((p) => `${p.repo}: ${p.url}`).join('\n')
  const draft = await agent(
    specDiffDraftPrompt(id, ticketKey, sha, prLines),
    code({ label: `${id} spec diff draft`, phase: 'Done', schema: SPEC_DIFF_DRAFT_SCHEMA })
  )
  if (!draft?.ok) return { posted: false, file: specDiffFile(id), detail: `not written: ${draft?.summary ?? 'the writer died'}` }
  const check = await agent(
    specDiffCheckPrompt(id, ticketKey, sha, prLines),
    code({ label: `${id} spec diff check`, phase: 'Done', schema: SPEC_DIFF_CHECK_SCHEMA })
  )
  if (!check?.ok) return { posted: false, file: specDiffFile(id), detail: `not posted, the check did not pass: ${check?.summary ?? 'the checker died'}` }
  const post = await agent(specDiffPostPrompt(id, ticketKey), light({ label: `${id} spec diff post`, phase: 'Done', schema: SPEC_DIFF_POST_SCHEMA }))
  return {
    posted: post?.posted === true,
    file: specDiffFile(id),
    added: draft.added,
    changed: draft.changed,
    removed: draft.removed,
    detail: post?.detail ?? 'the poster died'
  }
}

const themeFilter = (id, builtIds) =>
  `(.theme // null) as $split | ([.increments[] | select(.id=="${id}") | (.theme // $split)] | first) as $theme | ${JSON.stringify(builtIds)} as $built | ${JSON.stringify(REPO_KEYS)} as $all | [.increments[] | select($theme != null and (.theme // $split) == $theme)] as $rows | {theme: $theme, rows: ($rows | length), todo: ([$rows[] | select(.status == "todo")] | length), built: [$rows[] | .id | select(IN($built[]))], otherRepos: ([$rows[] | select((.id | IN($built[])) | not) | (.repos // $all)[]] | unique)}`

const readTheme = (id, builtIds) =>
  agent(
    `You are the THEME READER for increment ${id}. Run exactly one command and report what it printed. That is your
whole job.
${BASE_GUARDRAILS}
\`jq -c '${themeFilter(id, builtIds)}' ${BACKLOG_TILDE}\`
Report its exit code, and in \`stdout\` everything it printed, word for word: one short JSON line. Never summarise or
correct it, and run nothing else. The loop reads the JSON itself.`,
    light({ label: `${id} theme`, phase: 'Done', schema: COMMAND_OUTPUT_SCHEMA })
  )

const isThemeSummary = (parsed) =>
  parsed.theme === null ||
  (typeof parsed.todo === 'number' && Array.isArray(parsed.built) && Array.isArray(parsed.otherRepos))

const themeStatusOf = (answer) => {
  const parsed = jsonEnvelopeOf(answer?.stdout)
  return parsed && 'theme' in parsed && isThemeSummary(parsed) ? parsed : null
}

const readThemeStatus = async (id, builtIds) =>
  themeStatusOf(await readTheme(id, builtIds)) ?? themeStatusOf(await readTheme(id, builtIds))

const repoSpecPrefixes = (key) => SPEC_PREFIXES_BY_REPO_PATH[REPO_PATH[key]] ?? []

const SPEC_CHECK_SCHEMA = {
  type: 'object',
  required: ['prefixes', 'summary'],
  properties: {
    prefixes: {
      type: 'array',
      items: {
        type: 'object',
        required: ['prefix', 'present'],
        properties: {
          prefix: { type: 'string' },
          present: { type: 'boolean', description: 'openspec/specs/<prefix> exists' },
          lintOk: { type: 'boolean', description: 'tim spec lint exited 0 with no findings' },
          lintFindings: { type: 'number' },
          noneCount: { type: 'number', description: "tim spec gaps' result.noneCount" },
          partialCount: { type: 'number', description: "tim spec gaps' result.partialCount" },
          noneScenarios: { type: 'array', items: { type: 'string' }, description: 'The id of every row tim spec gaps --none printed' },
          lintLog: { type: 'string' },
          gapsLog: { type: 'string' }
        },
        additionalProperties: false
      }
    },
    summary: { type: 'string' }
  },
  additionalProperties: false
}

const specCheckLog = (theme, prefix, kind) =>
  `${WORKAREA_TILDE}/logs/spec-check-${theme.replace(/[^A-Za-z0-9-]/g, '-')}-${prefix}-${kind}.json`

const checkThemeSpec = (id, theme, prefixes) =>
  agent(
    `You are the SPEC CHECK for theme \`${theme}\`: its last row to build, ${id}, has landed. You run fixed commands and
report what they printed. You change nothing: no spec, no test, no commit.
${BASE_GUARDRAILS}
For EACH of these prefixes, in this order — ${prefixes.map((prefix) => `\`${prefix}\``).join(', ')} — one Bash call per command:
1. \`ls ${TILDE}/openspec/specs/<prefix>\`. When it fails, the prefix has no spec yet: report present:false and go on to
   the next prefix. tim refuses a prefix with no spec, so run nothing more for it.
2. \`tim spec lint --capability <prefix> --workspace ${TILDE} --json > ${specCheckLog(theme, '<prefix>', 'lint')} 2>&1\`.
   Read that file once. lintOk:true only when the command exited 0 and \`result.findings\` is empty; lintFindings is the
   length of \`result.findings\`. A non-zero exit with findings is an ordinary answer: report it as it is.
3. \`tim spec gaps --none --capability <prefix> --workspace ${TILDE} --json > ${specCheckLog(theme, '<prefix>', 'gaps')} 2>&1\`.
   Read it once: noneCount and partialCount from \`result\`, and noneScenarios as the \`id\` of every row in \`result.rows\`.
Report one entry per prefix, with lintLog and gapsLog the two files you wrote. Never fix a finding, write a test or edit
\`openspec/\`: the loop decides what happens next.
Return the structured output only.`,
    light({ label: `spec check:${theme}`, phase: 'Done', schema: SPEC_CHECK_SCHEMA })
  )

const missingSpecProblem = (entry, written) =>
  written.includes(entry.prefix)
    ? [`a row reported writing the spec under ${entry.prefix}/, but openspec/specs/${entry.prefix} does not exist`]
    : []

const lintProblem = (entry) =>
  entry.lintOk === true
    ? []
    : [`tim spec lint found ${entry.lintFindings ?? 'an unreported number of'} finding(s) under ${entry.prefix}/ (${entry.lintLog ?? 'no log named'})`]

const unprovenIdsOf = (entry) => entry.noneScenarios ?? []

const isTheThemes = (owned) => (scenarioId) => owned === null || owned.includes(scenarioId)

const gapsProblem = (entry, owned) => {
  if (typeof entry.noneCount !== 'number') return [`no gap count came back for ${entry.prefix}/`]
  if (entry.noneCount === 0) return []
  const ids = unprovenIdsOf(entry)
  if (owned !== null && ids.length < entry.noneCount) {
    return [`${entry.noneCount} scenario(s) under ${entry.prefix}/ that no test proves, ids not reported, so the run cannot tell which are the theme's (${entry.gapsLog ?? 'no log named'})`]
  }
  const theThemes = owned === null ? ids : ids.filter(isTheThemes(owned))
  if (owned !== null && theThemes.length === 0) return []
  const count = owned === null ? entry.noneCount : theThemes.length
  const owner = owned === null ? '' : ' the theme added or re-proved'
  return [`${count} scenario(s)${owner} under ${entry.prefix}/ that no test proves: ${theThemes.join(', ') || 'ids not reported'} (${entry.gapsLog ?? 'no log named'})`]
}

const prefixProblems = (entry, written, owned) =>
  entry.present ? [...lintProblem(entry), ...gapsProblem(entry, owned)] : missingSpecProblem(entry, written)

const specCheckProblems = (answer, prefixes, written, owned) => {
  if (!answer) return ['the spec check agent died, so nothing checked the spec']
  const checked = (answer.prefixes ?? []).filter((entry) => prefixes.includes(entry.prefix))
  const unchecked = prefixes
    .filter((prefix) => !checked.some((entry) => entry.prefix === prefix))
    .map((prefix) => `${prefix}/ was not checked`)
  return [...unchecked, ...checked.flatMap((entry) => prefixProblems(entry, written, owned))]
}

const preexistingGapsOf = (checked, owned) =>
  owned === null
    ? []
    : checked
        .map((entry) => ({ prefix: entry.prefix, scenarios: unprovenIdsOf(entry).filter((scenarioId) => !owned.includes(scenarioId)) }))
        .filter(({ scenarios }) => scenarios.length > 0)

const describePreexisting = ({ prefix, scenarios }) => `${scenarios.length} under ${prefix}/ (${scenarios.join(', ')})`

const themeSpecDiffLog = (theme) => specCheckLog(theme, 'all', 'diff')

// `tim spec diff` reads the workspace repo's git alone, and openspec/ lives
// there, so the range is the workspace's own. A row's `commit` field holds the
// service repos' shas, which this command can never resolve.
const THEME_SPEC_DIFF_RANGE = `origin/main...HEAD`

const readThemeSpecDiff = (id, theme) =>
  agent(
    `You are the SPEC DIFF READER for theme \`${theme}\`: its last row to build, ${id}, has landed. Run exactly three
commands, one Bash call each, and report what the third printed. That is your whole job.
${BASE_GUARDRAILS}
1. \`git -C ${TILDE} fetch origin main\`
2. \`tim spec diff --range ${THEME_SPEC_DIFF_RANGE} --workspace ${TILDE} --json > ${themeSpecDiffLog(theme)} 2>&1\`
3. \`jq -c '{ok, touched: .result.touched, skipped: .result.skipped, resolvedNone: .result.resolvedNone, errors}' ${themeSpecDiffLog(theme)}\`
Report the third command's exit code, and in \`stdout\` everything it printed, word for word: one JSON line. Never
summarise or correct it, and run nothing else. The loop reads the JSON itself.`,
    light({ label: `spec diff:${theme}`, phase: 'Done', schema: COMMAND_OUTPUT_SCHEMA })
  )

const themeOwnedScenarios = async (id, theme) => {
  const answer = await readThemeSpecDiff(id, theme)
  const parsed = jsonEnvelopeOf(answer?.stdout)
  if (parsed?.ok !== true || !Array.isArray(parsed.touched)) return { owned: null, skipped: [] }
  const skipped = parsed.skipped ?? []
  // A diff that resolved nothing examined nothing, so its empty `touched` says
  // nothing about what the theme owns. Reading it as "the theme owns no
  // scenario" would mark every unproven scenario pre-existing.
  if (parsed.resolvedNone === true) return { owned: null, skipped }
  return { owned: parsed.touched, skipped }
}

const describeSpecPrefix = (entry) =>
  entry.present
    ? `${entry.prefix}/ lint clean, ${entry.noneCount} unproven, ${entry.partialCount ?? 'unreported'} partly proven`
    : `${entry.prefix}/ has no spec yet`

const catchUpAdvice = (prefixes) => prefixes.map((prefix) => `"catch-up and cover ${SPEC_SET_NAMES[prefix]}"`).join(', ')

const landedSpecPrefixes = new Map()

const PREFIX_SOURCES = ['planned', 'written', 'repo reach']

const prefixesBySource = (status) => {
  const ofBuiltRows = (kind) => status.built.flatMap((rowId) => landedSpecPrefixes.get(rowId)?.[kind] ?? [])
  return {
    planned: ofBuiltRows('planned'),
    written: ofBuiltRows('written'),
    'repo reach': status.otherRepos.flatMap(repoSpecPrefixes)
  }
}

const themePrefixSources = (status) => {
  const bySource = prefixesBySource(status)
  const prefixes = inPrefixOrder(PREFIX_SOURCES.flatMap((source) => bySource[source]))
  return Object.fromEntries(
    prefixes.map((prefix) => [prefix, PREFIX_SOURCES.filter((source) => bySource[source].includes(prefix))])
  )
}

const themeSpecCheck = async (id) => {
  const status = await readThemeStatus(id, [...landedSpecPrefixes.keys()])
  if (!status) {
    const detail = `${id}: theme unread — the theme reader's line could not be read twice, so no spec check ran and the run cannot tell whether this was its theme's last row. Read the theme with \`jq\` by hand; if it has no row left to build, run "catch-up and cover" for its prefixes, then launch again`
    log(`${id}: THEME UNREAD — ${detail}`)
    return { record: { after: id, theme: null, outcome: 'theme-unread', detail }, stop: { reason: 'spec-check-red', detail } }
  }
  if (status.theme === null) return null
  if (status.todo > 0) {
    log(`${id}: theme ${status.theme} has ${status.todo} row(s) left to build — its spec check waits for the last`)
    return null
  }
  const { theme } = status
  const themeRefuted = refutedFindings.filter((record) => status.built.includes(record.id))
  const sources = themePrefixSources(status)
  const prefixes = Object.keys(sources)
  if (prefixes.length === 0) {
    log(`${id}: theme ${theme} is built; it touched no Behaviour Spec prefix, so there is no spec to check`)
    return { record: { after: id, theme, outcome: 'no-spec-prefix', prefixes: [], sources, problems: [] }, themeRefuted }
  }
  const written = prefixes.filter((prefix) => sources[prefix].includes('written'))
  const answer = await checkThemeSpec(id, theme, prefixes)
  const { owned, skipped } = await themeOwnedScenarios(id, theme)
  const notFound = skipped.map(({ commit }) => commit)
  const whyUnknown = notFound.length > 0
    ? `tim spec diff could not read ${THEME_SPEC_DIFF_RANGE} in the workspace repo (${notFound.join(', ')}), so it examined nothing`
    : "the run could not read which scenarios the theme added or re-proved (tim spec diff)"
  const unknownOwnership = owned === null ? [`${whyUnknown}, so every unproven scenario counts`] : []
  const problems = [...unknownOwnership, ...specCheckProblems(answer, prefixes, written, owned)]
  const checked = (answer?.prefixes ?? []).filter((entry) => prefixes.includes(entry.prefix))
  const preexisting = preexistingGapsOf(checked, owned)
  if (preexisting.length > 0) {
    log(`${id}: theme ${theme} leaves unproven scenarios that predate it, not its to fix: ${preexisting.map(describePreexisting).join('; ')}`)
  }
  const record = {
    after: id,
    theme,
    outcome: problems.length > 0 ? 'spec-check-red' : 'spec-checked',
    prefixes: checked.map(({ prefix, present, lintOk, noneCount, partialCount }) => ({ prefix, present, lintOk, noneCount, partialCount })),
    sources,
    problems,
    ...(preexisting.length > 0 ? { preexisting } : {}),
    ...(skipped.length > 0 ? { specDiffUnread: skipped.map(({ commit }) => commit) } : {})
  }
  if (problems.length === 0) {
    log(`${id}: theme ${theme} is built; spec check clean — ${checked.map(describeSpecPrefix).join('; ')}`)
    return { record, themeRefuted }
  }
  const redPrefixes = prefixes.filter((prefix) => problems.some((problem) => problem.includes(`${prefix}/`)))
  const detail = `theme ${theme}, after ${id}: ${problems.join('; ')}. Every row of the theme is built, so nothing re-runs this check: run ${catchUpAdvice(redPrefixes.length > 0 ? redPrefixes : prefixes)} (spec-catchup, then spec-cover), then launch again`
  log(`${id}: SPEC CHECK RED — ${detail}`)
  return { record, themeRefuted, stop: { reason: 'spec-check-red', detail } }
}

const THEME_DIFF_BASE = 'origin/main'
const THEME_REVIEW_PHASE = 'Theme review'
const THEME_SIGNED_OFF_AGENTS = 2
const THEME_REVIEW_AGENTS = 3 * REPO_KEYS.length + 9 + THEME_SIGNED_OFF_AGENTS

const themeRowsCommand = (theme) =>
  `\`jq -c '(.theme // null) as $split | [.increments[] | select((.theme // $split) == "${theme}") | {id, title, detail, acceptanceCriteria}]' ${BACKLOG_TILDE}\``

const themeRowsContext = (theme) => `
THE THEME — read its rows in full before anything else:
${themeRowsCommand(theme)}
— their acceptanceCriteria are what the theme's code must do — and
\`jq 'del(.increments)' ${BACKLOG_TILDE}\` — the programme's header, whose invariants every row keeps.
`

const themeDiffCommand = (key) => `\`git -C ${repoTilde(key)} diff ${THEME_DIFF_BASE}...HEAD -- <path>\``

// The reviewer reads one repo, so a value this repo hardcodes and another owns
// is invisible to it unless the others are named.
const themeSiblingRepos = (key) => {
  const others = REPO_KEYS.filter((other) => other !== key)
  return others.length === 0
    ? ''
    : ` (${others.map((other) => repoTilde(other)).join(', ')})`
}

const themeReviewPrompt = (id, theme, key) => `You are the THEME ENGINEERING REVIEWER for theme \`${theme}\` in the ${key} repo (\`${repoTilde(key)}\`). Every
row of the theme is now built on \`${BASE_BRANCH}\`, and ${id} was its last. Each row was reviewed on its own as it was
built. You read the theme's whole change in this repo at once, for what a row-by-row review cannot see. You are a
safety net behind that review, never a replacement for it: report every real finding.
${guardrails()}
${HOUSE_RULES_TO_JUDGE}${themeRowsContext(theme)}
THE CHANGE: run \`git -C ${repoTilde(key)} fetch origin\`, then \`git -C ${repoTilde(key)} diff --stat ${THEME_DIFF_BASE}...HEAD\` for
the files the theme changed, then ${themeDiffCommand(key)} for each. Read each changed file in full.
${REPO_DOCS_STEP}LOOK FOR, across every row of the theme:
- PATTERNS: one rule written in more than one place; a second mechanism beside one that exists; a piece in a layer
  the repo's docs keep it out of; a pattern extended where its recipe or a sibling was left behind; one concept with
  two names across rows.
- A COPY OF ANOTHER REPO'S RULE: a list, map or rule this repo spells out for itself that one of the theme's other
  repos owns${themeSiblingRepos(key)}. Grep those repos for the values before you report, because a copy drifts the
  moment either side changes, and the drift surfaces somewhere that looks unrelated — a load-test threshold, a page
  with no option to pick. Report it against the copy, and say which repo owns the original.
- TESTS: set-up repeated across test files instead of in the shared helper; a local copy of a shared helper's body;
  a removal proved by absence rather than by what shows now.
${CODE_REVIEW_LENS}- ${OUTSIDE_THE_DIFF}.
${CHANGE_MAKES_FALSE_RULE}${SPEC_IS_THE_CONTRACT}${CATEGORY_RULE}Write each finding's \`file\` as \`${key}:<repo-relative path>\`, and report findings in this repo only. Give each
one a fix, and a concrete failure scenario or, for a code-quality finding, the house rule it breaks. If the theme changed nothing here, or its change is clean, return an empty
findings array.
Return the structured output only.`

const themeStyleReviewPrompt = (id, theme, key) => `You are the STYLE REVIEWER for theme \`${theme}\` in the ${key} repo (\`${repoTilde(key)}\`). Every row
of the theme is now built on \`${BASE_BRANCH}\`, and ${id} was its last. No style reviewer read these rows as they were
built, so you are the only style review the theme's code gets: read every changed line, not a sample.
${guardrails()}
${themeRowsContext(theme)}
THE CHANGE: run \`git -C ${repoTilde(key)} fetch origin\`, then \`git -C ${repoTilde(key)} diff --stat ${THEME_DIFF_BASE}...HEAD\` for
the files the theme changed, then ${themeDiffCommand(key)} for each. Skip documentation (Markdown) files. Read each
other changed file in full.
YOUR PERSONA — read ${SKILLS}/code-style/references/STYLE_FILE_REVIEWER.md IN FULL and follow it. It defines what
you look for and the bundle to judge against. Also read ${SKILLS}/code-style/SKILL.md for the language routing
(Java → modern-java + Javadoc; GDS/Nunjucks → components/styles/patterns; Playwright → playwright; Node → the
16-rule style guide + JSDoc). The persona is written per file: apply it to each changed file in turn, and load each
language's bundle once.
SCOPE: style only — formatting, naming, conventions, idiom, comment discipline, copy structure. Correctness and
security belong to the theme's engineering reviewer; do not duplicate them.
${HOUSE_RULES_TO_JUDGE}${CHANGE_MAKES_FALSE_RULE}${SPEC_IS_THE_CONTRACT}${CATEGORY_RULE}Write each finding's \`file\` as \`${key}:<repo-relative path>\`, and report findings in this repo only. Report
ONLY real findings, each with a concrete fix and the rule it breaks. If the theme changed nothing here, or its change
is clean, return an empty findings array.
Return the structured output only.`

const groupThemeFindings = (findings) =>
  [...new Set(findings.map((finding) => repoOfFile(findingFile(finding))))].map((repo) => {
    const items = findings.filter((finding) => repoOfFile(findingFile(finding)) === repo)
    return { repo, language: 'mixed', files: [...new Set(items.map(findingFile))], items, name: repo }
  })

const THEME_FIX_SPEC_LINE = `Never change \`${TILDE}/openspec/\`: a fix that would change what the behaviour spec records is not this
review's. Say so in your summary instead.`

const themeFixPrompt = (id, theme, ruledFixes, treeDuty) => `You are the FIXER for the engineering review of theme \`${theme}\`, run after its last row, ${id}, landed on
\`${BASE_BRANCH}\`. Apply EXACTLY the ruled fixes below — no more, no less.
${guardrails()}
${HOUSE_RULES_TO_WRITE}
YOUR PERSONA — read ${SKILLS}/review/references/REVIEW_ITEM_FIXER.md IN FULL and follow it. For any fix that is
purely stylistic also read ${SKILLS}/code-style/references/STYLE_IMPLEMENTOR.md.
${REPO_RULE}
THE RULED FIXES:
${ruledFixes}

${treeDuty}${FIX_RULES}
${THEME_FIX_SPEC_LINE}
${builderGateRule(id, 'theme-fix', BUILDER_PHASES, branchGateRepoKeys())}
Return the structured output only.`

const themeLadderPrompt = (id, theme, phases, fix) => `You are the VERIFIER for the engineering review of theme \`${theme}\`. Its fixer has staged the ruled fixes on
\`${BASE_BRANCH}\`. Run the gate and report honestly.
${guardrails()}
${HOUSE_RULES_TO_REPAIR}
FIXER — ${fix.summary}
  notes: ${fix.notes || '(none)'}

${GATE_RULE}

Every rung was green at the ladder of ${id}, the theme's last row, just before this review, so a rung red now is these
fixes' to repair.
TASK:
${ladderGateStep(phases, gateLogs(id, 'theme-ladder'), `origin/${BASE_BRANCH}`, branchGateRepoKeys())}
- REPAIRS. You get at most 3. A repair fixes the code: never weaken, skip or delete a test to get green, and never mark a
  rung green that was not. A red format rung is repaired by running the repo's \`format\` script. After a repair, re-run
  the gate phase that was red, and the unit phase as well when the red phase was not unit.
- ${STAGE_EVERY_EDIT} A repair, a \`format\` run included, is an edit.
${RUN_STACK_RULE}
In ran[], list every gate rung as \`<repo> <name>\`. In failures[], one line per red rung, with its reason and its log.
Report green:true ONLY if every rung actually ran and actually passed, with no repair after it.
Return the structured output only.`

const themeLandPrompt = (id, theme, ruledFixes) => `The engineering review of theme \`${theme}\` is fixed, re-reviewed and verified green on \`${BASE_BRANCH}\`.
COMMIT IT AND PUSH IT.
${guardrails()}
${REPO_RULE}
${PUSH_RULE}
TASK:
1. ${changedReposRule(id, 'theme-land', BASE_BRANCH)}
2. Every repo you are about to commit in must have \`onBranch\` true in that file. Where it is false, stop:
   landed:false naming the repo and its \`branch\`, and change nothing in it.
${stageTheWholeChangeStep(3, "the theme review's fixes")}
4. Commit, one commit per repo, each with the same subject: \`refactor(${SCOPE}): apply the engineering review of the ${theme} theme\`,
   and a body listing the fixes below that touched that repo and naming the theme's last row, ${id}. No trailer.
   THE FIXES:
${ruledFixes}
5. ${SPEC_RULE} It must have no changes: these fixes never touch the spec. If it has any, report landed:false naming them.
6. Push every repo you committed in, by HOW TO PUSH above. A rejected push is pushed:false, saying which repo and what
   git said.${testsImageFirstRule(id, BASE_BRANCH)}
Report landed, pushed, the commit SHA or SHAs in the order of the configured repos, and a summary.
Return the structured output only.`

const themeReviewStop = async (id, { reason, outcome = reason, why, evidence, preserve = true }) => {
  const kept = preserve
    ? await preserveAttempt({
        id,
        ticket: null,
        workBranch: BASE_BRANCH,
        phaseName: THEME_REVIEW_PHASE,
        reason: why,
        evidence,
        outcome,
        detail: evidence
      })
    : null
  const detail = `${id}: the theme's engineering review stopped: ${why}. ${evidence}${kept ? `. Preserved: ${kept.preserved ?? 'the preserve step returned nothing'}` : ''}`
  log(`${id}: THEME REVIEW STOPPED (${reason}) — ${detail}`)
  return { stop: { reason, detail } }
}

const heldDuringThemeReview = async (id, stage, result) => {
  const held = result?.stackHeld
  if (!held) return null
  return themeReviewStop(id, { reason: 'stack-held', why: `the workspace stack was held at the ${stage} stage`, evidence: stackHeldDetail(id, stage, held) })
}

const applyAndReReviewThemeFixes = async (id, theme, ruledFixes) => {
  const first = await recoverRunStack(id, 'theme fix', () =>
    agent(
      themeFixPrompt(id, theme, ruledFixes, TREES_BEFORE_FIX_DUTY),
      code({ label: `${id} theme fix`, phase: THEME_REVIEW_PHASE, schema: withStackHeld(FIX_SCHEMA) })
    )
  )
  const firstHeld = await heldDuringThemeReview(id, 'theme fix', first)
  if (firstHeld) return firstHeld
  if (!first) return themeReviewStop(id, { reason: 'theme-review-red', why: 'the fixer died', evidence: 'the theme fix agent returned no result' })
  const review = await agent(
    fixHunksReviewPrompt({ subject: `the engineering review of theme \`${theme}\``, ruledFixes, fix: first }),
    code({ label: `${id} theme fix review`, phase: THEME_REVIEW_PHASE, schema: CODE_QUALITY_FINDINGS_SCHEMA })
  )
  const findings = (review?.findings ?? []).filter(isCodeQuality)
  if (findings.length === 0) return { fix: first }
  log(`${id}: the style re-review of the theme fix found ${findings.length} code-quality finding(s) — sending them back once`)
  const second = await recoverRunStack(id, 'theme fix 2', () =>
    agent(
      themeFixPrompt(id, theme, fixesForReviewFindings(findings), ''),
      code({ label: `${id} theme fix 2`, phase: THEME_REVIEW_PHASE, schema: withStackHeld(FIX_SCHEMA) })
    )
  )
  const secondHeld = await heldDuringThemeReview(id, 'theme fix 2', second)
  if (secondHeld) return secondHeld
  return { fix: withSecondFix(first, second) }
}

const gateAndLandThemeFixes = async (id, theme, ruledFixes, phases, fix) => {
  const ladder = await recoverRunStack(id, 'theme ladder', () =>
    agent(
      themeLadderPrompt(id, theme, phases, fix),
      code({ label: `${id} theme ladder`, phase: THEME_REVIEW_PHASE, schema: withStackHeld(LADDER_SCHEMA) })
    )
  )
  const ladderHeld = await heldDuringThemeReview(id, 'theme ladder', ladder)
  if (ladderHeld) return ladderHeld
  const ranNoRungs = (ladder?.ran ?? []).length === 0
  if (!ladder?.green || ranNoRungs) {
    return themeReviewStop(id, {
      reason: 'theme-review-red',
      why: ranNoRungs ? 'its ladder proved nothing: it ran no gate rung at all' : 'its ladder went red',
      evidence: ladder ? (ladder.failures ?? []).join(' | ') || ladder.summary : 'the theme ladder agent died'
    })
  }
  const land = await agent(
    themeLandPrompt(id, theme, ruledFixes),
    light({ label: `${id} theme land`, phase: THEME_REVIEW_PHASE, schema: BRANCH_LAND_SCHEMA })
  )
  if (!land?.landed) {
    return themeReviewStop(id, { reason: 'land-failed', why: 'its fixes could not be committed', evidence: land?.summary ?? 'the theme land agent died' })
  }
  if (!land.pushed) {
    return themeReviewStop(id, { reason: 'push-failed', why: 'its commit could not be pushed', evidence: land.summary, preserve: false })
  }
  return { commit: land.commit }
}

const reposChangedBy = (fix) => {
  const changed = new Set((fix.changedFiles ?? []).map(repoOfFile))
  const keys = REPO_KEYS.filter((key) => changed.has(key))
  return keys.length > 0 ? keys : branchRepoKeys()
}

const watchThemeFixes = async (id, repoKeys) => {
  const found = await agent(findPrsPrompt(id, repoKeys), light({ label: `${id} theme pr`, phase: THEME_REVIEW_PHASE, schema: BRANCH_PR_SCHEMA }))
  if (!found?.ok || (found.prs ?? []).length === 0) {
    const reason = (found?.missing ?? []).length > 0 ? 'no-open-pr' : 'pr-failed'
    return themeReviewStop(id, { reason, why: 'it found no open pull request to watch', evidence: found?.summary ?? 'the theme pr agent died', preserve: false })
  }
  const prList = found.prs.map((pr) => `${pr.repo}: ${pr.url}`).join('\n')
  const ci = await agent(branchWatchPrompt(id, prList), light({ label: `${id} theme ci watch`, phase: THEME_REVIEW_PHASE, schema: BRANCH_CI_SCHEMA }))
  if (ci?.green) return {}
  // The theme's own fix commit is the only thing this watch is judging, so a
  // check the base branch fails the same way is no more the review's than it
  // was the row's. It reads onlyNotOurs exactly as a row's watch does.
  if (onlyNotOurs(ci)) {
    const lines = notOursLines(ci)
    log(`${id}: theme review CI red only where the base branch is red too — ${lines.join(' | ')}`)
    await noteNotOursOnPrs(id, found.prs, lines)
    notOursAcrossRun.push({ id, prs: found.prs.map((pr) => pr.url), notOurs: ci.notOurs, at: 'theme review' })
    return {}
  }
  const evidence = ci ? [ci.blocked, ...redChecksOf(ci)].filter((line) => line && line !== 'none').join(' | ') || ci.summary : 'the theme ci watch agent died'
  return themeReviewStop(id, { reason: 'ci-red', why: 'CI went red on its commit', evidence: `${evidence}. PRs untouched: ${found.prs.map((pr) => pr.url).join(' ')}`, preserve: false })
}

const themeStyleReviewOwed = () => !rulesOf(RIGOUR).styleReviewers || rowsBuiltWithoutStyleReview.length > 0

const engineeringReviewsOfTheme = (id, theme) =>
  REPO_KEYS.map((key) => () =>
    agent(
      themeReviewPrompt(id, theme, key),
      think({ label: `${id} theme review:${key}`, phase: THEME_REVIEW_PHASE, schema: FINDINGS_SCHEMA })
    ).then((result) => ({ key, kind: 'engineering', result }))
  )

const styleReviewsOfTheme = (id, theme) =>
  REPO_KEYS.map((key) => () =>
    agent(
      themeStyleReviewPrompt(id, theme, key),
      code({ label: `${id} theme style:${key}`, phase: THEME_REVIEW_PHASE, schema: FINDINGS_SCHEMA })
    ).then((result) => ({ key, kind: 'style', result }))
  )

const reviewThemeRepos = (id, theme) => {
  const withStyle = themeStyleReviewOwed()
  log(
    withStyle
      ? `${id}: theme ${theme} gets a style review of its whole change — a row of it was built without a style reviewer`
      : `${id}: theme ${theme} gets no style review of its whole change — a style reviewer read every row`
  )
  return parallel([...engineeringReviewsOfTheme(id, theme), ...(withStyle ? styleReviewsOfTheme(id, theme) : [])])
}

const unreviewedCheck = (id, theme, kind, keys) => ({
  id,
  check: `Theme ${theme}'s ${kind} review returned nothing for ${keys.join(', ')}. Review the theme's change there by hand.`
})

const unreviewedChecks = (id, theme, reviews) =>
  ['engineering', 'style']
    .map((kind) => [kind, reviews.filter((review) => review.kind === kind && !review.result).map(({ key }) => key)])
    .filter(([, keys]) => keys.length > 0)
    .map(([kind, keys]) => unreviewedCheck(id, theme, kind, keys))

const engineeringReviewOfTheme = async (id, theme, phases) => {
  phase(THEME_REVIEW_PHASE)
  const reviews = await reviewThemeRepos(id, theme)
  const checks = unreviewedChecks(id, theme, reviews)
  const raw = reviews.flatMap(({ result }) => result?.findings ?? []).map((finding, index) => ({ ...finding, n: index + 1 }))
  log(`${id}: theme ${theme}'s engineering review found ${raw.length} finding(s)`)
  if (raw.length === 0) return { checks }

  const { confirmed, refuted } = await verifyFindingGroups(id, groupThemeFindings(raw), {
    phaseName: THEME_REVIEW_PHASE,
    labelOf: (group) => `${id} theme verify:${group.name}`,
    promptOf: (group) =>
      verifierPrompt({
        subject: `the engineering review of theme \`${theme}\``,
        group,
        diffCommand: themeDiffCommand(group.repo),
        criteria: `the theme's acceptanceCriteria\n(${themeRowsCommand(theme)})`
      })
  })
  refutedFindings.push(...refuted)
  for (const record of refuted) log(`${id}: THEME REVIEW REFUTED ${describeRefuted(record)}`)
  if (refuted.length > 0) checks.push(themeRefutedCheck(id, theme, refuted, 'in its engineering review'))
  if (confirmed.length === 0) return { checks }

  const judgement = await agent(
    judgePrompt({
      id,
      subject: `the engineering review of theme \`${theme}\``,
      scope: 'theme',
      context: themeRowsContext(theme),
      confirmed,
      repoKeys: REPO_KEYS
    }),
    think({ label: `${id} theme judge`, phase: THEME_REVIEW_PHASE, schema: JUDGEMENT_SCHEMA })
  )
  if (!judgement) {
    checks.push({ id, check: `Theme ${theme}'s engineering review confirmed ${confirmed.length} finding(s), and its judge returned nothing: ${confirmed.map((finding) => `${finding.file} ${finding.what}`).join(' | ')}` })
    return { checks }
  }
  if (judgement.fixNow.length === 0) return { checks }

  const ruledFixes = judgement.fixNow.map((fix, index) => `${index + 1}. ${fix}`).join('\n')
  const fixed = await applyAndReReviewThemeFixes(id, theme, ruledFixes)
  if (fixed.stop) return { ...fixed, checks }
  const landed = await gateAndLandThemeFixes(id, theme, ruledFixes, phases, fixed.fix)
  if (landed.stop) return { ...landed, checks }
  const watched = await watchThemeFixes(id, reposChangedBy(fixed.fix))
  const fixedCheck = {
    id,
    check: `Theme ${theme}'s engineering review fixed ${judgement.fixNow.length} finding(s) in ${landed.commit ?? 'a commit the land stage did not name'}. Read that commit with the rest of the theme.`
  }
  log(`${id}: theme ${theme}'s engineering review landed ${judgement.fixNow.length} fix(es) in ${landed.commit ?? 'an unnamed commit'}`)
  return { ...watched, checks: [...checks, fixedCheck] }
}

const themeSignedOffCheck = async (id, theme) => {
  phase(SIGNED_OFF_PHASE)
  const check = await agent(
    themeSignedOffCheckPrompt(id, theme),
    light({ label: `${id} theme signed off`, phase: SIGNED_OFF_PHASE, schema: SIGNED_OFF_CHECK_SCHEMA })
  )
  if (!check?.ok) {
    const detail = check?.summary ?? 'the signed-off check agent died'
    log(`${id}: THEME ${theme} SIGNED-OFF CHECK FAILED — ${detail}. Check ${BASE_BRANCH} by hand before it merges into main`)
    return { after: id, theme, outcome: 'signed-off-check-failed', detail }
  }
  if (check.changes === 0) {
    log(`${id}: theme ${theme} changes no signed-off scenario`)
    return { after: id, theme, outcome: 'signed-off-clean' }
  }
  const holding = await agent(
    themeSignedOffHoldPrompt(id, theme, check.summary),
    light({ label: `${id} theme signed-off hold`, phase: SIGNED_OFF_PHASE, schema: SIGNED_OFF_HOLD_SCHEMA })
  )
  const drafted = holding?.drafted ?? []
  const problems = holding ? holding.problems ?? [] : ['the hold agent died, so the pull requests may not be drafts']
  const ticketDraft = signedOffDraftDirTilde(themeSignedOffName(theme))
  log(
    `${id}: THEME ${theme} CHANGES ${check.changes} SIGNED-OFF SCENARIO(S) — drafted ${drafted.join(' ') || 'no pull request'}; ticket drafted in ${ticketDraft} for a person to raise${problems.length > 0 ? `. Problems: ${problems.join('; ')}` : ''}`
  )
  return {
    after: id,
    theme,
    outcome: 'signed-off-changes',
    changes: check.changes,
    detail: check.summary,
    drafted,
    ticketDraft,
    ...(problems.length > 0 ? { problems } : {})
  }
}

const LAND_ORDER = IS_LEGACY_KEYS ? 'backend first' : "in the order of the increment's repos"

const queue = EXPLICIT_IDS === null ? null : [...EXPLICIT_IDS]
const plannedWork = queue ? `${queue.length} increment(s)` : 'draining the backlog'
const stopAfterText = STOP_AFTER === 'all' ? 'every one it can' : `${STOP_AFTER} landed`
log(
  IS_BRANCH
    ? `${WORKAREA_REL}: ${plannedWork} onto ${BASE_BRANCH} (branch lifecycle: no tickets raised, no merge), executor ${EXECUTOR}, stopping after ${stopAfterText}`
    : `${WORKAREA_REL}: ${plannedWork} off ${BASE_BRANCH}, executor ${EXECUTOR}, stopping after ${stopAfterText}`
)

const results = []
const specChecks = []
const reviewChecks = []
const signedOffChecks = []
const refutedFindings = []
const notOursAcrossRun = []
const rowsBuiltWithoutStyleReview = []
let built = 0
let heldForRuling = 0
let lastId = null
let stopped = null
let themeReviewsRun = 0
const themeReviewAgents = () => (IS_BRANCH ? (themeReviewsRun + 1) * THEME_REVIEW_AGENTS : 0)
let workspaceLeftOn = null
let forcedResumeRow = null

const forcedResumeFor = (id) => {
  if (RESUME_FROM === null) return null
  if (forcedResumeRow === null) forcedResumeRow = id
  return forcedResumeRow === id ? RESUME_FROM : null
}

const E2E_PHASES_OWED = preflight.e2ePhasesOwed !== false
const leaselessReason = !E2E_IS_LOCAL
  ? 'e2e is proved by the pull requests'
  : !E2E_PHASES_OWED
    ? 'no increment of this run owes an e2e phase'
    : null
if (leaselessReason) log(`${WORKFLOW_NAME}: no stack lease — ${leaselessReason}`)

const runLease = PLAN_ONLY || leaselessReason ? null : await acquireRunLease()

if (!PLAN_ONLY && !leaselessReason && !runLease?.acquired) {
  if (runLease?.refused) {
    stopped = {
      reason: 'stack-held',
      detail: `the workspace stack is held by ${describeStackHolder(runLease.holder)}, so the run built nothing. ${runLease.summary}`
    }
  } else {
    stopped = {
      reason: 'stack-failed',
      detail: `the run could not take the workspace stack, so it built nothing. ${runLease?.summary ?? 'the lease agent died'}`
    }
  }
  log(`${WORKFLOW_NAME}: ${stopped.reason.toUpperCase()} before any increment — ${stopped.detail}`)
}

const runMayHoldLease = !PLAN_ONLY && !leaselessReason && !runLease?.refused

const ticketClaim = PLAN_ONLY || stopped !== null ? null : await runTicketClaim()

try {
while (stopped === null) {
  if (STOP_AFTER !== 'all' && built >= STOP_AFTER) {
    stopped = { reason: 'count-reached', detail: `${built} increment(s) landed, which is what stopAfter asked for` }
    break
  }

  if (agentsThrough(built + heldForRuling + 1) + themeReviewAgents() > AGENT_CAP) {
    stopped = {
      reason: 'agent-budget',
      detail: `${built} increment(s) landed. Another would take this run past the Workflow tool's ${AGENT_CAP}-agent cap at up to ${agentsPerIncrement()} agents per increment on ${EXECUTOR}${IS_BRANCH ? `, keeping ${THEME_REVIEW_AGENTS} for a theme's engineering review` : ''}. Launch the workflow again with the same args to carry on`
    }
    break
  }

  let id = null
  let started = null
  let syncResolutions = []

  if (queue) {
    id = queue.shift()
    if (!id) {
      stopped = { reason: 'no-buildable', detail: 'the increments list is built out' }
      break
    }
  }

  if (!PLAN_ONLY && !IS_BRANCH) {
    phase('Start')
    started = startReport(await startIncrement(id, lastId))
    if (started.unparsed) {
      log(`${WORKAREA_REL}: the start agent's copy of tim's output did not parse — starting again`)
      started = startReport(await startIncrement(id, lastId))
    }
    if (started.failedStep === 'derive') {
      stopped = { reason: 'derive-failed', detail: started.reason }
      log(`${WORKAREA_REL}: COULD NOT DERIVE THE NEXT INCREMENT — ${started.reason}`)
      break
    }
    if (!started.id) {
      stopped = { reason: 'no-buildable', detail: 'tim build start found nothing buildable in the backlog' }
      break
    }
    id = started.id
    log(`${WORKAREA_REL}: ${queue ? 'starting' : 'next is'} ${id}`)
  } else if (!queue) {
    phase('Derive')
    const derived = await deriveNext()
    if (!derived || !derived.ok) {
      stopped = { reason: 'derive-failed', detail: derived?.summary ?? 'the derive agent failed' }
      log(`${WORKAREA_REL}: COULD NOT DERIVE THE NEXT INCREMENT — ${stopped.detail}`)
      break
    }
    if (!derived.next) {
      stopped = { reason: 'no-buildable', detail: derived.summary }
      break
    }
    id = derived.next
    log(`${WORKAREA_REL}: next is ${id}`)
  }

  if (id === lastId) {
    stopped = {
      reason: 'not-landed',
      detail: `${id} came back a second time, so the previous attempt at it did not land. Read its row in the backlog before running again`
    }
    log(`${id}: DERIVED TWICE — the last attempt did not land. Stopping.`)
    break
  }
  lastId = id

  if (PLAN_ONLY) {
    phase('Plan')
    const plan = await reviewedPlan(id, null, RIGOUR)
    results.push({
      id,
      outcome: plan?.ok ? 'planned' : 'plan-refused',
      plan: `${PLANS}/${id}.md`,
      detail: plan?.summary ?? 'the planner died',
      repos: plan?.repos,
      behaviourChanges: plan?.behaviourChanges,
      decisions: plan?.decisions,
      risks: plan?.risks,
      planReviewMustAddress: plan?.planReviewMustAddress,
      followUps: plan?.followUps
    })
    log(`${id}: ${plan?.ok ? 'PLANNED' : 'PLAN REFUSED'} — ${plan?.summary ?? 'the planner died'}`)
    continue
  }

  let ticket = null
  let workBranch = BASE_BRANCH
  let repos = null
  let resumeAt = 'build'
  let rowAttempt = null
  let approvalRepos = []
  workspaceInIncrement = null
  let rowMerges = []
  let rowGatePhases = OFFERED_GATE_PHASES
  let rowAwaitsCi = true
  let rowRigour = RIGOUR

  ticketAndBranch: {
    if (IS_BRANCH) {
      phase('Branch')
      const row = await assertBranch(id)
      if (!row || !row.ok) {
        log(`${id}: BRANCH STAGE FAILED — ${row ? row.summary : 'agent failed'}`)
        results.push({ id, outcome: 'branch-failed', detail: row?.summary ?? 'agent failed' })
        stopped = { reason: 'branch-failed', detail: `${id}: ${row?.summary ?? 'agent failed'}` }
        break
      }
      const problems = rowFieldProblems(row)
      if (problems.length > 0) {
        log(`${id}: ROW INVALID — ${problems.join('; ')}`)
        results.push({ id, outcome: 'row-invalid', detail: problems.join('; ') })
        stopped = { reason: 'row-invalid', detail: `${id}: ${problems.join('; ')}` }
        break
      }
      repos = row.repos
      resumeAt = row.resumeAt
      rowAttempt = row.attempt ?? null
      rowMerges = row.merge ?? []
      rowGatePhases =
        row.gatePhases === undefined || row.gatePhases === null
          ? OFFERED_GATE_PHASES
          : OFFERED_GATE_PHASES.filter((name) => row.gatePhases.includes(name))
      rowAwaitsCi = row.awaitCi !== false
      rowRigour = row.rigour ?? RIGOUR
      log(
        `${id}: on ${workBranch} in every repo a row still to build works in; row repos ${repos.join(', ') || 'none'}; merges ${rowMerges.map((entry) => `${entry.repo}<-${entry.ref}`).join(', ') || 'none'}; gate ${rowGatePhases.join(', ') || 'none'}; CI ${rowAwaitsCi ? 'awaited' : 'not awaited'}; resuming at ${resumeAt}`
      )
      break ticketAndBranch
    }

    if (started.failedStep === 'ticket') {
      log(`${id}: TICKET STEP FAILED — ${started.reason}`)
      results.push({ id, outcome: 'ticket-failed', detail: started.reason })
      stopped = { reason: 'ticket-failed', detail: `${id}: ${started.reason}` }
      break
    }
    if (!started.ticket?.key || started.ticket.movedToBoard !== true) {
      const key = started.ticket?.key ?? 'its ticket'
      const detail = `${key} is not on board ${JIRA_BOARD}: tim build start did not report it moved there`
      log(`${id}: TICKET STEP FAILED — ${detail}`)
      results.push({ id, ticket: started.ticket?.key, outcome: 'ticket-failed', detail })
      stopped = { reason: 'ticket-failed', detail: `${id}: ${detail}` }
      break
    }
    ticket = started.ticket
    for (const warning of started.warnings ?? []) log(`${id}: ${warning}`)

    const unknownRepos = (started.repos ?? []).filter((key) => !REPO_KEYS.includes(key))
    const branchProblem =
      started.failedStep === 'branch'
        ? started.reason
        : unknownRepos.length > 0
          ? `tim build start branched ${unknownRepos.join(', ')}, which the args do not configure`
          : null
    if (branchProblem) {
      if ((started.branched ?? []).some((entry) => entry.repo === WORKSPACE_KEY)) workspaceLeftOn = started.branch
      log(`${id}: BRANCH STEP FAILED — ${branchProblem}`)
      results.push({ id, ticket: ticket.key, outcome: 'branch-failed', detail: branchProblem })
      stopped = { reason: 'branch-failed', detail: `${id}: ${branchProblem}` }
      break
    }

    workBranch = started.branch
    repos = started.repos
    resumeAt = started.resumeAt ?? 'build'
    rowAttempt = started.attempt ?? null
    rowRigour = started.rigour ?? RIGOUR
    approvalRepos = REQUIRE_APPROVAL ? REPO_KEYS : [...new Set([...APPROVAL_REPO_KEYS, ...(started.requireApproval ?? [])])]
    if (repos.includes(WORKSPACE_KEY)) {
      workspaceInIncrement = { branch: workBranch, ...workspaceCarriedFrom(started) }
      workspaceLeftOn = workBranch
      const workspaceMerge = (started.branched ?? []).find((entry) => entry.repo === WORKSPACE_KEY && entry.mergedBase)
      if (workspaceMerge) {
        log(`${id}: merged ${workspaceMerge.mergedBase} into ${workBranch} in the workspace repo before any stage runs tim, so the tim it runs is current`)
      }
    }
    log(
      `${id}: ${ticket.key} (${ticket.created ? 'raised' : 'reused'}, ${ticket.status}) on board ${JIRA_BOARD}, branch ${workBranch} in ${repos.join(', ')}, resuming at ${resumeAt}`
    )
    if (buildsWorkspace()) {
      const { outsideWorkareas, underWorkareas, listedIn } = workspaceInIncrement
      log(
        `${id}: the workspace repo carried ${outsideWorkareas + underWorkareas} uncommitted file(s) onto ${workBranch}, ${underWorkareas} of them under workareas/${listedIn ? `, listed in ${listedIn}` : ''}; none of them is this increment's`
      )
    }
  }

  let plan = null
  let rawFindings = []
  let confirmed = []
  let refuted = []
  let rejected = []
  let fixReviewFindings = []
  let judgement = { decisions: [], fixNow: [], summary: 'No findings to judge.' }
  let land = null
  let mergesInProgress = []
  let workspaceEdits = []
  let specPrefixesOfRow = { planned: [], written: [] }
  let impl = null
  let files = []
  let fixResult = null
  let baselineEvidence = ''
  let mergeNote = ''
  let resumedFrom = null
  const builderPhases = BUILDER_PHASES.filter((name) => rowGatePhases.includes(name))
  const findingCounts = () => ({
    raw: rawFindings.length,
    ...(rules.verifyFindings
      ? { confirmed: confirmed.length, refuted: refuted.length }
      : { unverified: confirmed.length, rejected: rejected.length }),
    fixed: judgement.fixNow.length,
    foundInFix: fixReviewFindings.length
  })

  const findingTally = () =>
    `${rawFindings.length} findings, ${confirmed.length} ${rules.verifyFindings ? 'confirmed' : 'unverified'}, ${judgement.fixNow.length} fixed`

  const attempt = { id, ticket, workBranch }

  const stopForHeldStack = async (stage, phaseName, held) => {
    const detail = stackHeldDetail(id, stage, held)
    log(`${id}: STACK HELD at ${stage} — ${detail}`)
    const preserved = await preserveAttempt({
      ...attempt,
      phaseName,
      reason: `the workspace stack was held by somebody else at the ${stage} stage`,
      evidence: detail,
      outcome: 'stack-held',
      detail,
      planReviewed: Boolean(plan?.ok)
    })
    results.push({ ...preserved, holder: held.holder })
    stopped = { reason: 'stack-held', detail }
  }

  const offBranch = async (stageName, phaseName) => {
    const guard = await branchGuard(id, stageName, phaseName, workBranch, IS_BRANCH ? branchRepoKeys(repos) : repos)
    if (guard?.ok) return null
    return preserveAttempt({
      ...attempt,
      phaseName,
      reason: `a repo left \`${workBranch}\` by the end of the ${stageName} stage`,
      evidence: guard?.summary ?? 'the branch guard died',
      outcome: 'off-branch',
      detail: guard?.summary ?? 'the branch guard died',
      planReviewed: Boolean(plan?.ok)
    })
  }

  const raiseSignedOffTicket = async () => {
    const raised = await agent(
      signedOffTicketPrompt(id, ticket.key),
      light({ label: `${id} signed-off ticket`, phase: SIGNED_OFF_PHASE, schema: SIGNED_OFF_TICKET_SCHEMA })
    )
    if (raised?.ok && raised.key) return { key: raised.key }
    return { ticketProblem: raised?.summary ?? 'the ticket agent died' }
  }

  const holdForRuling = async (hold) => {
    const holding = await agent(
      signedOffHoldPrompt(id, prList(prs), prs.map((p) => p.url), hold),
      light({ label: `${id} signed-off hold`, phase: SIGNED_OFF_PHASE, schema: SIGNED_OFF_HOLD_SCHEMA })
    )
    const problems = holding ? holding.problems ?? [] : ['the hold agent died, so its pull requests may not be drafts and its row may not be blocked']
    return { ...hold, drafted: holding?.drafted ?? [], problems }
  }

  const resumeHeldRow = async (gate) => {
    const stillDraft = (gate.prs ?? []).filter((p) => p.isDraft || p.state !== 'OPEN').map((p) => p.url)
    if (gate.prs?.length > 0 && stillDraft.length === 0) {
      log(`${id}: a person approved its signed-off change — every pull request is out of draft, so the gate lets it merge`)
      return { held: false }
    }
    const reheld = await agent(
      reholdPrompt(id),
      light({ label: `${id} signed-off rehold`, phase: SIGNED_OFF_PHASE, schema: incrementSchema })
    )
    const problems = reheld?.ok ? [] : [`its row could not be blocked again: ${reheld?.summary ?? 'the agent died'}`]
    return { held: true, stillHeld: true, detail: `still awaiting a signed-off ruling: ${stillDraft.join(' ') || 'no pull request read'} not out of draft`, problems }
  }

  const signedOffGate = async () => {
    phase(SIGNED_OFF_PHASE)
    const gate = await agent(
      signedOffGatePrompt(id, ticket.key, prList(prs), { rowRepos: repos, workBranch, buildsWorkspace: buildsWorkspace() }),
      light({ label: `${id} signed off`, phase: SIGNED_OFF_PHASE, schema: SIGNED_OFF_GATE_SCHEMA })
    )
    if (gate?.ok && gate.held) return resumeHeldRow(gate)
    if (!gate?.ok) {
      const error = gate?.summary ?? 'the signed-off gate agent died'
      log(`${id}: SIGNED-OFF CHECK FAILED — ${error}. Holding the row rather than merging it unchecked`)
      return { held: true, ...(await holdForRuling({ error })) }
    }
    if (gate.changes === 0) {
      log(`${id}: no signed-off scenario changes — the gate lets it merge`)
      return { held: false }
    }
    const ticketed = await raiseSignedOffTicket()
    return { held: true, ...(await holdForRuling({ changes: gate.changes, summary: gate.summary, ...ticketed })) }
  }

  const recordHeldRow = async (hold) => {
    heldForRuling += 1
    const workspaceBack = buildsWorkspace() ? await returnWorkspaceToBase(id, workBranch) : { ok: true }
    const problems = [...(hold.problems ?? []), ...(workspaceBack.ok ? [] : [workspaceBack.detail])]
    results.push({
      id,
      ticket: ticket.key,
      branch: workBranch,
      outcome: 'awaiting-signed-off-ruling',
      ...(hold.key ? { signedOffTicket: hold.key } : {}),
      ...(hold.changes ? { signedOffDraft: signedOffDraftDirTilde(id) } : {}),
      ...(hold.ticketProblem ? { ticketProblem: hold.ticketProblem } : {}),
      ...(hold.error ? { checkError: hold.error } : {}),
      commit: land?.commit,
      prs: prs.map((p) => p.url),
      ...(hold.drafted ? { drafted: hold.drafted } : {}),
      ...(problems.length > 0 ? { holdProblems: problems } : {}),
      detail: hold.detail ?? hold.error ?? hold.summary,
      findings: findingCounts()
    })
    const reason = hold.stillHeld
      ? hold.detail
      : hold.error
        ? `the check could not run (${hold.error})`
        : `it changes ${hold.changes} signed-off scenario(s), ${hold.key ? `ruling on ${hold.key}` : `ticket drafted in ${signedOffDraftDirTilde(id)} because Jira refused it (${hold.ticketProblem})`}`
    log(
      `${id}: HELD FOR A SIGNED-OFF RULING — ${reason}. Not merged; its pull requests are drafts and its row is blocked. The loop carries on with rows that do not wait for it${problems.length > 0 ? `. Problems: ${problems.join('; ')}` : ''}`
    )
  }

  log(
    `${id}: rigour ${rowRigour}${rowRigour === RIGOUR ? '' : ` (the row's own, over the run's ${RIGOUR})`} — ${rigourSummary(rowRigour)}`
  )
  const rules = rulesOf(rowRigour)
  if (!rules.styleReviewers) rowsBuiltWithoutStyleReview.push(id)

  build: {
    if (LANDED_RESUME_POINTS.includes(resumeAt)) {
      log(`${id}: already built on ${workBranch} — skipping to ${resumeAt}`)
      if (forcedResumeFor(id) !== null) {
        log(`${id}: resumeFrom ${RESUME_FROM} is ignored — the row records what landed, so it resumes at ${resumeAt}`)
      }
      break build
    }

    let enterAt = forcedResumeFor(id) ?? resumeAt

    if (enterAt !== 'build' && !rowAttempt) {
      log(
        `${id}: resuming at ${enterAt} needs an attempt record, and none came back — building it from the top`
      )
      enterAt = 'build'
    }

    if (enterAt !== 'build') {
      phase('Resume')
      const restored = await recoverRunStack(id, 'restore', () => restoreAttempt(id, workBranch, rowAttempt, builderPhases, repos ?? []))
      const restoreHeld = restored?.stackHeld
      if (restoreHeld) {
        await stopForHeldStack('restore', 'Resume', restoreHeld)
        break
      }
      const restorePutBackPatches = rowAttempt.work?.kind === 'patches'
      const dirtyAfterRestore = restored?.restored || !restorePutBackPatches ? null : dirtyTreeReport(restored)
      if (dirtyAfterRestore) {
        const detail = `the restore gave up and left trees dirty, so building from the top would start on them: ${dirtyAfterRestore}. ${restored?.summary ?? 'The restore agent died.'}`
        log(`${id}: RESTORE LEFT DIRTY TREES — ${detail}`)
        results.push({ id, ticket: ticket?.key ?? null, outcome: 'restore-left-dirty', detail })
        stopped = { reason: 'restore-left-dirty', detail: `${id}: ${detail}` }
        break
      }
      enterAt = enteredAfterRestore(id, enterAt, restored)
      if (enterAt !== 'build') {
        resumedFrom = enterAt
        files = (restored.changedFiles ?? []).filter((file) => !file.endsWith('.log'))
        impl = restoredImpl(rowAttempt, restored, files)
        baselineEvidence = restoreEvidence(id, restored, builderPhases)
      }
    }

  if (enterAt === 'build') {

  phase('Baseline')

  // Bring main in before the baseline reads the trees, so the baseline proves
  // this row against what main says today. Drift caught here costs one merge;
  // the same drift caught at the pull request costs the whole increment.
  if (IS_BRANCH) {
    const sync = await syncWithMain(id, syncRepos(repos))
    if (!sync || !sync.ok || sync.workspacePushed === false) {
      const detail = sync?.summary ?? 'the main sync agent died'
      log(`${id}: MAIN SYNC FAILED — ${detail}`)
      results.push({
        id,
        ticket: ticket?.key ?? null,
        outcome: 'sync-failed',
        detail
      })
      stopped = { reason: 'sync-failed', detail: `${id}: ${detail}` }
      break
    }
    logMainSync(id, sync)
    syncResolutions = resolutionsOf(sync)
  }

  const baseline = await recoverRunStack(id, 'baseline', () => agent(
    IS_BRANCH ? branchBaselinePrompt(id, rowGatePhases, branchRepoKeys(repos)) : `You are the BASELINE GUARD for increment ${id}. Establish that the tree is clean, on the right branch and
green BEFORE any edit, so a failure later in this increment is unambiguously ours. You run fixed commands and
report what they printed. You choose no test, script or suite: \`tim build gate\` does that.
${guardrails()}
${REPO_RULE}
${GATE_RULE}
TASK:
1. THE BRANCH. The branch stage has already put the increment's repos on their branch, cut from a fresh
   \`${BASE_BRANCH}\`. Do not switch branches. Record which branch each repo is on
   (\`git -C ${TILDE}/<repoPath> rev-parse --abbrev-ref HEAD\`) in your summary.
   Check the increment's repos only${repos ? ` — ${repos.join(', ')}` : ', by the ITS REPOS rule'}; another configured repo staying on
   \`${BASE_BRANCH}\` is correct. One assertion only: if ANY of the increment's repos is on \`${BASE_BRANCH}\`, stop and report ok:false naming it. You are not
   checking that it is on the *right* branch; you are refusing to let an increment start editing a repo that is
   on the base branch, because every later stage then commits and pushes there. This is the last cheap place to
   catch a repo the branch stage did not cover.
2. CLEAN TREES. Determine the increment's repos by the ITS REPOS rule${repos ? ` (the start stage settled them: ${repos.join(', ')})` : ''}
   (\`jq '.increments[] | select(.id=="${id}") | {repos, repo}' ${BACKLOG_TILDE}\`) and confirm each one is clean:
   \`git -C ${TILDE}/<repoPath> status --short\`.
   If any is DIRTY, stop and report ok:false — an unclean tree makes commit-or-rollback unsafe.
${specBaselineLine()}
${baselineGateStep(rowGatePhases, gateLogs(id, 'baseline'), { id, repoKeys: repos })}
${ciE2eEvidenceStep(repos)}
${baselineReportStep()}
Return the structured output only.`,
    light({ label: `${id} baseline`, phase: 'Baseline', schema: withStackHeld(BASELINE_SCHEMA) })
  ))

  const baselineHeld = baseline?.stackHeld
  if (baselineHeld) {
    const detail = stackHeldDetail(id, 'baseline', baselineHeld)
    log(`${id}: STACK HELD at the baseline — ${detail}`)
    results.push({ id, ticket: ticket?.key, outcome: 'stack-held', holder: baselineHeld.holder, detail })
    stopped = { reason: 'stack-held', detail }
    break
  }

  if (!baseline || !baseline.ok || !baseline.green) {
    log(`${id}: BASELINE RED — stopping the run. ${baseline ? baseline.summary : 'agent failed'}`)
    results.push({ id, outcome: 'baseline-red', detail: baseline?.summary ?? 'agent failed' })
    stopped = { reason: 'baseline-red', detail: `${id}: ${baseline?.summary ?? 'agent failed'}` }
    break
  }

  // A pull-request baseline is green with the base branch's own failures still
  // red. They are nobody's to fix here, but the run says which they were rather
  // than letting the row read as proved against a wholly green base.
  const baselineUnproven = unprovenNotOurs(baseline)
  if (baselineUnproven.length > 0) {
    const detail = `${id}: the baseline put a failure on the base branch with no run main itself started behind it — ${notOursLines({ notOurs: baselineUnproven }).join(' | ')}`
    log(`${id}: BASELINE RED — stopping the run. ${detail}`)
    results.push({ id, outcome: 'baseline-red', detail })
    stopped = { reason: 'baseline-red', detail }
    break
  }

  const baselineNotOurs = baseline.notOurs ?? []
  if (baselineNotOurs.length > 0) {
    log(`${id}: baseline green apart from ${baselineNotOurs.length} the base branch fails the same way: ${notOursLines(baseline).join(' | ')}`)
    notOursAcrossRun.push({ id, prs: [], notOurs: baselineNotOurs, at: 'baseline' })
  }

  baselineEvidence = `THE BASELINE GATE, run before any edit — every rung below was green then, so a rung red now
is this increment's to fix, even when the failing test's own file is unchanged. Its logs are in
${gateLogs(id, 'baseline')}/, named \`gate-<repo>-<rung>.log\`:
${baselineRungList(baseline)}`

  }

  phase('Plan')

  const planner = enterAt === 'build' ? 'the planner' : 'the plan reader'
  plan = enterAt === 'build' ? await reviewedPlan(id, repos, rowRigour) : await readReviewedPlan(id, repos, rowRigour)

  if (!plan || !plan.ok) {
    log(`${id}: PLAN REFUSED — ${plan ? plan.summary : `${planner} died`}`)
    results.push({ id, ticket: ticket?.key, outcome: 'plan-refused', plan: `${PLANS}/${id}.md`, detail: plan?.summary ?? `${planner} died` })
    stopped = { reason: 'plan-refused', detail: `${id}: ${plan?.summary ?? `${planner} died`}` }
    break
  }

  const planOutsideBranched = repos && plan.repos.filter((r) => !repos.includes(r))
  if (planOutsideBranched && planOutsideBranched.length) {
    log(`${id}: PLAN OUTSIDE BRANCHED REPOS — ${planOutsideBranched.join(', ')}`)
    results.push({ id, ticket: ticket?.key, outcome: 'plan-outside-branched-repos', detail: `plan touches ${planOutsideBranched.join(', ')}, branched only ${repos.join(', ')}` })
    stopped = {
      reason: 'plan-outside-branched-repos',
      detail: `${id}: the plan touches ${planOutsideBranched.join(', ')}, branched only ${repos.join(', ')}`
    }
    break
  }
  log(
    `${id}: ${enterAt === 'build' ? 'planned' : 'plan read back'} — ${plan.repos.join(', ')}; ${plan.behaviourChanges.length} behaviour changes`
  )

  if (enterAt === 'build' || enterAt === 'implement') {

  phase('Implement')

  let mergesAlreadyIn = []
  if (IS_BRANCH && rowMerges.length > 0) {
    const started = await startMerges(id, rowMerges)
    if (!started || !started.ok) {
      results.push(
        await preserveAttempt({
          id,
          ticket,
          workBranch,
          phaseName: 'Implement',
          reason: 'a merge the row asks for could not start',
          evidence: started?.summary ?? 'the merge stage agent died',
          outcome: 'merge-failed',
          detail: started?.summary ?? 'agent failed',
          planReviewed: Boolean(plan?.ok)
        })
      )
      stopped = { reason: 'merge-failed', detail: `${id}: ${started?.summary ?? 'agent failed'}` }
      break
    }
    mergesInProgress = started.merges.filter((entry) => !entry.alreadyMerged)
    mergesAlreadyIn = started.merges.filter((entry) => entry.alreadyMerged)
    log(
      `${id}: merges started — ${started.merges.map((entry) => `${entry.repo}<-${entry.ref} ${entry.alreadyMerged ? 'already in' : `${entry.conflicted.length} conflicted`}`).join(', ')}`
    )
  }
  mergeNote = mergeNoteOf(mergesInProgress)

  const notesReadBy = rules.consistencyReview ? 'the consistency reviewer' : 'the whole-change reviewer'
  const resumedAtImplement = resumedFrom === 'implement' ? resumedAtImplementLine(id, rowAttempt) : ''

  impl = EXECUTOR === 'codex'
    ? await codexStage(id, 'implement', {
        phaseName: 'Implement',
        schema: incrementSchema,
        instructions: `You are implementing increment ${id}. Build the change the plan at ${PLANS}/${id}.md decides.
${PLAN_CONTRACT_FOR_IMPLEMENTOR}${planStandardsLine(plan)}${mustAddressForImplementor(plan)}
${HOUSE_RULES_TO_WRITE}${IS_BRANCH ? implementMergeTask(mergesInProgress, mergesAlreadyIn) : ''}${IS_BRANCH && repos.length === 0 ? WORKSPACE_ONLY_TASK : ''}${FRONTEND_CHANGE_IMPLEMENT_LINE}${specSyncDuty(rowRigour)}${COMPLETION_LINES_DUTY}${BUILD_AS_FAR_AS_IT_GOES}${resumedAtImplement}${workspaceRepoRule()}`,
        workingBranch: workBranch,
        bindings: { gateUnit: codexGateBinding(id, 'implement', builderPhases, repos) }
      })
    : await recoverRunStack(id, 'implement', () => agent(
    `You are the IMPLEMENTOR for increment ${id}. You build the change the plan decides — you do not review it,
and you do not commit it.
${guardrails()}
${HOUSE_RULES_TO_WRITE}
${readIncrement(id)}
${REPO_RULE}${IS_BRANCH ? implementMergeTask(mergesInProgress, mergesAlreadyIn) : ''}${IS_BRANCH && repos.length === 0 ? WORKSPACE_ONLY_TASK : ''}
${readPlan(id)} ${PLAN_CONTRACT_FOR_IMPLEMENTOR}${planStandardsLine(plan)}${mustAddressForImplementor(plan)}
Before you write to a file, read the rules, best-practice and repo docs the plan's section 16 lists for it. Where the
plan lists none for a file you will touch, run \`tim backlog standards --files <repoKey>:<path> --workspace ${TILDE} --json\`
(repeat --files for each file; the repo keys are ${standardsKeys}, and \`workspace\` for this repo) and read every
rules, bestPractice and repoDocs file it lists. Read each one IN FULL with the Read tool: no offset or limit, and never
\`head\`, \`tail\` or \`sed\` over it.${FRONTEND_CHANGE_IMPLEMENT_LINE}
${specSyncDuty(rowRigour)}
${COMPLETION_LINES_DUTY}
${BUILD_AS_FAR_AS_IT_GOES}${resumedAtImplement}

RULES:
- Build the plan's scope: its decisions, homes, rule owners and tests. Do not fix adjacent things you notice — report
  them in notes instead, which ${notesReadBy} reads. Extending a shared test helper, the one
  the plan names or one a new test's set-up needs, is in scope. Never write a local copy of a shared helper's body:
  give the helper an option instead.
- **A page added to a journey breaks the preceding page's E2E spec — fix it in THIS increment.** When your
  change inserts or reorders a page, the tests-repo spec covering the page BEFORE yours still expects the old
  next page. It will pass locally, pass its own repo's checks, and go red in CI or, worse, after merge. On this
  programme that has caught out EVERY add-page increment so far. Update that spec yourself, in the tests repo,
  on the SAME branch name — cross-repo branch parity means the stack serves your branch frontend to your branch
  specs, so your own ladder catches the mismatch in seconds rather than a CI round trip finding it in half an
  hour. An increment that ships a page and leaves a stale spec behind is not finished.
- **Work that belongs to THIS increment gets DONE, never deferred.** The scope fence stops you wandering into
  other people's increments; it is not a licence to leave your own half-finished. If something is in scope and
  you are unsure whether to do it, DO IT — an increment that lands incomplete is worse than one that lands wide.
  Where you genuinely leave something out, say so in notes as \`DEFERRED: <what>\`, on its own line, so the
  orchestrator can find it and check it is tracked. Deferred work that exists only in prose gets lost.
- In a frontend with copy files, every user-facing string goes in copy.en.js AND copy.cy.js with identical
  structure. NO display logic in obligations or the model.
- Write the tests the plan asks for, the integration proof included — they are part of the increment, not optional
  extras. Each proves the behaviour the plan states and fails without the production line it names. Their titles and
  bodies are yours: a title states what its assertions prove.
- STAGE your work (\`git -C ... add\`) but DO NOT COMMIT. Landing is a later step that runs after review.
- If you get stuck on a red step, you get at most 3 self-repair attempts. If still red, stop and report ok:false
  with exactly what is red and what you tried — do NOT thrash, and do NOT weaken a test to make it pass.
${builderGateRule(id, 'implement', builderPhases, repos)}

Return ok, a summary, changedFiles, and notes (anything the reviewers, the judge or the ladder should know,
including anything the increment got wrong and any diagnosis of a red suite you made).
changedFiles: every file you created or edited, each written \`<repoKey>:<repo-relative path>\` with the repo keys
${REPO_KEYS.join(', ')}${IS_BRANCH ? ` (and \`${WORKSPACE_KEY}\` for a file in the workspace repo itself)` : ''} — e.g. \`${REPO_KEYS[0]}:src/server/app/index.js\`. Review is grouped by repo and language from it.`,
    code({ label: `${id} implement`, phase: 'Implement', schema: withStackHeld(incrementSchema) })
  ))

  const implHeld = impl?.stackHeld
  if (implHeld) {
    await stopForHeldStack('implement', 'Implement', implHeld)
    break
  }

  if (!impl || !impl.ok) {
    results.push(
      await preserveAttempt({
        ...attempt,
        phaseName: 'Implement',
        reason: 'the implementor could not finish it',
        evidence: impl?.summary ?? 'the implementor agent died',
        outcome: 'implement-failed',
        detail: impl?.summary ?? 'agent failed',
        planReviewed: Boolean(plan?.ok)
      })
    )
    stopped = { reason: 'implement-failed', detail: `${id}: ${impl?.summary ?? 'agent failed'}` }
    break
  }

  if (EXECUTOR === 'codex') {
    const stray = await offBranch('implement', 'Implement')
    if (stray) {
      results.push(stray)
      stopped = { reason: 'off-branch', detail: `${id} after implement: ${stray.detail}` }
      break
    }
  }

  files = (impl.changedFiles ?? []).filter((f) => !f.endsWith('.log'))
  log(`${id}: implemented, ${files.length} files changed — reviewing`)

  }

  if (enterAt !== 'ladder') {

  phase('Review')

  const reviewTargets = files.length > 0 ? files : ['(no files reported — review the staged diff)']
  const reviewGroups = groupFilesForReview(reviewTargets)
  const styleGroups = reviewGroups.filter((group) => group.language !== DOCS_LANGUAGE)
  const groupBreakdown = reviewGroups.map((group) => `${group.name} (${group.files.length})`).join(', ')
  const reviewShapeLine =
    rules.reviewScope === 'whole'
      ? `one reviewer across ${reviewTargets.length} file(s) in ${reviewGroups.length} group(s) — ${groupBreakdown}`
      : `${reviewGroups.length} review group(s) — ${groupBreakdown}`
  log(`${id}: ${reviewShapeLine}`)

  const groupHeader = (group) => `${group.files.length} file(s) in the ${group.repo} repo (${groupRepoPath(group)}), language
${group.language}. Review EVERY one of them — each file on its own merits, read in full:
${groupFileList(group)}
The \`<repoKey>:\` prefix names the repo; the rest is the path inside it. Report each finding's \`file\` exactly as it
is written in that list, so it can be routed back to this group.`

  const styleReviews = styleGroups.map((group) => () =>
    agent(
      `You are a STYLE REVIEWER for increment ${id}, reviewing ${groupHeader(group)}
${guardrails()}
YOUR PERSONA — read ${SKILLS}/code-style/references/STYLE_FILE_REVIEWER.md IN FULL and follow it. It defines what
you look for and the bundle to judge against. Also read ${SKILLS}/code-style/SKILL.md for the language routing
(Java → modern-java + Javadoc; GDS/Nunjucks → components/styles/patterns; Playwright → playwright; Node → the
16-rule style guide + JSDoc). The persona is written per file: apply it to each file in the list in turn, and load
the bundle once for the group.
CONTEXT: the increment is at \`jq '.increments[] | select(.id=="${id}")' ${BACKLOG_TILDE}\`, and the plan it was
built from at ${PLANS}/${id}.md. See the change with ${groupDiffCommand(group)} for
each file, and compare it with the exemplar the plan names for that file.${mergeNote}
SCOPE: style only — formatting, naming, conventions, idiom, comment discipline, copy structure. Correctness and
security belong to a different reviewer; do not duplicate them.
${HOUSE_RULES_TO_JUDGE}${CHANGE_MAKES_FALSE_RULE}${CATEGORY_RULE}Report ONLY real findings, each with a concrete fix. No praise, no summary of what a file does. If every file is
clean, return an empty findings array.
Return the structured output only.`,
      code({ label: `${id} style:${group.name}`, phase: 'Review', schema: FINDINGS_SCHEMA })
    )
  )

  const formattingNitsLine = rules.styleReviewers
    ? 'Formatting nits belong to a different reviewer — skip them.'
    : "No style reviewer reads this row: the theme's style review reads formatting and layout once its last row lands — skip them. The house rules on comments, names and conventions are still yours."

  const codeReviewerPrompt = ({ reviewing, diffCommand, crossChangeDuties = '' }) => `You are a CODE REVIEWER for increment ${id}, reviewing ${reviewing}
${guardrails()}
${HOUSE_RULES_TO_JUDGE}YOUR PERSONA — read ${SKILLS}/review/references/FILE_REVIEWER.md IN FULL and follow it. Also read
${SKILLS}/review/SKILL.md for the review dimensions. The persona is written per file: apply it to each file in the
list in turn.
CONTEXT: the increment is at \`jq '.increments[] | select(.id=="${id}")' ${BACKLOG_TILDE}\` — its
acceptanceCriteria are what this code is supposed to do, and the header's invariants
(\`jq 'del(.increments)' ${BACKLOG_TILDE}\`) are what it must not break. The plan is at ${PLANS}/${id}.md. See the
change with ${diffCommand} for each file.${mergeNote}
SCOPE: correctness, security, error handling, performance, naming, operability, duplication and TEST QUALITY.
Specifically hunt for:
- behaviour that does not match the increment's acceptanceCriteria, or a behaviour change the plan did not declare
- tests that assert implementation rather than behaviour (toHaveBeenCalledWith on a collaborator is the tell);
  mocks at the module boundary rather than the network boundary
- missing negative/edge cases the acceptance criteria imply
${CODE_REVIEW_LENS}- the traps the plan's risks name, and the programme-specific ones — for example, in a multi-set frontend:
  route-shape vs link-builder confusion (route tables must use the PREFIX-FREE builders; rendered links, redirects
  and form actions must use the PREFIX-BEARING ones), display logic leaking into obligations or the model, and any
  platform-layer file that has learned a set's vocabulary.
${crossChangeDuties ? `${crossChangeDuties}\n` : ''}${CHANGE_MAKES_FALSE_RULE}${CATEGORY_RULE}Report ONLY real findings, each with a concrete failure scenario or, for a code-quality finding, the house rule
it breaks. ${formattingNitsLine}
Return the structured output only.`

  const codeReviews = reviewGroups.map((group) => () =>
    agent(
      codeReviewerPrompt({ reviewing: groupHeader(group), diffCommand: groupDiffCommand(group) }),
      code({ label: `${id} review:${group.name}`, phase: 'Review', schema: FINDINGS_SCHEMA })
    )
  )

  const consistencyDuties = `${planDecisionReviewRule(plan)}
${implementorNotesForReview(impl.notes)}
${specReviewRule(impl.notes)}
${completionReviewRule(impl.notes)}`

  const wholeChangeDuties = `${planDecisionReviewRule(plan)}
${implementorNotesForReview(impl.notes)}`

  const WHOLE_CHANGE_LABEL = 'whole'

  const wholeChangeHeader = `the WHOLE change: ${reviewTargets.length} file(s) across every repo it touches. Review EVERY one of them —
each file on its own merits, read in full:
${reviewTargets.map((file) => `- ${file}`).join('\n')}
The \`<repoKey>:\` prefix names the repo; the rest is the path inside it (${repoPathList(FILE_REPO_KEYS)}).
Report each finding's \`file\` as \`<repoKey>:<repo-relative path>\`, and for a file in that list exactly as it is
written there. A duty below may take you to a file the list does not name — openspec/, a doc, a recipe: report it
at its own path.
${rules.styleReviewers ? 'You are the only code reviewer of this change, beside a style reviewer per (repo, language) group' : 'You are the only reviewer of this change'}, so read it ACROSS files as well as file by file. These are yours too:
${CROSS_FILE_HUNT}.
No consistency reviewer runs beside you either, so where another prompt leaves a judgement to that reviewer — the
implementor's notes and the plan's own decisions — it is yours. The spec sync and the probes and docs lines are not:
the ladder judges what those lines claim at this rigour.`

  const wholeChangeDiffCommands = [...new Map(reviewGroups.map((group) => [group.repo, groupDiffCommand(group)]))]
    .map(([repo, command]) => `- in ${repo}: ${command}`)
    .join('\n')

  const wholeChangeReview = () =>
    agent(
      codeReviewerPrompt({
        reviewing: wholeChangeHeader,
        diffCommand: `each file's own repo:\n${wholeChangeDiffCommands}`,
        crossChangeDuties: wholeChangeDuties
      }),
      think({ label: `${id} review:${WHOLE_CHANGE_LABEL}`, phase: 'Review', schema: FINDINGS_SCHEMA })
    )

  const consistencyReview = () =>
    recoverRunStack(id, 'consistency', () => agent(
      `You are the CONSISTENCY REVIEWER for increment ${id} — you look ACROSS the whole change, not at one file.
${guardrails()}
${HOUSE_RULES_TO_JUDGE}YOUR PERSONA — read ${SKILLS}/review/references/CONSISTENCY_REVIEWER.md IN FULL and follow it.
CONTEXT: increment at \`jq '.increments[] | select(.id=="${id}")' ${BACKLOG_TILDE}\`; plan at ${PLANS}/${id}.md;
the whole change via \`git -C ${TILDE}/<repoPath> diff --staged\` in EVERY repo the plan names.${mergeNote}${IS_BRANCH && repos.length === 0 ? WORKSPACE_REVIEW_LINE : ''}
${REPO_DOCS_STEP}LOOK FOR: ${OUTSIDE_THE_DIFF}; an obligation with no schema field behind it or a schema field nothing
writes; a move or new file the plan listed that did not happen; and the plan's section 5 — run each check it names and
report any that fails as a finding. A check in a form GUARD RAILS lists as DENIED is not run: report it as a finding
naming the plan. ${SECTION_5_STACK_LINE}
ACROSS FILES, these are yours:
${CROSS_FILE_HUNT}.
Compare a reimplemented pattern with the exemplar the plan names. A registration without its twin is a page in
dispatch but not in the contract table, a feature in features/index.js but not evaluation.js, copy.en.js without the
matching copy.cy.js key. THE CONTRACT BETWEEN REPOS is what each consumer (a frontend, say) sends and expects against
what its provider (a backend or a stub) accepts and returns, with the tests or performance-tests repo exercising the
slice through it.
${consistencyDuties}
${CHANGE_MAKES_FALSE_RULE}${CATEGORY_RULE}Write each finding's \`file\` as \`<repoKey>:<repo-relative path>\` (repo keys ${REPO_KEYS.join(', ')}), so it can be
routed to the right verifier.
${RUN_STACK_RULE}
Return the structured output only.`,
      think({ label: `${id} consistency`, phase: 'Review', schema: withStackHeld(FINDINGS_SCHEMA) })
    ))

  const STYLE_PERSONA = `${SKILLS}/code-style/references/STYLE_FILE_REVIEWER.md`
  const CODE_PERSONA = `${SKILLS}/review/references/FILE_REVIEWER.md`
  const CONSISTENCY_PERSONA = `${SKILLS}/review/references/CONSISTENCY_REVIEWER.md`
  const personasOf = (group) =>
    group.language === DOCS_LANGUAGE || !rules.styleReviewers ? [CODE_PERSONA] : [STYLE_PERSONA, CODE_PERSONA]

  const codexReview = (slug, personas, reviewFiles, instructions) => () =>
    codexStage(id, 'review', {
      phaseName: 'Review',
      schema: FINDINGS_SCHEMA,
      slug,
      instructions,
      workingBranch: workBranch,
      bindings: { personas: personas.join(', '), reviewFiles }
    }).then((result) => ({ slug, result }))

  const codexGroupReviews = reviewGroups.map((group) =>
    codexReview(
      `review-${group.name}`,
      personasOf(group),
      group.files.join(', '),
      `Review ONE GROUP of the staged, uncommitted change for increment ${id}: ${groupHeader(group)}
${HOUSE_RULES_TO_JUDGE}${CHANGE_MAKES_FALSE_RULE}${CATEGORY_RULE}Apply every persona bound to <personas>, and no other. Another Codex run reviews each other group, and a consistency
run looks across the whole change, so report findings on this group's files only. Beside what the code persona names,
hunt for:
${CODE_REVIEW_LENS}${mergeNote}${IS_BRANCH && isWorkspaceGroup(group) ? WORKSPACE_REVIEW_LINE : ''}${workspaceRepoRule()}`
    )
  )

  const codexConsistencyReview = codexReview(
    'review-consistency',
    [CONSISTENCY_PERSONA],
    `${WHOLE_CHANGE} — every file staged or committed on ${workBranch} in every repo`,
    `${HOUSE_RULES_TO_JUDGE}${CHANGE_MAKES_FALSE_RULE}${CATEGORY_RULE}Review the WHOLE staged, uncommitted change for increment ${id} ACROSS files and repos. Apply the persona bound to
<personas>, and no other: other Codex runs review each (repo, language) group file by file.
${REPO_DOCS_STEP}Hunt for ${OUTSIDE_THE_DIFF}. Hunt too for
${CROSS_FILE_HUNT}.
Then run each check the plan's section 5 names, reporting any that fails as a finding. ${CODEX_SECTION_5_STACK_LINE}
${consistencyDuties}${mergeNote}${IS_BRANCH && repos.length === 0 ? WORKSPACE_REVIEW_LINE : ''}${workspaceRepoRule()}`
  )

  const codexWholeChangeReview = codexReview(
    `review-${WHOLE_CHANGE_LABEL}`,
    rules.styleReviewers ? [STYLE_PERSONA, CODE_PERSONA] : [CODE_PERSONA],
    reviewTargets.join(', '),
    `Review the WHOLE staged, uncommitted change for increment ${id}, every file bound to <reviewFiles>, across files and
repos. Apply ${rules.styleReviewers ? 'every persona' : 'the persona'} bound to <personas>, and no other: you are the only review run for this increment, so the
judgements another prompt leaves to a consistency reviewer are yours — except the spec sync and the probes and docs
lines, which the ladder judges at this rigour.
${HOUSE_RULES_TO_JUDGE}${CHANGE_MAKES_FALSE_RULE}${CATEGORY_RULE}Beside what the persona names, hunt for:
${CODE_REVIEW_LENS}ACROSS FILES, these are yours too:
${CROSS_FILE_HUNT}.
${wholeChangeDuties}${mergeNote}${IS_BRANCH && repos.length === 0 ? WORKSPACE_REVIEW_LINE : ''}${workspaceRepoRule()}`
  )

  const claudeReviewStages =
    rules.reviewScope === 'whole'
      ? [...(rules.styleReviewers ? styleReviews : []), wholeChangeReview]
      : [
          ...(rules.styleReviewers ? styleReviews : []),
          ...codeReviews,
          ...(rules.consistencyReview ? [consistencyReview] : [])
        ]

  const codexReviewStages =
    rules.reviewScope === 'whole'
      ? [codexWholeChangeReview]
      : [...codexGroupReviews, ...(rules.consistencyReview ? [codexConsistencyReview] : [])]

  const codexReviewResults = async () => {
    const runs = await parallel(codexReviewStages)
    const failed = runs.filter((run) => !run.result).map((run) => run.slug)
    return { results: runs.map((run) => run.result), failed }
  }

  const reviewed = EXECUTOR === 'codex'
    ? await codexReviewResults()
    : { results: await parallel(claudeReviewStages), failed: [] }

  if (reviewed.failed.length > 0) {
    results.push(
      await preserveAttempt({
        ...attempt,
        phaseName: 'Review',
        reason: 'a review stage produced no result',
        evidence: reviewed.failed.map((slug) => codexNoResult(id, slug)).join(' | '),
        outcome: 'review-failed',
        detail: `no result from ${reviewed.failed.join(', ')}`,
        planReviewed: Boolean(plan?.ok)
      })
    )
    stopped = { reason: 'review-failed', detail: `${id}: no result from ${reviewed.failed.join(', ')}` }
    break
  }

  const reviewHeld = reviewed.results.find((result) => result?.stackHeld)?.stackHeld
  if (reviewHeld) {
    await stopForHeldStack('consistency', 'Review', reviewHeld)
    break
  }

  if (EXECUTOR === 'codex') {
    const stray = await offBranch('review', 'Review')
    if (stray) {
      results.push(stray)
      stopped = { reason: 'off-branch', detail: `${id} after review: ${stray.detail}` }
      break
    }
  }

  rawFindings = reviewed.results.filter(Boolean).flatMap((r) => r.findings ?? [])
  log(`${id}: ${rawFindings.length} raw findings`)

  if (rawFindings.length > 0) {
    const numbered = rawFindings.map((finding, index) => ({ ...finding, n: index + 1 }))
    if (rules.verifyFindings) {
      phase('Verify findings')
      const verified = await verifyFindingGroups(id, groupFindingsForVerification(numbered), {
        phaseName: 'Verify findings',
        labelOf: (group) => `${id} verify:${group.name}`,
        promptOf: (group) =>
          verifierPrompt({
            subject: `increment ${id}`,
            group,
            diffCommand: groupDiffCommand(group),
            criteria: `the increment's acceptanceCriteria\n(\`jq '.increments[] | select(.id=="${id}")' ${BACKLOG_TILDE}\`)`,
            mergeNote
          })
      })
      confirmed = verified.confirmed
      refuted = verified.refuted
      refutedFindings.push(...refuted)
      log(`${id}: ${confirmed.length}/${rawFindings.length} findings survived verification`)
      for (const record of refuted) log(`${id}: REFUTED ${describeRefuted(record)}`)
    } else {
      confirmed = numbered
      log(`${id}: ${confirmed.length} finding(s) go to the judge unverified — no verifier runs at this row's rigour`)
    }
  }

  if (confirmed.length > 0) {
    phase('Judge')
    judgement =
      (await agent(
        judgePrompt({
          id,
          subject: `increment ${id}`,
          context: readIncrement(id),
          confirmed,
          repoKeys: repos ?? [],
          verified: rules.verifyFindings,
          diffCommands: wholeChangeDiffCommands
        }),
        think({ label: `${id} judge`, phase: 'Judge', schema: JUDGEMENT_SCHEMA })
      )) ?? judgement
    if (!rules.verifyFindings) {
      rejected = (judgement.decisions ?? [])
        .filter((decision) => decision.call === 'reject')
        .map((decision) => judgeRejectionRecord(id, decision))
      refutedFindings.push(...rejected)
      for (const record of rejected) log(`${id}: REJECTED ${describeRefuted(record)}`)
    }
  }

  const codexFix = async ({ stage, ruledFixes, treeDuty }) => {
    const result = await codexStage(id, 'fix', {
      phaseName: 'Fix',
      schema: FIX_SCHEMA,
      slug: stage,
      instructions: `THE RULED FIXES for increment ${id} — apply exactly these, in order:\n${ruledFixes}

${treeDuty}${HOUSE_RULES_TO_WRITE}
${STAGE_EVERY_EDIT}
${baselineEvidence}

THE IMPLEMENTOR'S NOTES — a diagnosis it already made is yours to use:
${impl.notes || '(none)'}

${SPEC_SYNC_FIX_LINE}
${COMPLETION_LINES_FIX}${mergeNote}${workspaceRepoRule()}`,
      workingBranch: workBranch,
      bindings: { gateUnit: codexGateBinding(id, stage, builderPhases, repos) }
    })
    if (!result) {
      results.push(
        await preserveAttempt({
          ...attempt,
          phaseName: 'Fix',
          reason: 'the fix stage produced no result',
          evidence: codexNoResult(id, stage),
          outcome: 'fix-failed',
          detail: codexNoResult(id, stage),
          planReviewed: Boolean(plan?.ok)
        })
      )
      stopped = { reason: 'fix-failed', detail: `${id}: ${codexNoResult(id, stage)}` }
      return { stopped: true }
    }
    const stray = await offBranch(stage, 'Fix')
    if (stray) {
      results.push(stray)
      stopped = { reason: 'off-branch', detail: `${id} after ${stage}: ${stray.detail}` }
      return { stopped: true }
    }
    return { result }
  }

  const claudeFix = async ({ stage, label, ruledFixes, treeDuty }) => {
    const result = await recoverRunStack(id, stage, () => agent(
      `You are the FIXER for increment ${id}. Apply EXACTLY the ruled fixes below — no more, no less.
${guardrails()}
${HOUSE_RULES_TO_WRITE}
YOUR PERSONA — read ${SKILLS}/review/references/REVIEW_ITEM_FIXER.md IN FULL and follow it. For any fix that is
purely stylistic also read ${SKILLS}/code-style/references/STYLE_IMPLEMENTOR.md.
${readIncrement(id)}${mergeNote ? `${mergeNote}\n` : ''}
THE RULED FIXES:
${ruledFixes}

${treeDuty}${FIX_RULES}
${SPEC_SYNC_FIX_LINE}
${COMPLETION_LINES_FIX}
${builderGateRule(id, stage, builderPhases, repos)}
${baselineEvidence}
If a rung goes red for a reason that is not your fix — a port held, an environment variable — write the diagnosis
and whatever got it green in notes. The ladder runs after you and is given your notes.
Return the structured output only.`,
      code({ label, phase: 'Fix', schema: withStackHeld(FIX_SCHEMA) })
    ))
    const held = result?.stackHeld
    if (held) {
      await stopForHeldStack(stage, 'Fix', held)
      return { stopped: true }
    }
    return { result }
  }

  const applyFixes = (fix) => (EXECUTOR === 'codex' ? codexFix(fix) : claudeFix(fix))

  const reviewFixHunks = (ruledFixes, fix) =>
    agent(
      fixHunksReviewPrompt({ subject: `increment ${id}`, ruledFixes, fix, mergeNote }),
      code({ label: `${id} fix review`, phase: 'Fix', schema: CODE_QUALITY_FINDINGS_SCHEMA })
    )

  if (judgement.fixNow.length > 0) {
    phase('Fix')
    log(`${id}: judge ruled ${judgement.fixNow.length} fixes`)
    const ruledFixes = judgement.fixNow.map((f, i) => `${i + 1}. ${f}`).join('\n')
    const firstFix = await applyFixes({ stage: 'fix', label: `${id} fix`, ruledFixes, treeDuty: TREES_BEFORE_FIX_DUTY })
    if (firstFix.stopped) break
    fixResult = firstFix.result

    if (fixResult) {
      const fixReview = await reviewFixHunks(ruledFixes, fixResult)
      if (!fixReview) log(`${id}: the style re-review of the fixer's hunks returned no result — going on to the ladder`)
      fixReviewFindings = (fixReview?.findings ?? []).filter(isCodeQuality)
      if (fixReviewFindings.length > 0) {
        log(`${id}: the style re-review found ${fixReviewFindings.length} code-quality finding(s) in the fixer's hunks — sending them back once`)
        const secondFix = await applyFixes({
          stage: 'fix-2',
          label: `${id} fix 2`,
          ruledFixes: fixesForReviewFindings(fixReviewFindings),
          treeDuty: ''
        })
        if (secondFix.stopped) break
        fixResult = withSecondFix(fixResult, secondFix.result)
      }
    }
  }

  }

  const fixerReport = () => {
    if (fixResult) return `${fixResult.summary}\n  notes: ${fixResult.notes || '(none)'}`
    if (enterAt === 'ladder') return 'no fix stage ran: this attempt was restored with its fixes already in it'
    if (judgement.fixNow.length > 0) return 'the fix stage returned no result'
    return 'no fix stage ran: the judge ruled nothing fix-now'
  }

  const earlierFindings = `WHAT EARLIER STAGES ALREADY FOUND — read it before your first rung. A diagnosis already made is yours to use,
not to make again; where it says what got a rung green, start from that.
IMPLEMENTOR — ${impl.summary}
  notes: ${impl.notes || '(none)'}
FIXER — ${fixerReport()}`

  phase('Ladder')

  const ladder = await recoverRunStack(id, 'ladder', () => agent(
    `You are the VERIFIER for increment ${id}. Run its ladder and report honestly.
${guardrails()}
${HOUSE_RULES_TO_REPAIR}
${readIncrement(id)}
${readPlan(id)}
${earlierFindings}${mergeNote ? `${mergeNote}\nA path still unresolved (${UNRESOLVED_CHECK} prints it) is a failure, never a skip.` : ''}

${GATE_RULE}

${baselineEvidence}

TASK — the ladder, IN ORDER. Every rung runs here, after the fix stage, even one the implementor or fixer already
ran green: their runs are evidence, not proof.
${ladderAwakeStep(id)}
${ladderGateStep(rowGatePhases, gateLogs(id, 'ladder'), undefined, branchGateRepoKeys(repos ?? []))}
2. THE INCREMENT'S OWN CHECKS. The plan's section 5, "Invariants to prove", then its section 6, "Increment-specific
   checks beyond the gate", as the plan writes them, each to its own log under ${WORKAREA_TILDE}/logs/ named
   \`${id}-ladder-<step>.log\`, reading each log ONCE. These are the only commands you choose to run.
   ${LADDER_STACK_LINE}
   A check in a form GUARD RAILS lists as DENIED is a plan defect: never rewrite it into another form to get round
   the deny list. Put "denied form: <command>" in failures[] and go on to the next check.
   The plan states decisions, not a script. A plan check that only fails because the implementor or fixer departed
   from the plan for a stated reason (a review finding, a red rung) — a file the plan said stays untouched, a home
   it moved — is a note, not a failure: say so in your summary, with the departure and its reason, and leave it out
   of failures[]. A check of behaviour (the page does X, the spec says Y) stays pass or fail.
${ladderSpecStep(id, impl.notes, fixResult ? fixResult.notes : null, rowRigour)}
${ladderCompletionStep(impl.notes, fixResult ? fixResult.notes : null, rowRigour)}
3. COMPARE EVERY RED RUNG WITH THE BASELINE by its repo and name. A rung green at baseline and red now is this
   increment's to fix — repair it, or diagnose it and name the cause in failures[]. "Pre-existing" is not available
   for a gate rung: every one was green at baseline. A plan check has no baseline, and the same holds for it.
4. COVERAGE. For every repo with staged changes (\`git -C ${TILDE}/<repoPath> diff --staged --stat\`), the gate must
   have run at least one rung. A changed repo with none is a failure — "not gated: <repo>" — not a skip. ${
     rowGatePhases.includes('e2e')
       ? `Where the
   slice changes anything a user or another system can see, its integration proof (the plan's section 4) must be a
   spec in the tests repo that the gate's E2E rung ran; if the plan has none, that is a failure, not a skip.`
       : `This row's
   gatePhases leave out e2e: its end-to-end proof belongs to another row, so do not fail it for want of one.`
   }
- REPAIRS. You get at most 3 across the whole ladder. A repair normally fixes the CODE — never weaken, skip or delete
  a test to get green, and never mark a rung green that was not. A red format rung is repaired by running the repo's
  \`format\` script, never by editing the check. After a repair, re-run the gate phase that was red, and the unit
  phase as well when the red phase was not unit — a repair edits source, and unit carries format and lint — then the
  plan's checks again. Green means the latest run of every phase and every check passed, with no
  repair after it.
- ${STAGE_EVERY_EDIT} A repair, a \`format\` run included, is an edit.
- **The one exception: an assertion that is wrong about the framework, not about the application.** A test can
  itself be the defect — most often an exact-text assertion against a component that renders more than the text
  it was given, such as a GDS macro that prepends visually-hidden fallback text. Correcting such an assertion is
  NOT weakening it, and you may do it, but ONLY when all four hold: the application renders the right thing and
  you can cite the evidence (the accessible-tree snapshot in \`test-results/*/error-context.md\`, or the rendered
  markup); the assertion could never have passed against correct output; other consumers of the same component
  in this repo do not assert it that way either; and the corrected assertion still pins the same behaviour, in
  the same place, as tightly. Then say plainly in your summary which assertion you corrected and why it was
  unpassable. If any of the four does not hold, the test is catching a real defect — fix the code instead.
  This matters because a browser suite is run by nobody else: the implementor cannot run it, so an assertion
  authored wrongly against a browser-only component reaches you and stops here unless you can correct it.
- Where the plan's checks name more than one leg — a platform change that must leave every consumer still working —
  run every leg, not just the one your increment was aimed at.
- For a red E2E rung, read \`test-results/*/error-context.md\` in the tests repo rather than grepping the rung's log.
  Journey E2E specs on a fresh stack are known to be flaky with transient 500s in beforeEach that recover on retry —
  a green rung whose only retries are those IS a pass, but say so explicitly. That exception covers nothing else. A
  spec that hit "Test timeout of …ms exceeded", even once and even if its retry passed, is a failure you repair: the
  journey it drives no longer fits its time budget, and every row that lengthens the journey makes it worse until a
  later baseline goes red. Read the trace's request timings first. If this increment made a request slow, fix the
  code. If the spec simply drives more of the journey than its budget holds, give it \`test.slow()\` as the tests
  repo's other full-journey specs do, and never cut a step or an assertion to make it fit.
- A FIT rung whose planned port is held moves to the next free port, and the rung's \`ports\` name the holder. It
  fails only when no port from its planned one upwards is free. A rung that cannot run fails with its reason. Never
  kill a port's holder and never start or stop the stack to clear it: record the reason in failures[] and set
  green:false. Where the gate's \`result.stack.held\` is not null (the e2e rungs' stack lease), return \`stackHeld\` as
  THE GATE rule says.
${RUN_STACK_RULE}
LAST, before you report, green or red: \`${awakeCommand(id, { release: true })}\`. It lets the machine sleep again.
In ran[], list every gate rung as \`<repo> <name>\`, every plan check and every spec check you ran. In failures[], one
line per red rung or check, with its reason and its log.
Report green:true ONLY if every rung and every check actually ran and actually passed, with no repair after it. A
plan check noted as a stated departure counts as passed: it never by itself turns a green gate red.
Return the structured output only.`,
    code({ label: `${id} ladder`, phase: 'Ladder', schema: withStackHeld(LADDER_SCHEMA) })
  ))

  phase('Land')

  const ladderHeld = ladder?.stackHeld
  if (ladderHeld) {
    await stopForHeldStack('ladder', 'Ladder', ladderHeld)
    break
  }

  if (!ladder || !ladder.green) {
    results.push(
      await preserveAttempt({
        ...attempt,
        phaseName: 'Land',
        reason: 'red verification ladder',
        evidence: ladder ? (ladder.failures ?? []).join(' | ') : 'verifier agent failed',
        outcome: 'ladder-red',
        detail: ladder?.summary ?? 'verifier failed',
        planReviewed: Boolean(plan?.ok)
      })
    )
    log(`${id}: attempt preserved — stopping the run so the failure is not built on top of`)
    stopped = { reason: 'ladder-red', detail: `${id}: ${ladder?.summary ?? 'verifier failed'}` }
    break
  }

  const strayBeforeLand = await offBranch('land', 'Land')
  if (strayBeforeLand) {
    results.push(strayBeforeLand)
    stopped = { reason: 'off-branch', detail: `${id} before land: ${strayBeforeLand.detail}` }
    break
  }

  phase('Land')

  const workspaceFiles = [...(impl.changedFiles ?? []), ...(fixResult?.changedFiles ?? [])].filter((file) =>
    file.startsWith(`${WORKSPACE_KEY}:`)
  )
  workspaceEdits = IS_BRANCH
    ? workspaceFiles.filter((file) => !withoutWorkspacePrefix(file).startsWith('openspec/'))
    : []

  land = IS_BRANCH
    ? await agent(
        branchLandPrompt(id, plan?.behaviourChanges, mergesInProgress),
        light({ label: `${id} land`, phase: 'Land', schema: BRANCH_LAND_SCHEMA })
      )
    : await agent(
    `Increment ${id} is implemented, reviewed, judged and verified green. COMMIT IT.
${guardrails()}
${REPO_RULE}
${SET_ROW_RULE}
TASK:
1. ${changedReposRule(id, 'land', workBranch)} The increment's title, for the commit subject:
   \`jq -r '.increments[] | select(.id=="${id}") | .title' ${BACKLOG_TILDE}\`.
2. Every repo you are about to commit in must have \`onBranch\` true in that file. Where it is false, STOP and report
   landed:false naming the repo and its \`branch\`, and change nothing in it. Do not commit and do not "fix it up
   after": a commit made on the base branch is one \`git push\` away from being on the base branch for good, with no
   PR, no CI and no review behind it. That has happened here once already.
${stageTheWholeChangeStep(3, 'the increment')}
4. Commit with a conventional message: \`<type>(${SCOPE}): <increment title>\` — \`feat\` or \`fix\` when the
   behaviour changes below are not empty, otherwise the type the increment's \`kind\` implies — a body saying what
   changed and naming the increment id and its ticket \`${ticket?.key}\`. No trailer.
   Behaviour changes, from the plan: ${plan?.behaviourChanges?.length ? plan.behaviourChanges.map((b) => `\n   - ${b}`).join('') : 'none'}
   A slice across several repos gets ONE commit per repo, each with the same subject.
${specLandStep()}${workspaceLandStep(workspaceFiles)}
5. Do NOT push. A later stage owns that.
6. Record it: \`${setRow(id, `--commit "<sha, or several ${LAND_ORDER}, space separated>"`)}\`. Leave the status alone — this increment is not done until its PRs are merged.
Report the commit SHA. For several repos report each, ${LAND_ORDER}, space separated.
Return the structured output only.`,
    light({ label: `${id} land`, phase: 'Land', schema: LAND_SCHEMA })
  )

  if (land?.landed && buildsWorkspace()) {
    const read = await readWorkspaceCommit(id)
    const readable = read && read.exitCode === 0
    const settled = readable ? workspaceLeaks(committedPathsOf(read.stdout), workspaceFiles) : { leaked: [], toLookUp: [] }
    const lookedUp = readable ? await carriedAmong(id, settled.toLookUp) : []
    const leaked = [...settled.leaked, ...(lookedUp ?? [])]
    if (!readable || lookedUp === null || leaked.length > 0) {
      const detail = !readable
        ? `${id}: could not read what the workspace repo's commit holds (${read ? `git exited ${read.exitCode}: ${String(read.stdout ?? '').slice(0, 300)}` : 'the reader agent died'}), so nothing is pushed. Check the commit on ${workBranch} by hand, then run again`
        : lookedUp === null
          ? `${id}: could not tell whether the workspace carried ${settled.toLookUp.join(', ')} from before the increment, because ${workspaceInIncrement.listedIn ? `${carriedListFile()} could not be read` : 'tim build start named no file listing what it carried'}. Nothing is pushed. Check the commit on ${workBranch} by hand, then run again`
          : `${id}: the workspace repo's commit holds ${leaked.join(', ')}, which ${leaked.length === 1 ? 'is' : 'are'} not this increment's. Nothing is pushed: take ${leaked.length === 1 ? 'it' : 'them'} out of the commit on ${workBranch} by hand, then run again`
      log(`${id}: LAND LEAKED — ${detail}`)
      results.push({ id, ticket: ticket?.key, branch: workBranch, outcome: 'land-leaked', commit: land.commit, detail, findings: findingCounts() })
      stopped = { reason: 'land-leaked', detail }
      break
    }
  }

  if (!land || !land.landed) {
    results.push({
      ...(await preserveAttempt({
        ...attempt,
        phaseName: 'Land',
        reason: 'the land stage could not commit it',
        evidence: land?.summary ?? 'the land agent died',
        outcome: 'land-failed',
        detail: land?.summary ?? 'agent failed',
        planReviewed: Boolean(plan?.ok)
      })),
      findings: findingCounts()
    })
    stopped = { reason: 'land-failed', detail: `${id}: ${land?.summary ?? 'agent failed'}` }
    break
  }

  if (IS_BRANCH && !land.pushed && land.pushBlocked === 'quality-gate' && CI_FIX_ATTEMPTS > 0) {
    land = await pushPastTheQualityGate({ id, land, plan })
  }

  if (IS_BRANCH && !land.pushed) {
    log(`${id}: PUSH FAILED — ${land.summary}`)
    const recorded = await recordBlockedAttempt(id, land.commit, Boolean(plan?.ok))
    const detail = recorded?.ok
      ? land.summary
      : `${land.summary} The attempt could not be recorded (${recorded?.summary ?? 'the agent died'}), so set it by hand before the next run: the row records a commit that is not on the branch, and a commit alone resumes at the pull request stage.`
    results.push({ id, branch: workBranch, outcome: 'push-failed', commit: land.commit, detail, findings: findingCounts() })
    stopped = { reason: 'push-failed', detail: `${id}: ${detail}` }
    break
  }

  const leftAfterLand = await leftUncommittedAfter(id, {
    stage: 'land stage',
    slug: 'land',
    phaseName: 'Land',
    rowRepos: repos
  })
  if (leftAfterLand) {
    const left = leftUncommittedStop({ id, ticket: ticket?.key, branch: workBranch, commit: land.commit, left: leftAfterLand, findings: findingCounts() })
    results.push(left.result)
    stopped = left.stopped
    break
  }

  specPrefixesOfRow = {
    planned: plan.specPrefixes ?? [],
    written: inPrefixOrder([...specPrefixesIn(impl.notes), ...specPrefixesIn(fixResult?.notes)])
  }
  }

  const findings = findingCounts()
  const judgementCalls = judgement.decisions.map((d) => `${d.call}: ${d.what}`)

  const prList = (list) => list.map((p) => `${p.repo}: ${p.url}`).join('\n')

  const leftUncommittedAfterCiFix = async (attempt, ciFixStages) => {
    const committed = ciFixStages.some((stage) => (stage?.commits ?? []).some((commit) => commit?.sha))
    if (!committed) return null
    return leftUncommittedAfter(id, { stage: `CI fix ${attempt}`, slug: `ci-fix-${attempt}`, phaseName: 'CI', rowRepos: repos })
  }
  let leftAfterCiFix = null

  let prs = []
  let mainRunsGreenByJobs = []
  let mergedCommits = []

  finish: {
    if (IS_BRANCH) {
      let ci = null
      let ciAttempt = 0

      if (repos.length > 0) {
        phase('Pull request')
        const found = await agent(
          findPrsPrompt(id, repos),
          light({ label: `${id} pr`, phase: 'Pull request', schema: BRANCH_PR_SCHEMA })
        )
        if (!found || !found.ok || (found.prs ?? []).length === 0) {
          const missing = found?.missing ?? []
          const reason = missing.length > 0 ? 'no-open-pr' : 'pr-failed'
          const detail =
            missing.length > 0
              ? `no open pull request for ${workBranch} in ${missing.join(', ')}, and this lifecycle never raises one. ${found.summary}`
              : found?.summary ?? 'agent failed'
          log(`${id}: PR STAGE FAILED (${reason}) — ${detail}`)
          results.push({ id, branch: workBranch, outcome: reason, detail, findings })
          stopped = { reason, detail: `${id}: ${detail}` }
          break
        }
        prs = found.prs
        log(`${id}: found ${prs.length} open PR(s) on ${workBranch} — ${prs.map((p) => p.url).join(' ')}`)

        if (rowAwaitsCi) {
          phase('CI')
          const watchOnBranch = () =>
            agent(
              branchWatchPrompt(id, prList(prs)),
              light({ label: `${id} ci watch`, phase: 'CI', schema: BRANCH_CI_SCHEMA })
            )

          ci = await watchOnBranch()
          while ((!ci || !ci.green) && !stopsBeforeAFix(ci) && !onlyNotOurs(ci) && ciAttempt < CI_FIX_ATTEMPTS) {
            ciAttempt += 1
            log(`${id}: CI RED — fix attempt ${ciAttempt} of ${CI_FIX_ATTEMPTS}`)
            logUnprovenBaseClaims(id, ci)
            const seen = ci
              ? redChecksOf(ci).map((failure, index) => `${index + 1}. ${failure}`).join('\n') || ci.summary
              : 'the watcher agent died — go and read the checks yourself'
            const fix = await agent(
              branchCiFixPrompt(id, ciAttempt, prList(prs), seen, plan),
              code({ label: `${id} ci fix ${ciAttempt}`, phase: 'CI', schema: BRANCH_CI_FIX_SCHEMA })
            )
            const styleFix = await reviewThenStyleFixCiCommits({ id, attempt: ciAttempt, fix, branch: BASE_BRANCH, commitNames: `increment ${id}` })
            leftAfterCiFix = await leftUncommittedAfterCiFix(ciAttempt, [fix, styleFix])
            if (leftAfterCiFix) break
            ci = await watchOnBranch()
          }

          if (leftAfterCiFix) {
            const left = leftUncommittedStop({ id, branch: workBranch, commit: land?.commit, left: leftAfterCiFix, prs: prs.map((p) => p.url), findings })
            results.push(left.result)
            stopped = left.stopped
            break
          }

          if (ci?.stopReason === PR_CONFLICT) {
            const conflict = conflictStop(id, ci, workBranch, { prs: prs.map((p) => p.url), ciFixAttempts: ciAttempt, findings })
            results.push(conflict.result)
            stopped = conflict.stopped
            break
          }

          if (onlyNotOurs(ci)) {
            const lines = notOursLines(ci)
            log(`${id}: red on the base branch too, so not this increment's — carrying the theme on. ${lines.join(' | ')}`)
            await noteNotOursOnPrs(id, prs, lines)
            notOursAcrossRun.push({ id, prs: prs.map((p) => p.url), notOurs: ci.notOurs })
          }

          if (!ci || (!ci.green && !onlyNotOurs(ci))) {
            const detail = ci
              ? [ci.blocked, ...redChecksOf(ci)].filter((line) => line && line !== 'none').join(' | ')
              : 'ci watcher agent died'
            log(`${id}: CI STILL RED after ${ciAttempt} fix attempt(s) — stopping. PRs untouched: ${prs.map((p) => p.url).join(' ')}`)
            results.push({
              id,
              branch: workBranch,
              outcome: 'ci-red',
              stopReason: ci?.stopReason ?? 'not-set',
              prs: prs.map((p) => p.url),
              ciFixAttempts: ciAttempt,
              detail: detail || 'ci did not go green',
              findings
            })
            stopped = { reason: 'ci-red', detail: `${id}: ${detail || 'ci did not go green'}. PRs untouched: ${prs.map((p) => p.url).join(' ')}` }
            break
          }
        }
      }

      phase('Done')
      const recordPaths = rowRecordPaths(id, workspaceEdits)
      const codePaths = reportedCodePaths(workspaceEdits)
      const doneOnBranch = await markDoneOnBranch(id, land?.commit, recordPaths, codePaths)
      if (!doneOnBranch || !doneOnBranch.ok) {
        const why = doneOnBranch?.summary ?? 'agent failed'
        const detail = doneOnBranch?.markedDone
          ? `${why}. The row is marked done, but the workspace is not committed and pushed: commit ${[...recordPaths, ...codePaths].join(', ')} and every path \`${WORKSPACE_CHANGES_COMMAND}\` lists, by explicit path on ${workBranch}, and push it before the next run, or its main sync finds the workspace dirty`
          : `${why}. The push stands`
        log(`${id}: ${doneOnBranch?.markedDone ? 'RECORD NOT COMMITTED' : 'NOT MARKED DONE'} — ${detail}`)
        results.push({ id, branch: workBranch, outcome: 'done-failed', prs: prs.map((p) => p.url), detail, findings })
        stopped = { reason: 'done-failed', detail: `${id}: ${detail}` }
        break
      }

      const ciOutcome = () => {
        if (repos.length === 0) return 'none: the row changes no backlog repo'
        if (!rowAwaitsCi) return 'not awaited: the row sets awaitCi false'
        if (onlyNotOurs(ci)) {
          return `red on the base branch too, so not this row's: ${notOursLines(ci).join('; ')}`
        }
        return 'green'
      }

      built += 1
      results.push({
        id,
        branch: workBranch,
        outcome: 'landed',
        commit: land?.commit,
        prs: prs.map((p) => p.url),
        ci: ciOutcome(),
        ...(doneOnBranch.workspaceCommit ? { workspaceCommit: doneOnBranch.workspaceCommit } : {}),
        ...(doneOnBranch.workspaceCodeCommit ? { workspaceCodeCommit: doneOnBranch.workspaceCodeCommit } : {}),
        ...(resumedFrom ? { resumedFrom } : {}),
        ...(rowRigour === RIGOUR ? {} : { rigour: rowRigour }),
        findings,
        judgement: judgementCalls,
        followUps: plan?.followUps
      })
      log(
        `${id}: LANDED on ${workBranch}, CI ${ciOutcome()} — ${findingTally()}${doneOnBranch.workspaceCodeCommit ? `. Its workspace changes are committed and pushed as ${doneOnBranch.workspaceCodeCommit}` : ''}${doneOnBranch.workspaceCommit ? `. Its record is committed in the workspace as ${doneOnBranch.workspaceCommit}` : ''}`
      )
      break finish
    }

  if (resumeAt !== 'done') {
    phase('Pull request')

    const pr = await agent(
      `You are the PULL REQUEST STAGE for increment ${id} (${ticket.key}) on branch \`${workBranch}\`.
YOU RAISE AT MOST ONE PR PER REPO, AND ONLY IF THERE IS NOT ALREADY ONE FOR THIS BRANCH.
${guardrails()}
${PUSH_RULE}
${MERGE_ORDER_RULE}
REPOS, in order: ${repos.join(', ')}. These are the increment's repos and the ONLY ones this stage touches. Another
configured repo is not this increment's: leave it on whatever branch it is on, and never push it or raise a PR in it.
GitHub repos: ${repos.map((key) => `${key}=${GH_REPO[key]}`).join(', ')}. Repo paths: ${repos.map((key) => `${key}=${REPO_PATH[key]}`).join(', ')}.
<repo> below is the repo's key from that list, never its GitHub name.
${repos.includes(TESTS_KEY) ? testsImageFirstRule(id, workBranch) : ''}

For EACH of those repos, in that order${repos.includes(TESTS_KEY) ? ` — except that ${TESTS_KEY}, when it has commits, goes through every step first and then waits for its image by TESTS REPO FIRST above` : ''}:
1. Prove the repo is on the work branch before you push a thing:
   \`git -C ${TILDE}/<repoPath> rev-parse --abbrev-ref HEAD\` MUST print \`${workBranch}\`. If it prints
   \`${BASE_BRANCH}\`, report ok:false naming the repo — the branch stage did not cover this repo and pushing
   from here would put the increment's commits on the base branch.
2. HAS THIS REPO ANYTHING TO SAY? \`git -C ${TILDE}/<repoPath> rev-list --count origin/${BASE_BRANCH}..HEAD\`
   - \`0\` → the increment branched this repo but changed nothing in it. SKIP IT: no push, no PR, no backlog
     entry. Say so in your summary and move to the next repo. This is normal and is not a failure — repos are
     listed generously so they get branched, because a repo left on \`${BASE_BRANCH}\` is the dangerous one.
   - anything else → carry on.
3. \`git -C ${TILDE}/<repoPath> push -u origin refs/heads/${workBranch}:refs/heads/${workBranch}\` — never
   \`--force\`, and never the short \`push origin ${workBranch}\` form. If the push is rejected as
   non-fast-forward, report ok:false naming the repo; a diverged branch needs a human.
4. LOOK FOR AN EXISTING PR FIRST. One command:
   \`gh pr list --repo <ghRepo> --head ${workBranch} --state all --json number,url,state,title\`
   - It returns an OPEN pr → REUSE IT. Do not create anything. raised:false. Leave its draft state as it is.
   - It returns only a MERGED or CLOSED pr → report ok:false. A merged branch being re-pushed means the
     lifecycle is out of step and a new PR would hide that.
   - It returns nothing → create one:
     a. Write the body with the Write tool to ${WORKAREA}/logs/${id}-pr-<repo>.md. It says what changed, names
        the increment id and the ticket, and for an increment across several repos names the sibling repos and
        states the merge order and why. Plain GitHub markdown here — a PR body is markdown, unlike the Jira ticket.
     b. \`gh pr create --repo <ghRepo> --base ${BASE_BRANCH} --head ${workBranch} --title "${ticket.key} <the increment title>" --body-file ${WORKAREA_TILDE}/logs/${id}-pr-<repo>.md\`
     raised:true.
5. **IMMEDIATELY** persist it: \`${setRow(id, `--pr '{"repo":"<repo>","url":"<url>","number":<n>}'`)}\`.
   It adds the PR, or merges these fields into the entry already recorded with that url. Do this after EACH
   repo, not once at the end: a run that dies between two PRs must not lose the first.

Report every PR in prs\[\], in the same order. Report ok:true only when every repo that had commits ahead of
\`${BASE_BRANCH}\` has exactly one open PR, and every repo you skipped at step 2 genuinely had none. At least one
PR must exist — a run where EVERY repo was empty means nothing was built, and that is ok:false.
Return the structured output only.`,
      light({ label: `${id} pr`, phase: 'Pull request', schema: PR_SCHEMA })
    )

    if (!pr || !pr.ok || (pr.prs ?? []).length === 0) {
      log(`${id}: PR STAGE FAILED — ${pr ? pr.summary : 'agent failed'}`)
      results.push({ id, ticket: ticket.key, outcome: 'pr-failed', detail: pr?.summary ?? 'agent failed', findings })
      stopped = { reason: 'pr-failed', detail: `${id}: ${pr?.summary ?? 'agent failed'}` }
      break
    }

    prs = [...pr.prs]
    log(`${id}: ${prs.length} PR(s) — ${prs.map((p) => p.url).join(' ')}`)

    phase('CI')

    const watch = () =>
      agent(
        `You are the CI WATCHER for increment ${id} (${ticket.key}). WAIT for the checks on every PR below to
resolve, and report what they did. You change no code and you merge nothing.
${guardrails()}
THE PULL REQUESTS:
${prList(prs)}

${PR_CONFLICT_STEP} A PR whose \`mergeable\` stays UNKNOWN after 10 reads: go on and watch its checks.

Then, for EACH pr, in the order listed:
1. ${prChecksWaitStep(id)}
2. Act on the verdict.
   - \`SUMMARY: green\` → that PR is green.
   - \`SUMMARY: red\` → that PR is RED. Put one line per failing check in failures\[\], naming the check and what it
     actually said.
   - \`SUMMARY: pending\` → the checks have NOT resolved. Repeat step 1. You may do this at most ${CI_WATCH_WINDOWS}
     times per PR in total. Still unresolved after that → state "unresolved", and it counts as RED, never as green.
   - NO CHECKS → state "unresolved", green:false, and put "no checks configured on <repo>" in blocked. Merging on an
     absence of evidence is not merging on green.
   - \`SUMMARY: stale\` → by step 3 below.
3. ${STALE_ROLLUP_STEP}
4. For a RED check, name the failing job precisely enough for a fixer to act. Get the detail with
   \`gh run view <run-id> --repo <ghRepo> --log-failed\`, redirected to a log you read once. Where the failing
   job is Playwright, say so — its real evidence is \`test-results/*/error-context.md\`, not the run output.
   NAME THE FAILING SPEC FILES, one per failing spec, as the repo-relative paths Playwright printed in its own
   failure list (\`tests/<domain>/e2e/features/<name>.spec.ts\`), in failures[]. The fixer runs exactly those files
   and nothing else, so a job name alone leaves it to guess, and a guess is a folder of specs and twenty minutes.
   Where a job failed before any spec ran — an install, a build, a lint — say that instead of naming a spec.
5. ${WHOSE_FAILURE_RULE}
   This increment MERGES to \`${BASE_BRANCH}\` when it goes green, so a check the base branch fails the same way still
   has to block that merge: there is no carrying on past it here. When onlyNotOurs is true, set \`blocked\` to one line
   naming the spec and the base run as well, so the run stops at once instead of spending every fix attempt on a
   fixer that has been told to change nothing.

\`blocked\` is ONLY for something a code fix cannot address — a conflict with the base, no checks configured, \`gh\`
refused, the PR is gone, or every red thing left being red on the base branch too. Setting it stops the run outright.
A failing test this increment caused is NOT blocked: it is a red check, and a fixer gets it.
green:true ONLY if EVERY pr resolved green. Report each pr's state as green, red or unresolved.
Return the structured output only.`,
        light({ label: `${id} ci watch`, phase: 'CI', schema: CI_SCHEMA })
      )

    let ci = await watch()

    let ciAttempt = 0
    while ((!ci || !ci.green) && !stopsBeforeAFix(ci) && ciAttempt < CI_FIX_ATTEMPTS) {
      ciAttempt += 1
      log(`${id}: CI RED — fix attempt ${ciAttempt} of ${CI_FIX_ATTEMPTS}`)
      logUnprovenBaseClaims(id, ci)

      const fix = await agent(
        `You are the CI FIXER for increment ${id} (${ticket.key}), attempt ${ciAttempt} of ${CI_FIX_ATTEMPTS}.
CI is red on \`${workBranch}\`. Fix the CODE and push. You do not merge and you do not close anything.
${guardrails()}${ciFixerWorkspaceRule()}
${HOUSE_RULES_TO_WRITE}
${ciFixStandards(plan)}
${PUSH_RULE}${testsImageFirstRule(id, workBranch)}
${readIncrement(id)}
THE PULL REQUESTS:
${prList(prs)}
WHAT THE WATCHER SAW:
${ci ? redChecksOf(ci).map((f, i) => `${i + 1}. ${f}`).join('\n') || ci.summary : 'the watcher agent died — go and read the checks yourself'}

TASK:
1. READ THE ACTUAL FAILURE, not a summary of it. \`gh pr checks <url> --repo <ghRepo>\` names the failing run;
   \`gh run view <run-id> --repo <ghRepo> --log-failed > ${WORKAREA_TILDE}/logs/${id}-ci-fail-${ciAttempt}.log 2>&1\`
   gives you the log. Read that file ONCE.
   **For a Playwright failure the evidence is \`test-results/*/error-context.md\` in the repo, NOT the tail of the
   run log.** Go and read those files.
${SONAR_GATE_RULE}
2. ${CI_FIXER_STALE_RULE}
3. ${CI_FIXER_MAIN_RED_RULE}
4. Fix the code. Never weaken, skip or delete a test to get green. Never disable a check. If the failure is a
   known-flaky journey spec with a transient 500 in beforeEach, say so explicitly and re-run rather than editing.
5. Prove it locally by running THE FAILING SPEC FILES THEMSELVES, named after \`--\`, never a folder, a bare
   script or a \`--grep\` over a tag, to a log under ${WORKAREA_TILDE}/logs/, read once. CI has already run
   everything else; re-running it here proves nothing it has not and costs tens of minutes.
6. PUT THE REPO ON THE BRANCH BEFORE YOU COMMIT — and read this even if you are sure it already is.
   The repo you are fixing may be one the BRANCH STAGE never touched: it only branched the repos the increment
   declared, and a fix that lands somewhere else arrives here with that repo still sitting on \`${BASE_BRANCH}\`.
   Committing there and pushing is how this loop once put an unreviewed commit on the tests repo's main.
   \`git -C ${TILDE}/<repoPath> rev-parse --abbrev-ref HEAD\`
   - It prints \`${workBranch}\` → good, carry on.
   - It prints anything else → your changes are uncommitted in the working tree and travel with a checkout, so:
     \`git -C ${TILDE}/<repoPath> fetch origin\`, then does the branch exist?
     \`git -C ${TILDE}/<repoPath> ls-remote --heads origin ${workBranch}\`
     - Remote has it → \`git -C ${TILDE}/<repoPath> checkout -b ${workBranch} --track origin/${workBranch}\`
     - It does not → \`git -C ${TILDE}/<repoPath> checkout -b ${workBranch} --no-track origin/${BASE_BRANCH}\`
       \`--no-track\` is mandatory — see HOW TO PUSH above for what it prevents.
     Then re-run \`rev-parse --abbrev-ref HEAD\` and confirm it now prints \`${workBranch}\` before going on.
7. Commit on \`${workBranch}\` with a conventional message naming ${ticket.key}, then
   \`git -C ${TILDE}/<repoPath> push -u origin refs/heads/${workBranch}:refs/heads/${workBranch}\` — never
   \`--force\`, and never the short \`push origin ${workBranch}\` form.
8. **IF YOUR FIX TOUCHED A REPO THAT IS NOT IN THE PULL REQUESTS ABOVE, IT NEEDS A PR OF ITS OWN, AND YOU MUST
   REGISTER IT.** A frontend change whose fix lands in the tests repo is the ordinary case, not an exception.
   An unregistered PR is invisible to the watcher and to the merge stage, so the increment merges one repo,
   calls itself done, and silently leaves the other open — which has happened. Worse has happened: the same repo,
   left on \`${BASE_BRANCH}\` because it was never branched, took the commit directly onto the base branch and
   there was no PR to leave open. Step 5 is what stops that; do not skip it for a repo you are adding here.
   Use the SAME branch name \`${workBranch}\` (CLAUDE.md rule 2, cross-repo branch parity). Repo paths:
   ${repoTable}. GitHub repos: ${ghTable}. For each such repo:
   a. Confirm it is on \`${workBranch}\` — \`git -C ${TILDE}/<repoPath> rev-parse --abbrev-ref HEAD\` — and if it
      is not, put it there by step 5's method before anything else. Then
      \`git -C ${TILDE}/<repoPath> push -u origin refs/heads/${workBranch}:refs/heads/${workBranch}\` — never
      \`--force\`, never the short form.
   b. Look for an existing PR first:
      \`gh pr list --repo <ghRepo> --head ${workBranch} --state all --json number,url,state\`
      An OPEN one → reuse it, do not create a second. A MERGED or CLOSED one → report ok:false; the lifecycle
      is out of step and a new PR would hide that.
   c. Nothing there → write the body to ${WORKAREA_TILDE}/logs/${id}-pr-<repo>.md saying what broke, what you
      changed and which increment and ticket it belongs to, then
      \`gh pr create --repo <ghRepo> --base ${BASE_BRANCH} --head ${workBranch} --title "${ticket.key} <what you fixed>" --body-file ${WORKAREA_TILDE}/logs/${id}-pr-<repo>.md\`
   d. **IMMEDIATELY** persist it: \`${setRow(id, `--pr '{"repo":"<repo>","url":"<url>","number":<n>}'`)}\`.
      Do this per repo, not once at the end.
   e. Report it in \`newPrs\[\]\`. Both matter: the backlog is what a resume reads, \`newPrs\` is what the rest of
      THIS run reads. Skipping either one is how a PR gets left behind.
9. If you cannot work out what is failing, or the fix would need work outside this increment's scope, report
   ok:false saying exactly that. An honest refusal is worth more than a speculative push.
Return the structured output only.`,
        code({ label: `${id} ci fix ${ciAttempt}`, phase: 'CI', schema: CI_FIX_SCHEMA })
      )
      const styleFix = await reviewThenStyleFixCiCommits({
        id,
        attempt: ciAttempt,
        fix,
        branch: workBranch,
        commitNames: ticket.key,
        workspaceRule: ciFixerWorkspaceRule()
      })

      for (const p of [...(fix?.newPrs ?? []), ...(styleFix?.newPrs ?? [])]) {
        if (p?.url && !prs.some((existing) => existing.url === p.url)) {
          prs.push(p)
          log(`${id}: CI fixer opened ${p.repo} ${p.url} — added to this increment's PRs`)
        }
      }

      leftAfterCiFix = await leftUncommittedAfterCiFix(ciAttempt, [fix, styleFix])
      if (leftAfterCiFix) break
      ci = await watch()
    }

    if (leftAfterCiFix) {
      const left = leftUncommittedStop({ id, ticket: ticket.key, branch: workBranch, commit: land?.commit, left: leftAfterCiFix, prs: prs.map((p) => p.url), findings })
      results.push(left.result)
      stopped = left.stopped
      break
    }

    if (ci?.stopReason === PR_CONFLICT) {
      const conflict = conflictStop(id, ci, workBranch, { ticket: ticket.key, prs: prs.map((p) => p.url), ciFixAttempts: ciAttempt, findings })
      results.push(conflict.result)
      stopped = conflict.stopped
      break
    }

    if (!ci || !ci.green) {
      const detail = ci ? [ci.blocked, ...redChecksOf(ci)].filter((x) => x && x !== 'none').join(' | ') : 'ci watcher agent died'
      log(`${id}: CI STILL RED after ${ciAttempt} fix attempt(s) — stopping. PRs left open: ${prs.map((p) => p.url).join(' ')}`)
      results.push({
        id,
        ticket: ticket.key,
        outcome: 'ci-red',
        prs: prs.map((p) => p.url),
        ciFixAttempts: ciAttempt,
        detail: detail || 'ci did not go green',
        findings
      })
      stopped = { reason: 'ci-red', detail: `${id}: ${detail || 'ci did not go green'}. PRs left open: ${prs.map((p) => p.url).join(' ')}` }
      break
    }

    const signedOffHold = await signedOffGate()
    if (signedOffHold.held) {
      await recordHeldRow(signedOffHold)
      continue
    }

    phase('Merge')

    const mergeOrder = sortForMerge(prs, repos)
    log(`${id}: merge order ${mergeOrder.map((p) => p.repo).join(' → ')}`)

    const gatedPrs = mergeOrder.filter((pr) => REQUIRE_APPROVAL || approvalRepos.includes(pr.repo))
    const approvalGate = gatedPrs.length > 0
    const everyPrGated = gatedPrs.length === mergeOrder.length
    const gatedPrsNoun = everyPrGated ? 'pr above' : 'pr under NEEDS APPROVAL'
    if (approvalGate && !everyPrGated) log(`${id}: approval needed before any merge from ${gatedPrs.map((p) => p.repo).join(', ')}`)

    const merge = await agent(
      `You are the MERGE STAGE for increment ${id} (${ticket.key}). Every PR below is green${approvalGate ? `, which is
necessary but NOT sufficient — ${everyPrGated ? 'every one of them' : `the ${gatedPrs.map((p) => p.repo).join(', ')} PR${gatedPrs.length === 1 ? '' : 's'}`} also needs an approving review on GitHub, and you collect ALL of
those BEFORE you merge ANYTHING` : ''}.
Merge them and prove \`${BASE_BRANCH}\` survived it.
${guardrails()}
${MERGE_ORDER_RULE}
THE PULL REQUESTS, in merge order:
${prList(mergeOrder)}${
  approvalGate && !everyPrGated
    ? `
NEEDS APPROVAL — a person must approve each of these before ANY pr above merges, the others included. The others need
no approval of their own, but they wait for these:
${prList(gatedPrs)}`
    : ''
}
${
  approvalGate
    ? `
STEP A — THE APPROVAL SWEEP. Do this for EVERY ${gatedPrsNoun} BEFORE you merge a single pr.
**This is a whole-increment gate, not a per-PR one.** It runs first because it used to run per-PR inside the merge
loop, and that merged an approved frontend while its sibling tests PR was still waiting on a reviewer — half an
increment on \`${BASE_BRANCH}\`, stale specs against a shipped UI, and CDP red. Nothing auto-reverted it.
Green CI is not consent either: it proves the code runs, not that a person agreed to it.

For EACH ${gatedPrsNoun}, read its decision — this changes nothing, so the order does not matter here:
   \`gh pr view <url> --repo <ghRepo> --json reviewDecision,reviews\`
   - \`APPROVED\` → that one is satisfied. Go on to the next pr.
   - \`CHANGES_REQUESTED\` → **STOP IMMEDIATELY, before merging anything.** Report green:false,
     \`stopReason: "changes-requested"\`, and blocked "<repo> PR has changes requested".
     Leave every PR open. Do NOT merge the others, do NOT dismiss the review, and do NOT push a fix — a reviewer
     asked for something and answering them is a human's job, not this stage's.
   - anything else, including empty (\`REVIEW_REQUIRED\`, or no reviews yet) → nobody has looked at that one yet.

If any pr is still unapproved after that pass, WAIT: re-read the unapproved ones with the same command, up to
${APPROVAL_POLLS} times, sleeping 120 seconds between checks via \`sleep 120\`, until every ${gatedPrsNoun} reports
\`APPROVED\` — or any one of them reports \`CHANGES_REQUESTED\`, which stops you as above.
   - every ${gatedPrsNoun} \`APPROVED\` → the gate is satisfied for the whole increment. Go to STEP B.
   - still short after ${APPROVAL_POLLS} checks → **STOP, and this is not a failure.** Report green:false,
     \`stopReason: "awaiting-approval"\`, and blocked "<repo> PR is green and awaiting approval: <url>" naming
     EVERY pr still unapproved. **Merge nothing** — not even the ones that are approved. Leave them all open and
     untouched. Somebody will approve them and the increment resumes from its \`prs\` field on the next run,
     re-entering here with the approvals already in place.

NEVER merge a ${gatedPrsNoun} whose reviewDecision you have not just read and seen to be \`APPROVED\`, and never merge any PR
of this increment while a sibling is unapproved. Do not approve one yourself, do not ask anyone to, and do not
work around the gate by any other route — GitHub refuses a self-approval and defeating that refusal is never this
stage's business.

STEP B — THE MERGES. Only now, and only with every approval in hand. For EACH pr, in the merge order listed:`
    : `
For EACH pr, in that order:`
}
1. If this is not the first pr, RE-CHECK IT FIRST — merging the previous one moved \`${BASE_BRANCH}\` underneath
   it. \`gh pr checks <url> --watch --fail-fast --interval 30\`, Bash \`timeout\` 600000, at most
   ${CI_WATCH_WINDOWS} times. **If it is now RED, STOP.** Report green:false, \`stopReason: "pr-red"\`, name it
   in blocked as
   "<repo> PR went red after <previous repo> merged", and leave BOTH the merged commit and this open PR exactly
   as they are. Do NOT revert the merge, do NOT close the PR, do NOT force anything through. A revert is a
   human's call.
2. Confirm it is mergeable and green:
   \`gh pr view <url> --repo <ghRepo> --json mergeable,mergeStateStatus,statusCheckRollup\`
   Anything other than a clean, green, mergeable PR stops you, with \`stopReason: "not-mergeable"\`. NEVER
   merge a red PR, under any circumstance.${
     approvalGate
       ? `
   ${everyPrGated ? 'Re-read' : 'For a pr under NEEDS APPROVAL, re-read'} its \`reviewDecision\` in the same call and confirm it is still \`APPROVED\` — a review can be
   dismissed between STEP A and here. Anything else stops you with \`stopReason: "awaiting-approval"\`.`
       : ''
   }
3. \`gh pr merge <url> --repo <ghRepo> --squash --delete-branch\`
4. Get the merge commit: \`gh pr view <url> --repo <ghRepo> --json mergeCommit\`
5. WATCH \`${BASE_BRANCH}\` for that commit — a green PR can still break the base branch.
   a. WHICH WORKFLOWS THE MERGE STARTS. A workflow's push trigger can filter on branches and paths, so a merge
      that touches none of its paths starts no run at all. Ask tim, from the repo's own workflow files:
      \`git -C ${TILDE}/<repoPath> fetch origin ${BASE_BRANCH}\`, then
      \`tim build push-workflows ${TILDE}/<repoPath> --commit <sha> --branch ${BASE_BRANCH} --workspace ${TILDE} --json > ${WORKAREA_TILDE}/logs/${id}-push-workflows-<repo>.json 2>&1\`
      and read that file once. \`result.starts\` names every workflow the merge starts, as \`gh run list\` names
      its runs (workflowName); \`result.workflows\` gives each workflow's reason.
   b. THE RUNS: \`gh run list --repo <ghRepo> --branch ${BASE_BRANCH} --commit <sha> --json databaseId,workflowName,status,conclusion --limit 20\`
   c. For each run it names, BLOCK on it with the tool's \`timeout\` set to 600000:
      \`gh run watch <run-id> --repo <ghRepo> --exit-status > ${WORKAREA_TILDE}/logs/${id}-main-<repo>.log 2>&1\`
      At most ${CI_WATCH_WINDOWS} watches per run. A run's own status can stay in progress after its jobs have
      finished, so a run still unresolved after that gets one more check, of its jobs:
      \`gh api repos/<ghRepo>/actions/runs/<run-id>/jobs?filter=latest > ${WORKAREA_TILDE}/logs/${id}-main-<repo>-<run-id>-jobs.json 2>&1\`
      then, with the run's workflow file from \`result.workflows\` in step a (the entry whose \`name\` is the run's
      workflowName):
      \`tim build run-jobs ${TILDE}/<repoPath> --commit <sha> --workflow <file> --jobs ${WORKAREA_TILDE}/logs/${id}-main-<repo>-<run-id>-jobs.json --workspace ${TILDE} --json > ${WORKAREA_TILDE}/logs/${id}-main-<repo>-<run-id>-run-jobs.json 2>&1\`
      and read that file once. \`result.green\` true → every job has passed and every job the workflow defines has
      one, so count that run green and put it in jobsGreen\[\] as { repo, runId, workflow, jobs } with \`result.jobs\`.
      Anything else → the run is still unresolved, and that counts as RED.
      **If \`${BASE_BRANCH}\` goes RED, STOP.** Report green:false, \`stopReason: "base-branch-red"\`, put "the
      base branch went red after merging
      <repo>" in blocked, and put the failing job in failures\[\]. Do NOT auto-revert and do NOT push a fix — the
      base branch being red is a human decision, not a repair job.
   d. EVERY workflow in \`result.starts\` must have a run in that list. One missing means GitHub has not started it
      yet: run the list in b again, at most 5 times in all, and watch each new run by c. Still missing after that,
      or tim refused (\`ok:false\`) and the list is empty → **STOP.** Report green:false,
      \`stopReason: "base-branch-unverified"\`, with "<repo> merge commit <sha> should start <workflow> on
      ${BASE_BRANCH} and no run of it exists" (or tim's error, word for word) in blocked. Never call it green.
   e. The list is empty AND \`result.starts\` is empty → this merge starts no workflow on \`${BASE_BRANCH}\`: there is
      nothing to watch and nothing that can go red, so that repo's base branch counts as green. Put it in
      untriggered\[\] as { repo, sha, why }, where why gives each workflow's reason from \`result.workflows\`.
      This is the ONLY way an empty run list counts as green.
6. Persist it: \`${setRow(id, `--pr '{"url":"<url>","merged":true,"sha":"<merge sha>"}'`)}\`. Do this after EACH merge.

FINAL SWEEP, after the last merge and before you report. **The list above is not proof that it is the whole
increment.** A CI fixer may have opened a PR in another repo, and if anything went wrong when it registered
that PR you would never see it here. So go and look, rather than trusting this list. For EACH of
${Object.values(GH_REPO).join(', ')}:
   \`gh pr list --repo <ghRepo> --head ${workBranch} --state open --json number,url,title\`
Every one must come back empty. If ANY repo still has an open PR on \`${workBranch}\`:
**STOP and report green:false**, \`stopReason: "pr-left-open"\`, with "<repo> still has an open PR on this
branch: <url>" in blocked. Do NOT merge it yourself — it has not been through the watcher or the approval
gate in this run, and merging an unvetted PR to clear a warning is worse than the warning. Leave everything
as it is and name it, so a human can finish it.

green:true ONLY if every pr merged, ${BASE_BRANCH} went green afterwards for every one of them (or, by step 5c, every
job of a run still showing in progress had passed; or, by step 5e, the merge started no workflow there), AND the final sweep found no open PR left on \`${workBranch}\` in any repo.
Return the structured output only.`,
      light({ label: `${id} merge`, phase: 'Merge', schema: MERGE_SCHEMA })
    )

    if (!merge || !merge.green) {
      const detail = merge ? [merge.blocked, ...(merge.failures ?? [])].filter((x) => x && x !== 'none').join(' | ') : 'merge agent died'
      const stopReason = merge?.stopReason
      const atGate = stopReason === 'awaiting-approval' || stopReason === 'changes-requested'
      const leftOpen = stopReason === 'pr-left-open'
      const outcome = atGate || leftOpen ? stopReason : 'main-red'
      log(
        atGate
          ? `${id}: STOPPED AT THE APPROVAL GATE (${stopReason}) — ${detail}`
          : leftOpen
            ? `${id}: PARTLY MERGED — a PR on ${workBranch} is still open: ${detail}`
            : `${id}: MERGE/BASE-BRANCH STOP${stopReason ? ` (${stopReason})` : ' (stopReason not set)'} — ${detail}`
      )
      results.push({
        id,
        ticket: ticket.key,
        outcome,
        stopReason: stopReason ?? 'not-set',
        prs: prs.map((p) => p.url),
        merged: merge?.merged ?? [],
        detail: detail || 'the merge stage did not reach green',
        findings
      })
      stopped = { reason: outcome, detail: `${id}: ${detail || 'the merge stage did not reach green'}` }
      break
    }

    log(`${id}: merged ${(merge.merged ?? []).map((m) => `${m.repo}=${m.sha}`).join(' ')} — ${BASE_BRANCH} green`)
    for (const { repo, sha, why } of merge.untriggered ?? []) {
      log(`${id}: ${repo} merge ${sha} started no workflow on ${BASE_BRANCH}, so there was no run to watch — ${why}`)
    }
    mergedCommits = merge.merged ?? []
    mainRunsGreenByJobs = merge.jobsGreen ?? []
    for (const { repo, runId, workflow } of mainRunsGreenByJobs) {
      log(`${id}: ${repo} ${workflow} run ${runId} on ${BASE_BRANCH} still showed in progress, but every job in it had passed, so it counts as green`)
    }
  }

  phase('Done')

  const done = await agent(
    `Increment ${id} is merged into \`${BASE_BRANCH}\` and the base branch is green. Close out ${ticket.key}.
${guardrails()}
TASK — this board's finished status is \`${STATUS_DONE}\`. That name is CONFIGURATION, given to you here.
1. \`${jiraTransition(ticket.key, `"${STATUS_DONE}"`)}\`.
   If it reports that status is not available, run \`${jiraTransition(ticket.key, '--list')}\` and
   report ok:false with BOTH the status you were asked for — \`${STATUS_DONE}\` — AND the full list of
   transitions the board actually offers, so the config fix is obvious from your report alone.
   Do NOT guess a nearby status, do NOT pick one off the list yourself, and do NOT edit the ticket some
   other way.
2. Confirm it landed: \`tim jira ticket ${ticket.key} --workspace ${TILDE} --json\` must now show \`result.status\` \`${STATUS_DONE}\`.
3. Mark it done: \`${setRow(id, '--status done')}\`. It leaves \`ticket\`, \`branch\`, \`commit\` and \`prs\` in place —
   they are the record of how it got there.
Return the structured output only.`,
    light({ label: `${id} done`, phase: 'Done', schema: incrementSchema })
  )

  const workspaceBack = buildsWorkspace() ? await returnWorkspaceToBase(id, workBranch) : { ok: true }

  if (!done || !done.ok) {
    log(`${id}: TICKET NOT MOVED TO "${STATUS_DONE}" — ${done ? done.summary : 'agent failed'}. The merge stands.`)
    results.push({
      id,
      ticket: ticket.key,
      outcome: 'done-failed',
      prs: prs.map((p) => p.url),
      detail: done?.summary ?? 'agent failed',
      findings
    })
    stopped = { reason: 'done-failed', detail: `${id}: ${done?.summary ?? 'agent failed'}. The merge stands` }
    break
  }

  const specDiffComment = await postSpecDiffComment(id, ticket.key, mergedCommits, prs)
  log(
    specDiffComment.posted
      ? `${id}: spec diff comment posted on ${ticket.key} — ${specDiffComment.file}`
      : `${id}: SPEC DIFF COMMENT NOT POSTED on ${ticket.key} — ${specDiffComment.detail}. The row stands`
  )

  built += 1

  results.push({
    id,
    ticket: ticket.key,
    branch: workBranch,
    outcome: 'landed',
    commit: land?.commit,
    prs: prs.map((p) => p.url),
    ...(mainRunsGreenByJobs.length > 0 ? { mainRunsGreenByJobs } : {}),
    ...(resumedFrom ? { resumedFrom } : {}),
    ...(rowRigour === RIGOUR ? {} : { rigour: rowRigour }),
    specDiffComment,
    findings,
    judgement: judgementCalls,
    followUps: plan?.followUps
  })

  log(`${id}: LANDED ${ticket.key} merged to ${BASE_BRANCH}, ticket "${STATUS_DONE}" — ${findingTally()}`)

  if (!workspaceBack.ok) {
    stopped = { reason: 'workspace-not-on-base', detail: workspaceBack.detail }
    break
  }
  }

  const gate = await agent(
    `Report whether increment ${id} carries a halt gate. Run exactly one command and read it:
\`jq -r '.increments[] | select(.id=="${id}") | .gate' ${BACKLOG_TILDE}\`
If it prints \`null\`, return ok:true with summary "no gate". Otherwise return ok:false and put the gate's full text
in summary.
Do not do anything else. One Bash call, no Grep/Glob tools, tilde paths only.
${RUN_WITH_BASH}`,
    light({ label: `${id} gate check`, phase: 'Done', schema: incrementSchema })
  )

  landedSpecPrefixes.set(id, specPrefixesOfRow)
  const themeCheck = await themeSpecCheck(id)
  if (themeCheck) specChecks.push(themeCheck.record)
  if (themeCheck?.themeRefuted?.length > 0) {
    log(`${id}: theme ${themeCheck.record.theme} is built with ${themeCheck.themeRefuted.length} refuted finding(s) — listed for its review`)
    reviewChecks.push(themeRefutedCheck(id, themeCheck.record.theme, themeCheck.themeRefuted))
  }
  const builtTheme = IS_BRANCH ? themeCheck?.record.theme : null
  if (builtTheme) themeReviewsRun += 1
  const themeReview = builtTheme ? await engineeringReviewOfTheme(id, builtTheme, OFFERED_GATE_PHASES) : null
  reviewChecks.push(...(themeReview?.checks ?? []))
  if (builtTheme) signedOffChecks.push(await themeSignedOffCheck(id, builtTheme))
  const themeStop = themeReview?.stop
    ? { ...themeReview.stop, detail: [themeReview.stop.detail, themeCheck?.stop?.detail].filter(Boolean).join('. Also: ') }
    : themeCheck?.stop

  const gated = Boolean(gate && !gate.ok)
  if (gated && IS_BRANCH) {
    log(`${id}: review check for the finished branch — ${gate.summary}`)
    reviewChecks.push({ id, check: gate.summary })
  }
  const halted = gated && !IS_BRANCH
  if (halted) {
    log(`${id}: HALT-FOR-REVIEW GATE — stopping the run. ${gate.summary}`)
    results.push({ id, ticket: ticket?.key, outcome: 'halted-at-gate', detail: gate.summary })
  }

  if (themeStop) {
    stopped = halted ? { ...themeStop, detail: `${themeStop.detail}. ${id} also carries a halt gate: ${gate.summary}` } : themeStop
    break
  }

  if (halted) {
    stopped = { reason: 'gate', detail: `${id}: ${gate.summary}` }
    break
  }
}
} finally {
  if (runMayHoldLease) {
    const released = await releaseRunLease()
    if (!released?.ok) {
      const why = (released?.summary ?? 'the release agent died').replace(/\.$/, '')
      const leftBehind = `The run's workspace stack lease could not be given back — ${why}. Give it back with \`tim docker lease release --holder "${RUN_HOLDER}"\``
      log(`${WORKFLOW_NAME}: ${leftBehind}`)
      if (stopped) stopped = { ...stopped, detail: `${stopped.detail.replace(/\.$/, '')}. ${leftBehind}` }
    }
  }
}

if (workspaceLeftOn) {
  stopped = { ...stopped, detail: `${stopped.detail.replace(/\.$/, '')}. ${workspaceStaysNote(workspaceLeftOn)}` }
}

const heldNote = heldForRuling > 0 ? `, ${heldForRuling} more held before the merge awaiting a signed-off ruling` : ''
log(`${WORKAREA_REL}: ${built} increment(s) landed${heldNote} — stopping: ${stopped.reason}. ${stopped.detail}`)

return { increments: results, specChecks, reviewChecks, signedOffChecks, refutedFindings, notOurs: notOursAcrossRun, ticketClaim, stopped }
