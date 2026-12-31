import { describe, test, expect } from 'vitest'
import { spawnSync } from 'node:child_process'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'acorn'
import {
  WORKFLOW_PARSE_OPTIONS,
  runWorkflowScript
} from '../test-support/workflow-runtime.js'
import { ATTEMPT_STAGES } from '../build/start.js'
import { loadBacklogSchema, rigoursOf } from './backlog-schema.js'
import {
  CODE_QUALITY_CATEGORIES,
  DESIGN_CATEGORIES,
  FUNCTIONAL_CATEGORIES
} from '../review/finding-categories.js'

const MISSING_KEYS_MESSAGE_PATTERN = /^[a-z-]+: args is missing required keys? /

const workspaceRoot = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..'
)
const workflowsDir = join(workspaceRoot, '.claude', 'workflows')
const skillsDir = join(workspaceRoot, '.claude', 'skills')
const buildLoopDir = join(skillsDir, 'requirements-pipeline', 'workflow')

const skillWorkflowDirs = () =>
  readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join(skillsDir, entry.name, 'workflow'))
    .filter((dir) => existsSync(dir))

const scriptsIn = (dir) =>
  readdirSync(dir)
    .filter((name) => name.endsWith('.js'))
    .map((name) => {
      const path = join(dir, name)
      return { name, path, source: readFileSync(path, 'utf8') }
    })

const workflowScripts = () =>
  [workflowsDir, ...skillWorkflowDirs()].flatMap(scriptsIn)

const countOccurrences = (source, marker) => source.split(marker).length - 1

const extractArgsContractBlock = (source) => {
  const startMarker = '// >>> args-contract'
  const endMarker = '// <<< args-contract'
  const start = source.indexOf(startMarker)
  const end = source.indexOf(endMarker)
  return source.slice(start, end + endMarker.length)
}

const markedBlock = (source, block) => {
  const endMarker = `// <<< ${block}`
  return source.slice(
    source.indexOf(`// >>> ${block}:`),
    source.indexOf(endMarker) + endMarker.length
  )
}

const textBetween = (source, startMarker, endMarker) =>
  source.slice(
    source.indexOf(startMarker) + startMarker.length,
    source.indexOf(endMarker)
  )

const houseRulesInRulesFile = (rules) =>
  textBetween(
    rules,
    '<!-- house-rules:start -->\n',
    '\n<!-- house-rules:end -->'
  )

const houseRulesInLoop = (loop) => {
  const block = textBetween(loop, '// >>> house-rules', '// <<< house-rules')
  const literal = block.slice(block.indexOf('`') + 1, block.lastIndexOf('`'))
  return literal.replaceAll('\\`', '`').replaceAll('\\${', '${')
}

const wordsInJsArray = (source, name) => {
  const [, items] = source.match(new RegExp(`const ${name} = \\[([^\\]]*)\\]`))
  return [...items.matchAll(/'([^']+)'/g)].map(([, word]) => word)
}

const findingCategoriesIn = (loop) => ({
  functional: wordsInJsArray(loop, 'FUNCTIONAL_CATEGORIES'),
  codeQuality: wordsInJsArray(loop, 'CODE_QUALITY_CATEGORIES'),
  design: wordsInJsArray(loop, 'DESIGN_CATEGORIES')
})

const parseArgsResultIdentifier = (source) => {
  const program = parse(source, WORKFLOW_PARSE_OPTIONS)
  const declarators = program.body
    .filter((node) => node.type === 'VariableDeclaration')
    .flatMap((node) => node.declarations)

  const declarator = declarators.find(
    (candidate) =>
      candidate.id.type === 'Identifier' &&
      candidate.init?.type === 'CallExpression' &&
      candidate.init.callee.type === 'Identifier' &&
      candidate.init.callee.name === 'parseArgs'
  )

  return declarator?.id.name ?? null
}

const REQUIRED_KEYS_BY_SCRIPT = {
  'increment-build-loop.js': [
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
  ],
  'args-canary.js': ['list', 'n'],
  'distil.js': [
    'workspace',
    'workarea',
    'only',
    'tim',
    'models',
    'verifyChunk'
  ],
  'ticket-intake.js': ['workspace', 'workarea', 'tim', 'models']
}

const JIRA_AND_CI_KEYS = [
  'jiraProject',
  'epic',
  'jiraInDevStatus',
  'jiraDoneStatus',
  'jiraBoard',
  'ciFixAttempts',
  'ciWatchMinutes',
  'requireApproval',
  'approvalWaitMinutes'
]

const BASE_ARGS = {
  workarea: 'shared/args-fixture',
  branch: 'main',
  lifecycle: 'full',
  scope: 'args-fixture',
  executor: 'claude',
  planOnly: false,
  repos: {
    frontend: {
      path: 'repos/trade-imports-animals-frontend',
      github: 'DEFRA/trade-imports-animals-frontend'
    },
    backend: {
      path: 'repos/trade-imports-animals-backend',
      github: 'DEFRA/trade-imports-animals-backend'
    },
    tests: {
      path: 'repos/trade-imports-ins-tests',
      github: 'DEFRA/trade-imports-ins-tests'
    }
  },
  models: { light: 'sonnet' },
  increments: ['inc-900'],
  stopAfter: 1,
  jiraProject: 'EUDPA',
  epic: 'EUDPA-1',
  jiraInDevStatus: 'In Dev',
  jiraDoneStatus: 'Done',
  jiraBoard: 13780,
  ciFixAttempts: 3,
  ciWatchMinutes: 30,
  requireApproval: true,
  approvalWaitMinutes: 20,
  e2e: 'local',
  resumeFrom: null,
  rigour: 'full',
  workspace: null
}

const WORKSPACE_ANSWER = {
  ok: true,
  abs: '/ws',
  tilde: '~/ws',
  from: 'session',
  startedAt: '20261001T090000Z',
  machineConfig: null,
  workers: {},
  summary: 'resolved'
}

const RUN_ID = 'ibl-20261001T090000Z'

const LEASE_ACQUIRED = {
  acquired: true,
  refused: false,
  holder: null,
  summary: `Started the workspace stack in dev mode and leased it to "${RUN_ID}".`
}
const LEASE_RELEASED = { ok: true, summary: 'released' }
const ACQUIRE_LABEL = 'run lease:acquire'
const RELEASE_LABEL = 'run lease:release'
const isRunLease = (label) => /^run lease:/.test(label ?? '')
const isSpecDiffStage = (label) =>
  / spec diff (draft|check|post)$/.test(label ?? '')

const NO_THEME = {
  exitCode: 0,
  stdout: '{"theme":null,"rows":0,"todo":0,"built":[],"otherRepos":[]}'
}
// The main sync runs before every branch-lifecycle baseline. It answers itself
// so a test about a later stage keeps its positional answers.
const MAIN_SYNC_CLEAN = {
  ok: true,
  repos: [],
  summary: 'every repo already holds origin/main'
}
const isMainSync = (label) => / main sync$/.test(label ?? '')
const mainSyncAnswer = (syncAnswers, label) =>
  label in syncAnswers
    ? syncAnswers[label]
    : (syncAnswers.default ?? MAIN_SYNC_CLEAN)

const TREES_CLEAN = {
  repoState: `${JSON.stringify({ ok: true, result: { repos: [] } })}\n`
}
const isTreeCheck = (label) => / tree check:/.test(label ?? '')
const treeCheckAnswer = (treeAnswers, label) =>
  label in treeAnswers ? treeAnswers[label] : TREES_CLEAN

const isThemeCheck = (label) => / theme$|^spec (check|diff):/.test(label ?? '')
const themeAnswer = (themeAnswers, label) => {
  if (label in themeAnswers) return themeAnswers[label]
  return / theme$/.test(label) ? NO_THEME : null
}

const PLAN_LINT_CLEAN = { exitCode: 1, stdout: '' }
const CURL_CHECK = 'curl -s http://localhost:8087/latency-profiles'
const PLAN_APPROVED = { approved: true, findings: [], summary: 'approved' }
const PLANNED = {
  ok: true,
  summary: 'Planned.',
  repos: ['frontend'],
  behaviourChanges: [],
  decisions: []
}
const PLAN_REVIEW_RECORDED = { written: true, summary: 'written' }
const isPlanCheck = (label) =>
  / (plan|replan|revise plan) lint( confirm)?$| plan review( 2| record)?$/.test(
    label ?? ''
  )
const planCheckAnswer = (planAnswers, label) => {
  if (label in planAnswers) return planAnswers[label]
  if (/ lint confirm$/.test(label)) return null
  if (/ lint$/.test(label)) return PLAN_LINT_CLEAN
  return / record$/.test(label) ? PLAN_REVIEW_RECORDED : PLAN_APPROVED
}

const SIGNED_OFF_CLEAN = {
  ok: true,
  held: false,
  exitCode: 0,
  changes: 0,
  summary: 'No signed-off scenario changes.'
}
const isSignedOffStage = (label) =>
  / (signed off|signed-off (ticket|hold|rehold))$/.test(label ?? '')
const signedOffAnswer = (signedOffAnswers, label) => {
  if (label in signedOffAnswers) return signedOffAnswers[label]
  return / signed off$/.test(label) ? SIGNED_OFF_CLEAN : null
}

const TICKET_CLAIM_LABEL = 'ticket claim'
const isTicketClaim = (label) => label === TICKET_CLAIM_LABEL

const timEnvelope = (result) => ({
  exitCode: 0,
  stdout: JSON.stringify({
    ok: true,
    schema_version: 1,
    tim_version: '0.0.0',
    result,
    errors: []
  })
})

const TICKET_CLAIMED = {
  assign: timEnvelope({ mode: 'unchanged', key: 'EUDPA-1' }),
  moveToBoard: timEnvelope({ mode: 'unchanged', key: 'EUDPA-1' })
}

const CLAIMED_RESULT = {
  key: 'EUDPA-1',
  assign: 'unchanged',
  moveToBoard: 'unchanged',
  problems: []
}

const answeringRunLease = (
  answers,
  leaseAnswers = {},
  themeAnswers = {},
  planAnswers = {},
  signedOffAnswers = {},
  claimAnswer = TICKET_CLAIMED,
  syncAnswers = {},
  treeAnswers = {}
) => {
  let acquires = 0
  const acquireAnswer = () => {
    acquires += 1
    const first = leaseAnswers.acquire ?? LEASE_ACQUIRED
    return acquires > 1 ? (leaseAnswers.reacquire ?? first) : first
  }
  const leaseAnswer = (label) =>
    label === ACQUIRE_LABEL
      ? acquireAnswer()
      : (leaseAnswers.release ?? LEASE_RELEASED)
  const answerOwnStage = (label) => {
    if (isTicketClaim(label)) return claimAnswer
    if (isRunLease(label)) return leaseAnswer(label)
    if (isPlanCheck(label)) return planCheckAnswer(planAnswers, label)
    if (isSignedOffStage(label)) return signedOffAnswer(signedOffAnswers, label)
    if (isMainSync(label)) return mainSyncAnswer(syncAnswers, label)
    if (isTreeCheck(label)) return treeCheckAnswer(treeAnswers, label)
    return themeAnswer(themeAnswers, label)
  }
  const isOwnStage = (label) =>
    isTicketClaim(label) ||
    isRunLease(label) ||
    isThemeCheck(label) ||
    isPlanCheck(label) ||
    isSignedOffStage(label) ||
    isMainSync(label) ||
    isTreeCheck(label)
  if (typeof answers === 'function') {
    return (prompt, options) =>
      isOwnStage(options.label)
        ? answerOwnStage(options.label)
        : answers(prompt, options)
  }
  let next = 0
  return (prompt, options) => {
    if (isOwnStage(options.label)) return answerOwnStage(options.label)
    if (isSpecDiffStage(options.label)) return null
    const answer = next < answers.length ? answers[next] : null
    next += 1
    return answer
  }
}

const stageLabels = (run) =>
  run.agents
    .map((entry) => entry.options.label)
    .filter((label) => !isRunLease(label) && !isTicketClaim(label))

const modelOf = (run, label) =>
  run.agents.find((entry) => entry.options.label === label).options.model

const promptOf = (run, label) =>
  run.agents.find((entry) => entry.options.label === label).prompt

const byLabel = (table) => (prompt, options) => table[options.label]

const labelsOf = (run) => run.agents.map((entry) => entry.options.label)

const optionsOf = (run, label) =>
  run.agents.find((entry) => entry.options.label === label).options

const runLoop = (
  path,
  {
    answers = [],
    lease,
    themes,
    plans,
    signedOff,
    claim,
    sync,
    trees,
    ...options
  } = {}
) =>
  runWorkflowScript(path, {
    ...options,
    answers: answeringRunLease(
      answers,
      lease,
      themes,
      plans,
      signedOff,
      claim,
      sync,
      trees
    )
  })

const startAnswer = (result) => ({
  exitCode: result.failedStep ? 1 : 0,
  stdout: JSON.stringify({
    ok: !result.failedStep,
    schema_version: 1,
    tim_version: '0.0.0',
    result,
    errors: result.failedStep
      ? [
          {
            code: `${result.failedStep.toUpperCase()}_FAILED`,
            message: result.reason
          }
        ]
      : []
  })
})

const startedResult = (fields = {}) => ({
  workarea: 'shared/args-fixture',
  id: 'inc-900',
  repeat: false,
  ticket: {
    key: 'EUDPA-900',
    created: false,
    status: 'In Dev',
    movedToBoard: true,
    warnings: []
  },
  branch: 'feat/EUDPA-900-fixture',
  repos: ['backend', 'tests', 'frontend'],
  resumeAt: 'build',
  branched: [],
  warnings: [],
  failedStep: null,
  reason: null,
  ...fields
})

const NOTHING_STARTED = {
  ticket: null,
  branch: null,
  repos: null,
  resumeAt: null
}

const withoutKeys = (object, keys) =>
  Object.fromEntries(
    Object.entries(object).filter(([entryKey]) => !keys.includes(entryKey))
  )

const withoutKey = (object, key) => withoutKeys(object, [key])

const WATCH_LOOP_EXCEPTION =
  'The ONE exception to the single-command and no-sleep rules is the `for try in ...; done` checks watch loop that a WAIT ON ITS CHECKS step gives you: run it as one Bash call, exactly as written, `;`, `||` and `sleep 30` included. Never split it into separate calls, never drop its loop, and never write a sleep of your own anywhere else.'

const watchLoopExceptionPlacesIn = (prompt) => {
  const flatPrompt = prompt.replace(/\s+/g, ' ')
  return {
    afterTheNoSleepRule: flatPrompt.includes(
      `treat it as unresolved, never as a pass. ${WATCH_LOOP_EXCEPTION}`
    ),
    rightBeforeTheWatchLoop: flatPrompt.includes(
      `${WATCH_LOOP_EXCEPTION} Block on it by running this exactly: \`for try in $(seq 5); do gh pr checks`
    ),
    timesStated: countOccurrences(flatPrompt, WATCH_LOOP_EXCEPTION)
  }
}

describe('every workflow script', () => {
  test('finds at least the build loop, the distil and ticket intake workflows and the canary', () => {
    const names = workflowScripts().map((script) => script.name)

    expect(names).toEqual(
      expect.arrayContaining([
        'increment-build-loop.js',
        'distil.js',
        'ticket-intake.js',
        'args-canary.js'
      ])
    )
  })

  test.each(['agent-rails', 'model-tiers'])(
    'carries the %s block once in distil.js and once in ticket-intake.js, byte-identical',
    (block) => {
      const sources = ['distil.js', 'ticket-intake.js'].map((name) =>
        readFileSync(join(buildLoopDir, name), 'utf8')
      )

      expect(
        sources.map((source) => countOccurrences(source, `// >>> ${block}:`))
      ).toEqual([1, 1])
      expect(
        new Set(sources.map((source) => markedBlock(source, block))).size
      ).toBe(1)
    }
  )

  test('carries the args-contract block exactly once', () => {
    for (const script of workflowScripts()) {
      expect(countOccurrences(script.source, '// >>> args-contract')).toBe(1)
      expect(countOccurrences(script.source, '// <<< args-contract')).toBe(1)
      expect(script.source.indexOf('// >>> args-contract')).toBeLessThan(
        script.source.indexOf('// <<< args-contract')
      )
    }
  })

  test('carries a byte-identical copy of the args-contract block', () => {
    const blocks = new Set(
      workflowScripts().map((script) => extractArgsContractBlock(script.source))
    )

    expect(blocks.size).toBe(1)
  })

  test('the build loop carries the house rules exactly as .claude/rules/code-quality.md states them', () => {
    const loop = readFileSync(
      join(buildLoopDir, 'increment-build-loop.js'),
      'utf8'
    )
    const rules = readFileSync(
      join(workspaceRoot, '.claude', 'rules', 'code-quality.md'),
      'utf8'
    )

    expect(houseRulesInLoop(loop)).toBe(houseRulesInRulesFile(rules))
  })

  test('offers exactly the rigour presets a row may set', () => {
    const loop = readFileSync(
      join(buildLoopDir, 'increment-build-loop.js'),
      'utf8'
    )
    const schema = loadBacklogSchema(workspaceRoot)

    expect(wordsInJsArray(loop, 'RIGOUR_PRESETS')).toEqual(rigoursOf(schema))
  })

  test('the review and code-style tools accept exactly the finding categories the build loop verifies by', () => {
    const loop = readFileSync(
      join(buildLoopDir, 'increment-build-loop.js'),
      'utf8'
    )

    expect({
      functional: FUNCTIONAL_CATEGORIES,
      codeQuality: CODE_QUALITY_CATEGORIES,
      design: DESIGN_CATEGORIES
    }).toEqual(findingCategoriesIn(loop))
  })

  test('has no FALLBACK', () => {
    const withFallback = workflowScripts()
      .filter((script) => /\bFALLBACK\b/.test(script.source))
      .map((script) => script.name)

    expect(withFallback).toEqual([])
  })

  test('defaults no configuration key', () => {
    const withDefault = workflowScripts()
      .filter((script) => {
        const identifier = parseArgsResultIdentifier(script.source)
        if (!identifier) return false
        const defaultPattern = new RegExp(
          `\\b${identifier}\\.[A-Za-z]+\\s*\\?\\?`
        )
        return defaultPattern.test(script.source)
      })
      .map((script) => script.name)

    expect(withDefault).toEqual([])
  })

  test('names no absolute home folder', () => {
    const withHomePath = workflowScripts()
      .filter((script) => /\/Users\/[a-z]/.test(script.source))
      .map((script) => script.name)

    expect(withHomePath).toEqual([])
  })

  test('stops before any agent and names its required keys when args is empty', async () => {
    for (const script of workflowScripts()) {
      const run = await runWorkflowScript(script.path, { args: {} })

      expect(run.status).toBe('threw')
      expect(run.error.message).toMatch(MISSING_KEYS_MESSAGE_PATTERN)
      expect(run.agents).toEqual([])
      expect(run.logs).toEqual([])
    }
  })

  test('stops before any agent when no args are given', async () => {
    for (const script of workflowScripts()) {
      const run = await runWorkflowScript(script.path, { args: undefined })

      expect(run.status).toBe('threw')
      expect(run.agents).toEqual([])
      expect(run.logs).toEqual([])
      expect(run.error.message).toMatch(MISSING_KEYS_MESSAGE_PATTERN)

      const expectedKeys = REQUIRED_KEYS_BY_SCRIPT[script.name]
      if (expectedKeys) {
        expect(run.error.message).toContain(`keys ${expectedKeys.join(', ')}`)
      }
    }
  })

  test('stops before any agent when args is a string that is not JSON', async () => {
    for (const script of workflowScripts()) {
      const run = await runWorkflowScript(script.path, { args: 'not json' })

      expect(run.error.message).toMatch(
        /: args arrived as a string that is not JSON \(/
      )
      expect(run.agents).toEqual([])
    }
  })

  const ARGUMENT_TABLE_HEADING = '| Field | What it is |'

  const documentedArgs = (readme, scriptHeading) => {
    const section = readme.indexOf(scriptHeading)
    const table = readme.indexOf(ARGUMENT_TABLE_HEADING, section)
    return readme
      .slice(table)
      .split('\n\n')[0]
      .split('\n')
      .map((row) => /^\| `([A-Za-z0-9]+)` \|/.exec(row)?.[1])
      .filter(Boolean)
      .sort()
  }

  test.each([
    ['increment-build-loop.js', '### `increment-build-loop.js`'],
    ['distil.js', '## `distil.js`'],
    ['ticket-intake.js', '## `ticket-intake.js`']
  ])(
    "documents exactly %s's required args in the workflow README",
    (script, heading) => {
      const readme = readFileSync(join(buildLoopDir, 'README.md'), 'utf8')

      expect(documentedArgs(readme, heading)).toEqual(
        [...REQUIRED_KEYS_BY_SCRIPT[script]].sort()
      )
    }
  )
})

describe('args-canary', () => {
  const scriptPath = join(workflowsDir, 'args-canary.js')

  test('runs with the values of object args', async () => {
    const run = await runWorkflowScript(scriptPath, {
      args: { list: ['a'], n: 1 }
    })

    expect(run.result).toEqual({
      argsType: 'object',
      resolved: { list: ['a'], n: 1 }
    })
  })

  test('runs with the values of a JSON-string args', async () => {
    const run = await runWorkflowScript(scriptPath, {
      args: JSON.stringify({ list: ['a'], n: 1 })
    })

    expect(run.result).toEqual({
      argsType: 'string',
      resolved: { list: ['a'], n: 1 }
    })
  })

  test('logs the resolved configuration first', async () => {
    const run = await runWorkflowScript(scriptPath, {
      args: { list: ['a'], n: 1 }
    })

    expect(run.logs).toEqual([
      'args-canary: resolved configuration {"list":["a"],"n":1}'
    ])
  })

  test('names the one missing key', async () => {
    const run = await runWorkflowScript(scriptPath, { args: { list: ['a'] } })

    expect(run.error.message).toBe(
      'args-canary: args is missing required key n. Pass every one in args: this workflow has no defaults'
    )
  })

  test('names every missing key when args is null', async () => {
    const run = await runWorkflowScript(scriptPath, { args: null })

    expect(run.error.message).toContain('keys list, n')
  })

  test('keeps an explicit null as a given value', async () => {
    const run = await runWorkflowScript(scriptPath, {
      args: { list: ['a'], n: null }
    })

    expect(run.status).toBe('returned')
    expect(run.result.resolved.n).toBeNull()
  })
})

describe('increment-build-loop', () => {
  const scriptPath = join(buildLoopDir, 'increment-build-loop.js')

  const runJsonStringArgs = () =>
    runLoop(scriptPath, {
      args: JSON.stringify(BASE_ARGS),
      answers: [WORKSPACE_ANSWER, null]
    })

  test('resolves a JSON-string args to the same configuration as object args', async () => {
    const run = await runJsonStringArgs()

    expect(run.logs[0]).toBe(
      `increment-build-loop: resolved configuration ${JSON.stringify(BASE_ARGS)}`
    )
  })

  test('selects the light model for the workspace-resolution agent', async () => {
    const run = await runJsonStringArgs()

    expect(run.agents[0].options.model).toBe('sonnet')
  })

  test('labels the preflight agent', async () => {
    const run = await runJsonStringArgs()

    expect(run.agents[1].options.label).toBe('preflight')
  })

  test('includes the backlog path in the preflight prompt', async () => {
    const run = await runJsonStringArgs()

    expect(run.agents[1].prompt).toContain(
      '~/ws/workareas/shared/args-fixture/backlog.json'
    )
  })

  test('surfaces the missing-backlog error', async () => {
    const run = await runJsonStringArgs()

    expect(run.error.message).toContain(
      'no readable backlog at /ws/workareas/shared/args-fixture/backlog.json'
    )
  })

  describe('the workspace root', () => {
    const SECOND_CLONE = '~/clones/second-workspace'

    const runWithWorkspace = (workspace) =>
      runLoop(scriptPath, {
        args: { ...BASE_ARGS, workspace },
        answers: [
          {
            ...WORKSPACE_ANSWER,
            abs: '/home/second-workspace',
            from: 'config'
          },
          null
        ]
      })

    test('builds every command in the clone config.workspace names, whatever the resolver reports', async () => {
      const run = await runWithWorkspace(`${SECOND_CLONE}/`)

      expect(run.agents[1].prompt).toContain(
        `${SECOND_CLONE}/workareas/shared/args-fixture/backlog.json`
      )
      expect(run.agents[1].prompt).not.toContain('~/ws/')
      expect(run.logs).toContain(
        `increment-build-loop: workspace ${SECOND_CLONE}, from config`
      )
    })

    test('tells the resolver to check config.workspace alone', async () => {
      const run = await runWithWorkspace(SECOND_CLONE)

      expect(promptOf(run, 'workspace')).toContain(
        `\`git -C ${SECOND_CLONE} rev-parse --show-toplevel\``
      )
      expect(promptOf(run, 'workspace')).toContain(
        `\`ls ${SECOND_CLONE}/.claude/skills/requirements-pipeline/workflow/increment-build-loop.js\``
      )
      expect(promptOf(run, 'workspace')).not.toContain('CLAUDE_PROJECT_DIR')
      expect(promptOf(run, 'workspace')).not.toContain('is "fallback"')
    })

    test('resolves from the session folder first when config.workspace is null', async () => {
      const run = await runJsonStringArgs()
      const prompt = promptOf(run, 'workspace')

      expect(prompt.indexOf('`git rev-parse --show-toplevel`')).toBeGreaterThan(
        -1
      )
      expect(prompt.indexOf('`git rev-parse --show-toplevel`')).toBeLessThan(
        prompt.indexOf('CLAUDE_PROJECT_DIR')
      )
      expect(prompt.indexOf('CLAUDE_PROJECT_DIR')).toBeLessThan(
        prompt.indexOf('is "fallback"')
      )
      expect(run.logs).toContain(
        'increment-build-loop: workspace ~/ws, from session'
      )
    })

    test.each([
      ['an absolute path', '/Users/someone/ws'],
      ['an empty string', ''],
      ['a number', 7]
    ])('refuses %s before any agent', async (_, workspace) => {
      const run = await runLoop(scriptPath, {
        args: { ...BASE_ARGS, workspace }
      })

      expect(run.error.message).toContain(
        'config.workspace must be the workspace root as a tilde path'
      )
      expect(run.agents).toEqual([])
    })
  })

  test('resolves object args to the same configuration as the string', async () => {
    const run = await runLoop(scriptPath, {
      args: BASE_ARGS,
      answers: [WORKSPACE_ANSWER, null]
    })

    expect(run.logs[0]).toBe(
      `increment-build-loop: resolved configuration ${JSON.stringify(BASE_ARGS)}`
    )
  })

  test('stops before any agent when increments is missing, the reproduced failure', async () => {
    const run = await runLoop(scriptPath, {
      args: JSON.stringify(withoutKey(BASE_ARGS, 'increments'))
    })

    expect(run.error.message).toBe(
      'increment-build-loop: args is missing required key increments. Pass every one in args: this workflow has no defaults'
    )
    expect(run.agents).toEqual([])
  })

  test('names every Jira and CI key the loop needs', async () => {
    const run = await runLoop(scriptPath, {
      args: withoutKeys(BASE_ARGS, JIRA_AND_CI_KEYS)
    })

    expect(run.error.message).toContain(
      'keys jiraProject, epic, jiraInDevStatus, jiraDoneStatus, jiraBoard, ciFixAttempts, ciWatchMinutes, requireApproval, approvalWaitMinutes'
    )
    expect(run.agents).toEqual([])
  })

  test('refuses an empty increments list after logging the configuration', async () => {
    const run = await runLoop(scriptPath, {
      args: { ...BASE_ARGS, increments: [] }
    })

    expect(run.error.message).toContain(
      'config.increments must be null to drain the backlog, or a non-empty list of increment ids'
    )
    expect(run.logs.length).toBe(1)
    expect(run.agents).toEqual([])
  })

  test('stops before any agent when stopAfter is missing', async () => {
    const run = await runLoop(scriptPath, {
      args: withoutKey(BASE_ARGS, 'stopAfter')
    })

    expect(run.error.message).toBe(
      'increment-build-loop: args is missing required key stopAfter. Pass every one in args: this workflow has no defaults'
    )
    expect(run.agents).toEqual([])
  })

  test('refuses a stopAfter that would never stop the run', async () => {
    const run = await runLoop(scriptPath, {
      args: { ...BASE_ARGS, stopAfter: 0 }
    })

    expect(run.error.message).toBe(
      'increment-build-loop: config.stopAfter must be a positive integer or "all" — it counts increments that LANDED. Got 0'
    )
    expect(run.agents).toEqual([])
  })

  test('accepts stopAfter "all" and carries on to the backlog', async () => {
    const run = await runLoop(scriptPath, {
      args: { ...BASE_ARGS, stopAfter: 'all' },
      answers: [WORKSPACE_ANSWER, null]
    })

    expect(run.error.message).toContain('no readable backlog')
  })

  test('stops before any agent when e2e is missing', async () => {
    const run = await runLoop(scriptPath, {
      args: withoutKey(BASE_ARGS, 'e2e')
    })

    expect(run.error.message).toBe(
      'increment-build-loop: args is missing required key e2e. Pass every one in args: this workflow has no defaults'
    )
    expect(run.agents).toEqual([])
  })

  test.each([['both'], [null], ['Local']])(
    'refuses e2e %j before any agent',
    async (value) => {
      const run = await runLoop(scriptPath, {
        args: { ...BASE_ARGS, e2e: value }
      })

      expect(run.error.message).toContain(
        'config.e2e must be "local" (the whole suite against the local stack), "targeted" (the specs this change reaches against the local stack, the whole suite on the pull requests) or "ci" (let the pull requests prove all of it)'
      )
      expect(run.agents).toEqual([])
    }
  )

  test('accepts e2e targeted and runs on past validation to its first agent', async () => {
    const run = await runLoop(scriptPath, {
      args: { ...BASE_ARGS, e2e: 'targeted' },
      answers: [WORKSPACE_ANSWER, null]
    })

    // The resolved-configuration line is logged BEFORE e2e is validated, so it
    // proves nothing on its own. A rejected value spawns no agent and errors on
    // config.e2e; an accepted one gets as far as the preflight reading a
    // backlog this fixture does not have.
    expect({
      agents: run.agents.length > 0,
      error: run.error.message
    }).toEqual({
      agents: true,
      error: expect.stringContaining('no readable backlog')
    })
  })

  test('stops before any agent when resumeFrom is missing', async () => {
    const run = await runLoop(scriptPath, {
      args: withoutKey(BASE_ARGS, 'resumeFrom')
    })

    expect(run.error.message).toBe(
      'increment-build-loop: args is missing required key resumeFrom. Pass every one in args: this workflow has no defaults'
    )
    expect(run.agents).toEqual([])
  })

  test.each([['land'], ['Ladder'], [true], ['pr']])(
    'refuses resumeFrom %j before any agent',
    async (value) => {
      const run = await runLoop(scriptPath, {
        args: { ...BASE_ARGS, resumeFrom: value }
      })

      expect(run.error.message).toContain(
        'config.resumeFrom must be null to take it from the row, or one of build, implement, review, ladder'
      )
      expect(run.agents).toEqual([])
    }
  )

  test('says what a forced resume applies to', async () => {
    const run = await runLoop(scriptPath, {
      args: { ...BASE_ARGS, resumeFrom: 'ladder' },
      answers: [WORKSPACE_ANSWER, null]
    })

    expect(run.logs).toContain(
      'increment-build-loop: resumeFrom ladder — the first row this run builds enters there at the earliest, and later rows take their own stage from the backlog'
    )
  })

  test('stops before any agent when rigour is missing', async () => {
    const run = await runLoop(scriptPath, {
      args: withoutKey(BASE_ARGS, 'rigour')
    })

    expect(run.error.message).toBe(
      'increment-build-loop: args is missing required key rigour. Pass every one in args: this workflow has no defaults'
    )
    expect(run.agents).toEqual([])
  })

  test.each([['quick'], [null], [''], [{}], [['full']]])(
    'refuses rigour %j before any agent',
    async (value) => {
      const run = await runLoop(scriptPath, {
        args: { ...BASE_ARGS, rigour: value }
      })

      expect(run.error.message).toContain(
        'config.rigour must be one of full, standard, fast'
      )
      expect(run.agents).toEqual([])
    }
  )

  test('says what the run’s rigour runs', async () => {
    const run = await runLoop(scriptPath, {
      args: { ...BASE_ARGS, rigour: 'standard' },
      answers: [WORKSPACE_ANSWER, null]
    })

    expect(run.logs).toContain(
      'increment-build-loop: rigour standard — a think-tier plan, reviewed once, and its findings re-checked when one is structural or the review names none, style reviewers, a code reviewer per (repo, language) group, a consistency review, and findings verified before the judge'
    )
  })

  test('says what fast gives up', async () => {
    const run = await runLoop(scriptPath, {
      args: { ...BASE_ARGS, rigour: 'fast' },
      answers: [WORKSPACE_ANSWER, null]
    })

    expect(run.logs).toContain(
      'increment-build-loop: rigour fast — a code-tier plan, no plan review, style reviewers, one reviewer across the whole change, no consistency review, and findings verified by the judge itself'
    )
  })

  test('says that full runs the whole pipeline', async () => {
    const run = await runLoop(scriptPath, {
      args: { ...BASE_ARGS, rigour: 'full' },
      answers: [WORKSPACE_ANSWER, null]
    })

    expect(run.logs).toContain(
      'increment-build-loop: rigour full — a think-tier plan, reviewed and revised, then its findings re-checked, style reviewers, a code reviewer per (repo, language) group, a consistency review, and findings verified before the judge'
    )
  })

  test('names the same resume stages the backlog records', async () => {
    const source = readFileSync(scriptPath, 'utf8')

    expect(source).toContain(
      "const ATTEMPT_STAGES = ['implement', 'review', 'ladder']"
    )
    expect(ATTEMPT_STAGES).toEqual(['implement', 'review', 'ladder'])
  })

  test('refuses planOnly without an explicit increments list', async () => {
    const run = await runLoop(scriptPath, {
      args: { ...BASE_ARGS, planOnly: true, increments: null }
    })

    expect(run.error.message).toContain(
      'config.planOnly needs an explicit config.increments list'
    )
    expect(run.agents).toEqual([])
  })

  test('refuses a models value that is not an object', async () => {
    const run = await runLoop(scriptPath, {
      args: { ...BASE_ARGS, models: null }
    })

    expect(run.error.message).toContain('config.models must be an object')
    expect(run.agents).toEqual([])
  })

  describe('the models config', () => {
    const runPlanOnlyWithModels = (models) =>
      runLoop(scriptPath, {
        args: { ...BASE_ARGS, planOnly: true, models },
        answers: [WORKSPACE_ANSWER, { ok: true, summary: '1' }, PLANNED]
      })

    test('resolves the built-in default for every tier when models is empty', async () => {
      const run = await runPlanOnlyWithModels({})

      expect(modelOf(run, 'workspace')).toBe('haiku')
      expect(modelOf(run, 'inc-900 plan')).toBe('opus')
    })

    test('lets a tier be overridden explicitly', async () => {
      const run = await runPlanOnlyWithModels({ think: 'sonnet' })

      expect(modelOf(run, 'inc-900 plan')).toBe('sonnet')
      expect(modelOf(run, 'workspace')).toBe('haiku')
    })

    test('accepts "inherit" and leaves the session model in place', async () => {
      const run = await runPlanOnlyWithModels({ light: 'inherit' })

      expect(modelOf(run, 'workspace')).toBeUndefined()
    })

    test('refuses a model value that is not a known alias or "inherit", naming the tier', async () => {
      const run = await runPlanOnlyWithModels({ light: 'gpt-5' })

      expect(run.error.message).toContain(
        'config.models.light must be one of opus, sonnet, haiku, or "inherit"'
      )
      expect(run.error.message).toContain('"gpt-5"')
      expect(run.agents).toEqual([])
    })

    test('refuses a tier name it does not know', async () => {
      const run = await runPlanOnlyWithModels({ heavyweight: 'opus' })

      expect(run.error.message).toContain(
        'config.models has no tier named heavyweight'
      )
      expect(run.agents).toEqual([])
    })

    test('the deprecated heavy alias sets the think tier', async () => {
      const run = await runPlanOnlyWithModels({ heavy: 'opus' })

      expect(modelOf(run, 'inc-900 plan')).toBe('opus')
    })

    test('an explicit think value wins over the heavy alias', async () => {
      const run = await runPlanOnlyWithModels({
        heavy: 'opus',
        think: 'sonnet'
      })

      expect(modelOf(run, 'inc-900 plan')).toBe('sonnet')
    })
  })

  describe('the plan stage at each rigour', () => {
    const DETAIL_FINDING = {
      kind: 'detail',
      section: '9',
      what: 'a comment to delete',
      rule: 'house rules',
      mustBecomeTrue: 'it is gone'
    }

    const SENT_BACK_ON_A_DETAIL = {
      approved: false,
      summary: 'one detail',
      findings: [DETAIL_FINDING]
    }

    const SENT_BACK_NAMING_NOTHING = {
      approved: false,
      summary: 'I am not happy with it',
      findings: []
    }

    const SENT_BACK_ON_A_STRUCTURE = {
      approved: false,
      summary: 'wrong layer',
      findings: [
        {
          kind: 'structural',
          section: '3',
          what: 'the rule lives in the model',
          rule: 'architecture doc',
          mustBecomeTrue: 'it lives in obligations'
        }
      ]
    }

    const PLAN_NAMING_A_DENIED_CHECK = {
      ...PLANNED,
      checks: [{ section: 6, command: CURL_CHECK }]
    }

    const isIncrementStage = (label) => label.startsWith('inc-900 ')

    const runPlanOnlyAt = (
      rigour,
      { plans = {}, plannerAnswers = [PLANNED, PLANNED] } = {}
    ) =>
      runLoop(scriptPath, {
        args: { ...BASE_ARGS, planOnly: true, rigour },
        plans,
        answers: [
          WORKSPACE_ANSWER,
          { ok: true, summary: '1' },
          ...plannerAnswers
        ]
      })

    test('plans on the think tier at full and standard', async () => {
      expect(modelOf(await runPlanOnlyAt('full'), 'inc-900 plan')).toBe('opus')
      expect(modelOf(await runPlanOnlyAt('standard'), 'inc-900 plan')).toBe(
        'opus'
      )
    })

    test('plans on the code tier at fast', async () => {
      expect(modelOf(await runPlanOnlyAt('fast'), 'inc-900 plan')).toBe(
        'sonnet'
      )
    })

    test('runs no plan review at fast', async () => {
      const labels = stageLabels(await runPlanOnlyAt('fast'))

      expect(labels.filter(isIncrementStage)).toEqual([
        'inc-900 plan',
        'inc-900 plan lint'
      ])
    })

    test('still sends the planner back on a denied check at fast, where no review runs', async () => {
      const run = await runPlanOnlyAt('fast', {
        plannerAnswers: [PLAN_NAMING_A_DENIED_CHECK, PLANNED]
      })

      expect(stageLabels(run).filter(isIncrementStage)).toEqual([
        'inc-900 plan',
        'inc-900 plan lint',
        'inc-900 replan',
        'inc-900 replan lint'
      ])
      expect(run.result.increments[0].outcome).toBe('planned')
    })

    test('refuses a plan whose replan still names a denied check at fast', async () => {
      const run = await runPlanOnlyAt('fast', {
        plannerAnswers: [PLAN_NAMING_A_DENIED_CHECK, PLAN_NAMING_A_DENIED_CHECK]
      })

      expect(run.result.increments[0].outcome).toBe('plan-refused')
      expect(run.result.increments[0].detail).toBe(
        `the plan's checks still use command forms the workspace denies, so the ladder could not run them: ${CURL_CHECK}`
      )
    })

    test('re-reviews a revised plan at full', async () => {
      const labels = stageLabels(
        await runPlanOnlyAt('full', {
          plans: { 'inc-900 plan review': SENT_BACK_ON_A_DETAIL }
        })
      )

      expect(labels).toContain('inc-900 revise plan')
      expect(labels).toContain('inc-900 plan review 2')
    })

    test('does not re-review a revised plan at standard when every finding is a detail', async () => {
      const run = await runPlanOnlyAt('standard', {
        plans: { 'inc-900 plan review': SENT_BACK_ON_A_DETAIL }
      })

      expect(stageLabels(run)).toContain('inc-900 revise plan')
      expect(stageLabels(run)).not.toContain('inc-900 plan review 2')
      expect(run.logs).toContain(
        "inc-900: one plan review runs at this row's rigour, so the revised plan is not re-read. Building it, with its 1 finding(s) as required work."
      )
    })

    test('records the findings it does not re-review at standard, and reports them', async () => {
      const run = await runPlanOnlyAt('standard', {
        plans: { 'inc-900 plan review': SENT_BACK_ON_A_DETAIL }
      })

      expect(stageLabels(run)).toContain('inc-900 plan review record')
      expect(run.result.increments[0].planReviewMustAddress).toEqual([
        DETAIL_FINDING
      ])
    })

    test('tells the recorder the findings were raised on a plan nobody re-read at standard', async () => {
      const run = await runPlanOnlyAt('standard', {
        plans: { 'inc-900 plan review': SENT_BACK_ON_A_DETAIL }
      })

      expect(
        promptOf(run, 'inc-900 plan review record').replace(/\s+/g, ' ')
      ).toContain(
        'The plan review left these findings open on the plan, which was revised but not re-read.'
      )
    })

    test('tells the recorder the findings were raised on the revised plan at full', async () => {
      const run = await runPlanOnlyAt('full', {
        plans: {
          'inc-900 plan review': SENT_BACK_ON_A_DETAIL,
          'inc-900 plan review 2': SENT_BACK_ON_A_DETAIL
        }
      })

      expect(
        promptOf(run, 'inc-900 plan review record').replace(/\s+/g, ' ')
      ).toContain(
        'The plan review left these findings open on the revised plan.'
      )
    })

    test('re-reviews at standard, and records no must-address, when a review objects but names nothing', async () => {
      const labels = stageLabels(
        await runPlanOnlyAt('standard', {
          plans: { 'inc-900 plan review': SENT_BACK_NAMING_NOTHING }
        })
      )

      expect(labels).toContain('inc-900 plan review 2')
      expect(labels).not.toContain('inc-900 plan review record')
    })

    test('re-reviews a revised plan at standard when the first review found a structural finding', async () => {
      const labels = stageLabels(
        await runPlanOnlyAt('standard', {
          plans: { 'inc-900 plan review': SENT_BACK_ON_A_STRUCTURE }
        })
      )

      expect(labels).toContain('inc-900 plan review 2')
    })
  })

  test('refuses a scope it would once have derived', async () => {
    const run = await runLoop(scriptPath, {
      args: withoutKey(BASE_ARGS, 'scope')
    })

    expect(run.error.message).toBe(
      'increment-build-loop: args is missing required key scope. Pass every one in args: this workflow has no defaults'
    )
  })

  test('refuses a planOnly that is not a boolean', async () => {
    const run = await runLoop(scriptPath, {
      args: { ...BASE_ARGS, planOnly: 'yes' }
    })

    expect(run.error.message).toBe(
      'increment-build-loop: config.planOnly must be a boolean — got "yes"'
    )
    expect(run.agents).toEqual([])
  })

  const runPlanOnly = () =>
    runLoop(scriptPath, {
      args: { ...BASE_ARGS, planOnly: true },
      answers: [
        WORKSPACE_ANSWER,
        { ok: true, summary: '1' },
        {
          ok: true,
          summary: 'Planned across three repos.',
          repos: ['backend', 'tests', 'frontend'],
          behaviourChanges: ['The list shows only your own notifications.'],
          decisions: ['Filter in the backend query, not the frontend.']
        }
      ]
    })

  test('plans the increment and stops when planOnly is true', async () => {
    const run = await runPlanOnly()

    expect(run.result).toEqual({
      increments: [
        {
          id: 'inc-900',
          outcome: 'planned',
          plan: '/ws/workareas/shared/args-fixture/plans/inc-900.md',
          detail: 'Planned across three repos.',
          repos: ['backend', 'tests', 'frontend'],
          behaviourChanges: ['The list shows only your own notifications.'],
          decisions: ['Filter in the backend query, not the frontend.'],
          followUps: []
        }
      ],
      reviewChecks: [],
      signedOffChecks: [],
      specChecks: [],
      refutedFindings: [],
      notOurs: [],
      ticketClaim: null,
      stopped: {
        reason: 'no-buildable',
        detail: 'the increments list is built out'
      }
    })
  })

  test('reports the follow-ups the plan and its review list, once each, when planOnly is true', async () => {
    const run = await runLoop(scriptPath, {
      args: { ...BASE_ARGS, planOnly: true },
      answers: [
        WORKSPACE_ANSWER,
        { ok: true, summary: '1' },
        {
          ...PLANNED,
          summary: 'Planned in the frontend.',
          followUps: ['Delete the caller comments in origin/controller.js.']
        }
      ],
      plans: {
        'inc-900 plan review': {
          approved: true,
          findings: [],
          followUps: [
            'Delete the caller comments in origin/controller.js.',
            'Rename linesDroppedBy in commodity-type/controller.js.'
          ],
          summary: 'approved'
        }
      }
    })

    expect(run.result.increments[0].followUps).toEqual([
      'Delete the caller comments in origin/controller.js.',
      'Rename linesDroppedBy in commodity-type/controller.js.'
    ])
  })

  test('runs only the planner, its lint and its review when planOnly is true', async () => {
    const run = await runPlanOnly()

    expect(run.agents.map((entry) => entry.options.label)).toEqual([
      'workspace',
      'preflight',
      'inc-900 plan',
      'inc-900 plan lint',
      'inc-900 plan review'
    ])
  })

  test('tells the planner where to write the plan', async () => {
    const run = await runPlanOnly()

    expect(run.agents[2].prompt).toContain(
      'WRITE /ws/workareas/shared/args-fixture/plans/inc-900.md'
    )
  })

  test('refuses an executor it would once have defaulted', async () => {
    const run = await runLoop(scriptPath, {
      args: withoutKey(BASE_ARGS, 'executor')
    })

    expect(run.error.message).toBe(
      'increment-build-loop: args is missing required key executor. Pass every one in args: this workflow has no defaults'
    )
  })

  test('stops before any increment when the workspace agent reports no start time, which the run id needs', async () => {
    const run = await runLoop(scriptPath, {
      args: BASE_ARGS,
      answers: [{ ...WORKSPACE_ANSWER, startedAt: 'now' }]
    })

    expect(run.error.message).toContain(
      'the workspace agent reported no start time in the form 20261001T091500Z — got "now"'
    )
  })

  test('tells the workspace agent to report the time the run started', async () => {
    const run = await runJsonStringArgs()

    expect(run.agents[0].prompt).toContain(
      'Then run `date -u +%Y%m%dT%H%M%SZ` and report exactly what it printed as `startedAt`.'
    )
  })

  test('tells the workspace agent to copy this machine’s worker counts from tim', async () => {
    const run = await runJsonStringArgs()

    expect(run.agents[0].prompt).toContain(
      'Then run `tim build workers --workspace <tilde> --json` and copy its `result.config` as\n`machineConfig` and its `result.workers` as `workers`, every key and number exactly as printed.'
    )
  })

  test('stops before any increment when the workspace agent relays a worker count that is not a whole number', async () => {
    const run = await runLoop(scriptPath, {
      args: BASE_ARGS,
      answers: [
        {
          ...WORKSPACE_ANSWER,
          workers: { 'trade-imports-animals-frontend/fit': 'three' }
        }
      ]
    })

    expect(run.error.message).toContain(
      'the workspace agent relayed this machine\'s worker counts in the wrong shape — got {"trade-imports-animals-frontend/fit":"three"}'
    )
  })

  describe('the build stages', () => {
    const PREFLIGHT_ANSWER = { ok: true, summary: '1' }
    const WORK_BRANCH = 'feat/EUDPA-900-fixture'
    const START_ANSWER = startAnswer(startedResult())

    const preflightAnswer = (fields = {}) => ({
      ...PREFLIGHT_ANSWER,
      ...fields
    })

    const runFrom = (...answers) =>
      runLoop(scriptPath, {
        args: BASE_ARGS,
        answers: [WORKSPACE_ANSWER, PREFLIGHT_ANSWER, START_ANSWER, ...answers]
      })

    const guardedPrompts = (run) =>
      run.agents
        .map(({ prompt }) => prompt)
        .filter((prompt) => prompt.includes('GUARD RAILS'))

    test('resumes a full-lifecycle row at the stage tim build start reports from its attempt', async () => {
      const run = await runLoop(scriptPath, {
        args: BASE_ARGS,
        answers: [
          WORKSPACE_ANSWER,
          PREFLIGHT_ANSWER,
          startAnswer(
            startedResult({
              resumeAt: 'ladder',
              attempt: {
                stage: 'ladder',
                reason: 'ladder-red',
                at: '2026-10-30T11:00:00Z',
                planReviewed: true,
                work: { kind: 'wip', branch: WORK_BRANCH, sha: 'abc1234' }
              }
            })
          ),
          {
            restored: true,
            green: true,
            rungs: [],
            changedFiles: ['frontend:src/server/app/index.js'],
            summary: 'the wip commit is at HEAD, unit and FIT green'
          },
          null
        ]
      })

      expect(stageLabels(run)).toEqual([
        'workspace',
        'preflight',
        'inc-900 start',
        'inc-900 restore',
        'inc-900 plan read'
      ])
    })

    const resumedPlanReadPrompt = async (rigour) => {
      const run = await runLoop(scriptPath, {
        args: BASE_ARGS,
        answers: [
          WORKSPACE_ANSWER,
          PREFLIGHT_ANSWER,
          startAnswer(
            startedResult({
              rigour,
              resumeAt: 'ladder',
              attempt: {
                stage: 'ladder',
                reason: 'ladder-red',
                at: '2026-10-30T11:00:00Z',
                planReviewed: true,
                work: { kind: 'wip', branch: WORK_BRANCH, sha: 'abc1234' }
              }
            })
          ),
          {
            restored: true,
            green: true,
            rungs: [],
            changedFiles: ['frontend:src/server/app/index.js'],
            summary: 'the wip commit is at HEAD, unit and FIT green'
          },
          null
        ]
      })
      return promptOf(run, 'inc-900 plan read')
    }

    test('tells a resumed row’s plan reader the plan passed its lint and its review', async () => {
      expect(await resumedPlanReadPrompt('standard')).toContain(
        'that plan passed its lint and its review'
      )
    })

    test('tells a resumed fast row’s plan reader the plan passed only its lint', async () => {
      const prompt = await resumedPlanReadPrompt('fast')

      expect(prompt).toContain('that plan passed its lint.')
      expect(prompt).not.toContain('its review')
    })

    test('reads a pushed attempt’s files from its branch against the base, not from a clean tree', async () => {
      const run = await runLoop(scriptPath, {
        args: BASE_ARGS,
        answers: [
          WORKSPACE_ANSWER,
          PREFLIGHT_ANSWER,
          startAnswer(
            startedResult({
              resumeAt: 'ladder',
              attempt: {
                stage: 'ladder',
                reason: 'ladder-red',
                at: '2026-10-30T11:00:00Z',
                planReviewed: true,
                work: { kind: 'wip', branch: WORK_BRANCH, sha: 'abc1234' }
              }
            })
          ),
          null
        ]
      })
      const prompt = run.agents.find(
        (entry) => entry.options.label === 'inc-900 restore'
      ).prompt

      expect(prompt).toContain(
        'git -C ~/ws/<repoPath> diff --name-only origin/main...HEAD'
      )
    })

    test('gives every guarded stage this machine’s worker count for each FIT and E2E rung it names', async () => {
      const run = await runLoop(scriptPath, {
        args: BASE_ARGS,
        answers: [
          {
            ...WORKSPACE_ANSWER,
            machineConfig: '/ws/config/machine.json',
            workers: {
              'trade-imports-animals-frontend/fit': 3,
              'trade-imports-ins-tests/e2e': 2
            }
          },
          PREFLIGHT_ANSWER,
          START_ANSWER,
          null
        ]
      })
      const prompts = guardedPrompts(run)

      expect({
        guarded: prompts.length > 0,
        everyNamesCounts: prompts.every(
          (prompt) =>
            prompt.includes(
              '    trade-imports-animals-frontend fit: `--workers=3`\n    trade-imports-ins-tests e2e: `--workers=2`'
            ) &&
            prompt.includes(
              "Run one FIT or E2E command at a time: never two repos' suites at once."
            )
        )
      }).toEqual({ guarded: true, everyNamesCounts: true })
    })

    test('names no worker counts when the machine has no settings file', async () => {
      const run = await runFrom(null)

      expect(
        guardedPrompts(run).some((prompt) =>
          prompt.includes("THIS MACHINE'S TEST WORKERS")
        )
      ).toBe(false)
    })

    const runFromWithArgs = (argsOverride, ...answers) =>
      runLoop(scriptPath, {
        args: { ...BASE_ARGS, ...argsOverride },
        answers: [WORKSPACE_ANSWER, PREFLIGHT_ANSWER, START_ANSWER, ...answers]
      })

    const runStartedWith = (result, ...answers) =>
      runLoop(scriptPath, {
        args: BASE_ARGS,
        answers: [
          WORKSPACE_ANSWER,
          PREFLIGHT_ANSWER,
          startAnswer(result),
          ...answers
        ]
      })

    const baselinePrompt = async () => {
      const run = await runFrom(null)
      return run.agents.find(
        (entry) => entry.options.label === 'inc-900 baseline'
      ).prompt
    }

    const baselinePromptWithE2e = async (e2e) => {
      const run = await runFromWithArgs({ e2e })
      return run.agents.find(
        (entry) => entry.options.label === 'inc-900 baseline'
      ).prompt
    }

    const CI_E2E_EVIDENCE_HEADING =
      "THE E2E EVIDENCE IS THIS BRANCH'S LAST COMPLETED PULL REQUEST CHECK RUN"

    const runWithTodoRows = (todoRows) =>
      runLoop(scriptPath, {
        args: BASE_ARGS,
        answers: [WORKSPACE_ANSWER, preflightAnswer({ todoRows }), START_ANSWER]
      })

    test('stops at the preflight when a todo row names a repo the args do not configure', async () => {
      const run = await runWithTodoRows([
        { id: 'inc-900', repos: ['frontend'] },
        { id: 'inc-901', repos: ['frontend', 'workspace'] }
      ])

      expect(run.error.message).toContain(
        'inc-901 names repo "workspace", which config.repos does not configure'
      )
      expect(run.error.message).toContain(
        'Fix the rows, or add the repo to config.repos and the backlog envelope, then launch again'
      )
      expect(run.error.message).not.toContain('inc-900')
      expect(run.agents.map((entry) => entry.options.label)).toEqual([
        'workspace',
        'preflight'
      ])
    })

    test('names every row that names an unconfigured repo, not just the first', async () => {
      const run = await runWithTodoRows([
        { id: 'inc-900', repos: ['workspace'] },
        { id: 'inc-901', repos: ['admin'] }
      ])

      expect(run.error.message).toContain('inc-900 names repo "workspace"')
      expect(run.error.message).toContain('inc-901 names repo "admin"')
    })

    test('lets a row naming no repo through the preflight', async () => {
      const run = await runWithTodoRows([{ id: 'inc-900', repos: [] }])

      expect(run.agents.map((entry) => entry.options.label)).toContain(
        'inc-900 start'
      )
    })

    test('stops at the preflight when a todo row’s rigour is not a preset', async () => {
      const run = await runWithTodoRows([
        { id: 'inc-900', repos: ['frontend'], rigour: null },
        { id: 'inc-901', repos: ['frontend'], rigour: 'quick' }
      ])

      expect(run.error.message).toContain(
        'inc-901 sets rigour "quick", which is not one of full, standard, fast'
      )
      expect(run.error.message).toContain('Fix the rows, then launch again')
      expect(run.error.message).not.toContain('config.repos')
      expect(run.error.message).not.toContain('inc-900')
      expect(run.agents.map((entry) => entry.options.label)).toEqual([
        'workspace',
        'preflight'
      ])
    })

    test('lets a row that sets a preset through the preflight', async () => {
      const run = await runWithTodoRows([
        { id: 'inc-900', repos: ['frontend'], rigour: 'fast' }
      ])

      expect(run.agents.map((entry) => entry.options.label)).toContain(
        'inc-900 start'
      )
    })

    test('asks the preflight for every todo row’s repos and rigour', async () => {
      const run = await runFrom(null)
      const prompt = run.agents.find(
        (entry) => entry.options.label === 'preflight'
      ).prompt

      expect(prompt).toContain('{id, repos, rigour}')
      expect(prompt).toContain(
        "Copy the todoRows command's output into todoRows"
      )
    })

    test('asks the preflight to run tim backlog check and report what it refused', async () => {
      const run = await runFrom(null)
      const prompt = run.agents.find(
        (entry) => entry.options.label === 'preflight'
      ).prompt

      expect(prompt).toContain('tim backlog check shared/args-fixture')
      expect(prompt).toContain('backlogCheckProblems')
    })

    test('builds nothing when tim backlog check refuses the backlog, and names every problem', async () => {
      const run = await runLoop(scriptPath, {
        args: BASE_ARGS,
        answers: [
          WORKSPACE_ANSWER,
          preflightAnswer({
            backlogCheckProblems: [
              'shared/hrp hands this theme 2 requirements it has not placed in a row yet: req-204, req-311.',
              'inc-901 depends on inc-902, which is not in this backlog.'
            ]
          })
        ]
      })

      expect(run.error.message).toMatch(
        /tim backlog check refuses shared\/args-fixture/
      )
      expect(run.error.message).toContain('req-204, req-311')
      expect(run.error.message).toContain('inc-901 depends on inc-902')
      expect(stageLabels(run)).toEqual(['workspace', 'preflight'])
    })

    test('points a refused split theme at the pre-flight walker rather than a silent fix', async () => {
      const run = await runLoop(scriptPath, {
        args: BASE_ARGS,
        answers: [
          WORKSPACE_ANSWER,
          preflightAnswer({
            backlogCheckProblems: ['shared/hrp hands this theme 1 requirement']
          })
        ]
      })

      expect(run.error.message).toContain('PREFLIGHT_WALKER.md')
    })

    test('builds as usual when tim backlog check reports no problem', async () => {
      const run = await runFrom(null)

      expect(stageLabels(run)).toContain('inc-900 start')
    })

    test('starts the increment with one tim build start call before the baseline', async () => {
      const run = await runFrom(null)

      expect(stageLabels(run)).toEqual([
        'workspace',
        'preflight',
        'inc-900 start',
        'inc-900 baseline'
      ])
    })

    test('runs tim build start with the run’s Jira config and the listed id', async () => {
      const run = await runFrom(null)

      expect(
        run.agents.find((entry) => entry.options.label === 'inc-900 start')
          .prompt
      ).toContain(
        '`tim build start shared/args-fixture --id inc-900 --base main --jira-project EUDPA --epic EUDPA-1 --in-dev-status "In Dev" --done-status "Done" --board 13780 --repos frontend,backend,tests --workspace ~/ws --json`'
      )
    })

    test('builds on the branch and repos tim build start reports', async () => {
      const run = await runFrom(null)

      expect(run.logs).toContain(
        'inc-900: EUDPA-900 (reused, In Dev) on board 13780, branch feat/EUDPA-900-fixture in backend, tests, frontend, resuming at build'
      )
    })

    test('takes a row’s rigour from tim build start', async () => {
      const run = await runStartedWith(startedResult({ rigour: 'fast' }), null)

      expect(run.logs).toContain(
        "inc-900: rigour fast (the row's own, over the run's full) — a code-tier plan, no plan review, style reviewers, one reviewer across the whole change, no consistency review, and findings verified by the judge itself"
      )
    })

    test('stops with ticket-failed, naming tim’s reason, when the ticket step fails', async () => {
      const run = await runStartedWith({
        ...startedResult({ ticket: null, branch: null, repos: null }),
        failedStep: 'ticket',
        reason:
          'EUDPA-900 is To Do and offers no transition to "In Dev". The board offers (transition -> status): Start -> Doing.'
      })

      expect(run.result).toEqual({
        increments: [
          {
            id: 'inc-900',
            outcome: 'ticket-failed',
            detail:
              'EUDPA-900 is To Do and offers no transition to "In Dev". The board offers (transition -> status): Start -> Doing.'
          }
        ],
        reviewChecks: [],
        signedOffChecks: [],
        specChecks: [],
        refutedFindings: [],
        notOurs: [],
        ticketClaim: CLAIMED_RESULT,
        stopped: {
          reason: 'ticket-failed',
          detail:
            'inc-900: EUDPA-900 is To Do and offers no transition to "In Dev". The board offers (transition -> status): Start -> Doing.'
        }
      })
    })

    test('stops with ticket-failed when tim does not report the ticket on the board', async () => {
      const run = await runStartedWith(
        startedResult({
          ticket: { ...startedResult().ticket, movedToBoard: false }
        })
      )

      expect(run.result.stopped).toEqual({
        reason: 'ticket-failed',
        detail:
          'inc-900: EUDPA-900 is not on board 13780: tim build start did not report it moved there'
      })
    })

    test('stops with branch-failed, keeping the ticket, when the branch step fails', async () => {
      const run = await runStartedWith({
        ...startedResult(),
        failedStep: 'branch',
        reason: 'Nothing changed. frontend has uncommitted work: a.js.'
      })

      expect(run.result.increments).toEqual([
        {
          id: 'inc-900',
          ticket: 'EUDPA-900',
          outcome: 'branch-failed',
          detail: 'Nothing changed. frontend has uncommitted work: a.js.'
        }
      ])
    })

    test('stops with branch-failed when tim branched a repo the args do not configure', async () => {
      const run = await runStartedWith(
        startedResult({ repos: ['backend', 'gateway'] })
      )

      expect(run.result.stopped).toEqual({
        reason: 'branch-failed',
        detail:
          'inc-900: tim build start branched gateway, which the args do not configure'
      })
    })

    test('logs every warning tim build start gives', async () => {
      const run = await runStartedWith(
        startedResult({
          warnings: [
            'EUDPA-900 is already Done, but inc-900 is not done in the backlog. A human needs to look at that mismatch.'
          ]
        }),
        null
      )

      expect(run.logs).toContain(
        'inc-900: EUDPA-900 is already Done, but inc-900 is not done in the backlog. A human needs to look at that mismatch.'
      )
    })

    test('starts again when the start agent copies tim JSON that does not parse', async () => {
      const unparsedCopy = { exitCode: 0, stdout: `${START_ANSWER.stdout}}` }

      const run = await runLoop(scriptPath, {
        args: BASE_ARGS,
        answers: [
          WORKSPACE_ANSWER,
          PREFLIGHT_ANSWER,
          unparsedCopy,
          START_ANSWER,
          null
        ]
      })

      expect(stageLabels(run).slice(0, 4)).toEqual([
        'workspace',
        'preflight',
        'inc-900 start',
        'inc-900 start'
      ])
      expect(run.result.stopped?.reason).not.toBe('derive-failed')
    })

    test('stops with derive-failed when the start agent copies no JSON twice', async () => {
      const notFound = { exitCode: 127, stdout: 'zsh: command not found: tim' }

      const run = await runLoop(scriptPath, {
        args: BASE_ARGS,
        answers: [WORKSPACE_ANSWER, PREFLIGHT_ANSWER, notFound, notFound]
      })

      expect(run.result.stopped).toEqual({
        reason: 'derive-failed',
        detail:
          'tim build start printed no JSON (exit 127): zsh: command not found: tim'
      })
    })

    test('stops with derive-failed, quoting tim, when tim fails before any step', async () => {
      const run = await runLoop(scriptPath, {
        args: BASE_ARGS,
        answers: [
          WORKSPACE_ANSWER,
          PREFLIGHT_ANSWER,
          {
            exitCode: 2,
            stdout: JSON.stringify({
              ok: false,
              result: null,
              errors: [
                { code: 'USAGE', message: 'Give --epic, such as EUDPA-20628.' }
              ]
            })
          }
        ]
      })

      expect(run.result.stopped).toEqual({
        reason: 'derive-failed',
        detail: 'Give --epic, such as EUDPA-20628.'
      })
    })

    test('tells the baseline to refuse a repo on the base branch', async () => {
      const prompt = await baselinePrompt()

      expect(prompt).toContain(
        "if ANY of the increment's repos is on `main`, stop and report ok:false naming it"
      )
    })

    test('leaves branching to the branch stage, not the baseline', async () => {
      const prompt = await baselinePrompt()

      expect(prompt).not.toContain('tim build branch')
    })

    test('tells the baseline to run the whole gate as one tim build gate call under the run’s lease, into its own logs', async () => {
      const prompt = await baselinePrompt()

      expect(prompt).toContain(
        `   1. \`tim build gate shared/args-fixture --phase all --e2e local --workspace ~/ws --json --logs ~/ws/workareas/shared/args-fixture/logs/inc-900-baseline --holder "${RUN_ID}" --result ~/ws/workareas/shared/args-fixture/logs/inc-900-baseline/gate-result-all.json --detach\``
      )
      expect(prompt).not.toContain('--phase e2e')
    })

    test('asks the baseline for the unit and FIT phases one at a time when the pull requests prove e2e', async () => {
      const prompt = await baselinePromptWithE2e('ci')

      expect({
        unit: prompt.includes('--phase unit'),
        fit: prompt.includes('--phase fit'),
        e2e: prompt.includes('--phase e2e'),
        wholeGate: prompt.includes('--phase all')
      }).toEqual({ unit: true, fit: true, e2e: false, wholeGate: false })
    })

    test('sends the baseline to the branch’s pull request for its e2e evidence when the pull requests prove e2e', async () => {
      const prompt = await baselinePromptWithE2e('ci')

      expect(prompt).toContain(CI_E2E_EVIDENCE_HEADING)
      expect(prompt).toContain(
        '`gh pr checks <number> --repo <github> --json name,state,workflow`'
      )
    })

    test('leaves the baseline the whole gate, and no pull-request evidence, when e2e is proved locally', async () => {
      const prompt = await baselinePromptWithE2e('local')

      expect(prompt).toContain('--phase all')
      expect(prompt).not.toContain(CI_E2E_EVIDENCE_HEADING)
    })

    test('keeps the full lifecycle a local baseline gate under targeted, because its rows have no pull request yet', async () => {
      const prompt = await baselinePromptWithE2e('targeted')

      expect(prompt).toContain('--phase all')
      expect(prompt).toContain('--e2e targeted')
      expect(prompt).not.toContain(
        'THE BASELINE IS EACH REPO’S OPEN PULL REQUEST'
      )
    })

    // The base decides what a narrowed rung counts as the row's change, and it
    // differs by lifecycle. The full lifecycle cuts a fresh branch per
    // increment and preserves a failed attempt as a pushed commit, so HEAD
    // would see none of a resumed row's work: the base branch is the row.
    test('diffs a narrowed gate against the base branch under the full lifecycle', async () => {
      expect(await baselinePromptWithE2e('targeted')).toContain(
        '--e2e targeted --base origin/main'
      )
    })

    test('passes no base when the run is not narrowed', async () => {
      expect(await baselinePromptWithE2e('local')).not.toContain('--base')
    })

    test('tells the baseline to wait on a gate that outlasts one Bash call rather than call it red', async () => {
      const prompt = await baselinePrompt()

      expect(prompt).toContain(
        '`tim build gate-wait <the --result file of that command> --workspace ~/ws --json`'
      )
      expect(prompt).not.toContain('or that hits the Bash timeout, is RED')
    })

    test('tells the baseline a gate whose process died is red at once, not waited on', async () => {
      const prompt = await baselinePrompt()

      expect(prompt).toContain(
        'If it prints `DIED_WITHOUT_RESULT`, the\n  gate\'s process stopped without a result: that gate is RED, reported as "the gate died"'
      )
    })

    test('tells the baseline to hand back a stack somebody else holds rather than work round it', async () => {
      const prompt = await baselinePrompt()

      expect(prompt).toContain(
        "A gate command whose `result.stack.held` is not null found the workspace stack in somebody else's hands"
      )
    })

    test('tells the baseline it chooses no test script', async () => {
      const prompt = await baselinePrompt()

      expect(prompt).toContain(
        'You choose no test, script or suite: `tim build gate` does that.'
      )
    })

    test('tells the baseline to leave the workspace stack to the gate', async () => {
      const prompt = await baselinePrompt()

      expect(prompt).toContain(
        'Never start or stop the workspace stack, and never drive `docker` yourself.'
      )
      expect(prompt).not.toContain('tim docker down')
    })

    describe('building an increment', () => {
      const BASELINE_ANSWER = {
        ok: true,
        green: true,
        rungs: [
          {
            repo: 'trade-imports-animals-frontend',
            name: 'unit',
            phase: 'unit',
            ok: true,
            log: '/ws/workareas/shared/args-fixture/logs/inc-900-baseline/gate-trade-imports-animals-frontend-unit.log'
          }
        ],
        summary: 'green'
      }
      const NO_FINDINGS = { findings: [] }
      const FINDING = {
        file: 'frontend:src/a.js',
        severity: 'major',
        category: 'correctness',
        what: 'The origin is not saved.',
        why: 'The handler drops it.',
        fix: 'Save it.'
      }

      const implementAnswer = (changedFiles) => ({
        ok: true,
        summary: 'Built the origin page.',
        changedFiles,
        notes: 'E2E left to the ladder.'
      })

      const frontendFiles = (count, extension) =>
        Array.from(
          { length: count },
          (_, index) => `frontend:src/file-${index}.${extension}`
        )

      const runToReview = (changedFiles) =>
        runFrom(BASELINE_ANSWER, PLANNED, implementAnswer(changedFiles))

      const runToReviewAt = (rigour, changedFiles) =>
        runFromWithArgs(
          { rigour },
          BASELINE_ANSWER,
          PLANNED,
          implementAnswer(changedFiles)
        )

      test('runs the planner on the think tier and the implementor on the code tier', async () => {
        const run = await runToReview(['frontend:src/a.js'])

        expect(modelOf(run, 'inc-900 plan')).toBe('opus')
        expect(modelOf(run, 'inc-900 implement')).toBe('sonnet')
      })

      test('plans a row whose own rigour is fast on the code tier, with no plan review', async () => {
        const run = await runStartedWith(
          startedResult({ rigour: 'fast' }),
          BASELINE_ANSWER,
          PLANNED,
          implementAnswer(['frontend:src/a.js'])
        )

        expect(modelOf(run, 'inc-900 plan')).toBe('sonnet')
        expect(stageLabels(run)).toContain('inc-900 plan lint')
        expect(stageLabels(run)).not.toContain('inc-900 plan review')
      })

      test('the deprecated heavy alias sets both the think and code tiers', async () => {
        const run = await runFromWithArgs(
          { models: { heavy: 'opus' } },
          BASELINE_ANSWER,
          PLANNED,
          implementAnswer(['frontend:src/a.js'])
        )

        expect(modelOf(run, 'inc-900 plan')).toBe('opus')
        expect(modelOf(run, 'inc-900 implement')).toBe('opus')
      })

      test('an explicit tier wins over the deprecated heavy alias', async () => {
        const run = await runFromWithArgs(
          { models: { heavy: 'opus', code: 'sonnet' } },
          BASELINE_ANSWER,
          PLANNED,
          implementAnswer(['frontend:src/a.js'])
        )

        expect(modelOf(run, 'inc-900 plan')).toBe('opus')
        expect(modelOf(run, 'inc-900 implement')).toBe('sonnet')
      })

      const labelsInPhase = (run, phaseName) =>
        run.agents
          .filter((entry) => entry.options.phase === phaseName)
          .map((entry) => entry.options.label)
          .filter((label) => !isRunLease(label))

      const VERDICT_REAL = {
        verdicts: [{ n: 1, real: true, reasoning: 'src/a.js:3' }]
      }
      const RULED_ONE_FIX = {
        decisions: [{ what: 'origin', call: 'fix-now', reasoning: 'in scope' }],
        fixNow: ['Save the origin in src/a.js.'],
        summary: 'one fix'
      }
      const FIXED = { ok: true, summary: 'Saved the origin.', notes: '' }

      const FIX_STAGE_ANSWERS = [
        NO_FINDINGS,
        { findings: [FINDING] },
        NO_FINDINGS,
        VERDICT_REAL,
        RULED_ONE_FIX,
        {
          ...FIXED,
          notes: 'FIT went green once the port-holding test server exited.'
        },
        NO_FINDINGS
      ]

      const runThroughFixToLadder = () =>
        runFrom(
          BASELINE_ANSWER,
          PLANNED,
          implementAnswer(['frontend:src/a.js']),
          ...FIX_STAGE_ANSWERS
        )

      const runToJudgeAt = (rigour, ...afterImplement) =>
        runFromWithArgs(
          { rigour },
          BASELINE_ANSWER,
          PLANNED,
          implementAnswer(['frontend:src/a.js']),
          ...afterImplement
        )

      const ladderPrompt = (run) =>
        run.agents.find((entry) => entry.options.label === 'inc-900 ladder')
          .prompt

      test('gives docs a code reviewer but no style reviewer', async () => {
        const run = await runToReview([
          'frontend:src/a.js',
          'frontend:README.md'
        ])

        expect(labelsInPhase(run, 'Review')).toEqual([
          'inc-900 style:frontend-javascript',
          'inc-900 review:frontend-javascript',
          'inc-900 review:frontend-docs',
          'inc-900 consistency'
        ])
      })

      test('splits a group of more than twelve files in two', async () => {
        const run = await runToReview(frontendFiles(13, 'js'))

        expect(labelsInPhase(run, 'Review')).toEqual([
          'inc-900 style:frontend-javascript-1',
          'inc-900 style:frontend-javascript-2',
          'inc-900 review:frontend-javascript-1',
          'inc-900 review:frontend-javascript-2',
          'inc-900 consistency'
        ])
      })

      test('reviews each group with a style and a code reviewer at full, and looks across the change', async () => {
        const run = await runToReviewAt('full', frontendFiles(3, 'js'))

        expect(labelsInPhase(run, 'Review')).toEqual([
          'inc-900 style:frontend-javascript',
          'inc-900 review:frontend-javascript',
          'inc-900 consistency'
        ])
      })

      test('keeps the style reviewer at standard off a theme branch, beside the group code reviewer and the consistency review', async () => {
        const run = await runToReviewAt('standard', frontendFiles(3, 'js'))

        expect(labelsInPhase(run, 'Review')).toEqual([
          'inc-900 style:frontend-javascript',
          'inc-900 review:frontend-javascript',
          'inc-900 consistency'
        ])
      })

      test('reviews the whole change with one code reviewer at fast, keeps a style reviewer per group off a theme branch, and says so', async () => {
        const run = await runToReviewAt('fast', [
          'frontend:src/a.js',
          'frontend:README.md',
          'backend:src/main/java/uk/gov/defra/A.java'
        ])

        expect(labelsInPhase(run, 'Review')).toEqual([
          'inc-900 style:frontend-javascript',
          'inc-900 style:backend-java',
          'inc-900 review:whole'
        ])
        expect(run.logs).toContain(
          'inc-900: one reviewer across 3 file(s) in 3 group(s) — frontend-javascript (1), frontend-docs (1), backend-java (1)'
        )
      })

      test('style-reviews the fixer’s hunks at fast', async () => {
        const run = await runToJudgeAt(
          'fast',
          NO_FINDINGS,
          { findings: [FINDING] },
          RULED_ONE_FIX,
          FIXED,
          NO_FINDINGS
        )

        expect(labelsInPhase(run, 'Review')).toEqual([
          'inc-900 style:frontend-javascript',
          'inc-900 review:whole'
        ])
        expect(labelsInPhase(run, 'Fix')).toEqual([
          'inc-900 fix',
          'inc-900 fix review'
        ])
      })

      test('names every changed file, with its repo, to the whole-change reviewer', async () => {
        const files = [
          'frontend:src/a.js',
          'backend:src/main/java/uk/gov/defra/A.java'
        ]
        const run = await runToReviewAt('fast', files)
        const prompt = promptOf(run, 'inc-900 review:whole')

        expect(prompt).toContain('the WHOLE change')
        for (const file of files) expect(prompt).toContain(`- ${file}`)
        expect(prompt).toContain(
          'You are the only code reviewer of this change, beside a style reviewer per (repo, language) group'
        )
        expect(prompt).toContain('review/references/FILE_REVIEWER.md')
        expect(prompt).toContain('workspace `~/ws`')
        expect(prompt).toContain(
          '- in frontend: `git -C ~/ws/repos/trade-imports-animals-frontend diff --staged -- <path>`'
        )
        expect(prompt).toContain(
          '- in backend: `git -C ~/ws/repos/trade-imports-animals-backend diff --staged -- <path>`'
        )
      })

      test('tells the whole-change reviewer to diff a workspace file against HEAD and read an untracked one', async () => {
        const run = await runToReviewAt('fast', ['workspace:docs/x.md'])
        const prompt = promptOf(run, 'inc-900 review:whole')

        expect(prompt).toContain(
          '- in workspace: `git -C ~/ws diff HEAD -- <path>`'
        )
        expect(prompt).toContain('a new, untracked file shows in no diff')
      })

      test('asks the whole-change reviewer for an acceptance criterion nothing proves, and for a finding’s own path', async () => {
        const run = await runToReviewAt('fast', ['frontend:src/a.js'])
        const prompt = promptOf(run, 'inc-900 review:whole')

        expect(prompt).toContain(
          'read it ACROSS files as well as file by file. These are yours too:\nthe same concept named two ways'
        )
        expect(prompt).toContain(
          'an acceptance criterion nothing\nin the change proves.'
        )
        expect(prompt).toContain(
          'A duty below may take you to a file the list does not name — openspec/, a doc, a recipe: report it\nat its own path.'
        )
        expect(prompt).toContain(
          'Formatting nits belong to a different reviewer — skip them.'
        )
      })

      const SPEC_SYNC_DUTY = 'THE SPEC SYNC is part of the change.'
      const COMPLETION_DUTY = 'PROBES AND DOCS are part of the change.'
      const PLAN_DECISIONS_DUTY = 'THE PLAN IS NOT A DEFENCE.'
      const IMPLEMENTOR_NOTES_DUTY = "THE IMPLEMENTOR'S NOTES"

      test('leaves the spec sync and the probes and docs lines with the consistency reviewer at standard', async () => {
        const run = await runToReviewAt('standard', ['frontend:src/a.js'])
        const prompt = promptOf(run, 'inc-900 consistency')

        expect(prompt).toContain(SPEC_SYNC_DUTY)
        expect(prompt).toContain(COMPLETION_DUTY)
        expect(prompt).toContain(PLAN_DECISIONS_DUTY)
        expect(prompt).toContain(IMPLEMENTOR_NOTES_DUTY)
      })

      test('gives the whole-change reviewer the plan and notes duties, and not the spec or docs ones, at fast', async () => {
        const run = await runToReviewAt('fast', ['frontend:src/a.js'])
        const prompt = promptOf(run, 'inc-900 review:whole')

        expect(prompt).toContain(PLAN_DECISIONS_DUTY)
        expect(prompt).toContain(IMPLEMENTOR_NOTES_DUTY)
        expect(prompt).not.toContain(SPEC_SYNC_DUTY)
        expect(prompt).not.toContain(COMPLETION_DUTY)
        expect(prompt).toContain(
          "implementor's notes and the plan's own decisions — it is yours. The spec sync and the probes and docs lines are not:\nthe ladder judges what those lines claim at this rigour."
        )
      })

      const runToReviewWithDefaultModels = (rigour, changedFiles) =>
        runFromWithArgs(
          { rigour, models: {} },
          BASELINE_ANSWER,
          PLANNED,
          implementAnswer(changedFiles)
        )

      test('reviews the whole change on the think tier at fast', async () => {
        const run = await runToReviewWithDefaultModels('fast', [
          'frontend:src/a.js'
        ])

        expect(modelOf(run, 'inc-900 review:whole')).toBe('opus')
      })

      test('keeps a group code reviewer on the code tier at full', async () => {
        const run = await runToReviewWithDefaultModels('full', [
          'frontend:src/a.js'
        ])

        expect(modelOf(run, 'inc-900 review:frontend-javascript')).toBe(
          'sonnet'
        )
      })

      test('verifies findings with one verifier per group', async () => {
        const run = await runThroughFixToLadder()

        expect(labelsInPhase(run, 'Verify findings')).toEqual([
          'inc-900 verify:frontend-javascript'
        ])
      })

      test('verifies a finding before the judge at standard', async () => {
        const run = await runToJudgeAt(
          'standard',
          NO_FINDINGS,
          { findings: [FINDING] },
          NO_FINDINGS,
          VERDICT_REAL,
          RULED_ONE_FIX,
          FIXED,
          NO_FINDINGS
        )

        expect(labelsInPhase(run, 'Verify findings')).toEqual([
          'inc-900 verify:frontend-javascript'
        ])
        expect(stageLabels(run)).toContain('inc-900 fix review')
      })

      test('runs no verifier at fast, and tells the judge the findings are its own to verify', async () => {
        const run = await runToJudgeAt(
          'fast',
          NO_FINDINGS,
          { findings: [FINDING] },
          RULED_ONE_FIX,
          FIXED,
          NO_FINDINGS
        )
        const prompt = promptOf(run, 'inc-900 judge')

        expect(labelsInPhase(run, 'Verify findings')).toEqual([])
        expect(prompt).toContain('NO VERIFIER RAN for these findings')
        expect(prompt).toContain('THE FINDINGS, NOT YET VERIFIED')
        expect(prompt).toContain('your job is to REFUTE it')
        expect(prompt).not.toContain('each survived verification')
        expect(run.logs).toContain(
          "inc-900: 1 finding(s) go to the judge unverified — no verifier runs at this row's rigour"
        )
        expect(stageLabels(run)).toContain('inc-900 fix review')
      })

      test('gives the judge at fast the verifier’s equipment: the diff command, the path rule and the independence rule', async () => {
        const run = await runToJudgeAt(
          'fast',
          NO_FINDINGS,
          { findings: [FINDING] },
          RULED_ONE_FIX,
          FIXED,
          NO_FINDINGS
        )
        const prompt = promptOf(run, 'inc-900 judge')

        expect(prompt).toContain(
          "in its reasoning. See the change in\neach file's own repo:\n- in frontend: `git -C ~/ws/repos/trade-imports-animals-frontend diff --staged -- <path>`\ndropping a finding's `<repoKey>:` prefix to get <path>."
        )
        expect(prompt).toContain(
          'Judge each finding INDEPENDENTLY and on its own evidence. They do not stand or fall together, and the number of\nthem tells you nothing about whether any one is real.'
        )
      })

      test('tells the judge at fast how the verifier’s defaults map onto a judge’s call', async () => {
        const run = await runToJudgeAt(
          'fast',
          NO_FINDINGS,
          { findings: [FINDING] },
          RULED_ONE_FIX,
          FIXED,
          NO_FINDINGS
        )
        const prompt = promptOf(run, 'inc-900 judge')

        expect(prompt).toContain('your call is reject')
        expect(prompt).toContain('You have no real field and no quote field')
        expect(prompt).not.toContain('permalinks where the verifier gave them')
        expect(prompt).toContain(
          'permalinks where your reading of the design source gave them'
        )
      })

      test('tells the judge at fast to diff a workspace file against HEAD and read an untracked one', async () => {
        const run = await runFromWithArgs(
          { rigour: 'fast' },
          BASELINE_ANSWER,
          PLANNED,
          implementAnswer(['workspace:docs/x.md']),
          { findings: [{ ...FINDING, file: 'workspace:docs/x.md' }] },
          RULED_ONE_FIX,
          FIXED,
          NO_FINDINGS
        )

        expect(promptOf(run, 'inc-900 judge')).toContain(
          '- in workspace: `git -C ~/ws diff HEAD -- <path>` (a new, untracked file shows in no diff: Read it in full)'
        )
      })

      test('tells a judge at full that its findings already survived verification', async () => {
        const run = await runToJudgeAt('full', ...FIX_STAGE_ANSWERS)
        const prompt = promptOf(run, 'inc-900 judge')

        expect(prompt).toContain(
          'CONFIRMED FINDINGS (each survived verification'
        )
        expect(prompt).not.toContain('NO VERIFIER RAN')
        expect(prompt).toContain('permalinks where the verifier gave them')
        expect(prompt).not.toContain('Judge each finding INDEPENDENTLY')
      })

      test('hands the ladder every baseline rung with its log', async () => {
        const prompt = ladderPrompt(await runThroughFixToLadder())

        expect(prompt).toContain(
          '   trade-imports-animals-frontend unit (unit): green — /ws/workareas/shared/args-fixture/logs/inc-900-baseline/gate-trade-imports-animals-frontend-unit.log'
        )
      })

      test('hands the fixer every baseline rung with its log', async () => {
        const prompt = promptOf(await runThroughFixToLadder(), 'inc-900 fix')

        expect(prompt).toContain(
          '   trade-imports-animals-frontend unit (unit): green — /ws/workareas/shared/args-fixture/logs/inc-900-baseline/gate-trade-imports-animals-frontend-unit.log'
        )
      })

      test('tells the ladder to run the whole gate as one tim build gate call under the run’s lease, into its own logs', async () => {
        const prompt = ladderPrompt(await runThroughFixToLadder())

        expect(prompt).toContain(
          `   1. \`tim build gate shared/args-fixture --phase all --e2e local --workspace ~/ws --json --logs ~/ws/workareas/shared/args-fixture/logs/inc-900-ladder --holder "${RUN_ID}" --narrow-stack --result ~/ws/workareas/shared/args-fixture/logs/inc-900-ladder/gate-result-all.json --detach\``
        )
        expect(prompt).not.toContain('--phase e2e')
      })

      test('tells only the ladder to narrow the stack, so a row restarts it at most once', async () => {
        const run = await runThroughFixToLadder()

        expect({
          ladder: ladderPrompt(run).includes('--narrow-stack'),
          baseline: promptOf(run, 'inc-900 baseline').includes(
            '--narrow-stack'
          ),
          implement: promptOf(run, 'inc-900 implement').includes(
            '--narrow-stack'
          )
        }).toEqual({ ladder: true, baseline: false, implement: false })
      })

      test('tells the ladder a rung green at baseline and red now is the increment’s to fix', async () => {
        const prompt = ladderPrompt(await runThroughFixToLadder())

        expect(prompt).toContain(
          "A rung green at baseline and red now is this\n   increment's to fix"
        )
      })

      const SPEC_SYNC_REASON_LEFT_TO_REVIEWERS =
        'not complete. A line that\n   reads `Spec sync: none — <reason>` runs nothing here: the reviewers have judged the reason.'
      const COMPLETION_LINES_LEFT_TO_REVIEWER =
        'Run nothing more here: the consistency reviewer has judged what the lines claim.'

      const ladderPromptAt = async (rigour, ...reviewAnswers) =>
        ladderPrompt(await runToJudgeAt(rigour, ...reviewAnswers))

      test('leaves the spec sync and the probes and docs claims to the consistency reviewer at full', async () => {
        const prompt = await ladderPromptAt(
          'full',
          NO_FINDINGS,
          NO_FINDINGS,
          NO_FINDINGS
        )

        expect(prompt).toContain(SPEC_SYNC_REASON_LEFT_TO_REVIEWERS)
        expect(prompt).toContain(COMPLETION_LINES_LEFT_TO_REVIEWER)
      })

      test('leaves them to the consistency reviewer at standard too', async () => {
        const prompt = await ladderPromptAt(
          'standard',
          NO_FINDINGS,
          NO_FINDINGS,
          NO_FINDINGS
        )

        expect(prompt).toContain(SPEC_SYNC_REASON_LEFT_TO_REVIEWERS)
        expect(prompt).toContain(COMPLETION_LINES_LEFT_TO_REVIEWER)
      })

      test('has the ladder judge the spec write itself at fast, where no reviewer does', async () => {
        const prompt = await ladderPromptAt('fast', NO_FINDINGS, NO_FINDINGS)

        expect(prompt).not.toContain(SPEC_SYNC_REASON_LEFT_TO_REVIEWERS)
        expect(prompt).toContain(
          "not complete. The write is yours to judge too.\n   No reviewer does that at this row's rigour, so judge it against the plan's section 8 and /ws/openspec/config.yaml:"
        )
        expect(prompt).toContain(
          '   see it with `git -C ~/ws status --short -- openspec/` and `git -C ~/ws diff HEAD -- openspec/`, Read a new\n   file under it in full'
        )
        expect(prompt).toContain(
          'a behaviour change in the diff that no scenario records;\n   a scenario the diff does not implement'
        )
        expect(prompt).toContain(
          "`Spec sync: none — <reason>` whose reason\n   does not hold against the plan's behaviour changes"
        )
      })

      test('has the ladder judge the probes and docs claims itself at fast', async () => {
        const prompt = await ladderPromptAt('fast', NO_FINDINGS, NO_FINDINGS)

        expect(prompt).not.toContain(COMPLETION_LINES_LEFT_TO_REVIEWER)
        expect(prompt).toContain(
          "   No reviewer judges what the lines claim at this row's rigour, so judge them against\n   every hunk in `git -C ~/ws/<repoPath> diff --staged` for each repo with staged changes."
        )
        expect(prompt).toContain(
          'a coverage link this row wrote or upgraded to "full" that the `Probes:` line does not account\n   for'
        )
        expect(prompt).toContain(
          "search the changed repos' `docs/`, the recipes, the doc comments of every\n   function the change touched, the comments within ten lines of every hunk, and convention test names."
        )
      })

      test('tells the implementor and fixer to check themselves with the gate’s unit and FIT phases only, under the run’s lease, scoped to the row’s own repos', async () => {
        const run = await runThroughFixToLadder()

        expect(promptOf(run, 'inc-900 implement')).toContain(
          `\`tim build gate shared/args-fixture --phase unit --e2e local --workspace ~/ws --json --logs ~/ws/workareas/shared/args-fixture/logs/inc-900-implement --holder "${RUN_ID}" --repo backend --repo tests --repo frontend --result ~/ws/workareas/shared/args-fixture/logs/inc-900-implement/gate-result-unit.json --detach\``
        )
        expect(promptOf(run, 'inc-900 fix')).toContain(
          `\`tim build gate shared/args-fixture --phase fit --e2e local --workspace ~/ws --json --logs ~/ws/workareas/shared/args-fixture/logs/inc-900-fix --holder "${RUN_ID}" --repo backend --repo tests --repo frontend --result ~/ws/workareas/shared/args-fixture/logs/inc-900-fix/gate-result-fit.json --detach\``
        )
        expect(promptOf(run, 'inc-900 implement')).not.toContain('--phase e2e')
        expect(promptOf(run, 'inc-900 implement')).not.toContain('--phase all')
      })

      test('leaves the baseline and the ladder gating every repo, so they still prove the whole tree', async () => {
        const run = await runThroughFixToLadder()

        for (const label of ['inc-900 baseline', 'inc-900 ladder']) {
          expect(promptOf(run, label)).not.toContain('--repo ')
        }
      })

      test('tells no agent to stop the workspace stack before a unit or FIT suite', async () => {
        const run = await runThroughFixToLadder()
        const stopsTheStack = run.agents
          .filter(({ prompt }) =>
            /tim docker down|stack must be DOWN/.test(prompt)
          )
          .map(({ options }) => options.label)

        expect(stopsTheStack).toEqual([])
      })

      test('tells every increment agent the workspace stack is the run’s, and never to start or stop it', async () => {
        const run = await runThroughFixToLadder()
        const unguarded = run.agents
          .filter(
            ({ options, prompt }) =>
              options.label.startsWith('inc-900 ') &&
              !prompt.includes(
                `THE WORKSPACE STACK IS LEASED TO THIS RUN, with \`tim docker lease\`, as \`${RUN_ID}\`.`
              )
          )
          .map(({ options }) => options.label)

        expect(unguarded).toEqual([])
      })

      test('tells every agent to take down any other compose project it starts', async () => {
        const run = await runThroughFixToLadder()

        expect(promptOf(run, 'inc-900 consistency')).toContain(
          "is followed, before you return, by that repo's own script that takes the\n  project down. Leave nothing running that you started."
        )
      })

      test('tells each stage that may use the stack that it is already up under the run’s lease', async () => {
        const run = await runThroughFixToLadder()

        expect(
          ['implement', 'consistency', 'fix', 'ladder'].map((stage) =>
            promptOf(run, `inc-900 ${stage}`).includes(
              `THE WORKSPACE STACK is already up, leased to this run as \`${RUN_ID}\` for every increment it builds.`
            )
          )
        ).toEqual([true, true, true, true])
      })

      test('tells no increment stage to take or give back a lease of its own', async () => {
        const run = await runThroughFixToLadder()
        const leasing = run.agents
          .filter(
            ({ options, prompt }) =>
              options.label.startsWith('inc-900 ') &&
              /tim docker lease (acquire|release) --holder/.test(prompt)
          )
          .map(({ options }) => options.label)

        expect(leasing).toEqual([])
      })

      test('runs no lease agent between stages of an increment', async () => {
        const run = await runThroughFixToLadder()
        const labels = run.agents.map((entry) => entry.options.label)

        expect(labels.filter((label) => /lease/.test(label))).toEqual([
          ACQUIRE_LABEL,
          RELEASE_LABEL
        ])
      })

      test('tells a stage to check the lease, not take it, when a check cannot reach the stack', async () => {
        const prompt = promptOf(
          await runThroughFixToLadder(),
          'inc-900 implement'
        )

        expect(prompt).toContain(
          'run `tim docker lease status --workspace ~/ws --json` once.'
        )
        expect(prompt).not.toContain('release before')
      })

      test('tells the consistency reviewer to run a stack check against the stack the run holds', async () => {
        const run = await runThroughFixToLadder()

        expect(promptOf(run, 'inc-900 consistency')).toContain(
          'A section 5 check that needs the workspace stack up runs against the\nstack the run already holds, as THE WORKSPACE STACK below says.'
        )
      })

      test('tells the planner a plan may name a stack check, and how to mark it', async () => {
        const run = await runThroughFixToLadder()

        expect(promptOf(run, 'inc-900 plan')).toContain(
          'Mark a check that needs\n      the workspace stack up "needs the workspace stack": the run holds the stack\'s lease and keeps it up for every\n      increment'
        )
      })

      test('keeps the integration proof on the gate’s E2E phase in the plan', async () => {
        const run = await runThroughFixToLadder()

        expect(promptOf(run, 'inc-900 plan')).toContain(
          "The integration proof is still the gate's E2E phase"
        )
      })

      describe('the house rules', () => {
        const RULES_POINTER =
          'The full rules and their detail: ~/ws/.claude/rules/code-quality.md — read it in full.'
        const A_RULE =
          '- No positional boolean flags. Bad: `saveActions(true, false)`. Good: `saveActions({ readOnly: true })`.'
        const CODE_STAGES = [
          'inc-900 plan',
          'inc-900 plan review',
          'inc-900 implement',
          'inc-900 style:frontend-javascript',
          'inc-900 review:frontend-javascript',
          'inc-900 consistency',
          'inc-900 verify:frontend-javascript',
          'inc-900 judge',
          'inc-900 fix',
          'inc-900 fix review',
          'inc-900 ladder'
        ]

        test('binds the rules and the pointer to the full file into every stage that plans, writes or judges code', async () => {
          const run = await runThroughFixToLadder()
          const unbound = CODE_STAGES.filter((label) => {
            const prompt = promptOf(run, label)
            return !prompt.includes(RULES_POINTER) || !prompt.includes(A_RULE)
          })

          expect(unbound).toEqual([])
        })

        test('names the 16 rules of the Node style guide to the style reviewer', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 style:frontend-javascript'
          )

          expect(prompt).toContain('Node → the\n16-rule style guide + JSDoc')
          expect(prompt).not.toContain('17-rule')
        })

        test('tells the verifier and the judge a house-rule breach is never taste', async () => {
          const run = await runThroughFixToLadder()

          expect(promptOf(run, 'inc-900 verify:frontend-javascript')).toContain(
            'A house-rule breach is never taste and never out of scope, whatever its kind.'
          )
          expect(promptOf(run, 'inc-900 judge')).toContain(
            'Code-quality findings are never weighed this way,\nand a house-rule breach is never taste.'
          )
        })

        test('tells the implementor to find and read in full the standards and repo docs a plan does not list', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 implement'
          ).replace(/\s+/g, ' ')

          expect(prompt).toContain(
            "Before you write to a file, read the rules, best-practice and repo docs the plan's section 16 lists for it. Where the plan lists none for a file you will touch, run `tim backlog standards --files <repoKey>:<path> --workspace ~/ws --json`"
          )
          expect(prompt).toContain(
            'read every rules, bestPractice and repoDocs file it lists. Read each one IN FULL with the Read tool: no offset or limit, and never `head`, `tail` or `sed` over it.'
          )
        })

        test('tells every stage that runs the gate to repair a red duplication rung in the shared test helper', async () => {
          const run = await runThroughFixToLadder()
          const REPAIR =
            'Repair it by moving that set-up into the shared test helper and deleting every copy, never by rewording a copy until it no longer matches.'
          const withoutRepair = [
            'inc-900 implement',
            'inc-900 fix',
            'inc-900 ladder'
          ].filter(
            (label) =>
              !promptOf(run, label).replace(/\s+/g, ' ').includes(REPAIR)
          )

          expect(withoutRepair).toEqual([])
        })
      })

      describe('what the reviewers look for', () => {
        const CHANGE_MAKES_FALSE =
          'A comment, doc comment or recipe line anywhere in a changed file that the\nchange makes false is a `comments` finding, whether or not the diff touches its line. Its fix is to delete it.'

        test('tells the code reviewer to predict what a name does and compare it with the body', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 review:frontend-javascript'
          )

          expect(prompt).toContain(
            'NAMING, predict then compare: for each function, method, parameter, variable and test the change adds or alters, read its\n  name, predict the value it returns and what it changes, then read its body. A value its value word does not cover (a\n  name that can return a code) or a change it hides is a `naming` finding. Nothing (null or undefined) and an expected\n  error such as not found are not mismatches, and a suffix that names them or a fallback (…OrNull, …OrNotFound) is\n  itself a `naming` finding. A name that predicts the value and the change is not a finding, even when another name\n  would read better.'
          )
        })

        test('tells the code reviewer support’s blind spot in an incident is a failure scenario', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 review:frontend-javascript'
          )

          expect(prompt).toContain(
            '"Support cannot tell\n  <what> during an incident" is a full failure scenario for a `logging` finding.'
          )
        })

        test('lets the code reviewer give the house rule a code-quality finding breaks as its reason, and skip only formatting', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 review:frontend-javascript'
          ).replace(/\s+/g, ' ')

          expect(prompt).toContain(
            'Report ONLY real findings, each with a concrete failure scenario or, for a code-quality finding, the house rule it breaks. Formatting nits belong to a different reviewer — skip them.'
          )
        })

        test('tells the code reviewer to hunt duplication and tests that cannot fail', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 review:frontend-javascript'
          )

          expect(prompt).toContain(
            'DUPLICATION: a second copy of a rule or of test set-up, and a second mechanism beside one the repo already has.'
          )
          expect(prompt).toContain(
            'TEST TRUTH: a test whose title claims more than its assertions check, and a test that cannot fail'
          )
        })

        test('puts what the change makes false in a changed file in every reviewer’s scope, fixed by deleting it', async () => {
          const run = await runThroughFixToLadder()
          const withoutRule = [
            'inc-900 style:frontend-javascript',
            'inc-900 review:frontend-javascript',
            'inc-900 consistency'
          ].filter(
            (label) => !promptOf(run, label).includes(CHANGE_MAKES_FALSE)
          )

          expect(withoutRule).toEqual([])
        })

        test('hands the consistency reviewer the implementor’s notes to judge against the code', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 consistency'
          ).replace(/\s+/g, ' ')

          expect(prompt).toContain(
            "THE IMPLEMENTOR'S NOTES — what it says it decided, changed from the plan, left alone or found wrong. Judge each claim against the code; a deviation from the plan with no sound reason, or a thing it left alone that this change makes untrue, is a finding: E2E left to the ladder."
          )
        })

        test('gives the consistency reviewer the repo’s docs and recipes from tim backlog standards', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 consistency'
          )

          expect(prompt).toContain(
            "THE REPO'S DOCS AND RECIPES. Run `tim backlog standards --files <repoKey>:<path> --workspace ~/ws --json` once,"
          )
          expect(prompt).toContain(
            "the repo's architecture docs and its add-a-* recipes."
          )
        })

        test('tells the consistency reviewer a doc outside the diff that still states the old rule is in scope', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 consistency'
          )

          expect(prompt).toContain(
            'LOOK FOR: a rule the change alters that a doc, recipe, JSDoc or test name OUTSIDE the diff still states the old way.'
          )
          expect(prompt).toContain(
            'report it at its file:line,\nand its fix is to update it or delete it;'
          )
        })
      })

      describe('verifying and judging findings by kind', () => {
        const NAMING_FINDING = {
          file: 'frontend:src/a.js',
          line: 7,
          severity: 'minor',
          category: 'naming',
          what: '`linesDroppedBy` returns the kept lines.',
          why: 'The name predicts the dropped lines.',
          fix: 'Rename it keepLinesAllowedBy.'
        }
        const RULED_RENAME = {
          decisions: [
            { what: 'rename', call: 'fix-now', reasoning: 'a house rule' }
          ],
          fixNow: ['Rename linesDroppedBy to keepLinesAllowedBy in src/a.js.'],
          summary: 'one fix'
        }
        const RENAMED = {
          ok: true,
          summary: 'Renamed it.',
          changedFiles: ['frontend:src/a.js'],
          notes: 'unit green',
          treesBeforeFix: [{ repo: 'frontend', tree: '4b825dc' }]
        }
        const REWORDED_COMMENT = {
          ...NAMING_FINDING,
          category: 'comments',
          what: 'The comment above it was reworded, not deleted.',
          fix: 'Delete the comment.'
        }
        const COMMENT_DELETED = { ok: true, summary: 'Deleted it.' }

        const runVerifying = (finding, verdict, ...after) =>
          runFrom(
            BASELINE_ANSWER,
            PLANNED,
            implementAnswer(['frontend:src/a.js']),
            NO_FINDINGS,
            { findings: [finding] },
            NO_FINDINGS,
            { verdicts: [{ n: 1, ...verdict }] },
            ...after
          )

        const runThroughFixReview = (fixed, fixReview, ...after) =>
          runVerifying(
            NAMING_FINDING,
            { real: true, reasoning: 'src/a.js:7 returns kept' },
            RULED_RENAME,
            fixed,
            fixReview,
            ...after
          )

        const verifierPrompt = (run) =>
          promptOf(run, 'inc-900 verify:frontend-javascript')

        test('hands the verifier each finding with its category and kind', async () => {
          const run = await runVerifying(NAMING_FINDING, {
            real: true,
            reasoning: 'src/a.js:7'
          })

          expect(verifierPrompt(run)).toContain(
            '1. [minor] [naming, code quality] frontend:src/a.js line 7\n   WHAT: `linesDroppedBy` returns the kept lines.'
          )
        })

        test('tells the verifier a functional finding defaults to refuted', async () => {
          const prompt = verifierPrompt(await runThroughFixToLadder())

          expect(prompt).toContain('1. [major] [correctness, functional]')
          expect(prompt).toContain(
            'FUNCTIONAL (`correctness`, `security`, `error-handling`, `coverage-gap`): your job is to REFUTE it. Default to refuted unless the evidence is'
          )
        })

        test('tells the verifier a code-quality finding defaults to real, and what alone refutes one', async () => {
          const prompt = verifierPrompt(await runThroughFixToLadder())

          expect(prompt).toContain(
            'CODE QUALITY (`naming`, `comments`, `structure`, `duplication`, `logging`, `test-readability`, `history`): default to real.'
          )
          expect(prompt).toContain(
            'the copies differ, the name does predict what the code returns and what it changes, the comment is'
          )
          expect(prompt).toContain(
            '"a comparable file does it", "feature folders are independent" and the like are never'
          )
          expect(prompt).toContain(
            'A tool call that failed is not evidence: when you could not read the code, the finding is real.'
          )
        })

        test('keeps a code-quality finding refuted with no code quoted, and hands it to the judge', async () => {
          const run = await runVerifying(NAMING_FINDING, {
            real: false,
            reasoning: 'A rename is a matter of taste.'
          })

          expect(promptOf(run, 'inc-900 judge')).toContain(
            'SURVIVED VERIFICATION BECAUSE: REFUTED WITH NO CODE QUOTED, so this code-quality finding stands: A rename is a matter of taste.'
          )
          expect(run.result.refutedFindings).toEqual([])
        })

        test('hands a design finding to the judge as a question for the designer, never a fix', async () => {
          const run = await runVerifying(
            {
              file: 'frontend:src/delete.njk',
              line: 12,
              severity: 'minor',
              category: 'design',
              what: '"This action cannot be undone." is passive.',
              why: 'The prototype sets it; the GDS style guide asks for active voice.',
              fix: 'Ask the designer whether to say "You cannot undo this."'
            },
            {
              real: true,
              reasoning: 'The prototype delete page has the same words.'
            }
          )
          const judge = promptOf(run, 'inc-900 judge')

          expect(judge).toContain('[design, design] frontend:src/delete.njk:12')
          expect(judge).toContain(
            'Every design finding is defer-to-open-question, never fix-now: the code keeps what the design source sets. Start\n  its question with "For the designer:", ask it with the options it leaves, and carry the evidence into it: the design\n  source and the code at file:line (permalinks where the verifier gave them) and the guide rule\'s link.'
          )
        })

        test('tells the verifier to read the design source rather than refute a design finding unread', async () => {
          const run = await runVerifying(
            {
              file: 'frontend:src/edit.njk',
              line: 18,
              severity: 'minor',
              category: 'design',
              what: 'The edit page labels the name field differently from the add page.',
              why: 'The add page says "Name or organisation"; the edit page says "Name or organisation name".',
              fix: 'Ask the designer whether both pages should use one label.'
            },
            {
              real: true,
              reasoning: 'The prototype sets both labels, on two partials.'
            }
          )
          const verifier = promptOf(run, 'inc-900 verify:frontend-nunjucks')

          expect(verifier).toContain(
            'A source you did not read, or a finding that did\nnot read it, is never grounds to refute: read it.'
          )
        })

        test('returns a refuted functional finding with its reason, and judges nothing', async () => {
          const run = await runVerifying(FINDING, {
            real: false,
            reasoning: 'Saved in src/b.js:4.'
          })

          expect(run.result.refutedFindings).toEqual([
            {
              id: 'inc-900',
              file: 'frontend:src/a.js',
              category: 'correctness',
              severity: 'major',
              what: 'The origin is not saved.',
              reason: 'Saved in src/b.js:4.',
              droppedBy: 'verifier'
            }
          ])
          expect(stageLabels(run)).not.toContain('inc-900 judge')
        })

        test('returns a code-quality finding refuted by quoted code, with the quote', async () => {
          const run = await runVerifying(NAMING_FINDING, {
            real: false,
            reasoning: 'It returns the dropped lines.',
            quote: 'src/a.js:9 return removed'
          })

          expect(run.result.refutedFindings).toEqual([
            {
              id: 'inc-900',
              file: 'frontend:src/a.js',
              line: 7,
              category: 'naming',
              severity: 'minor',
              what: '`linesDroppedBy` returns the kept lines.',
              reason: 'It returns the dropped lines.',
              droppedBy: 'verifier',
              quote: 'src/a.js:9 return removed'
            }
          ])
        })

        test('tells the judge every code-quality finding is fixed now by delete, rename or extract', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 judge'
          )

          expect(prompt).toContain('code-quality finding is fix-now.')
          expect(prompt).toContain(
            'CODE-QUALITY FIXES are delete, rename or extract, never reword.'
          )
          expect(prompt).toContain('BIAS, for functional findings only:')
          expect(prompt).not.toContain('Reject freely')
        })

        test('tells the judge a code-quality fix reaches each twin, recording one outside the increment', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 judge'
          )

          expect(prompt).toContain(
            'TWINS. A code-quality fix reaches every twin of the file, not only the repo the finding names.'
          )
          expect(prompt).toContain(
            '(backend = repos/trade-imports-animals-backend, tests = repos/trade-imports-ins-tests, frontend = repos/trade-imports-animals-frontend)'
          )
          expect(prompt).toContain(
            "`tim backlog set shared/args-fixture inc-900 --open-question 'Twin fix: <twin repo and path> needs <the change>, as <the finding>' --workspace ~/ws --json`"
          )
        })

        test('tells the fixer to record what was staged before its first edit', async () => {
          const prompt = promptOf(await runThroughFixToLadder(), 'inc-900 fix')

          expect(prompt).toContain(
            'BEFORE YOUR FIRST EDIT in each repo, run `git -C <repoPath> write-tree` there once'
          )
        })

        test('re-reviews the fixer’s hunks before the ladder, read against the tree it recorded', async () => {
          const run = await runThroughFixReview(RENAMED, NO_FINDINGS)

          expect(labelsInPhase(run, 'Fix')).toEqual([
            'inc-900 fix',
            'inc-900 fix review'
          ])
          expect(promptOf(run, 'inc-900 fix review')).toContain(
            '- `git -C ~/ws/repos/trade-imports-animals-frontend diff-index --cached -p 4b825dc`'
          )
        })

        test('re-reviews every file the fixer changed when it recorded no tree', async () => {
          const run = await runThroughFixReview(
            withoutKey(RENAMED, 'treesBeforeFix'),
            NO_FINDINGS
          )

          expect(promptOf(run, 'inc-900 fix review')).toContain(
            "The fixer recorded no staged tree, so these diffs also hold the implementor's lines. Judge only the lines the\nruled fixes describe:\n- `git -C ~/ws/repos/trade-imports-animals-frontend diff --staged -- src/a.js`"
          )
        })

        test('sends a code-quality finding from the re-review back to the fixer once', async () => {
          const run = await runThroughFixReview(
            RENAMED,
            { findings: [REWORDED_COMMENT] },
            COMMENT_DELETED
          )

          expect(labelsInPhase(run, 'Fix')).toEqual([
            'inc-900 fix',
            'inc-900 fix review',
            'inc-900 fix 2'
          ])
          expect(promptOf(run, 'inc-900 fix 2')).toContain(
            '1. frontend:src/a.js:7 [comments] The comment above it was reworded, not deleted. Fix: Delete the comment.'
          )
        })

        test('hands the ladder what both fixes did', async () => {
          const run = await runThroughFixReview(
            RENAMED,
            { findings: [REWORDED_COMMENT] },
            COMMENT_DELETED
          )

          expect(ladderPrompt(run)).toContain(
            'FIXER — Renamed it. Then, after the style re-review of its hunks: Deleted it.'
          )
        })

        test('asks every reviewer for a category from the list the Codex findings schema offers', async () => {
          const schema = JSON.parse(
            readFileSync(
              join(buildLoopDir, 'codex', 'schemas', 'findings.json'),
              'utf8'
            )
          )
          const categories =
            schema.properties.findings.items.properties.category.enum
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 style:frontend-javascript'
          )

          expect(
            categories.filter((category) => !prompt.includes(`\`${category}\``))
          ).toEqual([])
        })
      })

      describe('a large row', () => {
        test('tells the implementor to build in the plan’s order until its budget ends, never to stop on size alone', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 implement'
          ).replace(/\s+/g, ' ')

          expect(prompt).toContain(
            "When the plan's work looks larger than one run, never stop on that judgement alone. Build in the plan's order: its sections 1 to 3 (moves, edits, new files), each step with its tests from section 4, one step at a time, keeping the tree loading where that order allows. Carry on until you truly cannot continue, because your own context or turn budget is near its end. Then stop with ok:false, the work staged in the tree, and name in your summary and notes the steps done and the next step."
          )
          expect(prompt).toContain(
            "Stopping with nothing written because the row looks big is not allowed. A split is a person's or the orchestrator's call: you may still suggest one in notes, after building as far as you got."
          )
        })

        test('tells the implementor to carry resumed work on from its next step rather than assess the row again', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 implement'
          ).replace(/\s+/g, ' ')

          expect(prompt).toContain(
            "RESUMED WORK. When an earlier attempt's work is already here (the row's notes carry an `ATTEMPT FAILED` line, and `git -C <repo> log` shows a `wip(...)` commit or `git -C <repo> status --short` shows changes), read that work and carry on from the next step it names. Do not assess the whole row again."
          )
        })

        test('does not tell an implementor building from the top that it resumes', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 implement'
          )

          expect(prompt).not.toContain('THIS ATTEMPT RESUMES AT IMPLEMENT')
        })

        test('gives the Codex implementor the same rule, in its brief and its instructions', async () => {
          const run = await runLoop(scriptPath, {
            args: { ...BASE_ARGS, executor: 'codex' },
            answers: [
              WORKSPACE_ANSWER,
              PREFLIGHT_ANSWER,
              START_ANSWER,
              BASELINE_ANSWER,
              PLANNED,
              { ok: true, summary: 'codex ran in one slice' },
              implementAnswer(['frontend:src/a.js'])
            ]
          })
          const shellPrompt = run.agents
            .find((entry) => entry.options.label === 'inc-900 codex:implement')
            .prompt.replace(/\s+/g, ' ')
          const brief = readFileSync(
            join(buildLoopDir, 'codex', 'implement.md'),
            'utf8'
          ).replace(/\s+/g, ' ')

          expect(shellPrompt).toContain(
            "When the plan's work looks larger than one run, never stop on that judgement alone."
          )
          expect(brief).toContain(
            "**A large row is built as far as it goes.** When the plan's work looks larger than one run, never stop on that judgement alone."
          )
          expect(brief).toContain(
            "Build in the plan's order: its sections 1 to 3 (moves, edits, new files), each step with its tests from section 4"
          )
          expect(brief).toContain(
            'Stopping with nothing written because the row looks big is not allowed.'
          )
          expect(brief).toContain(
            '`git -C <repo> log` shows a `wip(...)` commit or `git -C <repo> status --short` shows changes), read that work and carry on from the next step it names. Do not assess the whole row again.'
          )
        })
      })

      describe('the probes and docs lines', () => {
        const PROBES_NOTE = 'Probes: 2 full links, 2 red then green'
        const DOCS_NOTE =
          'Docs updated: none — searched origin in src/server/app/docs'

        const runWithImplementNotes = (notes) =>
          runFrom(
            BASELINE_ANSWER,
            PLANNED,
            { ...implementAnswer(['frontend:src/a.js']), notes },
            ...FIX_STAGE_ANSWERS
          )

        test('tells the implementor to report a Probes line and a Docs updated line', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 implement'
          )

          expect(prompt).toContain(
            '`Probes: none — <reason>` when this row writes or upgrades no coverage link to "full".'
          )
          expect(prompt).toContain(
            '`Docs updated: <paths>`, or `Docs updated: none — searched <terms> in <dirs>`.'
          )
        })

        test('tells the implementor a probe runs a FIT test through test:fit:ci, clear of the leased stack', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 implement'
          ).replace(/\s+/g, ' ')

          expect(prompt).toContain(
            "a FIT test runs as `npm --prefix ~/ws/<repoPath> run test:fit:ci -- <spec file>`, never `test:fit`, with this machine's `--workers` count from GUARD RAILS after the spec file."
          )
        })

        test('hands the consistency reviewer both lines to judge, read from a bullet and a bold label', async () => {
          const run = await runWithImplementNotes(
            `Built it.\n- ${PROBES_NOTE}\n**Docs updated:** none — searched origin in src/server/app/docs`
          )

          expect(promptOf(run, 'inc-900 consistency')).toContain(
            `PROBES AND DOCS are part of the change. The implementor reported:\n   ${PROBES_NOTE}\n   ${DOCS_NOTE}\n`
          )
        })

        test('tells the ladder a row with neither line from either agent is red', async () => {
          const prompt = ladderPrompt(await runThroughFixToLadder())

          expect(prompt).toContain(
            "2b. PROBES AND DOCS. Every row reports a `Probes:` and a `Docs updated:` line. The implementor's:\n   Probes: (none reported)\n   Docs updated: (none reported)"
          )
          expect(prompt).toContain(
            'When NEITHER the implementor NOR the fixer reported one of these lines, that is a failure'
          )
        })

        test('hands the ladder the implementor’s lines and the fixer’s absence of them', async () => {
          const prompt = ladderPrompt(
            await runWithImplementNotes(
              `Built it.\n${PROBES_NOTE}\n${DOCS_NOTE}`
            )
          )

          expect(prompt).toContain(
            `The implementor's:\n   ${PROBES_NOTE}\n   ${DOCS_NOTE}\n   The fixer's: Probes: (none reported); Docs updated: (none reported)`
          )
        })
      })

      describe('keeping the Behaviour Spec current', () => {
        const SPEC_SYNC_NOTE =
          'Spec sync: live-animals/journey-pages/origin-of-import (2 scenarios) — validate green, lint clean'

        const runWithImplementNotes = (notes) =>
          runFrom(BASELINE_ANSWER, PLANNED, {
            ...implementAnswer(['frontend:src/a.js']),
            notes
          })

        test('gives every plan a spec sync section, naming the prefix by repo and set', async () => {
          const prompt = promptOf(await runThroughFixToLadder(), 'inc-900 plan')

          expect({
            section: prompt.includes(
              '8. Spec sync — every row has one, whatever its repos.'
            ),
            germinal: prompt.includes(
              'under `sets/germinal-products`\n  → `germinal-products/`. They are sibling sets'
            ),
            insRepos: prompt.includes(
              '`trade-imports-ins-frontend`, `trade-imports-ins-backend` and `trade-imports-address-book` → `ins/`.'
            ),
            asksForPrefixes: prompt.includes(
              'specPrefixes (the prefixes section 8 writes under, [] for none)'
            )
          }).toEqual({
            section: true,
            germinal: true,
            insRepos: true,
            asksForPrefixes: true
          })
        })

        test('tells the planner which spec namespace each frontend-change set writes', async () => {
          const prompt = promptOf(await runThroughFixToLadder(), 'inc-900 plan')

          expect(prompt).toContain(
            '       - frontend (`repos/trade-imports-animals-frontend`): `sets/live-animals` → spec namespace `live-animals/`, `sets/germinal-products` → spec namespace `germinal-products/`'
          )
        })

        test('says precisely which wording, content and layout changes the spec records', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 implement'
          )

          expect(prompt).toContain(
            "So a WORDING change is spec'd wherever a title, a Purpose, a requirement or a scenario\nstates that wording"
          )
          expect(prompt).toContain(
            'and pure styling (spacing, colour, a class)\nthat changes none of those is not.'
          )
        })

        test('tells every implementor to keep the spec current and validate it, whatever its repos', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 implement'
          )

          expect(prompt).toContain(
            'THE BEHAVIOUR SPEC — EVERY ROW KEEPS IT CURRENT, whatever its repos.'
          )
          expect(prompt).toContain(
            '3. Validate, in the FOREGROUND: run `tim spec lint --capability <prefix> --workspace ~/ws --json` once per\n   prefix you wrote under.'
          )
          expect(prompt).toContain(
            'A non-zero exit means the row is NOT complete'
          )
          expect(prompt).not.toContain('openspec-validate.sh')
        })

        test('tells the implementor to report a spec sync line, none with its reason included', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 implement'
          )

          expect(prompt).toContain('`Spec sync: none — <reason>`')
        })

        test('tells the implementor the consistency reviewer checks its reason at full', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 implement'
          )

          expect(prompt).toContain(
            'The consistency reviewer checks that reason and the ladder validates the write again.'
          )
        })

        test('tells the implementor which reviewer reads the notes it leaves adjacent work in', async () => {
          const full = promptOf(
            await runThroughFixToLadder(),
            'inc-900 implement'
          )
          const fast = promptOf(
            await runFromWithArgs(
              { rigour: 'fast' },
              BASELINE_ANSWER,
              PLANNED,
              implementAnswer(['frontend:src/a.js']),
              NO_FINDINGS
            ),
            'inc-900 implement'
          )

          expect(full).toContain(
            'report\n  them in notes instead, which the consistency reviewer reads.'
          )
          expect(fast).toContain(
            'report\n  them in notes instead, which the whole-change reviewer reads.'
          )
        })

        test('tells the implementor the ladder checks its reason at fast, where no consistency reviewer runs', async () => {
          const run = await runFromWithArgs(
            { rigour: 'fast' },
            BASELINE_ANSWER,
            PLANNED,
            implementAnswer(['frontend:src/a.js']),
            NO_FINDINGS
          )
          const prompt = promptOf(run, 'inc-900 implement')

          expect(prompt).toContain(
            'The ladder checks that reason and judges the write.'
          )
          expect(prompt).not.toContain('The consistency reviewer checks')
        })

        test('hands the consistency reviewer the implementor’s spec sync line to judge', async () => {
          const run = await runWithImplementNotes(
            `Built it.\n${SPEC_SYNC_NOTE}`
          )
          const prompt = promptOf(run, 'inc-900 consistency')

          expect(prompt).toContain(
            `The implementor reported:\n   ${SPEC_SYNC_NOTE}`
          )
          expect(prompt).toContain(
            "a `Spec sync: none` whose reason does not hold against the plan's\nbehaviour changes"
          )
        })

        test('reads a spec sync line written as a bullet', async () => {
          const run = await runWithImplementNotes(
            `Built it.\n- ${SPEC_SYNC_NOTE}`
          )

          expect(promptOf(run, 'inc-900 consistency')).toContain(
            `The implementor reported:\n   ${SPEC_SYNC_NOTE}\n`
          )
        })

        test('reads a spec sync line with a bold label, dropping the markers', async () => {
          const run = await runWithImplementNotes(
            'Built it.\n**Spec sync:** none — only spacing changed'
          )

          expect(promptOf(run, 'inc-900 consistency')).toContain(
            'The implementor reported:\n   Spec sync: none — only spacing changed\n'
          )
        })

        test('tells the ladder a row with no spec sync line from either agent is red', async () => {
          const prompt = ladderPrompt(await runThroughFixToLadder())

          expect(prompt).toContain(
            "2a. THE SPEC SYNC. Every row reports a `Spec sync:` line. The implementor's:\n   (none reported)"
          )
          expect(prompt).toContain(
            'When NEITHER the implementor NOR the fixer reported a `Spec sync:` line, that is a failure: put "no spec sync\n   reported" in failures[].'
          )
        })

        test('tells the ladder a fixer with no spec sync line is normal when the implementor reported one', async () => {
          const run = await runFrom(
            BASELINE_ANSWER,
            PLANNED,
            {
              ...implementAnswer(['frontend:src/a.js']),
              notes: `Built it.\n${SPEC_SYNC_NOTE}`
            },
            ...FIX_STAGE_ANSWERS
          )
          const prompt = ladderPrompt(run)

          expect(prompt).toContain(
            `The implementor's:\n   ${SPEC_SYNC_NOTE}\n   The fixer's: (none reported)`
          )
          expect(prompt).toContain(
            'A fixer with no line is normal when the implementor reported one'
          )
        })

        test('tells the implementor to mark a deleted capability and confirm it is gone rather than validate it', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 implement'
          )

          expect(prompt).toContain(
            'each one removed as `deleted: <capability path>`'
          )
          expect(prompt).toContain(
            'A capability you deleted is not validated: confirm it is gone with\n   `ls ~/ws/openspec/specs/<capability path>`, which must fail.'
          )
        })

        test('tells the ladder to confirm a deleted capability is gone rather than validate it', async () => {
          const prompt = ladderPrompt(await runThroughFixToLadder())

          expect(prompt).toContain(
            'A path the lines mark `deleted:` is not validated: confirm it is gone with\n   `ls ~/ws/openspec/specs/<capability path>`, which must fail'
          )
        })

        test('tells the ladder a timed-out spec is a failure to repair, even when its retry passed', async () => {
          const prompt = ladderPrompt(await runThroughFixToLadder())

          expect(prompt).toContain(
            'a green rung whose only retries are those IS a pass, but say so explicitly. That exception covers nothing else.'
          )
          expect(prompt).toContain(
            'spec that hit "Test timeout of …ms exceeded", even once and even if its retry passed, is a failure you repair'
          )
          expect(prompt).toContain(
            'never cut a step or an assertion to make it fit.'
          )
        })

        test('tells the ladder to validate the spec write again', async () => {
          const prompt = ladderPrompt(await runThroughFixToLadder())

          expect(prompt).toContain(
            '`tim spec lint --capability <prefix> --workspace ~/ws --json > ~/ws/workareas/shared/args-fixture/logs/inc-900-ladder-spec-lint-<prefix>.log 2>&1`'
          )
          expect(prompt).not.toContain('openspec-validate.sh')
        })

        test('tells the fixer to keep the spec in step with its fix', async () => {
          const prompt = promptOf(await runThroughFixToLadder(), 'inc-900 fix')

          expect(prompt).toContain(
            'THE BEHAVIOUR SPEC: a fix that changes observable behaviour keeps `~/ws/openspec/` in step'
          )
        })

        describe('a spec failure that predates the row, in a capability it writes', () => {
          const WHOLE_CAPABILITY =
            "a failure in a\n   capability this row writes is this row's to fix even where it predates the row"
          const NEVER_LEFT =
            'never report such a failure as pre-existing and leave it.'

          test('is the implementor’s to fix', async () => {
            const prompt = promptOf(
              await runThroughFixToLadder(),
              'inc-900 implement'
            )

            expect(prompt).toContain(WHOLE_CAPABILITY)
            expect(prompt).toContain(NEVER_LEFT)
          })

          test('is the fixer’s to fix', async () => {
            const prompt = promptOf(
              await runThroughFixToLadder(),
              'inc-900 fix'
            )

            expect(prompt).toContain(WHOLE_CAPABILITY)
            expect(prompt).toContain(NEVER_LEFT)
          })

          test('is the ladder’s to repair', async () => {
            const prompt = ladderPrompt(await runThroughFixToLadder())

            expect(prompt).toContain(WHOLE_CAPABILITY)
            expect(prompt).toContain(NEVER_LEFT)
          })
        })
      })

      describe('the command forms a plan check may take', () => {
        const PREFIX_CHECK =
          'STUB_PROFILE=fast npm --prefix ~/ws/repos/trade-imports-stub run start'
        const SCRIPT_CHECK = 'bash tools/example/check.sh --help'
        const NPM_CHECK =
          'npm --prefix ~/ws/repos/trade-imports-animals-frontend test -- src/a.test.js'

        const planWithChecks = (...commands) => ({
          ...PLANNED,
          checks: commands.map((command) => ({ section: 6, command }))
        })

        test('tells the planner the forms a check takes: npm scripts, tim and tests', async () => {
          const prompt = promptOf(await runThroughFixToLadder(), 'inc-900 plan')

          expect(prompt).toContain(
            "  - the repo's own npm script: `npm --prefix ~/ws/<repoPath> run <script>` or `npm --prefix ~/ws/<repoPath> test -- <file>`;"
          )
          expect(prompt).toContain('  - a `tim` command;')
          expect(prompt).toContain(
            "  - a k6 run through the repo's own npm script, which reads its endpoints itself;"
          )
        })

        test('tells the planner a check never uses curl, a variable prefix or bash <script>', async () => {
          const prompt = promptOf(await runThroughFixToLadder(), 'inc-900 plan')

          expect(prompt).toContain(
            'A check never takes a form GUARD RAILS lists as DENIED: no `curl` or `wget`, no `env` or `VAR=value` prefix, no\n`bash <script>`, `bash -n` or `sh <script>`, no bare `node` or `node -e`, no python.'
          )
          expect(prompt).toContain(
            'Where a check must read a live endpoint on the stack, name the npm script or test that already makes that read.'
          )
        })

        test('lists every program the workspace denies in every increment agent’s guard rails', async () => {
          const run = await runThroughFixToLadder()
          const unguarded = run.agents
            .filter(
              ({ options, prompt }) =>
                options.label.startsWith('inc-900 ') &&
                ![
                  '`curl`',
                  '`wget`',
                  '`bash`',
                  '`sh`',
                  '`node`',
                  '`env`',
                  '`python`'
                ].every(
                  (program) =>
                    prompt.includes(
                      '- DENIED, so never run them and never write them into a plan:'
                    ) && prompt.includes(program)
                )
            )
            .map(({ options }) => options.label)

          expect(unguarded).toEqual([])
        })

        test('tells the ladder to report a check in a denied form rather than rewrite it', async () => {
          const prompt = ladderPrompt(await runThroughFixToLadder())

          expect(prompt).toContain(
            'A check in a form GUARD RAILS lists as DENIED is a plan defect: never rewrite it into another form to get round\n   the deny list. Put "denied form: <command>" in failures[] and go on to the next check.'
          )
        })

        test('sends no plan back when every check takes an allowed form', async () => {
          const run = await runFrom(
            BASELINE_ANSWER,
            planWithChecks(NPM_CHECK),
            implementAnswer(['frontend:src/a.js'])
          )

          expect(stageLabels(run)).not.toContain('inc-900 replan')
        })

        test('sends the planner back once, naming each denied check and no allowed one', async () => {
          const run = await runFrom(
            BASELINE_ANSWER,
            planWithChecks(CURL_CHECK, PREFIX_CHECK, SCRIPT_CHECK, NPM_CHECK),
            planWithChecks(NPM_CHECK),
            implementAnswer(['frontend:src/a.js'])
          )
          const replan = promptOf(run, 'inc-900 replan')

          expect(
            stageLabels(run).filter((label) =>
              /^inc-900 (plan|replan|implement)$/.test(label)
            )
          ).toEqual(['inc-900 plan', 'inc-900 replan', 'inc-900 implement'])
          expect(replan).toContain(
            `YOUR LAST PLAN NAMED CHECKS THE WORKSPACE DENIES, so the ladder could not run them:\n  - \`${CURL_CHECK}\`\n  - \`${PREFIX_CHECK}\`\n  - \`${SCRIPT_CHECK}\`\n`
          )
          expect(replan).not.toContain(`  - \`${NPM_CHECK}\``)
        })

        test('sends back a FIT check that would serve on a port the leased stack already holds', async () => {
          const STACK_PORT_FIT =
            'npm --prefix ~/ws/repos/trade-imports-animals-frontend run test:fit -- src/a.fit.spec.js'
          const CLEAR_PORT_FIT =
            'npm --prefix ~/ws/repos/trade-imports-animals-frontend run test:fit:ci -- src/a.fit.spec.js'
          const run = await runFrom(
            BASELINE_ANSWER,
            planWithChecks(STACK_PORT_FIT, CLEAR_PORT_FIT),
            planWithChecks(CLEAR_PORT_FIT),
            implementAnswer(['frontend:src/a.js'])
          )
          const replan = promptOf(run, 'inc-900 replan')

          expect(replan).toContain(`  - \`${STACK_PORT_FIT}\`\n`)
          expect(replan).not.toContain(`  - \`${CLEAR_PORT_FIT}\``)
        })

        test('tells the planner a FIT check runs the gate’s test:fit:ci script', async () => {
          const prompt = promptOf(await runThroughFixToLadder(), 'inc-900 plan')

          expect(prompt).toContain(
            '`npm --prefix ~/ws/<repoPath> run test:fit:ci -- <spec file>`. Never `test:fit`.'
          )
        })

        test('stops with plan-refused, naming the check, when the second plan still names a denied form', async () => {
          const run = await runFrom(
            BASELINE_ANSWER,
            planWithChecks(CURL_CHECK),
            planWithChecks(CURL_CHECK)
          )

          expect(run.result.stopped.reason).toBe('plan-refused')
          expect(run.result.stopped.detail).toBe(
            `inc-900: the plan's checks still use command forms the workspace denies, so the ladder could not run them: ${CURL_CHECK}`
          )
          expect(stageLabels(run)).not.toContain('inc-900 implement')
        })
      })

      describe('the plan contract, its lint and its review', () => {
        const flat = (text) => text.replace(/\s+/g, ' ')

        const runPlannedWith = (plans, ...answers) =>
          runLoop(scriptPath, {
            args: BASE_ARGS,
            answers: [
              WORKSPACE_ANSWER,
              PREFLIGHT_ANSWER,
              START_ANSWER,
              ...answers
            ],
            plans
          })

        const lintFound = (...lines) => ({
          exitCode: 0,
          stdout: lines.join('\n')
        })

        const DICTATED_COMMENT =
          '12:   - Add a comment explaining why the hub exit is refused.'
        const DELETED_TITLE =
          '14:   - Delete the test titled "Should flip status to submitted" at store-contract.test.js:70.'
        const PRESCRIBED_TITLE =
          '20:   - A test titled "Should redirect to the hub" proves the refusal.'
        const QUOTED_LOG =
          '31:   - The refusal branch logs "Refused the hub exit" once.'
        const QUOTED_LOG_CLEARED = {
          verdicts: [{ lineNumber: '31', dictates: false, reason: 'existing' }],
          summary: 'cleared'
        }
        const runWithQuotedLogCleared = () =>
          runPlannedWith(
            {
              'inc-900 plan lint': lintFound(QUOTED_LOG),
              'inc-900 plan lint confirm': QUOTED_LOG_CLEARED
            },
            BASELINE_ANSWER,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )
        const QUOTED_DESIGN =
          '40:   - Goes through decorateCard (card.js:40), whose comment says arguments are not threaded.'
        const DICTATED_JSDOC =
          '41:   - Update the JSDoc on `decorateCard` (card.js:10) to say it takes the anchor.'
        const LOG_IDS =
          '50:   - The refusal branch logs once with `journeyId` and `portCode`.'
        const LOG_BESIDE_POSSESSIVE =
          "55:   - The test reads the log from `driveHandler`'s result."
        const LOGGER_CALL =
          "57:   - The cap refusal calls `logger.info({ journeyId }, 'Capacity refused')`."
        const PROBE_LOG_SHOWS =
          '268:  → `redWhenInverted: true`, `greenAfterRestore: true`; the log shows the "no answer" row of "Should send Back to the overview" failing (ORIGIN-013-C).'
        const UI_COPY_TITLED =
          '383:  - REQ-OVERVIEW-011 (line 174): the requirement states only that the third task of "1. About the consignment" is titled "Main import reason".'
        const COMMENTS_NOT_COPIED =
          "145:- **Structure to follow:** `tests/animals/e2e/visual/origin-of-import.visual.spec.ts`, its structure only. The new file carries none of the exemplar's comments (lines 3 and 11-16 hold rationale, history and a description of another spec):"
        const QUOTED_HOUSE_RULE =
          '32:15. **The transit controller\'s refusal branches log, under bounded tidy-up.** Nothing upstream logs them: not `kit.js`, the engine, nor `server.js`\'s catch-all, which logs only 500 and above. House rule, Logging and errors: "Every branch that changes an outcome (refusal, redirect, retry, fallback, state switch) logs once, with the ids support searches by." `pino-logging.md` §4a: "`info` for an expected refusal, such as a validation error". So each of the three logs once, at info, at the branch that decides.'
        const QUOTED_REPO_DOC_AND_RULE =
          '35:14. **The capacity refusal logs, although it now re-renders as a field error with 400.** `architecture.md:169-170` exempts "a validation 400 that re-renders the page". That is a business refusal, the same kind as the declaration refusal the architecture doc logs as its canonical example. The house rule ("every branch that changes an outcome (refusal …) logs once") wins in any case.'
        const CITED_LOG_TEXT =
          '272:- `.../dashboard/controller.js:141` log text "Amendment started, sent to the review page" — untrue for the Overview landing: the line must state only that the amendment started, with the landing as a field (section 2).'
        const NAMES_CARRY_WHAT_COMMENTS_SAID =
          '108:The comments at `:35` and `:64` go. The constants below them are renamed where needed so their names carry what the comments said (decision 15).'
        const NAMES_STATE_WHAT_DOC_COMMENT_SAID =
          '109:- Change the constant names so they carry what the doc comment said, stating the unit.'
        const KEPT_COMMENT = '110:- Keep the comment above `decorateCard`.'
        const COPIED_DOC_COMMENT =
          '111:- Copy the doc comment from `decorateRow` onto the new export.'
        const EVERY_COMMENT_GOES_KEEPING_A_CONTRACT_DOC_COMMENT = `54:- **\`app/lib/journey-engine/handoff-marks.js\`** (touched for decision 11: its module doc comment names the old status). Every comment except the credit at :1 goes: the module doc comment :2-14, and the doc comments on internal functions at :36-39, :47, :52-56, :61-65, :81-83, :88-92, :112-117, :142-145, :150-152, :158-163 and every further comment in the file the implementor finds that describes callers, the UI, git or the image, or restates a name. An exported function may keep a doc comment that states its contract only. Facts moved to \`docs/handoff.md\`: marking is local only, because the image has no git and a handoff counts once committed and pushed; \`journey.yaml\` is edited line by line so its comments and layout stay; handing a page over again on the same day writes a note after the date, because the date cannot change and the handoff is the commit that last wrote the line.`
        const EVERY_COMMENT_GOES_KEEPING_A_CONTRACT_ONLY_DOC_COMMENT = `55:- **\`app/lib/journey-engine/watch.js\`** (touched for decision 11: \`skipReload\`'s doc comment names the old status at :37). Every comment except the credit at :1 goes: :2-16 (describes the kit's watchers, browser-sync, \`loader.js\` and \`history.js\`), :28, :34-38, :53, :82-85, :125. An export may keep a contract-only doc comment. Facts moved to \`docs/handoff.md\` ("How the wall stays current"): the kit's own watchers do not look at \`content/\`, so a change under it touches a file under \`.tmp/public\` that browser-sync reloads on; the handoff snapshot refreshes after that reload and the tab reloads again only when a tag reads differently; a write the wall makes itself is kept from reloading the tabs for a second.`
        const CONTRACT_ONLY_ALLOWANCE =
          '56:- An export may keep a contract-only doc comment.'
        const KEPT_DOC_COMMENT_AND_ONE_ADDED =
          '57:- Keep the doc comment on foo and add one saying it retries.'
        const COMMENT_ADDED_ABOVE_BAR =
          '58:- Add a comment above bar that explains the cache.'
        const EACH_EXPORT_KEEPS_A_CALLER_DOC_COMMENT =
          '59:- Each export keeps a doc comment describing its callers.'
        const CONTRACT_ONLY_ALLOWANCE_BESIDE_AN_ADDED_COMMENT =
          '60:- An export may keep a contract-only doc comment; add a comment above bar explaining the cache.'
        const COMMENT_THAT_GOES_ABOVE_AN_EXPORT =
          '61:- Add a comment above bar; the comment goes above the export.'
        const COMMENT_PUT_WHERE_THE_OLD_ONE_GOES =
          '62:- Add a JSDoc to parse explaining the format, and put the comment where the old one goes.'
        const COMMENTS_ADDED_WHERE_THE_COMMENTS_GO =
          '63:- Add comments explaining each step in the loop, since that is where the comments go.'
        const COMMENT_ADDED_AND_THE_OLD_COMMENT_GOES =
          '64:- Add a comment above bar explaining the cache; the old comment goes.'
        const EVERY_COMMENT_GOES_THEN_ONE_ADDED =
          '65:- Every comment goes, then add a doc comment on foo saying it retries.'
        const CONTRACT_DOC_COMMENT_AND_ITS_CALLERS =
          '66:- Each export keeps a doc comment that states its contract and the callers it serves.'
        const CONTRACT_DOC_COMMENT_REWORDED =
          '67:- Keep its doc comment that states the contract, reworded to say it retries twice.'
        const CONTRACT_DOC_COMMENT_DICTATED =
          '68:- Keep a doc comment that states its contract: "Returns the cached rate, or fetches it and retries twice".'
        const PULL_REQUEST_COMMENT =
          "53:13. **The weekly workflow follows the plants prototype's `sync-upstream.yml`**: a Monday cron and `workflow_dispatch`, `contents: write` and `pull-requests: write`, checkout, setup-node from the prototype's `.nvmrc`, `npm ci`, the Playwright browser install, the bot git identity, then one step running `npm run data:sync -- --push` with `GH_TOKEN`. As in `sync:upstream -- --push` there, **the `data:sync` script owns pushing the branch and opening and closing pull requests**; the workflow owns only the environment. With `--push`, the script: syncs at main heads; when nothing under `app/data/<frontend>/` changed, opens nothing; else runs `npm test` and the synced-data FIT spec (a pull request opened with the workflow's token starts no `check-pull-request.yml` run), and when either is red opens nothing and exits non-zero; else commits on a new branch per run, pushes, opens a pull request against `main` through `gh`, and closes any earlier open data-sync pull request with a comment pointing at the new one. Its git and `gh` calls go in one module of the sync, structured after `scripts/sync-upstream/git.js` in the plants prototype (`pushBranch`, `createPullRequest`). The branch carries the `NO_JIRA` key with a data-refresh slug and the run's date. Rejected: the workflow owning push and pull requests in YAML shell steps, which the exemplar does not do and which no unit test could reach; and a fixed branch name, which would force-push over an open pull request."
        const MODULE_WITH_A_COMMENT =
          '54:- Open `git.js` with a comment pointing at `scripts/sync-upstream/git.js`.'
        const COMMENT_ON_AN_ISSUE_DATE_FIELD =
          '55:- Add a comment to the issue date field explaining the format.'
        const DOC_COMMENT_ON_A_PULL_REQUEST_BUILDER =
          '56:- Add a JSDoc comment on the pull request builder.'
        const ISSUE_RESOLVED_WITH_A_DOC_COMMENT =
          '59:- Resolve the issue with a doc comment above `openPr`.'
        const PULL_REQUEST_COMMENT_AND_A_JSDOC =
          '60:- Add a comment on the old pull request and a JSDoc above `openPr`.'
        const QUOTED_LABEL_AFTER_A_LOG_CALL_SPAN =
          '57:17. **Sync failures are logged once, by `atStep`.** Every fetch, extract, node runtime and stub reader failure goes through `atStep` (`checkout.js:64`), which already `console.warn`s the failure with its cause and rethrows. Its subject names the frontend, the set (or "frontend-level data") and the commit, so that one line carries every id. The sync\'s entry and `overlay-new.js` set a non-zero exit code on that failure and log nothing more. `overlay-new.js` keeps its own one line for a `runOverlayCommand` failure, which is not a sync failure. Rejected: `overlay-new.js` printing the set and pin again, which would log one failure twice.'
        const LOG_CALL_SPAN_WARNS_A_QUOTE =
          '58:- `atStep` already `console.warn`s "Sync failed for the set" with its cause.'
        const CITED_ROUTE_FILE_WARNS =
          '72:    - The legacy `heroku` journey (`app/config/shared/journeys.yaml:40`): `require(\'./routes/heroku.js\')` throws inside `app/routes.js:66-76`, which warns "Could not load route file for journey …" with the error and does not mount it. Every lifted Heroku version path then answers 404.'
        const CITED_CONTENT_JOURNEY_WARNS =
          '73:    - The Sign-in to dashboard content journey: its hooks require `../../routes/heroku` (`app/lib/sign-in-to-dashboard/hooks.js:1`), loaded through `hooksFor` inside `app/routes.js:49-60`, which warns "Could not mount content journey …" with the error and skips it. Its pages answer 404.'
        const LOG_DICTATED_AFTER_A_CITATION =
          '74:- In `app/routes.js:66`, log "Mounted the content journey" once with the journey id.'
        const WARNING_DICTATED_AT_A_CITATION =
          '75:- Make `app/routes.js:66-76` warn "Route file missing for journey" with the error.'
        const LOG_DICTATED_BESIDE_A_CITED_WARNING =
          '76:- `app/routes.js:66-76` warns "Could not load route file for journey …"; also log "Mounted the content journey" once it mounts.'
        const WARNING_CHANGED_AT_A_CITATION =
          '77:- Change `app/routes.js:66` so it warns "Route file missing for journey" with the error.'
        const WARNING_PROMISED_AT_A_CITATION =
          '78:- After this row, `app/routes.js:66-76` now warns "Could not load route file for journey …".'
        const WARNING_ADDED_AT_A_CITATION =
          '79:- Add to `app/routes.js:66` a line that warns "Mounted the content journey".'
        const GREP_CHECK =
          '61:- `grep -rn "it(\'should show the cap" fit/` finds no test the row renames.'
        const JQ_CHECK =
          '62:- `jq -r \'.tests[] | select(.title | test("should render the hint")) | .title\' report.json` prints one title.'
        const FENCED_CHECK =
          '63:npm run test:fit -- --grep "Should show the cap error"'
        const NAMED_CHECK_COMMAND =
          'npm --prefix ~/ws/repos/trade-imports-animals-frontend test -- src/a.test.js -t "Should refuse a sixteenth document"'
        const NAMED_CHECK = `64:- The capacity FIT, ${NAMED_CHECK_COMMAND}, passes.`
        const EXISTING_TITLES_QUOTED =
          '130:- SCN-CYA-002-A, unit "Should mark a blank plain answer missing" and "Should mark a blank date missing": `partial` (second Then only). "Should write an unanswered optional row out as Not applicable on a finished card": `partial` (first Then only).'
        const NEW_TEST_RETITLED =
          '133:   - Rename the cap test to "Should refuse a sixteenth document".'
        const CURRENT_AND_OLD_TITLES_DESCRIBED =
          '359:**Every link to the option-list FIT test** (test at 587, retitled in section 2) moves with the retitle. Three links point at it today, but none by the title this branch holds. They name "the transit type-ahead offers every captured country and territory, territories named with their country, in alphabetical order behind a search placeholder", a title only the arrival-and-transit branch has. On this branch the test is titled "the transit type-ahead offers every captured country behind a search placeholder". So each link dangles now, and setting it to the new title also fixes that:'
        const EXISTING_TEST_RETITLED =
          '159:- **Test at 587-607:** expect the first option to be the select text, and retitle it to "the no-JavaScript list opens with the select text".'
        const RENAMED_TEST_TITLE_DICTATED =
          '160:- The test at a.test.js:40 is currently titled "Should show the cap", and the renamed test is titled "Should refuse a sixteenth document".'
        const OUT_OF_SCOPE_HEADING = '528:## 7. Out of scope'
        const DOCS_UNTRUE_HEADING = '724:## 12. Docs this makes untrue'
        const OPERABILITY_HEADING = '778:## 13. Operability'
        const REPO_SUBHEADING =
          '178:### frontend — `repos/trade-imports-animals-frontend`'
        const TEMPLATE_ALREADY_CARRIES_A_COMMENT =
          '572:- `private-transporter-details.njk:98` carries a comment explaining where the page is'
        const EXISTING_TITLE_QUOTED_PAST_A_WRAP =
          '753:  — the test title "heads the type question with the choice it asks for, under the'
        const RETITLED_IN_AN_UNTRUE_DOC =
          '757:- The retitled test is titled "Should refuse a sixteenth document".'

        const FINDING_ON_HOMES = {
          kind: 'structural',
          section: '9. Homes',
          what: 'The new anchor argument names no mechanism it goes through.',
          rule: 'card.js:12 "anchors come from the page, never from an argument"',
          mustBecomeTrue:
            'The anchor reaches decorateCard through the page anchors pass.'
        }
        const FINDING_ON_TEST_SUPPORT = {
          kind: 'detail',
          section: '11. Test support',
          what: 'origin.test.js:40 keeps a local copy of the cookie-recording toolkit.',
          rule: 'code-quality.md "Promoting a helper deletes the local copies."',
          mustBecomeTrue: 'The test reads the cookies stubH records.'
        }
        const SENT_BACK = {
          approved: false,
          findings: [FINDING_ON_HOMES],
          summary: 'one finding'
        }
        const DETAIL_LEFT_OPEN = {
          approved: false,
          findings: [FINDING_ON_TEST_SUPPORT],
          summary: 'one detail finding'
        }
        const DETAIL_LINE =
          '1. [detail] 11. Test support: origin.test.js:40 keeps a local copy of the cookie-recording toolkit. Rule: code-quality.md "Promoting a helper deletes the local copies." Must become true: The test reads the cookies stubH records.'

        const runWithDetailLeftOpen = (planAnswers = {}) =>
          runPlannedWith(
            {
              'inc-900 plan review': SENT_BACK,
              'inc-900 plan review 2': DETAIL_LEFT_OPEN,
              ...planAnswers
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js']),
            ...FIX_STAGE_ANSWERS
          )

        test('tells the planner it records decisions, homes and owners and never writes code text', async () => {
          const prompt = flat(
            promptOf(await runThroughFixToLadder(), 'inc-900 plan')
          )

          expect(prompt).not.toContain('settle every choice')
          expect(prompt).not.toContain('decides nothing')
          expect(prompt).toContain(
            'You never write code text: no names for new things, no comment or doc comment text, no test titles or bodies, no log wording, no code bodies.'
          )
          expect(prompt).toContain(
            "Names and code shape are the implementor's to get right."
          )
        })

        test('tells the planner a plan says nothing about the comments the code will carry, with the rule and its bad example', async () => {
          const prompt = flat(
            promptOf(await runThroughFixToLadder(), 'inc-900 plan')
          )

          expect(prompt).toContain(
            "COMMENTS ARE THE IMPLEMENTOR'S. A plan says nothing about the comments or doc comments the code will carry: not their words, not what they state, not that one exists, and not that new code has one as an exemplar does."
          )
          expect(prompt).toContain(
            'with a doc comment stating its contract as that file\'s does."'
          )
        })

        test('asks the planner for every section the new contract adds', async () => {
          const prompt = flat(
            promptOf(await runThroughFixToLadder(), 'inc-900 plan')
          )
          const sections = [
            '9. Homes —',
            '10. Rule owners —',
            '11. Test support —',
            '12. Docs this makes untrue —',
            '13. Operability —',
            '14. Departures from written rules —',
            '15. Reachability —',
            '16. Standards —'
          ]

          expect(
            sections.filter((section) => !prompt.includes(section))
          ).toEqual([])
        })

        test('tells the planner to state each test as the behaviour it proves and the line whose removal turns it red', async () => {
          const prompt = flat(
            promptOf(await runThroughFixToLadder(), 'inc-900 plan')
          )

          expect(prompt).toContain(
            'stated as the behaviour it must prove and the production line (file:line, or the edit in section 2 or 3) whose removal turns it red. Never a title or a body.'
          )
        })

        test('tells the planner to turn row ids into behaviour and keep them out of code-facing sections', async () => {
          const prompt = flat(
            promptOf(await runThroughFixToLadder(), 'inc-900 plan')
          )

          expect(prompt).toContain(
            "Turn each one into the behaviour it names. Never copy an id into the plan's code-facing content: sections 2, 3, 4, 9, 10, 11 and 13."
          )
        })

        test('tells the planner to read every rules, bestPractice and repoDocs file tim lists', async () => {
          const prompt = flat(
            promptOf(await runThroughFixToLadder(), 'inc-900 plan')
          )

          expect(prompt).toContain(
            'read every rules, bestPractice and repoDocs file it lists;'
          )
        })

        test('reads the plan file for code text with one grep', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 plan lint'
          )

          expect(prompt).toContain(
            "`grep -n -i -E '^## |comment|jsdoc|javadoc|docblock|arrange|title|test name|should |log|warn|describe\\(|it\\(|test\\(' ~/ws/workareas/shared/args-fixture/plans/inc-900.md`"
          )
        })

        test('sends the planner back once, naming each line that writes code text and no other', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(
                DICTATED_COMMENT,
                DELETED_TITLE,
                PRESCRIBED_TITLE,
                QUOTED_LOG,
                QUOTED_DESIGN,
                DICTATED_JSDOC,
                LOG_IDS,
                LOG_BESIDE_POSSESSIVE
              )
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )
          const replan = promptOf(run, 'inc-900 replan')
          const named = [
            DICTATED_COMMENT,
            DELETED_TITLE,
            PRESCRIBED_TITLE,
            QUOTED_LOG,
            QUOTED_DESIGN,
            DICTATED_JSDOC,
            LOG_IDS,
            LOG_BESIDE_POSSESSIVE
          ].filter((line) => replan.includes(line.replace(/^\d+:/, '').trim()))

          expect(replan).toContain(
            "YOUR LAST PLAN WRITES CODE TEXT, which is the implementor's to write:"
          )
          expect(flat(replan)).toContain(
            "A line about a comment or doc comment breaks COMMENTS ARE THE IMPLEMENTOR'S below."
          )
          expect(named).toEqual([
            DICTATED_COMMENT,
            PRESCRIBED_TITLE,
            QUOTED_LOG,
            DICTATED_JSDOC
          ])
          expect(stageLabels(run)).toContain('inc-900 implement')
        })

        test("passes without a replan a plan that only quotes rules, existing titles, UI copy, a cited line's log text or what a probe log shows, says what not to copy, or runs checks", async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(
                PROBE_LOG_SHOWS,
                UI_COPY_TITLED,
                COMMENTS_NOT_COPIED,
                QUOTED_HOUSE_RULE,
                QUOTED_REPO_DOC_AND_RULE,
                CITED_LOG_TEXT,
                GREP_CHECK,
                JQ_CHECK,
                FENCED_CHECK,
                NAMED_CHECK,
                EXISTING_TITLES_QUOTED,
                CURRENT_AND_OLD_TITLES_DESCRIBED
              )
            },
            BASELINE_ANSWER,
            {
              ...PLANNED,
              checks: [{ section: 6, command: NAMED_CHECK_COMMAND }]
            },
            implementAnswer(['frontend:src/a.js'])
          )

          expect(stageLabels(run)).not.toContain('inc-900 replan')
          expect(stageLabels(run)).toContain('inc-900 implement')
        })

        test('passes a plan whose names carry what a deleted comment said, and still sends back one that keeps or copies a comment', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(
                NAMES_CARRY_WHAT_COMMENTS_SAID,
                NAMES_STATE_WHAT_DOC_COMMENT_SAID,
                KEPT_COMMENT,
                COPIED_DOC_COMMENT
              )
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )
          const replan = promptOf(run, 'inc-900 replan')

          expect(
            [
              NAMES_CARRY_WHAT_COMMENTS_SAID,
              NAMES_STATE_WHAT_DOC_COMMENT_SAID,
              KEPT_COMMENT,
              COPIED_DOC_COMMENT
            ].filter((line) =>
              replan.includes(line.replace(/^\d+:/, '').trim())
            )
          ).toEqual([KEPT_COMMENT, COPIED_DOC_COMMENT])
        })

        test('passes a plan whose every comment goes but a contract-only doc comment, and still sends back one that keeps, adds or places a comment', async () => {
          const allowed = [
            EVERY_COMMENT_GOES_KEEPING_A_CONTRACT_DOC_COMMENT,
            EVERY_COMMENT_GOES_KEEPING_A_CONTRACT_ONLY_DOC_COMMENT,
            CONTRACT_ONLY_ALLOWANCE
          ]
          const refused = [
            KEPT_DOC_COMMENT_AND_ONE_ADDED,
            COMMENT_ADDED_ABOVE_BAR,
            EACH_EXPORT_KEEPS_A_CALLER_DOC_COMMENT,
            CONTRACT_ONLY_ALLOWANCE_BESIDE_AN_ADDED_COMMENT,
            COMMENT_THAT_GOES_ABOVE_AN_EXPORT,
            COMMENT_PUT_WHERE_THE_OLD_ONE_GOES,
            COMMENTS_ADDED_WHERE_THE_COMMENTS_GO,
            COMMENT_ADDED_AND_THE_OLD_COMMENT_GOES,
            EVERY_COMMENT_GOES_THEN_ONE_ADDED,
            CONTRACT_DOC_COMMENT_AND_ITS_CALLERS,
            CONTRACT_DOC_COMMENT_REWORDED,
            CONTRACT_DOC_COMMENT_DICTATED
          ]
          const run = await runPlannedWith(
            { 'inc-900 plan lint': lintFound(...allowed, ...refused) },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )
          const replan = promptOf(run, 'inc-900 replan')

          expect(
            [...allowed, ...refused].filter((line) =>
              replan.includes(line.replace(/^\d+:/, '').trim())
            )
          ).toEqual(refused)
        })

        test('passes without a replan a plan whose only comment lines say every comment goes but a contract-only doc comment', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(
                EVERY_COMMENT_GOES_KEEPING_A_CONTRACT_DOC_COMMENT,
                EVERY_COMMENT_GOES_KEEPING_A_CONTRACT_ONLY_DOC_COMMENT,
                CONTRACT_ONLY_ALLOWANCE
              )
            },
            BASELINE_ANSWER,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )

          expect(stageLabels(run)).not.toContain('inc-900 replan')
          expect(stageLabels(run)).toContain('inc-900 implement')
        })

        test('passes a plan that comments on a pull request or quotes a label after a log call span, and still sends back a comment or a log line it dictates', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(
                PULL_REQUEST_COMMENT,
                MODULE_WITH_A_COMMENT,
                QUOTED_LABEL_AFTER_A_LOG_CALL_SPAN,
                LOG_CALL_SPAN_WARNS_A_QUOTE
              )
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )
          const replan = promptOf(run, 'inc-900 replan')

          expect(
            [
              PULL_REQUEST_COMMENT,
              MODULE_WITH_A_COMMENT,
              QUOTED_LABEL_AFTER_A_LOG_CALL_SPAN,
              LOG_CALL_SPAN_WARNS_A_QUOTE
            ].filter((line) =>
              replan.includes(line.replace(/^\d+:/, '').trim())
            )
          ).toEqual([MODULE_WITH_A_COMMENT, LOG_CALL_SPAN_WARNS_A_QUOTE])
        })

        test('passes a plan that quotes what cited existing code logs, and still sends back a log line it tells the implementor to write', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(
                CITED_ROUTE_FILE_WARNS,
                CITED_CONTENT_JOURNEY_WARNS,
                LOG_DICTATED_AFTER_A_CITATION,
                WARNING_DICTATED_AT_A_CITATION,
                LOG_DICTATED_BESIDE_A_CITED_WARNING,
                WARNING_CHANGED_AT_A_CITATION,
                WARNING_PROMISED_AT_A_CITATION,
                WARNING_ADDED_AT_A_CITATION
              )
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )
          const replan = promptOf(run, 'inc-900 replan')

          expect(
            [
              CITED_ROUTE_FILE_WARNS,
              CITED_CONTENT_JOURNEY_WARNS,
              LOG_DICTATED_AFTER_A_CITATION,
              WARNING_DICTATED_AT_A_CITATION,
              LOG_DICTATED_BESIDE_A_CITED_WARNING,
              WARNING_CHANGED_AT_A_CITATION,
              WARNING_PROMISED_AT_A_CITATION,
              WARNING_ADDED_AT_A_CITATION
            ].filter((line) =>
              replan.includes(line.replace(/^\d+:/, '').trim())
            )
          ).toEqual([
            LOG_DICTATED_AFTER_A_CITATION,
            WARNING_DICTATED_AT_A_CITATION,
            LOG_DICTATED_BESIDE_A_CITED_WARNING,
            WARNING_CHANGED_AT_A_CITATION,
            WARNING_PROMISED_AT_A_CITATION,
            WARNING_ADDED_AT_A_CITATION
          ])
        })

        test('passes without a replan a plan whose only log lines quote what cited existing code logs', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(
                CITED_ROUTE_FILE_WARNS,
                CITED_CONTENT_JOURNEY_WARNS
              )
            },
            BASELINE_ANSWER,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )

          expect(stageLabels(run)).not.toContain('inc-900 replan')
          expect(stageLabels(run)).toContain('inc-900 implement')
        })

        test('passes without a replan a plan whose only code-text-like lines comment on a pull request or quote a label after a log call span', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(
                PULL_REQUEST_COMMENT,
                QUOTED_LABEL_AFTER_A_LOG_CALL_SPAN
              )
            },
            BASELINE_ANSWER,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )

          expect(stageLabels(run)).not.toContain('inc-900 replan')
          expect(stageLabels(run)).toContain('inc-900 implement')
        })

        test('sends back a code comment whose object only starts with a pull request or issue word, and a code comment after a pull-request one', async () => {
          const codeComments = [
            COMMENT_ON_AN_ISSUE_DATE_FIELD,
            DOC_COMMENT_ON_A_PULL_REQUEST_BUILDER,
            ISSUE_RESOLVED_WITH_A_DOC_COMMENT,
            PULL_REQUEST_COMMENT_AND_A_JSDOC
          ]
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(
                PULL_REQUEST_COMMENT,
                ...codeComments
              )
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )
          const replan = promptOf(run, 'inc-900 replan')

          expect(
            [PULL_REQUEST_COMMENT, ...codeComments].filter((line) =>
              replan.includes(line.replace(/^\d+:/, '').trim())
            )
          ).toEqual(codeComments)
        })

        test('passes without a replan a plan whose only comment line has names carry what the comments said', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(NAMES_CARRY_WHAT_COMMENTS_SAID)
            },
            BASELINE_ANSWER,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )

          expect(stageLabels(run)).not.toContain('inc-900 replan')
          expect(stageLabels(run)).toContain('inc-900 implement')
        })

        test('still sends back a plan that dictates a log call or renames a test to a quoted title', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(
                QUOTED_HOUSE_RULE,
                LOGGER_CALL,
                NEW_TEST_RETITLED,
                EXISTING_TEST_RETITLED,
                RENAMED_TEST_TITLE_DICTATED
              )
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )
          const replan = promptOf(run, 'inc-900 replan')

          expect(
            [
              QUOTED_HOUSE_RULE,
              LOGGER_CALL,
              NEW_TEST_RETITLED,
              EXISTING_TEST_RETITLED,
              RENAMED_TEST_TITLE_DICTATED
            ].filter((line) =>
              replan.includes(line.replace(/^\d+:/, '').trim())
            )
          ).toEqual([
            LOGGER_CALL,
            NEW_TEST_RETITLED,
            EXISTING_TEST_RETITLED,
            RENAMED_TEST_TITLE_DICTATED
          ])
        })

        test('passes a plan whose out-of-scope and untrue-docs sections report code text that is already there', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(
                OUT_OF_SCOPE_HEADING,
                TEMPLATE_ALREADY_CARRIES_A_COMMENT,
                DOCS_UNTRUE_HEADING,
                EXISTING_TITLE_QUOTED_PAST_A_WRAP
              )
            },
            BASELINE_ANSWER,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )

          expect(stageLabels(run)).not.toContain('inc-900 replan')
          expect(stageLabels(run)).toContain('inc-900 implement')
        })

        test('still sends back dictated text inside those sections, and a comment line in the section after them', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(
                OUT_OF_SCOPE_HEADING,
                TEMPLATE_ALREADY_CARRIES_A_COMMENT,
                QUOTED_LOG,
                DOCS_UNTRUE_HEADING,
                RETITLED_IN_AN_UNTRUE_DOC,
                OPERABILITY_HEADING,
                KEPT_COMMENT
              )
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )
          const replan = promptOf(run, 'inc-900 replan')

          expect(
            [
              TEMPLATE_ALREADY_CARRIES_A_COMMENT,
              QUOTED_LOG,
              RETITLED_IN_AN_UNTRUE_DOC,
              KEPT_COMMENT
            ].filter((line) =>
              replan.includes(line.replace(/^\d+:/, '').trim())
            )
          ).toEqual([QUOTED_LOG, RETITLED_IN_AN_UNTRUE_DOC, KEPT_COMMENT])
        })

        test('reads a repo subheading as part of the section it sits in, not as a section of its own', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(
                OUT_OF_SCOPE_HEADING,
                REPO_SUBHEADING,
                TEMPLATE_ALREADY_CARRIES_A_COMMENT
              )
            },
            BASELINE_ANSWER,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )

          expect(stageLabels(run)).not.toContain('inc-900 replan')
        })

        test('stops with plan-refused, naming the line, when the replan still writes code text', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(QUOTED_LOG),
              'inc-900 replan lint': lintFound(QUOTED_LOG)
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED
          )

          expect(run.result.stopped).toEqual({
            reason: 'plan-refused',
            detail:
              'inc-900: the plan still writes code text the implementor owns: plan line 31 (a quoted log message): - The refusal branch logs "Refused the hub exit" once.'
          })
          expect(stageLabels(run)).not.toContain('inc-900 implement')
        })

        test('sends a replan for a quoted log message alone without the comment rule note', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(QUOTED_LOG),
              'inc-900 replan lint': lintFound(QUOTED_LOG)
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED
          )

          expect(flat(promptOf(run, 'inc-900 replan'))).not.toContain(
            "A line about a comment or doc comment breaks COMMENTS ARE THE IMPLEMENTOR'S below."
          )
        })

        test('builds with no replan a plan whose only flagged line the code text confirmer clears, and logs why', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(QUOTED_LOG),
              'inc-900 plan lint confirm': {
                verdicts: [
                  {
                    lineNumber: '31',
                    dictates: false,
                    reason: 'it describes the log line the code writes today'
                  }
                ],
                summary: 'cleared'
              }
            },
            BASELINE_ANSWER,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )

          expect(
            stageLabels(run).filter((label) =>
              /^inc-900 (plan|plan lint|plan lint confirm|replan|implement)$/.test(
                label
              )
            )
          ).toEqual([
            'inc-900 plan',
            'inc-900 plan lint',
            'inc-900 plan lint confirm',
            'inc-900 implement'
          ])
          expect(run.logs).toContain(
            'inc-900: the code text confirmer cleared plan line 31 (a quoted log message), because it describes the log line the code writes today: - The refusal branch logs "Refused the hub exit" once.'
          )
        })

        test('gives the code text confirmer each flagged line with its number, section and kind', async () => {
          const run = await runWithQuotedLogCleared()

          expect(promptOf(run, 'inc-900 plan lint confirm')).toContain(
            '  - line 31, under no section heading, flagged as a quoted log message: - The refusal branch logs "Refused the hub exit" once.'
          )
        })

        test('sends back a flagged line the code text confirmer confirms', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(QUOTED_LOG),
              'inc-900 plan lint confirm': {
                verdicts: [
                  {
                    lineNumber: '31',
                    dictates: true,
                    reason: 'it gives the words of a new log line'
                  }
                ],
                summary: 'confirmed'
              }
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )

          expect(promptOf(run, 'inc-900 replan')).toContain(
            '  - plan line 31 (a quoted log message): - The refusal branch logs "Refused the hub exit" once.'
          )
          expect(stageLabels(run)).toContain('inc-900 implement')
        })

        test('keeps the plan lint refusal when the code text confirmer returns nothing', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(QUOTED_LOG),
              'inc-900 plan lint confirm': null,
              'inc-900 replan lint': lintFound(QUOTED_LOG),
              'inc-900 replan lint confirm': null
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED
          )

          expect(run.result.stopped).toEqual({
            reason: 'plan-refused',
            detail:
              'inc-900: the plan still writes code text the implementor owns: plan line 31 (a quoted log message): - The refusal branch logs "Refused the hub exit" once.'
          })
          expect(run.logs).toContain(
            'inc-900: the code text confirmer returned nothing, so every line the plan lint flagged counts.'
          )
        })

        test('builds a replan whose only flagged line the code text confirmer clears', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': lintFound(QUOTED_LOG),
              'inc-900 replan lint': lintFound(QUOTED_LOG),
              'inc-900 replan lint confirm': QUOTED_LOG_CLEARED
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )

          expect(run.result.stopped?.reason).not.toBe('plan-refused')
          expect(stageLabels(run)).toContain('inc-900 implement')
        })

        test('reviews again a revised plan whose only flagged line the code text confirmer clears', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan review': SENT_BACK,
              'inc-900 revise plan lint': lintFound(QUOTED_LOG),
              'inc-900 revise plan lint confirm': QUOTED_LOG_CLEARED
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )

          expect(
            stageLabels(run).filter((label) =>
              /^inc-900 (revise plan lint|revise plan lint confirm|plan review 2|implement)$/.test(
                label
              )
            )
          ).toEqual([
            'inc-900 revise plan lint',
            'inc-900 revise plan lint confirm',
            'inc-900 plan review 2',
            'inc-900 implement'
          ])
        })

        test('runs the code text confirmer on the light tier, as the plan lint reader', async () => {
          const run = await runWithQuotedLogCleared()

          expect(modelOf(run, 'inc-900 plan lint confirm')).toBe(
            modelOf(run, 'inc-900 plan lint')
          )
          expect(modelOf(run, 'inc-900 plan lint confirm')).not.toBe(
            modelOf(run, 'inc-900 plan')
          )
        })

        test('stops with plan-refused when the plan lint cannot read the plan', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan lint': {
                exitCode: 2,
                stdout: 'grep: inc-900.md: No such file or directory'
              }
            },
            BASELINE_ANSWER,
            PLANNED
          )

          expect(run.result.stopped).toEqual({
            reason: 'plan-refused',
            detail:
              'inc-900: the plan lint could not read /ws/workareas/shared/args-fixture/plans/inc-900.md, so the plan could not be checked for code text'
          })
        })

        test('reviews the plan on the think tier before the implementor starts', async () => {
          const run = await runThroughFixToLadder()

          expect(modelOf(run, 'inc-900 plan review')).toBe('opus')
          expect(
            stageLabels(run).filter((label) =>
              /^inc-900 (plan|plan lint|plan review|implement)$/.test(label)
            )
          ).toEqual([
            'inc-900 plan',
            'inc-900 plan lint',
            'inc-900 plan review',
            'inc-900 implement'
          ])
        })

        test('gives the plan reviewer the repo docs, the layer rules and the sibling code to read', async () => {
          const prompt = flat(
            promptOf(await runThroughFixToLadder(), 'inc-900 plan review')
          )

          expect(prompt).toContain(
            "each changed repo's own docs: `ls` its `docs/` and `src/server/app/docs/` where they exist"
          )
          expect(prompt).toContain('The layer rules above all')
          expect(prompt).toContain(
            "the sibling code: each file:line the plan's Homes and Rule owners name"
          )
        })

        test('tells the plan reviewer its approval narrows no later review', async () => {
          const prompt = flat(
            promptOf(await runThroughFixToLadder(), 'inc-900 plan review')
          )

          expect(prompt).toContain(
            'Your review narrows nothing later. Every reviewer after you judges the code in full, whatever you approved.'
          )
        })

        test('sends the plan back once with the review’s findings, then builds the revised plan once it is approved', async () => {
          const run = await runPlannedWith(
            { 'inc-900 plan review': SENT_BACK },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )
          const revise = flat(promptOf(run, 'inc-900 revise plan'))

          expect(
            stageLabels(run).filter((label) =>
              /^inc-900 (plan|plan lint|plan review|revise plan|revise plan lint|plan review 2|implement)$/.test(
                label
              )
            )
          ).toEqual([
            'inc-900 plan',
            'inc-900 plan lint',
            'inc-900 plan review',
            'inc-900 revise plan',
            'inc-900 revise plan lint',
            'inc-900 plan review 2',
            'inc-900 implement'
          ])
          expect(revise).toContain(
            'THE PLAN REVIEW SENT YOUR PLAN BACK. Rewrite /ws/workareas/shared/args-fixture/plans/inc-900.md so each of these is true'
          )
          expect(revise).toContain(
            '1. [structural] 9. Homes: The new anchor argument names no mechanism it goes through. Rule: card.js:12 "anchors come from the page, never from an argument" Must become true: The anchor reaches decorateCard through the page anchors pass.'
          )
        })

        test('tells the second pass which findings it sent back', async () => {
          const run = await runPlannedWith(
            { 'inc-900 plan review': SENT_BACK },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )

          expect(flat(promptOf(run, 'inc-900 plan review 2'))).toContain(
            'THE FINDINGS THE REVIEW RAISED, and what each said must become true: 1. [structural] 9. Homes: The new anchor argument names no mechanism it goes through.'
          )
        })

        test('makes the second pass re-check those findings and review nothing else', async () => {
          const run = await runPlannedWith(
            { 'inc-900 plan review': SENT_BACK },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED,
            implementAnswer(['frontend:src/a.js'])
          )
          const recheck = flat(promptOf(run, 'inc-900 plan review 2'))
          const review = flat(promptOf(run, 'inc-900 plan review'))

          expect({
            isRecheck: recheck.includes(
              'You are the PLAN RE-CHECKER for increment inc-900'
            ),
            saysDoNotReview: recheck.includes(
              'DO NOT REVIEW THE REST OF THE PLAN'
            ),
            keepsTheKinds: recheck.includes(
              'each keeping the KIND IT WAS GIVEN there'
            ),
            tiesApprovedToFindings: recheck.includes(
              'approved: true when findings[] is empty, false when it is not. Nothing else decides it.'
            ),
            dropsTheFullChecklist: !recheck.includes(
              'CHECK THE PLAN against them'
            ),
            andTheFullChecklistWasInPassOne: review.includes(
              'CHECK THE PLAN against them'
            ),
            shorterThanTheReview: recheck.length < review.length
          }).toEqual({
            isRecheck: true,
            saysDoNotReview: true,
            keepsTheKinds: true,
            tiesApprovedToFindings: true,
            dropsTheFullChecklist: true,
            andTheFullChecklistWasInPassOne: true,
            shorterThanTheReview: true
          })
        })

        test('tells the plan reviewer that only a structural finding stops the increment', async () => {
          const prompt = flat(
            promptOf(await runThroughFixToLadder(), 'inc-900 plan review')
          )

          expect(prompt).toContain(
            'structural: the plan is built wrong. A piece in the wrong layer or with the wrong owner; a second mechanism beside one that exists;'
          )
          expect(prompt).toContain(
            'detail: a line-level gap the implementor can close without changing any decision, home or owner.'
          )
          expect(prompt).toContain(
            'A structural finding still open on the revised plan stops the increment. A detail finding still open then is not dropped'
          )
        })

        test('tells the planner and the plan reviewer the tidy-up is bounded to the row’s footprint', async () => {
          const run = await runThroughFixToLadder()
          const bounded =
            "It never widens the row's footprint for clean-up alone: no new file, no new call site, no signature change across callers, and no file edited only to clean it."

          expect(flat(promptOf(run, 'inc-900 plan'))).toContain(bounded)
          expect(flat(promptOf(run, 'inc-900 plan review'))).toContain(bounded)
        })

        test('stops with plan-refused, before any code, when a structural finding is still open after the revised plan', async () => {
          const run = await runPlannedWith(
            {
              'inc-900 plan review': SENT_BACK,
              'inc-900 plan review 2': {
                approved: false,
                findings: [FINDING_ON_TEST_SUPPORT, FINDING_ON_HOMES],
                summary: 'two findings'
              }
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED
          )

          expect(run.result.stopped).toEqual({
            reason: 'plan-refused',
            detail:
              'inc-900: the revised plan still leaves structural plan-review findings open: 9. Homes: The new anchor argument names no mechanism it goes through.'
          })
          expect(stageLabels(run)).not.toContain('inc-900 plan review record')
          expect(stageLabels(run)).not.toContain('inc-900 implement')
        })

        test('treats a finding with no kind as structural', async () => {
          const { section, what, rule, mustBecomeTrue } = FINDING_ON_HOMES
          const run = await runPlannedWith(
            {
              'inc-900 plan review': SENT_BACK,
              'inc-900 plan review 2': {
                approved: false,
                findings: [{ section, what, rule, mustBecomeTrue }],
                summary: 'one finding'
              }
            },
            BASELINE_ANSWER,
            PLANNED,
            PLANNED
          )

          expect(run.result.stopped.reason).toBe('plan-refused')
          expect(stageLabels(run)).not.toContain('inc-900 implement')
        })

        test('builds the revised plan when only detail findings are still open, recording them in the plan first', async () => {
          const run = await runWithDetailLeftOpen()
          const record = flat(promptOf(run, 'inc-900 plan review record'))

          expect(
            stageLabels(run).filter((label) =>
              /^inc-900 (plan review 2|plan review record|implement)$/.test(
                label
              )
            )
          ).toEqual([
            'inc-900 plan review 2',
            'inc-900 plan review record',
            'inc-900 implement'
          ])
          expect(modelOf(run, 'inc-900 plan review record')).toBe(
            modelOf(run, 'inc-900 plan lint')
          )
          expect(record).toContain(
            `## Plan review: must address The plan review left these findings open on the revised plan. Each is required work for the implementor, and the consistency reviewer reports any the change does not address. ${DETAIL_LINE}`
          )
        })

        test('gives the implementor each detail finding still open as required work', async () => {
          const prompt = flat(
            promptOf(await runWithDetailLeftOpen(), 'inc-900 implement')
          )

          expect(prompt).toContain(
            'PLAN REVIEW: MUST ADDRESS. The plan review left these findings open on the revised plan'
          )
          expect(prompt).toContain(
            "Each is required work in this increment, as binding as the plan's decisions."
          )
          expect(prompt).toContain(DETAIL_LINE)
        })

        test('has the consistency reviewer report, in a code-quality category, each detail finding the change leaves open', async () => {
          const prompt = flat(
            promptOf(await runWithDetailLeftOpen(), 'inc-900 consistency')
          )

          expect(prompt).toContain(
            `THE PLAN REVIEW LEFT THESE FINDINGS OPEN on the revised plan, and the implementor was given each as required work: ${DETAIL_LINE}`
          )
          expect(prompt).toContain(
            'Each one the change does not address is a finding: give it the code-quality category that fits it, `structure` when none fits better'
          )
        })

        test('still builds, with each finding in the prompts, when the recorder does not write the section', async () => {
          const run = await runWithDetailLeftOpen({
            'inc-900 plan review record': null
          })

          expect(flat(promptOf(run, 'inc-900 implement'))).toContain(
            DETAIL_LINE
          )
          expect(flat(promptOf(run, 'inc-900 consistency'))).toContain(
            DETAIL_LINE
          )
        })

        test('gives the implementor no must-address list when the plan review approves', async () => {
          const prompt = promptOf(
            await runThroughFixToLadder(),
            'inc-900 implement'
          )

          expect(prompt).not.toContain('PLAN REVIEW: MUST ADDRESS')
        })

        test('stops with plan-refused when the plan reviewer returns no result', async () => {
          const run = await runPlannedWith(
            { 'inc-900 plan review': null },
            BASELINE_ANSWER,
            PLANNED
          )

          expect(run.result.stopped).toEqual({
            reason: 'plan-refused',
            detail:
              'inc-900: the plan reviewer returned no result, and an unreviewed plan is never built'
          })
        })

        test('tells the implementor to follow the plan’s decisions and to own names and code shape', async () => {
          const prompt = flat(
            promptOf(await runThroughFixToLadder(), 'inc-900 implement')
          )

          expect(prompt).not.toContain('Follow it verbatim')
          expect(prompt).not.toContain("Implement EXACTLY the plan's scope")
          expect(prompt).toContain(
            'Follow its decisions, homes and rule owners'
          )
          expect(prompt).toContain(
            'Rename anything whose name does not say what the code returns and what it changes.'
          )
          expect(prompt).toContain(
            'copy its structure, never its comments or names.'
          )
          expect(prompt).toContain(
            "Never write a local copy of a shared helper's body: give the helper an option instead."
          )
        })

        test('hands the implementor the standards the plan lists', async () => {
          const run = await runFrom(
            BASELINE_ANSWER,
            {
              ...PLANNED,
              standards: [
                '~/ws/.claude/rules/node.md',
                '~/ws/repos/trade-imports-animals-frontend/src/server/app/docs/architecture.md'
              ]
            },
            implementAnswer(['frontend:src/a.js'])
          )

          expect(promptOf(run, 'inc-900 implement')).toContain(
            'THE STANDARDS THE PLAN LISTS. Read each one in full before you write: `~/ws/.claude/rules/node.md`, `~/ws/repos/trade-imports-animals-frontend/src/server/app/docs/architecture.md`.'
          )
        })

        test('tells the consistency reviewer the plan is not a defence, and hands it the plan’s departures and docs', async () => {
          const run = await runFrom(
            BASELINE_ANSWER,
            {
              ...PLANNED,
              departures: [
                'code-style.md §10: one module per folder is kept for the twin layout.'
              ],
              docsMadeUntrue: ['add-a-page.md:113 — add the hub exit opt-in.']
            },
            implementAnswer(['frontend:src/a.js'])
          )
          const prompt = promptOf(run, 'inc-900 consistency')

          expect(prompt).not.toContain(
            'A better solution than the plan imagined is not a finding.'
          )
          expect(flat(prompt)).toContain(
            'A plan decision is a finding when the code it produced cannot be explained from the code alone, or when it departs from a written repo rule.'
          )
          expect(prompt).toContain(
            '   - code-style.md §10: one module per folder is kept for the twin layout.'
          )
          expect(prompt).toContain(
            '   - add-a-page.md:113 — add the hub exit opt-in.'
          )
        })
      })

      test('stops at a baseline whose gate is red', async () => {
        const run = await runFrom({
          ...BASELINE_ANSWER,
          green: false,
          summary: 'lint red'
        })

        expect(run.result.increments[0]).toMatchObject({
          outcome: 'baseline-red',
          detail: 'lint red'
        })
      })

      test("hands the fixer's notes to the ladder", async () => {
        const prompt = ladderPrompt(await runThroughFixToLadder())

        expect(prompt).toContain(
          'notes: FIT went green once the port-holding test server exited.'
        )
      })

      test("hands the implementor's notes to the ladder", async () => {
        const prompt = ladderPrompt(await runThroughFixToLadder())

        expect(prompt).toContain('notes: E2E left to the ladder.')
      })

      test('tells the ladder no fix stage ran when the judge ruled nothing', async () => {
        const run = await runFrom(
          BASELINE_ANSWER,
          PLANNED,
          implementAnswer(['frontend:src/a.js'])
        )

        expect(ladderPrompt(run)).toContain(
          'FIXER — no fix stage ran: the judge ruled nothing fix-now'
        )
      })

      describe('when a stage finds the workspace stack held', () => {
        const OTHER_RUN = {
          holder: 'ibl-20260930T170000Z',
          detail:
            'The workspace stack is leased to "ibl-20260930T170000Z" (dev mode, since 2026-09-30T17:00:00.000Z). Leave it alone: it is theirs to release.'
        }
        const UNLEASED = {
          holder: null,
          detail:
            'The workspace stack is up and nobody holds a lease on it, so somebody started it by hand (tim docker dev, say), outside any build. Leave it alone: ask whoever started it to take it down.'
        }
        const heldLadder = (stackHeld) => ({
          green: false,
          ran: [],
          summary: 'the stack is held',
          stackHeld
        })
        const KEPT = { ok: true, summary: 'wip commit pushed' }
        const leaseHeldBy = (holder) => ({
          ok: true,
          holder,
          summary: `lease held by ${holder}`
        })
        const LEASE_ELSEWHERE = leaseHeldBy('ibl-20260930T170000Z')
        const LEASE_GONE = leaseHeldBy(null)
        const LEASE_STILL_OURS = leaseHeldBy(RUN_ID)

        const runToLadderWith = (...answers) =>
          runFrom(
            BASELINE_ANSWER,
            PLANNED,
            implementAnswer(['frontend:src/a.js']),
            NO_FINDINGS,
            NO_FINDINGS,
            NO_FINDINGS,
            ...answers
          )

        test('stops with stack-held, preserving the attempt, when another run holds the stack', async () => {
          const run = await runToLadderWith(
            heldLadder(OTHER_RUN),
            LEASE_ELSEWHERE,
            KEPT
          )

          expect({
            stopped: run.result.stopped,
            last: labels(run).at(-1)
          }).toEqual({
            stopped: {
              reason: 'stack-held',
              detail: `inc-900 ladder: the workspace stack is held by "ibl-20260930T170000Z". ${OTHER_RUN.detail}`
            },
            last: 'inc-900 preserve'
          })
        })

        test('still gives back the run’s own lease after a stage found the stack held', async () => {
          const run = await runToLadderWith(
            heldLadder(OTHER_RUN),
            LEASE_ELSEWHERE,
            KEPT
          )

          expect(run.agents.at(-1).options.label).toBe(RELEASE_LABEL)
        })

        test('names the holder in the increment’s result', async () => {
          const run = await runToLadderWith(
            heldLadder(OTHER_RUN),
            LEASE_ELSEWHERE,
            KEPT
          )

          expect(run.result.increments[0]).toMatchObject({
            id: 'inc-900',
            outcome: 'stack-held',
            holder: 'ibl-20260930T170000Z',
            preserved: 'wip commit pushed'
          })
        })

        const REACQUIRE_REFUSED = {
          acquired: false,
          refused: true,
          holder: null,
          summary: UNLEASED.detail
        }
        const runToLadderLeasing = (lease, ...answers) =>
          runLoop(scriptPath, {
            args: BASE_ARGS,
            lease,
            answers: [
              WORKSPACE_ANSWER,
              PREFLIGHT_ANSWER,
              START_ANSWER,
              BASELINE_ANSWER,
              PLANNED,
              implementAnswer(['frontend:src/a.js']),
              NO_FINDINGS,
              NO_FINDINGS,
              NO_FINDINGS,
              ...answers
            ]
          })
        const allLabels = (run) =>
          run.agents.map((entry) => entry.options.label)

        test('stops with stack-held for a stack up with no lease, which the run cannot take again', async () => {
          const run = await runToLadderLeasing(
            { reacquire: REACQUIRE_REFUSED },
            heldLadder(UNLEASED),
            LEASE_GONE,
            KEPT
          )

          expect(run.result.stopped).toEqual({
            reason: 'stack-held',
            detail: `inc-900 ladder: the workspace stack is held by nobody: no lease names it, so somebody released this run's lease or started the stack by hand. ${UNLEASED.detail}`
          })
        })

        test('takes the run’s lease again and runs the stage once more when the lease has gone and nobody else holds it', async () => {
          const run = await runToLadderWith(
            heldLadder({ holder: null, detail: 'Nobody holds a lease.' }),
            LEASE_GONE
          )

          const firstLadder = allLabels(run).indexOf('inc-900 ladder')
          expect(allLabels(run).slice(firstLadder, firstLadder + 4)).toEqual([
            'inc-900 ladder',
            'inc-900 ladder lease check',
            ACQUIRE_LABEL,
            'inc-900 ladder'
          ])
        })

        test('does not stop with stack-held once the stage has run again under the lease it took back', async () => {
          const run = await runToLadderWith(
            heldLadder({ holder: null, detail: 'Nobody holds a lease.' }),
            LEASE_GONE,
            { green: false, ran: [], summary: 'e2e red' }
          )

          expect(run.result.stopped?.reason).not.toBe('stack-held')
        })

        test('never takes the lease from somebody else who holds it', async () => {
          const run = await runToLadderWith(
            heldLadder(OTHER_RUN),
            LEASE_ELSEWHERE,
            KEPT
          )

          expect(
            allLabels(run).filter((label) => label === ACQUIRE_LABEL)
          ).toEqual([ACQUIRE_LABEL])
        })

        test('stops at the baseline with stack-held and nothing to preserve', async () => {
          const run = await runFrom(
            {
              ok: true,
              green: false,
              rungs: [],
              summary: 'the stack is held',
              stackHeld: OTHER_RUN
            },
            LEASE_ELSEWHERE
          )

          expect({
            increments: run.result.increments,
            last: labels(run).at(-1)
          }).toEqual({
            increments: [
              {
                id: 'inc-900',
                ticket: 'EUDPA-900',
                outcome: 'stack-held',
                holder: 'ibl-20260930T170000Z',
                detail: `inc-900 baseline: the workspace stack is held by "ibl-20260930T170000Z". ${OTHER_RUN.detail}`
              }
            ],
            last: 'inc-900 baseline lease check'
          })
        })

        test('treats a red baseline as baseline-red when it reports the stack held but the lease is still the run’s', async () => {
          const run = await runFrom(
            {
              ok: true,
              green: false,
              rungs: [],
              summary: 'Baseline is RED: trade-imports-ins-tests e2e failed',
              stackHeld: { holder: null, detail: 'not held' }
            },
            LEASE_STILL_OURS
          )

          expect(run.result.stopped).toEqual({
            reason: 'baseline-red',
            detail:
              'inc-900: Baseline is RED: trade-imports-ins-tests e2e failed'
          })
        })

        test('stops after review when the consistency reviewer finds the stack held', async () => {
          const run = await runFrom(
            BASELINE_ANSWER,
            PLANNED,
            implementAnswer(['frontend:src/a.js']),
            NO_FINDINGS,
            NO_FINDINGS,
            { findings: [], stackHeld: OTHER_RUN },
            LEASE_ELSEWHERE,
            KEPT
          )

          expect(run.result.stopped.detail).toMatch(
            /^inc-900 consistency: the workspace stack is held by "ibl-20260930T170000Z"\./
          )
        })
      })

      describe('when the workspace stack goes down under the run', () => {
        const DOWN = {
          detail:
            'E2E global setup: connect ECONNREFUSED ::1:8089. tim docker lease status: the lease is this run’s, and the stack is down.'
        }
        const downBaseline = {
          ok: true,
          green: false,
          rungs: [],
          summary: 'the stack went down',
          stackDown: DOWN
        }
        const allLabels = (run) =>
          run.agents.map((entry) => entry.options.label)
        const timesRan = (run, label) =>
          allLabels(run).filter((name) => name === label).length

        test('takes the run’s lease again, then runs the stage once more', async () => {
          const run = await runFrom(downBaseline, BASELINE_ANSWER)

          const firstBaseline = allLabels(run).indexOf('inc-900 baseline')
          expect(
            allLabels(run).slice(firstBaseline, firstBaseline + 3)
          ).toEqual(['inc-900 baseline', ACQUIRE_LABEL, 'inc-900 baseline'])
        })

        test('carries on with the increment once the stage has run again', async () => {
          const run = await runFrom(downBaseline, BASELINE_ANSWER, PLANNED)

          expect(allLabels(run)).toContain('inc-900 plan')
        })

        test('runs a stage only once more, however often it finds the stack down', async () => {
          const run = await runFrom(downBaseline, downBaseline)

          expect({
            baselines: timesRan(run, 'inc-900 baseline'),
            stopped: run.result.stopped.reason
          }).toEqual({ baselines: 2, stopped: 'baseline-red' })
        })

        test('runs the ladder once more after the stack went down under it', async () => {
          const run = await runFrom(
            BASELINE_ANSWER,
            PLANNED,
            implementAnswer(['frontend:src/a.js']),
            NO_FINDINGS,
            NO_FINDINGS,
            NO_FINDINGS,
            {
              green: false,
              ran: [],
              summary: 'the stack went down',
              stackDown: DOWN
            }
          )

          expect(timesRan(run, 'inc-900 ladder')).toBe(2)
        })

        test('tells every stack stage to report a stack gone from under the run, never to start it', async () => {
          const run = await runFrom(BASELINE_ANSWER, PLANNED)

          expect(
            promptOf(run, 'inc-900 implement').replace(/\s+/g, ' ')
          ).toContain(
            'the stack went down under the run (Docker Desktop quit, say): run nothing more that needs it, and return `stackDown` with `detail` saying what could not reach it. Never start it yourself'
          )
        })
      })

      describe('the run’s lease on the workspace stack', () => {
        const runWithLease = (lease, ...answers) =>
          runLoop(scriptPath, {
            args: BASE_ARGS,
            lease,
            answers: [WORKSPACE_ANSWER, PREFLIGHT_ANSWER, ...answers]
          })

        test('takes the lease once, as the run, after preflight and before the first increment starts', async () => {
          const run = await runFrom(null)

          expect(
            run.agents.map((entry) => entry.options.label).slice(0, 5)
          ).toEqual([
            'workspace',
            'preflight',
            ACQUIRE_LABEL,
            TICKET_CLAIM_LABEL,
            'inc-900 start'
          ])
        })

        test('tells the lease taker to start the stack from local source under the run’s holder, for the backlog’s own domains', async () => {
          const run = await runFrom(null)

          expect(promptOf(run, ACQUIRE_LABEL)).toContain(
            `\`tim docker lease acquire --holder "${RUN_ID}" --mode dev --workspace ~/ws --for-workarea shared/args-fixture --e2e local --next-row --json --logs ~/ws/workareas/shared/args-fixture/logs/${RUN_ID}-lease --result ~/ws/workareas/shared/args-fixture/logs/${RUN_ID}-lease/lease-acquire-result.json --detach\``
          )
        })

        test('tells the lease taker to wait for a cold start in slices that each fit inside one Bash call', async () => {
          const prompt = promptOf(await runFrom(null), ACQUIRE_LABEL)

          expect(prompt).toContain(
            `\`tim build gate-wait ~/ws/workareas/shared/args-fixture/logs/${RUN_ID}-lease/lease-acquire-result.json --workspace ~/ws --json\``
          )
          expect(prompt).toContain(
            '`STILL_RUNNING` instead, make the same call again, up to 8 times'
          )
        })

        test('tells the lease taker the run’s own --e2e mode, so a targeted run starts fewer services', async () => {
          const run = await runFromWithArgs({ e2e: 'targeted' }, null)

          expect(promptOf(run, ACQUIRE_LABEL)).toContain('--e2e targeted')
        })

        test('lets only the lease taker and the releaser run a lease command', async () => {
          const forbidsLeaseCommands = (prompt) =>
            prompt.includes('no `tim docker lease acquire` or `release`')
          const run = await runFrom(null)

          expect({
            acquire: forbidsLeaseCommands(promptOf(run, ACQUIRE_LABEL)),
            release: forbidsLeaseCommands(promptOf(run, RELEASE_LABEL)),
            otherGuardedStages: run.agents
              .filter(
                ({ options, prompt }) =>
                  !isRunLease(options.label) && prompt.includes('GUARD RAILS')
              )
              .every(({ prompt }) => forbidsLeaseCommands(prompt))
          }).toEqual({
            acquire: false,
            release: false,
            otherGuardedStages: true
          })
        })

        test('tells the lease taker its lease command is the one stack command it runs', async () => {
          const run = await runFrom(null)

          expect(promptOf(run, ACQUIRE_LABEL)).toContain(
            `your task below is to take its lease for this run, as\n  \`${RUN_ID}\`, with \`tim docker lease acquire\`. Run that command exactly as given`
          )
        })

        test('tells every agent of the run to run its commands with Bash, never to report one it has not run', async () => {
          const run = await runFrom(null)

          expect(
            run.agents
              .filter(
                ({ prompt }) =>
                  !prompt.includes('The Bash tool is loaded in every stage')
              )
              .map(({ options }) => options.label)
          ).toEqual([])
        })

        test('gives the lease back once, as the run, after the run stops', async () => {
          const run = await runFrom(null)

          expect({
            last: run.agents.at(-1).options.label,
            prompt: promptOf(run, RELEASE_LABEL)
          }).toEqual({
            last: RELEASE_LABEL,
            prompt: expect.stringContaining(
              `\`tim docker lease release --holder "${RUN_ID}" --workspace ~/ws --json --logs ~/ws/workareas/shared/args-fixture/logs/${RUN_ID}-lease\``
            )
          })
        })

        test('stops at stack-held before any increment when somebody else holds the stack, and gives nothing back', async () => {
          const run = await runWithLease({
            acquire: {
              acquired: false,
              refused: true,
              holder: 'ibl-20260930T170000Z',
              summary:
                'The workspace stack is leased to "ibl-20260930T170000Z". Leave it alone: it is theirs to release.'
            }
          })

          expect({
            result: run.result,
            labels: run.agents.map((entry) => entry.options.label)
          }).toEqual({
            result: {
              increments: [],
              reviewChecks: [],
              signedOffChecks: [],
              specChecks: [],
              refutedFindings: [],
              notOurs: [],
              ticketClaim: null,
              stopped: {
                reason: 'stack-held',
                detail:
                  'the workspace stack is held by "ibl-20260930T170000Z", so the run built nothing. The workspace stack is leased to "ibl-20260930T170000Z". Leave it alone: it is theirs to release.'
              }
            },
            labels: ['workspace', 'preflight', ACQUIRE_LABEL]
          })
        })

        test('stops at stack-failed before any increment when the stack will not start, and gives back whatever is left', async () => {
          const run = await runWithLease({
            acquire: {
              acquired: false,
              refused: false,
              holder: null,
              summary:
                'The workspace stack did not come up (tim docker dev exited 1).'
            }
          })

          expect({
            stopped: run.result.stopped,
            labels: run.agents.map((entry) => entry.options.label)
          }).toEqual({
            stopped: {
              reason: 'stack-failed',
              detail:
                'the run could not take the workspace stack, so it built nothing. The workspace stack did not come up (tim docker dev exited 1).'
            },
            labels: ['workspace', 'preflight', ACQUIRE_LABEL, RELEASE_LABEL]
          })
        })

        test('gives the lease back when the loop throws part-way through an increment', async () => {
          const run = await runWithLease(
            undefined,
            START_ANSWER,
            BASELINE_ANSWER,
            { ok: true, summary: 'a plan with no repos' }
          )

          expect({
            status: run.status,
            last: run.agents.at(-1).options.label
          }).toEqual({ status: 'threw', last: RELEASE_LABEL })
        })

        test('says how to give the lease back by hand when the release fails', async () => {
          const run = await runWithLease(
            {
              release: {
                ok: false,
                summary: 'The workspace stack did not come down.'
              }
            },
            START_ANSWER
          )

          expect(run.result.stopped.detail).toContain(
            `The run's workspace stack lease could not be given back — The workspace stack did not come down. Give it back with \`tim docker lease release --holder "${RUN_ID}"\``
          )
        })

        const runWithE2e = (e2e, preflightFields) =>
          runLoop(scriptPath, {
            args: { ...BASE_ARGS, e2e },
            answers: [WORKSPACE_ANSWER, preflightAnswer(preflightFields)]
          })

        test('takes the lease when e2e is local and a row owes an e2e phase', async () => {
          const run = await runWithE2e('local', { e2ePhasesOwed: true })

          expect(run.agents.map((entry) => entry.options.label)).toContain(
            ACQUIRE_LABEL
          )
        })

        test('takes no lease when the pull requests prove e2e', async () => {
          const run = await runWithE2e('ci', { e2ePhasesOwed: true })

          expect({
            labels: run.agents.map((entry) => entry.options.label),
            logged: run.logs
          }).toEqual({
            labels: expect.not.arrayContaining([ACQUIRE_LABEL]),
            logged: expect.arrayContaining([
              'increment-build-loop: no stack lease — e2e is proved by the pull requests'
            ])
          })
        })

        test('takes no lease when no increment of the run owes an e2e phase', async () => {
          const run = await runWithE2e('local', { e2ePhasesOwed: false })

          expect({
            labels: run.agents.map((entry) => entry.options.label),
            logged: run.logs
          }).toEqual({
            labels: expect.not.arrayContaining([ACQUIRE_LABEL]),
            logged: expect.arrayContaining([
              'increment-build-loop: no stack lease — no increment of this run owes an e2e phase'
            ])
          })
        })

        test('takes the lease when the preflight could not say whether a row owes an e2e phase', async () => {
          const run = await runWithE2e('local', {})

          expect(run.agents.map((entry) => entry.options.label)).toContain(
            ACQUIRE_LABEL
          )
        })
      })

      const GREEN_LADDER = {
        green: true,
        ran: ['frontend unit'],
        summary: 'green'
      }
      const ON_BRANCH = {
        ok: true,
        summary: `every repo on ${WORK_BRANCH}`
      }
      const PRESERVED = {
        ok: true,
        summary: `wip commit pushed to ${WORK_BRANCH}`
      }

      const runToLand = (guardAnswer, landAnswer) =>
        runFrom(
          BASELINE_ANSWER,
          PLANNED,
          implementAnswer(['frontend:src/a.js']),
          NO_FINDINGS,
          NO_FINDINGS,
          NO_FINDINGS,
          GREEN_LADDER,
          guardAnswer,
          landAnswer,
          PRESERVED
        )

      const runToFailedLand = () =>
        runToLand(ON_BRANCH, {
          landed: false,
          summary: 'backend is on main'
        })

      const labels = (run) => stageLabels(run)

      test('tells the branch guard which branch every repo must be on', async () => {
        const run = await runToFailedLand()
        const guardPrompt = run.agents.find(
          (entry) => entry.options.label === 'inc-900 branch-guard:land'
        ).prompt

        expect(guardPrompt).toContain(
          `Every repo this increment works\nin must be on \`${WORK_BRANCH}\``
        )
      })

      test('preserves the attempt when land fails', async () => {
        const run = await runToFailedLand()

        expect(labels(run).slice(-2)).toEqual([
          'inc-900 land',
          'inc-900 preserve'
        ])
      })

      test('records a failed land with what the preserve stage kept', async () => {
        const run = await runToFailedLand()

        expect(run.result.increments[0]).toMatchObject({
          outcome: 'land-failed',
          detail: 'backend is on main',
          preserved: `wip commit pushed to ${WORK_BRANCH}`
        })
      })

      test('records the attempt as the wip commit a later run resumes from', async () => {
        const run = await runToFailedLand()
        const prompt = run.agents.find(
          (entry) => entry.options.label === 'inc-900 preserve'
        ).prompt

        expect(prompt).toContain(
          `--attempt '{"stage":"ladder","reason":"land-failed","at":"<the time now>","planReviewed":true,"work":{"kind":"wip","branch":"${WORK_BRANCH}","sha":"<the wip SHA, or several in the order of the configured repos, space separated>"}}'`
        )
      })

      test('copies the steps done and the next step word for word into the wip commit and the row note', async () => {
        const run = await runToFailedLand()
        const prompt = run.agents
          .find((entry) => entry.options.label === 'inc-900 preserve')
          .prompt.replace(/\s+/g, ' ')

        expect(prompt).toContain(
          'body naming exactly what went red, then <steps done and next step> as step 7 says'
        )
        expect(prompt).toContain(
          "--note 'ATTEMPT FAILED: <what went red>; <steps done and next step>; branch <branch>; wip <sha>'"
        )
        expect(prompt).toContain(
          "<steps done and next step> is the EVIDENCE's own sentence naming the steps done and the next step, copied word for word"
        )
      })

      test('preserves the attempt instead of landing when a repo is off the branch', async () => {
        const run = await runToLand(
          { ok: false, summary: 'backend is on another commit' },
          PRESERVED
        )

        expect(run.result.increments[0]).toMatchObject({
          outcome: 'off-branch',
          preserved: `wip commit pushed to ${WORK_BRANCH}`
        })
        expect(labels(run)).not.toContain('inc-900 land')
      })

      describe('reading repo state from tim', () => {
        const repoState = (...repos) =>
          `${JSON.stringify({ ok: true, result: { repos } })}\n`
        const onBranch = (key) => ({
          key,
          branch: WORK_BRANCH,
          onBranch: true,
          dirty: true
        })

        test('has the branch guard read every repo’s state from tim workspace repo-state, not git status', async () => {
          const run = await runToFailedLand()
          const guardPrompt = run.agents.find(
            (entry) => entry.options.label === 'inc-900 branch-guard:land'
          ).prompt

          expect({
            command: guardPrompt.includes(
              `tim workspace repo-state --repos frontend:repos/trade-imports-animals-frontend,backend:repos/trade-imports-animals-backend,tests:repos/trade-imports-ins-tests --branch ${WORK_BRANCH} --workspace ~/ws --json > ~/ws/workareas/shared/args-fixture/logs/inc-900-branch-guard-land-repo-state.json`
            ),
            gitStatus: guardPrompt.includes('status --short'),
            revParse: guardPrompt.includes('rev-parse --abbrev-ref HEAD')
          }).toEqual({ command: true, gitStatus: false, revParse: false })
        })

        test('has the land stage decide which repos changed and their branch from tim workspace repo-state', async () => {
          const run = await runToFailedLand()
          const landPrompt = run.agents.find(
            (entry) => entry.options.label === 'inc-900 land'
          ).prompt

          expect({
            command: landPrompt.includes(
              `--branch ${WORK_BRANCH} --workspace ~/ws --json > ~/ws/workareas/shared/args-fixture/logs/inc-900-land-repo-state.json`
            ),
            actsOnDirty: landPrompt.includes(
              'Act on each repo whose `dirty` is true.'
            ),
            gitStatus: landPrompt.includes('<repoPath> status --short')
          }).toEqual({ command: true, actsOnDirty: true, gitStatus: false })
        })

        test('stops off-branch when tim shows a repo off the branch, whatever the guard concluded', async () => {
          const run = await runToLand(
            {
              ok: true,
              summary: 'every repo on the branch',
              repoState: repoState(onBranch('frontend'), onBranch('backend'), {
                key: 'tests',
                branch: 'main',
                onBranch: false,
                dirty: false
              })
            },
            PRESERVED
          )

          expect({
            outcome: run.result.increments[0].outcome,
            detail: run.result.increments[0].detail,
            landRan: labels(run).includes('inc-900 land')
          }).toEqual({
            outcome: 'off-branch',
            detail:
              'tests is on main, by tim workspace repo-state. every repo on the branch',
            landRan: false
          })
        })

        test('lands when tim shows every repo on the branch, though the guard misread it', async () => {
          const run = await runToLand(
            {
              ok: false,
              summary: 'backend looks off the branch',
              repoState: repoState(
                onBranch('frontend'),
                onBranch('backend'),
                onBranch('tests'),
                { key: 'perf', branch: 'main', onBranch: false, dirty: false }
              )
            },
            { landed: false, summary: 'stopped after the guard' }
          )

          expect(labels(run)).toContain('inc-900 land')
        })
      })

      describe('deriving its own next increment', () => {
        const LANDED = [
          BASELINE_ANSWER,
          PLANNED,
          implementAnswer(['frontend:src/a.js']),
          NO_FINDINGS,
          NO_FINDINGS,
          NO_FINDINGS,
          GREEN_LADDER,
          ON_BRANCH,
          { landed: true, commit: 'abc1234', summary: 'committed' },
          {
            ok: true,
            prs: [
              {
                repo: 'frontend',
                url: 'https://github.com/DEFRA/x/pull/9',
                number: 9
              }
            ],
            summary: 'one PR'
          },
          { green: true, summary: 'every check green' },
          {
            green: true,
            merged: [{ repo: 'frontend', sha: 'def5678' }],
            summary: 'merged'
          },
          { ok: true, summary: 'ticket moved to Done' },
          { ok: true, summary: 'no gate' }
        ]

        const derived = (id, fields = {}) =>
          startAnswer(startedResult({ id, ...fields }))

        const runDraining = (stopAfter, ...answers) =>
          runLoop(scriptPath, {
            args: { ...BASE_ARGS, increments: null, stopAfter },
            answers: [WORKSPACE_ANSWER, PREFLIGHT_ANSWER, ...answers]
          })

        test('asks tim build start for the next increment and builds the id it names', async () => {
          const run = await runDraining(1, derived('inc-901'), null)

          expect(labels(run)).toEqual([
            'workspace',
            'preflight',
            'start next',
            'inc-901 baseline'
          ])
        })

        test('passes no id when draining, so tim derives the next one', async () => {
          const run = await runDraining(1, derived('inc-901'), null)
          const prompt = run.agents.find(
            (entry) => entry.options.label === 'start next'
          ).prompt

          expect(prompt).toContain(
            '`tim build start shared/args-fixture --base main --jira-project EUDPA'
          )
        })

        test('stops with no-buildable when tim build start finds nothing buildable', async () => {
          const run = await runDraining(1, derived(null, NOTHING_STARTED))

          expect(run.result).toEqual({
            increments: [],
            reviewChecks: [],
            signedOffChecks: [],
            specChecks: [],
            refutedFindings: [],
            notOurs: [],
            ticketClaim: CLAIMED_RESULT,
            stopped: {
              reason: 'no-buildable',
              detail: 'tim build start found nothing buildable in the backlog'
            }
          })
        })

        test('stops with derive-failed rather than calling a broken backlog a finished one', async () => {
          const run = await runDraining(
            1,
            startAnswer({
              ...startedResult({ id: null, ...NOTHING_STARTED }),
              failedStep: 'derive',
              reason:
                "Can't find /ws/workareas/shared/args-fixture/backlog.json."
            })
          )

          expect(run.result.stopped).toEqual({
            reason: 'derive-failed',
            detail: "Can't find /ws/workareas/shared/args-fixture/backlog.json."
          })
        })

        test('stops with count-reached once stopAfter increments have landed', async () => {
          const run = await runDraining(1, derived('inc-901'), ...LANDED)

          expect(run.result.increments).toEqual([
            expect.objectContaining({ id: 'inc-901', outcome: 'landed' })
          ])
          expect(run.result.stopped).toEqual({
            reason: 'count-reached',
            detail: '1 increment(s) landed, which is what stopAfter asked for'
          })
        })

        test('derives again after one lands and builds the next id', async () => {
          const run = await runDraining(
            2,
            derived('inc-901'),
            ...LANDED,
            derived('inc-902'),
            null
          )

          expect(labels(run).slice(-2)).toEqual([
            'start next',
            'inc-902 baseline'
          ])
        })

        test('tells tim build start which increment the last attempt built', async () => {
          const run = await runDraining(
            2,
            derived('inc-901'),
            ...LANDED,
            derived('inc-902'),
            null
          )
          const starts = run.agents.filter(
            (entry) => entry.options.label === 'start next'
          )

          expect(starts[1].prompt).toContain(
            '`tim build start shared/args-fixture --last inc-901 --base main'
          )
        })

        test('stops with not-landed when the same id comes back twice', async () => {
          const run = await runDraining(
            2,
            derived('inc-901'),
            ...LANDED,
            derived('inc-901', { repeat: true, ...NOTHING_STARTED })
          )

          expect(run.result.stopped.reason).toBe('not-landed')
          expect(run.result.stopped.detail).toContain(
            'inc-901 came back a second time'
          )
        })

        test('stops before the increment that would exhaust the agent budget', async () => {
          const run = await runDraining(
            'all',
            ...Array.from({ length: 30 }, (_, index) => index).flatMap(
              (index) => [derived(`inc-9${index}`), ...LANDED]
            )
          )

          expect(run.result.increments.length).toBe(13)
          expect(run.result.stopped.reason).toBe('agent-budget')
          expect(run.result.stopped.detail).toContain('13 increment(s) landed')
        })

        test('budgets a CI fix and a quality gate fix for each attempt beyond three', async () => {
          const run = await runLoop(scriptPath, {
            args: {
              ...BASE_ARGS,
              increments: null,
              stopAfter: 'all',
              ciFixAttempts: 6
            },
            answers: [
              WORKSPACE_ANSWER,
              PREFLIGHT_ANSWER,
              ...Array.from({ length: 30 }, (_, index) => index).flatMap(
                (index) => [derived(`inc-9${index}`), ...LANDED]
              )
            ]
          })

          expect(run.result.increments.length).toBe(9)
          expect(run.result.stopped.detail).toContain(
            'at up to 100 agents per increment on claude'
          )
        })

        describe('checking a theme’s spec once its last row lands', () => {
          const THEME = 'origin-pages'
          const SPEC_CHECK_LABEL = `spec check:${THEME}`
          const IMPLEMENT_ANSWER_INDEX = 2

          const themeStatus = (summary) => ({
            exitCode: 0,
            stdout: JSON.stringify({
              theme: THEME,
              rows: 1,
              todo: 0,
              built: ['inc-901'],
              otherRepos: [],
              ...summary
            })
          })
          const BUILT = themeStatus({ rows: 2, otherRepos: ['frontend'] })
          const ONE_LEFT = themeStatus({
            rows: 2,
            todo: 1,
            otherRepos: ['frontend']
          })
          const REACHED = ['repo reach']

          const checkedPrefix = (prefix, fields = {}) => ({
            prefix,
            present: true,
            lintOk: true,
            lintFindings: 0,
            noneCount: 0,
            partialCount: 2,
            noneScenarios: [],
            lintLog: `~/ws/workareas/shared/args-fixture/logs/spec-check-${THEME}-${prefix}-lint.json`,
            gapsLog: `~/ws/workareas/shared/args-fixture/logs/spec-check-${THEME}-${prefix}-gaps.json`,
            ...fields
          })
          const NO_GERMINAL_SPEC = {
            prefix: 'germinal-products',
            present: false
          }
          const CLEAN = {
            prefixes: [checkedPrefix('live-animals'), NO_GERMINAL_SPEC],
            summary: 'checked'
          }

          const landedWithNotes = (notes) =>
            notes === undefined
              ? LANDED
              : LANDED.with(IMPLEMENT_ANSWER_INDEX, {
                  ...LANDED[IMPLEMENT_ANSWER_INDEX],
                  notes
                })

          // The spec diff runs on every theme check, so a test about something
          // else still needs an answer from it: one that read the range and
          // found the theme touched no scenario.
          const TOUCHED_NOTHING = {
            exitCode: 0,
            stdout: JSON.stringify({
              ok: true,
              touched: [],
              skipped: [],
              resolvedNone: false,
              errors: []
            })
          }

          const runThemed = ({ status, specCheck, notes }) =>
            runLoop(scriptPath, {
              args: { ...BASE_ARGS, increments: null, stopAfter: 1 },
              answers: [
                WORKSPACE_ANSWER,
                PREFLIGHT_ANSWER,
                derived('inc-901'),
                ...landedWithNotes(notes)
              ],
              themes: {
                'inc-901 theme': status,
                [SPEC_CHECK_LABEL]: specCheck,
                [`spec diff:${THEME}`]: TOUCHED_NOTHING
              }
            })

          test('reads the theme of the row that landed', async () => {
            const run = await runThemed({ status: BUILT, specCheck: CLEAN })

            expect(promptOf(run, 'inc-901 theme')).toContain(
              'select(.id=="inc-901") | (.theme // $split)'
            )
          })

          test('runs no engineering review of the theme under the full lifecycle, where each row merges on its own', async () => {
            const run = await runThemed({ status: BUILT, specCheck: CLEAN })

            expect(
              labels(run).filter((label) => label.includes(' theme review'))
            ).toEqual([])
          })

          test('asks jq for a summary of the theme, not its rows, naming the rows this run built', async () => {
            const prompt = promptOf(
              await runThemed({ status: BUILT, specCheck: CLEAN }),
              'inc-901 theme'
            )

            expect(prompt).toContain('["inc-901"] as $built')
            expect(prompt).toContain(
              'todo: ([$rows[] | select(.status == "todo")] | length)'
            )
            expect(prompt).not.toContain('{id, status, repos}')
          })

          test('waits for the theme’s last row before checking its spec', async () => {
            const run = await runThemed({ status: ONE_LEFT, specCheck: CLEAN })

            expect({
              checked: labels(run).includes(SPEC_CHECK_LABEL),
              specChecks: run.result.specChecks,
              stopped: run.result.stopped.reason
            }).toEqual({
              checked: false,
              specChecks: [],
              stopped: 'count-reached'
            })
          })

          test('checks every prefix a theme row the run did not build could reach once its last row lands', async () => {
            const prompt = promptOf(
              await runThemed({ status: BUILT, specCheck: CLEAN }),
              SPEC_CHECK_LABEL
            )

            expect(prompt).toContain(
              'in this order — `live-animals`, `germinal-products` — one Bash call per command'
            )
            expect(prompt).toContain(
              '`tim spec lint --capability <prefix> --workspace ~/ws --json > ~/ws/workareas/shared/args-fixture/logs/spec-check-origin-pages-<prefix>-lint.json 2>&1`'
            )
            expect(prompt).toContain(
              '`tim spec gaps --none --capability <prefix> --workspace ~/ws --json > ~/ws/workareas/shared/args-fixture/logs/spec-check-origin-pages-<prefix>-gaps.json 2>&1`'
            )
          })

          const landedWithRefutedFinding = LANDED.toSpliced(
            3,
            3,
            { findings: [FINDING] },
            NO_FINDINGS,
            NO_FINDINGS,
            {
              verdicts: [
                { n: 1, real: false, reasoning: 'Saved in src/b.js:4.' }
              ]
            }
          )

          const landedWithRejectedFinding = LANDED.toSpliced(
            3,
            3,
            NO_FINDINGS,
            { findings: [FINDING] },
            {
              decisions: [
                {
                  what: 'The origin is not saved.',
                  call: 'reject',
                  reasoning: 'Saved in src/b.js:4.'
                }
              ],
              fixNow: [],
              summary: 'one reject'
            }
          )

          test('lists the findings refuted across a built theme’s rows in a review check', async () => {
            const run = await runLoop(scriptPath, {
              args: { ...BASE_ARGS, increments: null, stopAfter: 1 },
              answers: [
                WORKSPACE_ANSWER,
                PREFLIGHT_ANSWER,
                derived('inc-901'),
                ...landedWithRefutedFinding
              ],
              themes: {
                'inc-901 theme': BUILT,
                [SPEC_CHECK_LABEL]: CLEAN
              }
            })

            expect(run.result.reviewChecks).toEqual([
              {
                id: 'inc-901',
                check:
                  'Theme origin-pages is built. Review dropped 1 finding(s) as refuted across its rows: read each one and confirm none was real.',
                refuted: [
                  {
                    id: 'inc-901',
                    file: 'frontend:src/a.js',
                    category: 'correctness',
                    severity: 'major',
                    what: 'The origin is not saved.',
                    reason: 'Saved in src/b.js:4.',
                    droppedBy: 'verifier'
                  }
                ]
              }
            ])
          })

          test('lists a finding the judge rejected at fast in the same review check', async () => {
            const run = await runLoop(scriptPath, {
              args: {
                ...BASE_ARGS,
                increments: null,
                stopAfter: 1,
                rigour: 'fast'
              },
              answers: [
                WORKSPACE_ANSWER,
                PREFLIGHT_ANSWER,
                derived('inc-901'),
                ...landedWithRejectedFinding
              ],
              themes: {
                'inc-901 theme': BUILT,
                [SPEC_CHECK_LABEL]: CLEAN
              }
            })

            expect(run.result.reviewChecks).toEqual([
              {
                id: 'inc-901',
                check:
                  'Theme origin-pages is built. The judge rejected 1 finding(s) across its rows: read each one and confirm none was real.',
                refuted: [
                  {
                    id: 'inc-901',
                    file: '(whole change)',
                    category: null,
                    what: 'The origin is not saved.',
                    reason: 'Saved in src/b.js:4.',
                    droppedBy: 'judge'
                  }
                ]
              }
            ])
          })

          test('names the review and the judge where a theme’s rows dropped findings each way', async () => {
            const run = await runLoop(scriptPath, {
              args: { ...BASE_ARGS, increments: null, stopAfter: 2 },
              answers: [
                WORKSPACE_ANSWER,
                PREFLIGHT_ANSWER,
                derived('inc-901'),
                ...landedWithRefutedFinding,
                derived('inc-902', { rigour: 'fast' }),
                ...landedWithRejectedFinding
              ],
              themes: {
                'inc-901 theme': ONE_LEFT,
                'inc-902 theme': themeStatus({
                  rows: 2,
                  built: ['inc-901', 'inc-902'],
                  otherRepos: ['frontend']
                }),
                [SPEC_CHECK_LABEL]: CLEAN
              }
            })

            expect(run.result.reviewChecks.map((check) => check.check)).toEqual(
              [
                'Theme origin-pages is built. Review dropped 1 finding(s) as refuted and the judge rejected 1 across its rows: read each one and confirm none was real.'
              ]
            )
            expect(
              run.result.reviewChecks[0].refuted.map(
                (record) => record.droppedBy
              )
            ).toEqual(['verifier', 'judge'])
          })

          test('records a clean check and carries on', async () => {
            const run = await runThemed({ status: BUILT, specCheck: CLEAN })

            expect({
              specChecks: run.result.specChecks,
              stopped: run.result.stopped.reason
            }).toEqual({
              specChecks: [
                {
                  after: 'inc-901',
                  theme: THEME,
                  outcome: 'spec-checked',
                  prefixes: [
                    {
                      prefix: 'live-animals',
                      present: true,
                      lintOk: true,
                      noneCount: 0,
                      partialCount: 2
                    },
                    { prefix: 'germinal-products', present: false }
                  ],
                  sources: {
                    'live-animals': REACHED,
                    'germinal-products': REACHED
                  },
                  problems: []
                }
              ],
              stopped: 'count-reached'
            })
          })

          const SPEC_DIFF_LABEL = `spec diff:${THEME}`
          const COMMITTED = themeStatus({
            rows: 2,
            otherRepos: ['frontend']
          })
          const specDiff = (touched, skipped = [], resolvedNone = false) => ({
            exitCode: 0,
            stdout: JSON.stringify({
              ok: true,
              touched,
              skipped,
              resolvedNone,
              errors: []
            })
          })
          const UNPROVEN = {
            ...CLEAN,
            prefixes: [
              checkedPrefix('live-animals', {
                noneCount: 2,
                noneScenarios: ['SCN-ORIGIN-009-A', 'SCN-OLD-001-A']
              }),
              NO_GERMINAL_SPEC
            ]
          }
          const runWithDiff = ({ status = COMMITTED, specCheck, diff }) =>
            runLoop(scriptPath, {
              args: { ...BASE_ARGS, increments: null, stopAfter: 1 },
              answers: [
                WORKSPACE_ANSWER,
                PREFLIGHT_ANSWER,
                derived('inc-901'),
                ...LANDED
              ],
              themes: {
                'inc-901 theme': status,
                [SPEC_CHECK_LABEL]: specCheck,
                [SPEC_DIFF_LABEL]: diff
              }
            })

          test('stops with spec-check-red, naming the catch-up and cover to run, when a scenario the theme added has no test', async () => {
            const run = await runWithDiff({
              specCheck: UNPROVEN,
              diff: specDiff(['SCN-ORIGIN-009-A', 'SCN-ORIGIN-010-A'])
            })

            expect(run.result.stopped).toEqual({
              reason: 'spec-check-red',
              detail: `theme origin-pages, after inc-901: 1 scenario(s) the theme added or re-proved under live-animals/ that no test proves: SCN-ORIGIN-009-A (~/ws/workareas/shared/args-fixture/logs/spec-check-origin-pages-live-animals-gaps.json). Every row of the theme is built, so nothing re-runs this check: run "catch-up and cover animals" (spec-catchup, then spec-cover), then launch again`
            })
          })

          test("asks tim spec diff for the workspace's own range, the one repo openspec lives in", async () => {
            const run = await runWithDiff({
              specCheck: UNPROVEN,
              diff: specDiff(['SCN-ORIGIN-009-A'])
            })

            expect(promptOf(run, SPEC_DIFF_LABEL)).toContain(
              '`tim spec diff --range origin/main...HEAD --workspace ~/ws --json > ~/ws/workareas/shared/args-fixture/logs/spec-check-origin-pages-all-diff.json 2>&1`'
            )
          })

          test('never asks tim spec diff about a row commit, which belongs to a service repo it cannot read', async () => {
            const run = await runWithDiff({
              specCheck: UNPROVEN,
              diff: specDiff(['SCN-ORIGIN-009-A'])
            })

            expect(promptOf(run, SPEC_DIFF_LABEL)).not.toContain('--commit')
          })

          test('counts every unproven scenario when the diff resolved nothing, rather than reading it as a theme that touched none', async () => {
            const run = await runWithDiff({
              specCheck: UNPROVEN,
              diff: specDiff([], [{ commit: 'origin/main...HEAD' }], true)
            })

            expect(run.result.specChecks[0].problems).toEqual([
              'tim spec diff could not read origin/main...HEAD in the workspace repo (origin/main...HEAD), so it examined nothing, so every unproven scenario counts',
              '2 scenario(s) under live-animals/ that no test proves: SCN-ORIGIN-009-A, SCN-OLD-001-A (~/ws/workareas/shared/args-fixture/logs/spec-check-origin-pages-live-animals-gaps.json)'
            ])
          })

          test('lists unproven scenarios that predate the theme without stopping', async () => {
            const run = await runWithDiff({
              specCheck: UNPROVEN,
              diff: specDiff(['SCN-ORIGIN-010-A'], [{ commit: 'def5678' }])
            })

            expect({
              stopped: run.result.stopped.reason,
              check: run.result.specChecks[0]
            }).toMatchObject({
              stopped: 'count-reached',
              check: {
                outcome: 'spec-checked',
                problems: [],
                preexisting: [
                  {
                    prefix: 'live-animals',
                    scenarios: ['SCN-ORIGIN-009-A', 'SCN-OLD-001-A']
                  }
                ],
                specDiffUnread: ['def5678']
              }
            })
          })

          test('counts every unproven scenario when it cannot read which ones the theme touched', async () => {
            const run = await runWithDiff({ specCheck: UNPROVEN, diff: null })

            expect(run.result.specChecks[0].problems).toEqual([
              'the run could not read which scenarios the theme added or re-proved (tim spec diff), so every unproven scenario counts',
              '2 scenario(s) under live-animals/ that no test proves: SCN-ORIGIN-009-A, SCN-OLD-001-A (~/ws/workareas/shared/args-fixture/logs/spec-check-origin-pages-live-animals-gaps.json)'
            ])
          })

          test('stops with spec-check-red when lint finds anything', async () => {
            const run = await runThemed({
              status: BUILT,
              specCheck: {
                ...CLEAN,
                prefixes: [
                  checkedPrefix('live-animals', {
                    lintOk: false,
                    lintFindings: 3
                  }),
                  NO_GERMINAL_SPEC
                ]
              }
            })

            expect(run.result.specChecks[0].problems).toEqual([
              'tim spec lint found 3 finding(s) under live-animals/ (~/ws/workareas/shared/args-fixture/logs/spec-check-origin-pages-live-animals-lint.json)'
            ])
          })

          test('stops when a row wrote the spec under a prefix that has no spec', async () => {
            const run = await runThemed({
              status: BUILT,
              specCheck: CLEAN,
              notes:
                'Built it.\nSpec sync: germinal-products/journey-pages/origin-of-import (2 scenarios) — validate green, lint clean'
            })

            expect(run.result.stopped.reason).toBe('spec-check-red')
            expect(run.result.stopped.detail).toContain(
              'a row reported writing the spec under germinal-products/, but openspec/specs/germinal-products does not exist'
            )
            expect(run.result.stopped.detail).toContain(
              'run "catch-up and cover germinal"'
            )
          })

          test('stops when the spec check agent dies, rather than calling the spec clean', async () => {
            const run = await runThemed({ status: BUILT, specCheck: null })

            expect(run.result.specChecks[0].problems).toEqual([
              'the spec check agent died, so nothing checked the spec'
            ])
          })

          test('checks only the prefixes a row this run built wrote under, not every prefix its repos reach', async () => {
            const run = await runThemed({
              status: themeStatus({}),
              specCheck: {
                prefixes: [checkedPrefix('live-animals')],
                summary: 'checked'
              },
              notes:
                'Built it.\n- Spec sync: live-animals/journey-pages/origin-of-import (2 scenarios) — validate green, lint clean'
            })

            expect({
              asked: promptOf(run, SPEC_CHECK_LABEL).includes(
                'in this order — `live-animals` — one Bash call per command'
              ),
              sources: run.result.specChecks[0].sources
            }).toEqual({
              asked: true,
              sources: { 'live-animals': ['written'] }
            })
          })

          test('stops when a row wrote under a prefix that has no spec, its line in bold', async () => {
            const run = await runThemed({
              status: themeStatus({}),
              specCheck: { prefixes: [NO_GERMINAL_SPEC], summary: 'checked' },
              notes:
                'Built it.\n**Spec sync:** germinal-products/journey-pages/origin-of-import (2 scenarios) — validate green'
            })

            expect(run.result.stopped.detail).toContain(
              'a row reported writing the spec under germinal-products/, but openspec/specs/germinal-products does not exist'
            )
          })

          test('checks nothing for a theme that touched no spec prefix', async () => {
            const run = await runThemed({
              status: themeStatus({ rows: 2, otherRepos: ['tests'] }),
              specCheck: CLEAN,
              notes:
                'Built it.\nSpec sync: none — only sets/high-risk-plants/ spacing changed'
            })

            expect({
              checked: labels(run).includes(SPEC_CHECK_LABEL),
              outcome: run.result.specChecks[0].outcome
            }).toEqual({ checked: false, outcome: 'no-spec-prefix' })
          })

          test('reads an unreadable theme a second time, then stops rather than lose the check', async () => {
            const run = await runThemed({
              status: { exitCode: 5, stdout: 'jq: error: Could not open file' },
              specCheck: CLEAN
            })

            expect({
              reads: labels(run).filter((label) => label === 'inc-901 theme')
                .length,
              outcome: run.result.specChecks[0].outcome,
              stopped: run.result.stopped.reason,
              unread: run.result.stopped.detail.includes('theme unread')
            }).toEqual({
              reads: 2,
              outcome: 'theme-unread',
              stopped: 'spec-check-red',
              unread: true
            })
          })

          test('carries on when the second read of the theme succeeds', async () => {
            const readings = [
              { exitCode: 0, stdout: '{"theme":"origin-pa' },
              BUILT
            ]
            const run = await runLoop(scriptPath, {
              args: { ...BASE_ARGS, increments: null, stopAfter: 1 },
              answers: [
                WORKSPACE_ANSWER,
                PREFLIGHT_ANSWER,
                derived('inc-901'),
                ...LANDED
              ],
              themes: {
                get 'inc-901 theme'() {
                  return readings.shift()
                },
                [SPEC_CHECK_LABEL]: CLEAN,
                [`spec diff:${THEME}`]: TOUCHED_NOTHING
              }
            })

            expect({
              outcome: run.result.specChecks[0].outcome,
              stopped: run.result.stopped.reason
            }).toEqual({ outcome: 'spec-checked', stopped: 'count-reached' })
          })

          test('checks nothing for a row in no theme', async () => {
            const run = await runThemed({ status: NO_THEME, specCheck: CLEAN })

            expect({
              checked: labels(run).includes(SPEC_CHECK_LABEL),
              specChecks: run.result.specChecks
            }).toEqual({ checked: false, specChecks: [] })
          })
        })
      })

      describe('an explicit increments list', () => {
        const runListed = (...answers) =>
          runLoop(scriptPath, {
            args: {
              ...BASE_ARGS,
              increments: ['inc-900', 'inc-901'],
              stopAfter: 'all'
            },
            answers: [
              WORKSPACE_ANSWER,
              PREFLIGHT_ANSWER,
              START_ANSWER,
              ...answers
            ]
          })

        test('derives nothing and builds the ids it was given, in order', async () => {
          const run = await runListed({
            ...BASELINE_ANSWER,
            green: false,
            summary: 'lint red'
          })

          expect(labels(run)).toEqual([
            'workspace',
            'preflight',
            'inc-900 start',
            'inc-900 baseline'
          ])
        })

        test('stops the whole run at a red baseline instead of trying the next id', async () => {
          const run = await runListed({
            ...BASELINE_ANSWER,
            green: false,
            summary: 'lint red'
          })

          expect(run.result.stopped).toEqual({
            reason: 'baseline-red',
            detail: 'inc-900: lint red'
          })
          expect(labels(run)).not.toContain('inc-901 start')
        })
      })

      describe('with the codex executor', () => {
        const CODEX_RAN = { ok: true, summary: 'codex ran in one slice' }

        const runCodexToReview = (argsOverride = {}) =>
          runLoop(scriptPath, {
            args: { ...BASE_ARGS, executor: 'codex', ...argsOverride },
            answers: [
              WORKSPACE_ANSWER,
              PREFLIGHT_ANSWER,
              START_ANSWER,
              BASELINE_ANSWER,
              PLANNED,
              CODEX_RAN,
              implementAnswer(['frontend:src/a.js', 'backend:src/B.java']),
              ON_BRANCH,
              CODEX_RAN,
              CODEX_RAN,
              CODEX_RAN,
              NO_FINDINGS,
              NO_FINDINGS,
              NO_FINDINGS,
              ON_BRANCH
            ]
          })

        const codexShellPrompt = (run, slug) =>
          run.agents.find(
            (entry) => entry.options.label === `inc-900 codex:${slug}`
          ).prompt

        test('runs one codex review per group and one for consistency', async () => {
          const run = await runCodexToReview()

          expect(
            labelsInPhase(run, 'Review').filter((label) =>
              label.startsWith('inc-900 codex:')
            )
          ).toEqual([
            'inc-900 codex:review-frontend-javascript',
            'inc-900 codex:review-backend-java',
            'inc-900 codex:review-consistency'
          ])
        })

        test('keeps the style persona in a Codex group review at standard off a theme branch', async () => {
          const run = await runCodexToReview({ rigour: 'standard' })
          const prompts = [
            'review-frontend-javascript',
            'review-backend-java'
          ].map((slug) => codexShellPrompt(run, slug))

          for (const prompt of prompts) {
            expect(prompt).toContain(
              'code-style/references/STYLE_FILE_REVIEWER.md'
            )
            expect(prompt).toContain('review/references/FILE_REVIEWER.md')
          }
        })

        test('gives the Codex whole-change review the style persona too at fast off a theme branch', async () => {
          const prompt = codexShellPrompt(
            await runCodexToReview({ rigour: 'fast' }),
            'review-whole'
          )

          expect(prompt).toContain(
            'code-style/references/STYLE_FILE_REVIEWER.md'
          )
          expect(prompt).toContain('review/references/FILE_REVIEWER.md')
        })

        test('gives Codex one whole-change review at fast', async () => {
          const labels = stageLabels(await runCodexToReview({ rigour: 'fast' }))

          expect(labels).toContain('inc-900 codex:review-whole')
          expect(labels).not.toContain('inc-900 codex:review-consistency')
        })

        const HOUSE_RULES_BINDING =
          'The full rules and their detail: ~/ws/.claude/rules/code-quality.md — read it in full.'

        const slugsWithoutHouseRules = (run, slugs) =>
          slugs.filter(
            (slug) => !codexShellPrompt(run, slug).includes(HOUSE_RULES_BINDING)
          )

        test('binds the house rules into the codex implement run and every codex review run', async () => {
          const run = await runCodexToReview()

          expect(
            slugsWithoutHouseRules(run, [
              'implement',
              'review-frontend-javascript',
              'review-backend-java',
              'review-consistency'
            ])
          ).toEqual([])
        })

        test('binds the house rules into the codex whole-change review at fast', async () => {
          const run = await runCodexToReview({ rigour: 'fast' })

          expect(
            slugsWithoutHouseRules(run, ['implement', 'review-whole'])
          ).toEqual([])
        })

        test('tells the codex whole-change run which judgements are the ladder’s, not its own', async () => {
          const prompt = codexShellPrompt(
            await runCodexToReview({ rigour: 'fast' }),
            'review-whole'
          )

          expect(prompt).toContain(
            'judgements another prompt leaves to a consistency reviewer are yours — except the spec sync and the probes and docs\nlines, which the ladder judges at this rigour.'
          )
          expect(prompt).toContain('THE PLAN IS NOT A DEFENCE')
          expect(prompt).toContain("THE IMPLEMENTOR'S NOTES")
          expect(prompt).not.toContain('THE SPEC SYNC is part of the change')
          expect(prompt).not.toContain('PROBES AND DOCS are part of the change')
        })

        test('keeps all four cross-change duties in the codex consistency run', async () => {
          const prompt = codexShellPrompt(
            await runCodexToReview(),
            'review-consistency'
          )

          expect(prompt).toContain('THE SPEC SYNC is part of the change')
          expect(prompt).toContain('PROBES AND DOCS are part of the change')
        })

        test('tells the codex implementor to follow the plan’s decisions and to own names and code shape', async () => {
          const prompt = codexShellPrompt(
            await runCodexToReview(),
            'implement'
          ).replace(/\s+/g, ' ')

          expect(prompt).not.toContain('Execute the plan')
          expect(prompt).toContain(
            'Follow its decisions, homes and rule owners'
          )
          expect(prompt).toContain(
            'Rename anything whose name does not say what the code returns and what it changes.'
          )
        })

        test('tells the codex consistency review the plan is not a defence', async () => {
          const prompt = codexShellPrompt(
            await runCodexToReview(),
            'review-consistency'
          ).replace(/\s+/g, ' ')

          expect(prompt).toContain(
            'A plan decision is a finding when the code it produced cannot be explained from the code alone, or when it departs from a written repo rule.'
          )
        })

        test('hands the codex consistency review the implementor’s notes to judge against the code', async () => {
          const prompt = codexShellPrompt(
            await runCodexToReview(),
            'review-consistency'
          ).replace(/\s+/g, ' ')

          expect(prompt).toContain('is a finding: E2E left to the ladder.')
        })

        test('gives each codex group review the code reviewer’s naming, operability, duplication and test lens', async () => {
          const prompt = codexShellPrompt(
            await runCodexToReview(),
            'review-frontend-javascript'
          )

          expect(prompt).toContain('NAMING, predict then compare')
          expect(prompt).toContain(
            'OPERABILITY: a branch that changes an outcome'
          )
          expect(prompt).toContain('WHAT THE CHANGE MAKES FALSE is in scope.')
        })

        test('gives the codex consistency review the repo’s docs and the docs outside the diff', async () => {
          const prompt = codexShellPrompt(
            await runCodexToReview(),
            'review-consistency'
          )

          expect(prompt).toContain("THE REPO'S DOCS AND RECIPES.")
          expect(prompt).toContain(
            'Hunt for a rule the change alters that a doc, recipe, JSDoc or test name OUTSIDE the diff still states the old way.'
          )
        })

        test('tells the codex implementor to report a Probes line and a Docs updated line', async () => {
          const prompt = codexShellPrompt(await runCodexToReview(), 'implement')

          expect(prompt).toContain(
            "PROBES AND DOCS — two more lines in notes, each on a line of its own, whatever the row's repos:"
          )
        })

        test('relays every codex review through the findings schema', async () => {
          const run = await runCodexToReview()

          expect(
            labelsInPhase(run, 'Review').filter((label) =>
              label.startsWith('inc-900 relay:')
            )
          ).toEqual([
            'inc-900 relay:review-frontend-javascript',
            'inc-900 relay:review-backend-java',
            'inc-900 relay:review-consistency'
          ])
        })

        test("binds a group's files and its style and code personas", async () => {
          const prompt = codexShellPrompt(
            await runCodexToReview(),
            'review-frontend-javascript'
          )

          expect(prompt).toContain(
            '<personas> = /ws/.claude/skills/code-style/references/STYLE_FILE_REVIEWER.md, /ws/.claude/skills/review/references/FILE_REVIEWER.md'
          )
          expect(prompt).toContain('<reviewFiles> = frontend:src/a.js')
        })

        test('binds the consistency persona to the consistency review', async () => {
          const prompt = codexShellPrompt(
            await runCodexToReview(),
            'review-consistency'
          )

          expect(prompt).toContain(
            '<personas> = /ws/.claude/skills/review/references/CONSISTENCY_REVIEWER.md'
          )
        })

        test('checks the branch after the implement and review stages', async () => {
          const run = await runCodexToReview()

          expect(
            labels(run).filter((label) => label.includes('branch-guard'))
          ).toEqual([
            'inc-900 branch-guard:implement',
            'inc-900 branch-guard:review'
          ])
        })

        describe('fixing, then re-reviewing the fix', () => {
          const NAMING_FINDING = {
            file: 'frontend:src/a.js',
            severity: 'minor',
            category: 'naming',
            what: '`report()` also clears expired faults.',
            why: 'The name promises a read.',
            fix: 'Move the clearing into clearExpiredFaults().'
          }
          const RULED = {
            decisions: [
              { what: 'report', call: 'fix-now', reasoning: 'a house rule' }
            ],
            fixNow: ['Move the clearing out of report() in src/a.js.'],
            summary: 'one fix'
          }
          const FIXED = {
            ok: true,
            summary: 'Moved it.',
            changedFiles: ['frontend:src/a.js'],
            notes: 'unit green',
            treesBeforeFix: [{ repo: 'frontend', tree: '9f1c2ab' }]
          }
          const NEW_FINDING = {
            ...NAMING_FINDING,
            category: 'comments',
            what: 'A comment now explains clearExpiredFaults.',
            fix: 'Delete the comment.'
          }

          const runCodexThroughFixes = () =>
            runLoop(scriptPath, {
              args: { ...BASE_ARGS, executor: 'codex' },
              answers: [
                WORKSPACE_ANSWER,
                PREFLIGHT_ANSWER,
                START_ANSWER,
                BASELINE_ANSWER,
                PLANNED,
                CODEX_RAN,
                implementAnswer(['frontend:src/a.js']),
                ON_BRANCH,
                CODEX_RAN,
                CODEX_RAN,
                { findings: [NAMING_FINDING] },
                NO_FINDINGS,
                ON_BRANCH,
                { verdicts: [{ n: 1, real: true, reasoning: 'src/a.js:12' }] },
                RULED,
                CODEX_RAN,
                FIXED,
                ON_BRANCH,
                { findings: [NEW_FINDING] },
                CODEX_RAN,
                { ok: true, summary: 'Deleted it.' },
                ON_BRANCH
              ]
            })

          test('runs the re-review on Claude and the second fix on Codex, checking the branch after each fix', async () => {
            const run = await runCodexThroughFixes()

            expect(labelsInPhase(run, 'Fix')).toEqual([
              'inc-900 codex:fix',
              'inc-900 relay:fix',
              'inc-900 branch-guard:fix',
              'inc-900 fix review',
              'inc-900 codex:fix-2',
              'inc-900 relay:fix-2',
              'inc-900 branch-guard:fix-2'
            ])
          })

          test('asks the first codex fix for the staged trees, through its own schema', async () => {
            const prompt = codexShellPrompt(await runCodexThroughFixes(), 'fix')

            expect(prompt).toContain(
              'BEFORE YOUR FIRST EDIT in each repo, run `git -C <repoPath> write-tree` there once'
            )
            expect(prompt).toContain('/schemas/fix.json')
          })

          test('hands the second codex fix only the re-review’s finding', async () => {
            const prompt = codexShellPrompt(
              await runCodexThroughFixes(),
              'fix-2'
            )

            expect(prompt).toContain(
              '1. frontend:src/a.js [comments] A comment now explains clearExpiredFaults. Fix: Delete the comment.'
            )
            expect(prompt).not.toContain('BEFORE YOUR FIRST EDIT')
          })
        })
      })
    })
  })

  test('refuses a lifecycle it does not know', async () => {
    const run = await runLoop(scriptPath, {
      args: { ...BASE_ARGS, lifecycle: 'trunk' }
    })

    expect(run.error.message).toContain(
      'config.lifecycle must be "full" (ticket, own branch, PR, merge, ticket done) or "branch"'
    )
    expect(run.agents).toEqual([])
  })

  describe('claiming the run’s ticket', () => {
    const NOTHING_TO_BUILD = startAnswer(
      startedResult({ id: null, ...NOTHING_STARTED })
    )
    const BRANCH_RUN_ARGS = {
      ...BASE_ARGS,
      lifecycle: 'branch',
      e2e: 'ci',
      jiraProject: null,
      epic: null,
      jiraInDevStatus: null,
      jiraDoneStatus: null,
      jiraBoard: null,
      requireApproval: null,
      approvalWaitMinutes: null
    }

    const runFull = (claim) =>
      runLoop(scriptPath, {
        args: { ...BASE_ARGS, e2e: 'ci' },
        claim,
        answers: [
          WORKSPACE_ANSWER,
          { ok: true, summary: '1' },
          NOTHING_TO_BUILD
        ]
      })

    const runOnBranch = (branch) =>
      runLoop(scriptPath, {
        args: { ...BRANCH_RUN_ARGS, branch },
        answers: [WORKSPACE_ANSWER, { ok: true, summary: '1' }]
      })

    const claimPrompts = (run) =>
      run.agents
        .filter(({ options }) => options.label === TICKET_CLAIM_LABEL)
        .map(({ prompt }) => prompt)

    test('assigns the epic to the runner and moves it onto the configured board before the first row starts', async () => {
      const run = await runFull()
      const [prompt] = claimPrompts(run)

      expect({
        order: run.agents.map(({ options }) => options.label),
        assigns: prompt.includes(
          '`tim jira assign EUDPA-1 me --confirm --workspace ~/ws --json`'
        ),
        moves: prompt.includes(
          '`tim jira move-to-board EUDPA-1 --board 13780 --confirm --workspace ~/ws --json`'
        ),
        claim: run.result.ticketClaim
      }).toEqual({
        order: ['workspace', 'preflight', TICKET_CLAIM_LABEL, 'inc-900 start'],
        assigns: true,
        moves: true,
        claim: CLAIMED_RESULT
      })
    })

    test('reports what tim did for each step', async () => {
      const run = await runFull({
        assign: timEnvelope({ mode: 'assigned', key: 'EUDPA-1' }),
        moveToBoard: timEnvelope({ mode: 'moved', key: 'EUDPA-1' })
      })

      expect({
        claim: run.result.ticketClaim,
        logged: run.logs.includes(
          'increment-build-loop: EUDPA-1, from config.epic: assignee assigned, board moved'
        )
      }).toEqual({
        claim: {
          key: 'EUDPA-1',
          assign: 'assigned',
          moveToBoard: 'moved',
          problems: []
        },
        logged: true
      })
    })

    test('reports a failed claim and carries on with the run', async () => {
      const run = await runFull({
        assign: {
          exitCode: 2,
          stdout: JSON.stringify({
            ok: false,
            schema_version: 1,
            tim_version: '0.0.0',
            errors: [
              {
                code: 'AUTH',
                message:
                  'Set JIRA_USER and JIRA_TOKEN to authenticate with Jira.'
              }
            ]
          })
        },
        moveToBoard: { exitCode: 1, stdout: 'Killed' }
      })

      expect({
        claim: run.result.ticketClaim,
        stopped: run.result.stopped.reason,
        logged: run.logs.some((line) =>
          line.startsWith('increment-build-loop: COULD NOT CLAIM EUDPA-1')
        )
      }).toEqual({
        claim: {
          key: 'EUDPA-1',
          assign: null,
          moveToBoard: null,
          problems: [
            'assigning EUDPA-1 to you failed: Set JIRA_USER and JIRA_TOKEN to authenticate with Jira.',
            'moving EUDPA-1 onto the board failed: printed no JSON (exit 1): Killed'
          ]
        },
        stopped: 'no-buildable',
        logged: true
      })
    })

    test('claims the ticket a branch run’s branch name carries, on the workspace’s own board', async () => {
      const run = await runOnBranch('feat/EUDPA-696-overview-and-review')
      const [prompt] = claimPrompts(run)

      expect({
        assigns: prompt.includes(
          '`tim jira assign EUDPA-696 me --confirm --workspace ~/ws --json`'
        ),
        moves: prompt.includes(
          '`tim jira move-to-board EUDPA-696 --confirm --workspace ~/ws --json`'
        )
      }).toEqual({ assigns: true, moves: true })
    })

    test('claims nothing on a branch whose name carries no Jira key', async () => {
      const run = await runOnBranch('feat/NO_JIRA-frontend-alignment')

      expect({
        claims: claimPrompts(run).length,
        logged: run.logs.includes(
          'increment-build-loop: no ticket to claim — the branch name feat/NO_JIRA-frontend-alignment names no Jira key'
        )
      }).toEqual({ claims: 0, logged: true })
    })
  })

  describe('under the branch lifecycle', () => {
    const WORKING_BRANCH = 'feat/NO_JIRA-frontend-alignment'
    const ONLY_TESTS_LEFT_TO_BUILD = {
      ok: true,
      summary: '1',
      todoRows: [{ id: 'inc-900', repos: ['tests'], rigour: null }],
      branchStates: [
        { key: 'ins', branch: 'main', openPr: false },
        { key: 'animals', branch: 'main', openPr: false },
        { key: 'plants', branch: 'main', openPr: false },
        { key: 'tests', branch: WORKING_BRANCH, openPr: true }
      ]
    }
    const repo = (name) => ({
      path: `repos/trade-imports-${name}`,
      github: `DEFRA/trade-imports-${name}`
    })
    const BRANCH_ARGS = {
      ...BASE_ARGS,
      branch: WORKING_BRANCH,
      lifecycle: 'branch',
      repos: {
        ins: repo('ins-frontend'),
        animals: repo('animals-frontend'),
        plants: repo('plants-frontend'),
        tests: repo('ins-tests')
      },
      jiraProject: null,
      epic: null,
      jiraInDevStatus: null,
      jiraDoneStatus: null,
      jiraBoard: null,
      requireApproval: null,
      approvalWaitMinutes: null
    }

    const runBranch = (overrides, ...answers) =>
      runLoop(scriptPath, {
        args: { ...BRANCH_ARGS, ...overrides },
        answers: [WORKSPACE_ANSWER, { ok: true, summary: '1' }, ...answers]
      })

    const labelsOf = (run) => stageLabels(run)
    describe('its configuration', () => {
      test('takes null for every Jira and approval key, and whatever repo keys the envelope names', async () => {
        const run = await runLoop(scriptPath, {
          args: BRANCH_ARGS,
          answers: [WORKSPACE_ANSWER, null]
        })

        expect(run.error.message).toContain('no readable backlog')
      })

      const onBranch = (key, openPr) => ({
        key,
        branch: WORKING_BRANCH,
        openPr
      })
      const onMain = (key, openPr = false) => ({ key, branch: 'main', openPr })
      const runPreflightWith = (fields) =>
        runLoop(scriptPath, {
          args: BRANCH_ARGS,
          answers: [WORKSPACE_ANSWER, { ok: true, summary: '1', ...fields }]
        })

      test('stops before any increment when a repo a row still to build works in has no open pull request to publish its branch image', async () => {
        const run = await runPreflightWith({
          todoRows: [{ id: 'inc-900', repos: ['ins', 'tests'], rigour: null }],
          branchStates: [
            onBranch('ins', false),
            onBranch('animals', true),
            onBranch('plants', true),
            onBranch('tests', false)
          ]
        })

        expect(run.error.message).toBe(
          `increment-build-loop: ins, tests are on ${WORKING_BRANCH} with no open pull request, so CI publishes no branch image there and its E2E runs that repo's :latest instead. A row still to build works there. Open a draft pull request for ${WORKING_BRANCH} in each, then launch again`
        )
      })

      test('stops before any increment when a repo a row still to build works in is not on the branch', async () => {
        const run = await runPreflightWith({
          todoRows: [{ id: 'inc-900', repos: ['ins'], rigour: null }],
          branchStates: [
            onMain('ins'),
            onBranch('animals', true),
            onBranch('plants', true),
            onBranch('tests', true)
          ]
        })

        expect(run.error.message).toBe(
          `increment-build-loop: ins (on main) is not on ${WORKING_BRANCH}, and a row still to build works there. Check out ${WORKING_BRANCH} in each and open a draft pull request for it, then launch again`
        )
      })

      test('holds every configured repo to the branch when a row still to build names no repos', async () => {
        const run = await runPreflightWith({
          todoRows: [{ id: 'inc-900', repos: null, rigour: null }],
          branchStates: [
            onBranch('ins', true),
            onMain('animals'),
            onBranch('plants', true),
            onBranch('tests', true)
          ]
        })

        expect(run.error.message).toBe(
          `increment-build-loop: animals (on main) is not on ${WORKING_BRANCH}, and a row still to build works there. Check out ${WORKING_BRANCH} in each and open a draft pull request for it, then launch again`
        )
      })

      test('builds on when only done rows built the repos on main or with no open pull request', async () => {
        const run = await runPreflightWith({
          todoRows: [{ id: 'inc-900', repos: ['tests'], rigour: null }],
          branchStates: [
            onMain('ins'),
            onMain('animals'),
            onBranch('plants', false),
            onBranch('tests', true)
          ]
        })

        expect({
          error: run.error,
          logged: run.logs.includes(
            `increment-build-loop: plants is on ${WORKING_BRANCH} with no open pull request. No row still to build works there, so the run leaves it as it is: the local gate builds what is checked out, and CI's E2E runs its :latest`
          )
        }).toEqual({ error: undefined, logged: true })
      })

      test('stops before any increment when a repo only done rows built is on main while the branch has an open pull request there, or on another branch', async () => {
        const run = await runPreflightWith({
          todoRows: [{ id: 'inc-900', repos: ['tests'], rigour: null }],
          branchStates: [
            onMain('ins', true),
            { key: 'animals', branch: 'spike', openPr: false },
            onMain('plants'),
            onBranch('tests', true)
          ]
        })

        expect(run.error.message).toBe(
          `increment-build-loop: ins (on main, with an open pull request for ${WORKING_BRANCH}), animals (on spike) are neither on ${WORKING_BRANCH} nor on main with no open pull request for ${WORKING_BRANCH}. No row still to build works there, so either will do, but no other: the theme-end signed-off check reads a repo on main as unchanged. Check out ${WORKING_BRANCH} in each, or close its pull request and check out main, then launch again`
        )
      })

      test('logs a workspace repo the args do not configure that is on the branch with no open pull request', async () => {
        const run = await runPreflightWith({
          todoRows: [{ id: 'inc-900', repos: ['tests'], rigour: null }],
          branchStates: [
            onMain('ins'),
            onMain('animals'),
            onMain('plants'),
            onBranch('tests', true)
          ],
          unconfiguredWithoutPr: ['trade-imports-stub']
        })

        expect({
          error: run.error,
          logged: run.logs.includes(
            `increment-build-loop: trade-imports-stub is on ${WORKING_BRANCH} with no open pull request. No row still to build works there, so the run leaves it as it is: the local gate builds what is checked out, and CI's E2E runs its :latest`
          )
        }).toEqual({ error: undefined, logged: true })
      })

      test('asks the preflight each configured repo’s branch and open pull request, and every other workspace repo on the branch with none', async () => {
        const run = await runLoop(scriptPath, {
          args: BRANCH_ARGS,
          answers: [WORKSPACE_ANSWER, null]
        })

        expect(run.agents[1].prompt).toContain(
          'ins `~/ws/repos/trade-imports-ins-frontend` (DEFRA/trade-imports-ins-frontend)'
        )
        expect(run.agents[1].prompt).toContain(
          `then, whatever branch it printed,\n   \`gh pr list --repo <github> --head ${WORKING_BRANCH} --state open --json number\``
        )
        expect(run.agents[1].prompt).toContain(
          `Then \`tim workspace status --workspace ~/ws --json\`. For every entry of \`result\` whose \`branch\` is\n   \`${WORKING_BRANCH}\` and whose \`repo\` is none of \`trade-imports-ins-frontend\`, \`trade-imports-animals-frontend\`, \`trade-imports-plants-frontend\`, \`trade-imports-ins-tests\``
        )
      })

      test('refuses a Jira or approval key that is given a value, naming it', async () => {
        const run = await runLoop(scriptPath, {
          args: { ...BRANCH_ARGS, epic: 'EUDPA-1', requireApproval: false }
        })

        expect(run.error.message).toBe(
          'increment-build-loop: lifecycle "branch" raises no ticket and merges nothing, so epic, requireApproval must be null — got epic="EUDPA-1", requireApproval=false'
        )
        expect(run.agents).toEqual([])
      })

      test('still needs the Jira and approval keys passed, as null', async () => {
        const run = await runLoop(scriptPath, {
          args: withoutKey(BRANCH_ARGS, 'jiraBoard')
        })

        expect(run.error.message).toBe(
          'increment-build-loop: args is missing required key jiraBoard. Pass every one in args: this workflow has no defaults'
        )
      })

      test.each(['main', 'master'])(
        'refuses to build onto %s',
        async (branch) => {
          const run = await runLoop(scriptPath, {
            args: { ...BRANCH_ARGS, branch }
          })

          expect(run.error.message).toContain(
            'lifecycle "branch" commits and pushes straight onto config.branch, so it refuses main and master'
          )
          expect(run.agents).toEqual([])
        }
      )

      test('refuses a repo key that names the workspace itself, saying where to drop it and where the spec still lands', async () => {
        const run = await runLoop(scriptPath, {
          args: {
            ...BRANCH_ARGS,
            repos: { ...BRANCH_ARGS.repos, workspace: repo('workspace') }
          }
        })

        expect(run.error.message).toBe(
          'increment-build-loop: lifecycle "branch" never branches the workspace repo, so config.repos must not name "workspace". Drop it from three places that have to agree: config.repos, the backlog envelope\'s repos, and every row\'s repos. The spec still lands on this branch without it — the land stage commits `openspec/` on whatever branch the workspace is on. Anything else a row writes in the workspace is gated with tim\'s own rungs and committed and pushed with the row by the done stage'
        )
        expect(run.agents).toEqual([])
      })
    })

    describe('building a row', () => {
      const ROW = {
        ok: true,
        repos: ['tests'],
        merge: [],
        heads: [{ repo: 'tests', head: 'abc1234' }],
        resumeAt: 'build',
        summary: 'every repo on the branch'
      }
      const MERGE_ROW = {
        ...ROW,
        merge: [{ repo: 'tests', ref: 'origin/main' }],
        gatePhases: ['unit', 'fit']
      }
      const BASELINE = { ok: true, green: true, rungs: [], summary: 'green' }
      // The main sync runs before every branch-lifecycle baseline, so a test
      // about anything else still needs an answer from it.
      const MAIN_SYNC = {
        ok: true,
        repos: [{ repo: 'frontend', outcome: 'already-in' }],
        summary: 'every repo already holds origin/main'
      }
      const PLAN = {
        ok: true,
        summary: 'Resolve the one conflict.',
        repos: ['tests'],
        behaviourChanges: [],
        decisions: []
      }
      const MERGE_STARTED = {
        ok: true,
        merges: [
          {
            repo: 'tests',
            ref: 'origin/main',
            mergeHead: 'def5678',
            alreadyMerged: false,
            conflicted: ['src/auth.spec.ts']
          }
        ],
        summary: 'started'
      }
      const IMPLEMENTED = {
        ok: true,
        summary: 'Resolved it.',
        changedFiles: ['tests:src/auth.spec.ts']
      }
      const NO_FINDINGS = { findings: [] }
      const GREEN_LADDER = {
        green: true,
        ran: ['tests lint'],
        summary: 'green'
      }
      const ON_BRANCH = { ok: true, summary: 'on the branch' }
      const LANDED = {
        landed: true,
        pushed: true,
        commit: 'aaa1111',
        summary: 'merge committed and pushed'
      }
      const FOUND = {
        ok: true,
        prs: [
          {
            repo: 'tests',
            url: 'https://github.com/DEFRA/trade-imports-ins-tests/pull/227',
            number: 227
          }
        ],
        missing: [],
        summary: 'one open PR'
      }
      const CI_GREEN = { green: true, summary: 'every check green' }
      const MARKED_DONE = { ok: true, summary: 'done' }
      const NO_GATE = { ok: true, summary: 'no gate' }

      describe('a push the pre-push quality gate refuses', () => {
        const GATE_REFUSAL =
          'Local build/test/Sonar quality gate failed — push blocked. new_coverage 83.8 is under the floor of 90'
        const GATE_BLOCKED = {
          landed: true,
          pushed: false,
          commit: 'aaa1111',
          pushBlocked: 'quality-gate',
          blockedRepos: ['tests'],
          summary: GATE_REFUSAL
        }
        const BRANCH_MOVED = {
          landed: true,
          pushed: false,
          commit: 'aaa1111',
          pushBlocked: 'non-fast-forward',
          blockedRepos: ['tests'],
          summary: 'rejected: somebody else pushed to the branch'
        }
        const GATE_FIXED = {
          ok: true,
          summary: 'Covered the three untested files.',
          commits: [{ repo: 'tests', sha: 'ccc3333' }]
        }
        const PUSHED_AFTER_THE_FIX = {
          pushed: true,
          summary: 'tests pushed once the coverage landed'
        }
        const STILL_BLOCKED = {
          pushed: false,
          pushBlocked: 'quality-gate',
          blockedRepos: ['tests'],
          summary: 'still under the floor'
        }
        const ATTEMPT_RECORDED = { ok: true, summary: 'attempt recorded' }
        const EVERY_PUSH_BLOCKED = {
          'inc-900 push 2': STILL_BLOCKED,
          'inc-900 push 3': STILL_BLOCKED,
          'inc-900 push 4': STILL_BLOCKED
        }
        const LOCAL_COPY = {
          file: 'tests:src/auth.spec.ts',
          line: 9,
          severity: 'major',
          category: 'duplication',
          what: 'The new test keeps its own copy of the sign-in steps.',
          why: 'Two copies drift.',
          fix: 'Call the journey helper.'
        }

        const STAGES = {
          workspace: WORKSPACE_ANSWER,
          preflight: { ok: true, summary: '1' },
          'inc-900 branch': ROW,
          'inc-900 main sync': MAIN_SYNC,
          'inc-900 baseline': BASELINE,
          'inc-900 plan': PLAN,
          'inc-900 implement': IMPLEMENTED,
          'inc-900 ladder': GREEN_LADDER,
          'inc-900 branch-guard:land': ON_BRANCH,
          'inc-900 land': GATE_BLOCKED,
          'inc-900 gate fix 1': GATE_FIXED,
          'inc-900 gate fix 2': GATE_FIXED,
          'inc-900 gate fix 3': GATE_FIXED,
          'inc-900 gate fix 1 review': NO_FINDINGS,
          'inc-900 gate fix 2 review': NO_FINDINGS,
          'inc-900 gate fix 3 review': NO_FINDINGS,
          'inc-900 push 2': PUSHED_AFTER_THE_FIX,
          'inc-900 attempt': ATTEMPT_RECORDED,
          'inc-900 pr': FOUND,
          'inc-900 ci watch': CI_GREEN,
          'inc-900 done': MARKED_DONE,
          'inc-900 gate check': NO_GATE
        }
        const isRowReviewer = (label) =>
          /^inc-900 (style:|review:|consistency$)/.test(label)

        const runGate = (overrides = {}, argsOverride = {}) =>
          runLoop(scriptPath, {
            args: { ...BRANCH_ARGS, ...argsOverride },
            answers: (prompt, { label }) => {
              const answers = { ...STAGES, ...overrides }
              if (Object.hasOwn(answers, label)) return answers[label]
              return isRowReviewer(label) ? NO_FINDINGS : null
            }
          })

        test('fixes what the gate named, reviews the fix for style, then pushes and carries on', async () => {
          const run = await runGate()

          expect(
            labelsOf(run).filter((label) =>
              /^inc-900 (land|gate fix 1|gate fix 1 review|push 2|pr)$/.test(
                label
              )
            )
          ).toEqual([
            'inc-900 land',
            'inc-900 gate fix 1',
            'inc-900 gate fix 1 review',
            'inc-900 push 2',
            'inc-900 pr'
          ])
          expect(run.result.stopped.reason).toBe('count-reached')
        })

        test('tells the gate fixer to read the verdict, commit without pushing and never buy the gate off', async () => {
          const prompt = promptOf(await runGate(), 'inc-900 gate fix 1')

          expect(prompt).toContain(GATE_REFUSAL)
          expect(prompt).toContain('tim sonar gate <the repo name>')
          expect(prompt).toContain('Do NOT push')
          expect(prompt).toContain('NEVER buy the gate off')
          expect(prompt).toContain(
            'A `new_coverage` condition below its floor is MISSING TESTS and nothing else'
          )
        })

        test('sends a style finding on the fix to a style fix that commits without pushing', async () => {
          const run = await runGate({
            'inc-900 gate fix 1 review': { findings: [LOCAL_COPY] },
            'inc-900 gate fix 1 style': GATE_FIXED
          })

          expect(labelsOf(run)).toContain('inc-900 gate fix 1 style')
          expect(promptOf(run, 'inc-900 gate fix 1 style')).toContain(
            'Do NOT push: a later stage owns that'
          )
        })

        test('fixes a quality-gate refusal and leaves a non-fast-forward one alone', async () => {
          const refused = await runGate()
          const moved = await runGate({ 'inc-900 land': BRANCH_MOVED })

          expect({
            qualityGate: labelsOf(refused).includes('inc-900 gate fix 1'),
            branchMoved: labelsOf(moved).includes('inc-900 gate fix 1')
          }).toEqual({ qualityGate: true, branchMoved: false })
          expect(moved.result.stopped.reason).toBe('push-failed')
        })

        test('stops at push-failed once every fix attempt has been spent', async () => {
          const run = await runGate(EVERY_PUSH_BLOCKED)

          expect(
            labelsOf(run).filter((label) =>
              /^inc-900 (gate fix \d|push \d)$/.test(label)
            )
          ).toEqual([
            'inc-900 gate fix 1',
            'inc-900 push 2',
            'inc-900 gate fix 2',
            'inc-900 push 3',
            'inc-900 gate fix 3',
            'inc-900 push 4'
          ])
          expect(run.result.stopped.reason).toBe('push-failed')
          expect(labelsOf(run)).not.toContain('inc-900 pr')
        })

        test('records the attempt at the ladder, so a relaunch does not resume at the pull request stage', async () => {
          const run = await runGate(EVERY_PUSH_BLOCKED)

          expect(promptOf(run, 'inc-900 attempt')).toContain(
            '"stage":"ladder","reason":"push-failed"'
          )
          expect(promptOf(run, 'inc-900 attempt')).toContain(
            `"work":{"kind":"wip","branch":"${WORKING_BRANCH}","sha":"aaa1111"}`
          )
        })

        test('says in the stop that the attempt must be set by hand when it could not be recorded', async () => {
          const run = await runGate({
            ...EVERY_PUSH_BLOCKED,
            'inc-900 attempt': null
          })

          expect(run.result.stopped.detail).toContain(
            'The attempt could not be recorded'
          )
        })

        test('stops where the gate fixer refuses, without pushing again', async () => {
          const run = await runGate({
            'inc-900 gate fix 1': {
              ok: false,
              summary: 'The only fix would weaken a test.'
            }
          })

          expect(labelsOf(run)).not.toContain('inc-900 push 2')
          expect(run.result.stopped.detail).toContain(
            'The quality gate fixer refused: The only fix would weaken a test.'
          )
        })

        test('tells the land stage to classify a refused push and to push a branch ahead of origin', async () => {
          const prompt = promptOf(await runGate(), 'inc-900 land')

          expect(prompt).toContain('pushBlocked `quality-gate`')
          expect(prompt).toContain(
            `Push a repo on \`${WORKING_BRANCH}\` whose branch is AHEAD OF ORIGIN too, even one you committed nothing in`
          )
        })

        test('tells the branch stage that a push-failed attempt outranks the commit it records', async () => {
          const prompt = promptOf(await runGate(), 'inc-900 branch')

          expect(prompt).toContain(
            'An `attempt` whose `reason` is "push-failed" wins over'
          )
        })
      })

      test('takes a row’s own rigour over the run’s, and says so', async () => {
        const run = await runBranch(
          { rigour: 'full' },
          { ...ROW, rigour: 'fast' }
        )

        expect(run.logs).toContain(
          "inc-900: rigour fast (the row's own, over the run's full) — a code-tier plan, no plan review, no style reviewers on the row but one across the theme's whole change, one reviewer across the whole change, no consistency review, and findings verified by the judge itself"
        )
      })

      test('gives a row reported with a null gatePhases every offered phase', async () => {
        const run = await runBranch({}, { ...ROW, gatePhases: null })

        expect(run.status).toBe('returned')
        expect(run.logs).toContain(
          `inc-900: on ${WORKING_BRANCH} in every repo a row still to build works in; row repos tests; merges none; gate unit, fit, e2e; CI awaited; resuming at build`
        )
      })

      test('gives a row that sets none the run’s rigour', async () => {
        const run = await runBranch({ rigour: 'standard' }, ROW)

        expect(run.logs).toContain(
          "inc-900: rigour standard — a think-tier plan, reviewed once, and its findings re-checked when one is structural or the review names none, no style reviewers on the row but one across the theme's whole change, a code reviewer per (repo, language) group, a consistency review, and findings verified before the judge"
        )
      })

      test('runs no style reviewer on a row at standard, leaving its style to the theme', async () => {
        const run = await runBranch(
          { rigour: 'standard' },
          MERGE_ROW,
          BASELINE,
          PLAN,
          MERGE_STARTED,
          IMPLEMENTED,
          NO_FINDINGS,
          NO_FINDINGS,
          GREEN_LADDER,
          ON_BRANCH,
          LANDED
        )

        expect(
          run.agents
            .filter((entry) => entry.options.phase === 'Review')
            .map((entry) => entry.options.label)
        ).toEqual(['inc-900 review:tests-javascript', 'inc-900 consistency'])
      })

      const reviewedAndLanded = [
        IMPLEMENTED,
        NO_FINDINGS,
        NO_FINDINGS,
        NO_FINDINGS,
        GREEN_LADDER,
        ON_BRANCH,
        LANDED
      ]

      const runMergeRow = (...after) =>
        runBranch(
          {},
          MERGE_ROW,
          BASELINE,
          PLAN,
          MERGE_STARTED,
          ...reviewedAndLanded,
          ...after
        )

      const runMergeRowWith = (overrides) =>
        runBranch(
          overrides,
          MERGE_ROW,
          BASELINE,
          PLAN,
          MERGE_STARTED,
          ...reviewedAndLanded
        )

      describe('the main sync before the baseline', () => {
        const runSync = (sync) =>
          runLoop(scriptPath, {
            args: BRANCH_ARGS,
            answers: [
              WORKSPACE_ANSWER,
              { ok: true, summary: '1' },
              MERGE_ROW,
              BASELINE,
              PLAN,
              MERGE_STARTED,
              ...reviewedAndLanded,
              FOUND,
              CI_GREEN,
              MARKED_DONE,
              NO_GATE
            ],
            sync
          })

        test('brings main into the row’s repos and the workspace before the baseline reads them', async () => {
          const run = await runSync({})
          const prompt = promptOf(run, 'inc-900 main sync')

          expect(prompt).toContain('merge --no-ff origin/main')
          expect(prompt).toContain('~/ws/repos/trade-imports-ins-tests')
          expect(prompt).toContain('workspace (`~/ws`)')
          expect(labelsOf(run).indexOf('inc-900 main sync')).toBeLessThan(
            labelsOf(run).indexOf('inc-900 baseline')
          )
        })

        test('pushes the workspace branch after the merge, even when main was already in', async () => {
          const run = await runSync({})
          const prompt = promptOf(run, 'inc-900 main sync').replace(/\s+/g, ' ')

          expect({
            pushes: prompt.includes(
              `git -C ~/ws push origin refs/heads/${WORKING_BRANCH}:refs/heads/${WORKING_BRANCH}`
            ),
            alreadyInToo: prompt.includes('Already-in counts too'),
            pushesAfterMerging:
              prompt.indexOf('merge --no-ff origin/main') <
              prompt.indexOf('PUSHING THE WORKSPACE')
          }).toEqual({
            pushes: true,
            alreadyInToo: true,
            pushesAfterMerging: true
          })
        })

        test('stops the row at sync-failed when the workspace branch did not reach GitHub', async () => {
          const run = await runSync({
            default: {
              ok: true,
              repos: [{ repo: 'workspace', outcome: 'merged-clean' }],
              workspacePushed: false,
              summary: 'workspace push rejected as non-fast-forward'
            }
          })

          expect(run.result.stopped).toEqual({
            reason: 'sync-failed',
            detail: 'inc-900: workspace push rejected as non-fast-forward'
          })
          expect(labelsOf(run)).not.toContain('inc-900 baseline')
        })

        test('gives the main sync the conflict rules with main as the newer side', async () => {
          const prompt = promptOf(await runSync({}), 'inc-900 main sync')

          expect({
            ownerOrExpiry: prompt.includes(
              "- Main carries a value with an owner or an expiry this branch predates, such as an audit allowlist entry → take main's."
            ),
            lockfile: prompt.includes("- A lockfile → take main's"),
            featureWork: prompt.includes(
              "- This branch's own feature work against a refactor on main → keep this branch's behaviour expressed the way main now"
            )
          }).toEqual({ ownerOrExpiry: true, lockfile: true, featureWork: true })
        })

        test('reads the workspace as clean when only untracked files are in it', async () => {
          const prompt = promptOf(await runSync({}), 'inc-900 main sync')

          expect(prompt).toContain(
            'So for it alone the check is\n   `git -C ~/ws status --short --untracked-files=no`, which must print nothing.'
          )
        })

        test('stops the row at sync-failed rather than building on a repo it could not sync', async () => {
          const run = await runSync({
            default: {
              ok: false,
              repos: [
                { repo: 'frontend', outcome: 'failed', reason: 'dirty tree' }
              ],
              summary: 'frontend is dirty'
            }
          })

          expect(run.result.stopped).toEqual({
            reason: 'sync-failed',
            detail: 'inc-900: frontend is dirty'
          })
          expect(labelsOf(run)).not.toContain('inc-900 baseline')
          expect(labelsOf(run)).not.toContain('inc-900 pr')
        })

        test('logs every resolution it made, so a reviewer reads what it took and why', async () => {
          const run = await runSync({
            default: {
              ok: true,
              repos: [
                {
                  repo: 'frontend',
                  outcome: 'merged-after-conflicts',
                  commit: 'abc1234',
                  conflicted: ['audit-ci.jsonc'],
                  resolutions: [
                    {
                      path: 'audit-ci.jsonc',
                      took: 'main',
                      why: "main's entry carries the owner and the 2026-11-25 expiry; the branch's predates it"
                    }
                  ],
                  proof: 'npm test — 120 passed'
                }
              ],
              summary: 'frontend merged after one conflict'
            }
          })

          expect(run.logs).toContain(
            "inc-900: main sync resolved frontend:audit-ci.jsonc — took main: main's entry carries the owner and the 2026-11-25 expiry; the branch's predates it"
          )
        })

        test('says so when the merge changed the loop’s own script, because this run is the old one', async () => {
          const run = await runSync({
            default: {
              ok: true,
              repos: [{ repo: 'workspace', outcome: 'merged-clean' }],
              loopScriptChanged: true,
              summary: 'workspace merged'
            }
          })

          expect(
            run.logs.some((line) =>
              line.includes("main sync changed the build loop's own script")
            )
          ).toBe(true)
        })
      })

      test('raises no ticket, checks the branch, and merges nothing', async () => {
        const run = await runMergeRow(FOUND, CI_GREEN, MARKED_DONE, NO_GATE)

        expect(labelsOf(run)).toEqual([
          'workspace',
          'preflight',
          'inc-900 branch',
          'inc-900 main sync',
          'inc-900 baseline',
          'inc-900 plan',
          'inc-900 plan lint',
          'inc-900 plan review',
          'inc-900 merge start',
          'inc-900 implement',
          'inc-900 style:tests-javascript',
          'inc-900 review:tests-javascript',
          'inc-900 consistency',
          'inc-900 ladder',
          'inc-900 branch-guard:land',
          'inc-900 land',
          'inc-900 tree check:land',
          'inc-900 pr',
          'inc-900 ci watch',
          'inc-900 done',
          'inc-900 gate check',
          'inc-900 theme'
        ])
      })

      test('makes no Jira call in any stage', async () => {
        const run = await runMergeRow(FOUND, CI_GREEN, MARKED_DONE, NO_GATE)
        const jiraCallers = run.agents
          .filter(({ prompt }) => /tim jira/.test(prompt))
          .map(({ options }) => options.label)

        expect(jiraCallers).toEqual([])
      })

      test('reports the row landed on the working branch with its commit and PR', async () => {
        const run = await runMergeRow(FOUND, CI_GREEN, MARKED_DONE, NO_GATE)

        expect(run.result.increments[0]).toMatchObject({
          id: 'inc-900',
          branch: WORKING_BRANCH,
          outcome: 'landed',
          commit: 'aaa1111',
          prs: ['https://github.com/DEFRA/trade-imports-ins-tests/pull/227'],
          ci: 'green'
        })
      })

      test('names the rigour of a row that did not take the run’s', async () => {
        const run = await runBranch(
          { rigour: 'standard' },
          { ...MERGE_ROW, rigour: 'full' },
          BASELINE,
          PLAN,
          MERGE_STARTED,
          ...reviewedAndLanded,
          FOUND,
          CI_GREEN,
          MARKED_DONE,
          NO_GATE
        )

        expect(run.result.increments[0]).toMatchObject({
          id: 'inc-900',
          outcome: 'landed',
          rigour: 'full'
        })
      })

      test('leaves rigour out of a row that took the run’s', async () => {
        const run = await runMergeRow(FOUND, CI_GREEN, MARKED_DONE, NO_GATE)

        expect(run.result.increments[0]).not.toHaveProperty('rigour')
      })

      const runFastMergeRow = (...after) =>
        runBranch(
          { rigour: 'fast' },
          MERGE_ROW,
          BASELINE,
          PLAN,
          MERGE_STARTED,
          IMPLEMENTED,
          NO_FINDINGS,
          GREEN_LADDER,
          ON_BRANCH,
          LANDED,
          ...after
        )

      test('counts a row’s findings as confirmed and refuted where a verifier ran', async () => {
        const run = await runMergeRow(FOUND, CI_GREEN, MARKED_DONE, NO_GATE)

        expect(run.result.increments[0].findings).toEqual({
          raw: 0,
          confirmed: 0,
          refuted: 0,
          fixed: 0,
          foundInFix: 0
        })
      })

      test('counts them as unverified and rejected, never confirmed, where no verifier ran', async () => {
        const run = await runFastMergeRow(FOUND, CI_GREEN, MARKED_DONE, NO_GATE)

        expect(run.result.increments[0].findings).toEqual({
          raw: 0,
          unverified: 0,
          rejected: 0,
          fixed: 0,
          foundInFix: 0
        })
      })

      test('counts a finding the judge rejected at fast', async () => {
        const run = await runBranch(
          { rigour: 'fast' },
          MERGE_ROW,
          BASELINE,
          PLAN,
          MERGE_STARTED,
          IMPLEMENTED,
          {
            findings: [
              {
                file: 'tests:src/auth.spec.ts',
                severity: 'minor',
                category: 'structure',
                what: 'A copied helper.',
                why: 'Two copies.',
                fix: 'Extract it.'
              }
            ]
          },
          {
            decisions: [
              {
                what: 'A copied helper.',
                call: 'reject',
                reasoning: 'src/auth.spec.ts:3 uses the shared helper.'
              }
            ],
            fixNow: [],
            summary: 'one reject'
          },
          GREEN_LADDER,
          ON_BRANCH,
          LANDED,
          FOUND,
          CI_GREEN,
          MARKED_DONE,
          NO_GATE
        )

        expect(run.result.increments[0].findings).toEqual({
          raw: 1,
          unverified: 1,
          rejected: 1,
          fixed: 0,
          foundInFix: 0
        })
      })

      test('says the findings went unverified in the landed tally at fast', async () => {
        const run = await runFastMergeRow(FOUND, CI_GREEN, MARKED_DONE, NO_GATE)

        expect(run.logs).toContain(
          `inc-900: LANDED on ${WORKING_BRANCH}, CI green — 0 findings, 0 unverified, 0 fixed`
        )
      })

      const ATTEMPT = {
        stage: 'ladder',
        reason: 'ladder-red',
        at: '2026-10-30T11:00:00Z',
        planReviewed: true,
        work: {
          kind: 'patches',
          files: ['logs/inc-900-preserve-tests.staged.patch']
        }
      }
      const RESTORED = {
        restored: true,
        green: true,
        rungs: [{ repo: 'tests', name: 'lint', phase: 'unit', ok: true }],
        changedFiles: ['tests:src/auth.spec.ts'],
        summary: 'the patch applied, unit and FIT green'
      }
      const REVIEWED = [NO_FINDINGS, NO_FINDINGS, NO_FINDINGS]
      const LANDED_AND_DONE = [
        ON_BRANCH,
        LANDED,
        FOUND,
        CI_GREEN,
        MARKED_DONE,
        NO_GATE
      ]
      const AFTER_RESTORE = {
        ladder: [GREEN_LADDER, ...LANDED_AND_DONE],
        review: [...REVIEWED, GREEN_LADDER, ...LANDED_AND_DONE],
        implement: [IMPLEMENTED, ...REVIEWED, GREEN_LADDER, ...LANDED_AND_DONE]
      }

      const runResumed = (stage, { restored = RESTORED, dropsTo } = {}) =>
        runBranch(
          {},
          { ...ROW, resumeAt: stage, attempt: { ...ATTEMPT, stage } },
          restored,
          ...(dropsTo === 'build'
            ? [BASELINE, PLAN, ...AFTER_RESTORE.implement]
            : [PLAN, ...AFTER_RESTORE[dropsTo ?? stage]])
        )

      test('resumes at the ladder, running neither the planner nor the implementor', async () => {
        const labels = labelsOf(await runResumed('ladder'))

        expect(labels).toEqual([
          'workspace',
          'preflight',
          'inc-900 branch',
          'inc-900 restore',
          'inc-900 plan read',
          'inc-900 ladder',
          'inc-900 branch-guard:land',
          'inc-900 land',
          'inc-900 tree check:land',
          'inc-900 pr',
          'inc-900 ci watch',
          'inc-900 done',
          'inc-900 gate check',
          'inc-900 theme'
        ])
      })

      test('resumes at the review, keeping the restored code', async () => {
        const labels = labelsOf(await runResumed('review'))

        expect(labels).toContain('inc-900 consistency')
        expect(labels).not.toContain('inc-900 implement')
        expect(labels).not.toContain('inc-900 baseline')
      })

      test('resumes at the implementor, keeping the reviewed plan', async () => {
        const labels = labelsOf(await runResumed('implement'))

        expect(labels).toContain('inc-900 implement')
        expect(labels).toContain('inc-900 plan read')
        expect(labels).not.toContain('inc-900 plan')
        expect(labels).not.toContain('inc-900 plan review')
      })

      test('tells an implementor resumed on saved patches to read them in the tree and carry on from the next step', async () => {
        const prompt = promptOf(
          await runResumed('implement'),
          'inc-900 implement'
        ).replace(/\s+/g, ' ')

        expect(prompt).toContain(
          'THIS ATTEMPT RESUMES AT IMPLEMENT. An earlier attempt at inc-900 reached the implement stage, stopped at ladder-red, and its work was saved. The restore stage put it back in the tree from the saved patches.'
        )
        expect(prompt).toContain(
          'names the steps done and the next step. Carry on from that next step, as RESUMED WORK says: do not build the saved steps again, and do not assess the whole row again.'
        )
      })

      test('tells an implementor resumed on a wip commit to read it with git show, since the tree is clean', async () => {
        const run = await runBranch(
          {},
          {
            ...ROW,
            resumeAt: 'implement',
            attempt: {
              ...ATTEMPT,
              stage: 'implement',
              work: { kind: 'wip', branch: 'feat/x', sha: 'abc1234' }
            }
          },
          RESTORED,
          PLAN,
          ...AFTER_RESTORE.implement
        )
        const prompt = promptOf(run, 'inc-900 implement').replace(/\s+/g, ' ')

        expect(prompt).toContain(
          'It is committed and pushed, so the tree is clean and `git diff` shows none of it: the wip commit(s) abc1234 on `feat/x`. Read each with `git -C ~/ws/<repoPath> show <sha>`'
        )
      })

      const restoreRepoState = (...repos) =>
        `${JSON.stringify({ ok: true, result: { repos } })}\n`
      const NOT_RESTORED = {
        ...RESTORED,
        restored: false,
        green: false,
        repoState: restoreRepoState(
          { key: 'tests', changed: [] },
          {
            key: 'workspace',
            changed: [{ status: '??', path: 'workareas/' }]
          }
        )
      }

      test('builds from the top when the preserved work is not on this machine', async () => {
        const run = await runResumed('ladder', {
          restored: NOT_RESTORED,
          dropsTo: 'build'
        })

        expect(labelsOf(run)).toContain('inc-900 plan')
        expect(run.logs).toContain(
          'inc-900: the attempt that reached the ladder stage is not here — building it from the top'
        )
      })

      test('stops the row when a restore that gave up left a tree dirty, before the main sync reads it', async () => {
        const run = await runBranch(
          {},
          { ...ROW, resumeAt: 'ladder', attempt: ATTEMPT },
          {
            ...NOT_RESTORED,
            summary: 'a conflict it could not settle',
            repoState: restoreRepoState(
              { key: 'tests', changed: [] },
              {
                key: 'workspace',
                changed: [
                  { status: '??', path: 'workareas/' },
                  { status: 'UU', path: 'tim/src/words-list.test.js' }
                ]
              }
            )
          }
        )

        expect({
          stopped: run.result.stopped,
          outcome: run.result.increments[0].outcome,
          synced: labelsOf(run).includes('inc-900 main sync')
        }).toEqual({
          stopped: {
            reason: 'restore-left-dirty',
            detail:
              'inc-900: the restore gave up and left trees dirty, so building from the top would start on them: workspace has 1 uncommitted path(s), tim/src/words-list.test.js. a conflict it could not settle'
          },
          outcome: 'restore-left-dirty',
          synced: false
        })
      })

      test('stops the row when a restore that gave up reports no repo-state', async () => {
        const run = await runBranch(
          {},
          { ...ROW, resumeAt: 'ladder', attempt: ATTEMPT },
          { ...RESTORED, restored: false, green: false }
        )

        expect(run.result.stopped?.reason).toBe('restore-left-dirty')
      })

      test('builds from the top when a restore that applied nothing gave up with no repo-state', async () => {
        const run = await runBranch(
          {},
          {
            ...ROW,
            resumeAt: 'ladder',
            attempt: { ...ATTEMPT, work: { kind: 'wip', sha: 'abc1234' } }
          },
          { ...RESTORED, restored: false, green: false },
          BASELINE,
          PLAN,
          ...AFTER_RESTORE.implement
        )

        expect({
          stoppedBy: run.result.stopped?.reason,
          planned: labelsOf(run).includes('inc-900 plan'),
          asksForRepoState: promptOf(run, 'inc-900 restore').includes(
            'tim workspace repo-state'
          )
        }).toEqual({
          stoppedBy: 'count-reached',
          planned: true,
          asksForRepoState: false
        })
      })

      test('tells the restore stage to resolve a conflict as drift, by the main sync’s own rules', async () => {
        const prompt = promptOf(await runResumed('ladder'), 'inc-900 restore')

        expect({
          drift: prompt.includes(
            'DRIFT. A conflict while putting the work back means the branch moved after the work was saved.'
          ),
          stashBase: prompt.includes(
            '`git -C <tree> log --oneline <result.ref>^1..HEAD -- <path>`'
          ),
          patchSince: prompt.includes(
            '`git -C <tree> log --oneline --since=2026-10-30T11:00:00Z -- <path>`'
          ),
          sharedRules: prompt.includes(
            "- The saved work's own feature work against a refactor on HEAD → keep the saved work's behaviour expressed the way HEAD now"
          ),
          staged: prompt.includes(
            'Then `git -C <tree> add -- <path>` for each path you resolved, so `git -C <tree> diff --name-only --diff-filter=U`'
          ),
          retriesThreeWay: prompt.includes(
            'Apply it once more with `--3way` added'
          ),
          stashConflictIsDrift: prompt.includes(
            'A conflict is drift: resolve it as DRIFT below.'
          )
        }).toEqual({
          drift: true,
          stashBase: true,
          patchSince: true,
          sharedRules: true,
          staged: true,
          retriesThreeWay: true,
          stashConflictIsDrift: true
        })
      })

      test('tells the restore stage to leave clean trees when it gives up, only once the record is proved still there', async () => {
        const prompt = promptOf(await runResumed('ladder'), 'inc-900 restore')

        expect({
          provesRecord: prompt.includes(
            'FIRST prove the record of the work is still there, because once the trees are clean it is the only copy'
          ),
          restoresRepo: prompt.includes(
            '`git -C ~/ws/<repoPath> restore --source=HEAD --staged --worktree -- .`'
          ),
          workspacePathsOnly: prompt.includes(
            '`git -C ~/ws stash show --name-only --include-untracked --no-renames <result.ref>`'
          ),
          neverDrops: prompt.includes('Never drop or pop a stash'),
          reportsState: prompt.includes(
            '`tim workspace repo-state --repos tests:repos/trade-imports-ins-tests,workspace:. --workspace ~/ws --json >'
          )
        }).toEqual({
          provesRecord: true,
          restoresRepo: true,
          workspacePathsOnly: true,
          neverDrops: true,
          reportsState: true
        })
      })

      test('looks a stash up on the run branch when the recorded stash branch is empty', async () => {
        const run = await runBranch(
          {},
          {
            ...ROW,
            resumeAt: 'ladder',
            attempt: { ...ATTEMPT, work: { ...ATTEMPT.work, stashBranch: '' } }
          },
          RESTORED,
          PLAN,
          ...AFTER_RESTORE.ladder
        )

        expect(promptOf(run, 'inc-900 restore')).toContain(
          `tim build preserved-stash --name failed-inc-900 --branch ${WORKING_BRANCH} `
        )
      })

      test('requires the branch stage to report the attempt beside the stage it resumes at', async () => {
        const { schema } = optionsOf(
          await runResumed('ladder'),
          'inc-900 branch'
        )

        expect({
          required: schema.required.includes('attempt'),
          allowsNull: schema.properties.attempt.type
        }).toEqual({ required: true, allowsNull: ['object', 'null'] })
      })

      test('builds from the top when the branch stage names a resume stage but carries no attempt', async () => {
        const run = await runBranch(
          {},
          { ...ROW, resumeAt: 'ladder' },
          BASELINE,
          PLAN,
          ...AFTER_RESTORE.implement
        )

        expect({
          status: run.status,
          planned: labelsOf(run).includes('inc-900 plan'),
          restored: labelsOf(run).includes('inc-900 restore')
        }).toEqual({ status: 'returned', planned: true, restored: false })
        expect(run.logs).toContain(
          'inc-900: resuming at ladder needs an attempt record, and none came back — building it from the top'
        )
      })

      test('sends restored work that will not go green to the implementor, not to the reviewers', async () => {
        const run = await runResumed('ladder', {
          restored: { ...RESTORED, green: false },
          dropsTo: 'implement'
        })

        expect(labelsOf(run)).toContain('inc-900 implement')
        expect(labelsOf(run)).not.toContain('inc-900 plan')
        expect(run.logs).toContain(
          'inc-900: the restored attempt is red on the cheap gate phases — resuming at implement rather than ladder'
        )
      })

      test('asks the restore stage for the unit and FIT phases only, one call each', async () => {
        const prompt = promptOf(await runResumed('ladder'), 'inc-900 restore')

        expect(prompt).toContain('--phase unit')
        expect(prompt).toContain('--phase fit')
        expect(prompt).not.toContain('--phase e2e')
        expect(prompt).not.toContain('--phase all')
      })

      test('runs the restore gate on the repos rows still to build work in only', async () => {
        const prompt = promptOf(await runResumed('ladder'), 'inc-900 restore')

        expect(
          [
            ...prompt.matchAll(
              /`tim build gate shared\/args-fixture [^`]*?((?: --repo \w+)*) --with-workspace-changes --result/g
            )
          ].map((match) => match[1])
        ).toEqual([' --repo tests', ' --repo tests'])
      })

      test('tells the restore stage which patches to apply, and to refuse a half-applied tree', async () => {
        const prompt = promptOf(await runResumed('ladder'), 'inc-900 restore')

        expect(prompt).toContain('logs/inc-900-preserve-tests.staged.patch')
        expect(prompt).toContain('apply --index')
        expect(prompt).toContain('never edit a patch to make it apply')
      })

      test("tells the restore stage to apply the attempt's stashed workspace code onto a workspace with none of its own", async () => {
        const prompt = promptOf(await runResumed('ladder'), 'inc-900 restore')

        expect(prompt).toContain(
          [
            "   e. PUT THE WORKSPACE'S OWN CODE BACK. The attempt's changes to tim, docs and skills live in the workspace too, and",
            `      the preserve stage stashed them on \`${WORKING_BRANCH}\` as \`failed-inc-900-workspace\`. First \`tim build workspace-changes --workspace ~/ws --json\` must list`,
            "      nothing: a change there now is somebody else's, so report restored:false naming it, and apply nothing. Then",
            `      find the stash with \`tim build preserved-stash --name failed-inc-900-workspace --branch ${WORKING_BRANCH} --workspace ~/ws --json\` and apply it with`,
            '      `git -C ~/ws stash apply <result.ref>`. A `result.ref` of null means the attempt changed no workspace'
          ].join('\n')
        )
        expect(prompt).toContain(
          '   Add every path `tim build workspace-changes --workspace ~/ws --json` lists, each written `workspace:<path>`.'
        )
      })

      test('tells the restore stage to find the spec stash through tim, on the run branch, never from the stash list', async () => {
        const prompt = promptOf(await runResumed('ladder'), 'inc-900 restore')

        expect({
          findsSpec: prompt.includes(
            `\`tim build preserved-stash --name failed-inc-900 --branch ${WORKING_BRANCH} --workspace ~/ws --json\``
          ),
          readsListItself: prompt.includes(
            'find the stash in `git -C ~/ws stash list`'
          ),
          refusesSeveral: prompt.includes(
            'When it exits non-zero for any reason (more than one\n   stash matches, a usage error, an unknown failure), report restored:false quoting tim, which names every ref it\n   found, and apply nothing more.'
          )
        }).toEqual({
          findsSpec: true,
          readsListItself: false,
          refusesSeveral: true
        })
      })

      test('finds both stashes on the branch the preserve stage recorded them on', async () => {
        const stashBranch = 'feat/NO_JIRA-recorded-branch'
        const run = await runBranch(
          {},
          {
            ...ROW,
            resumeAt: 'ladder',
            attempt: { ...ATTEMPT, work: { ...ATTEMPT.work, stashBranch } }
          },
          RESTORED,
          PLAN,
          ...AFTER_RESTORE.ladder
        )
        const prompt = promptOf(run, 'inc-900 restore')

        expect(
          [
            ...prompt.matchAll(
              /tim build preserved-stash --name (\S+) --branch (\S+) /g
            )
          ].map(([, name, branch]) => `${name} on ${branch}`)
        ).toEqual([
          `failed-inc-900 on ${stashBranch}`,
          `failed-inc-900-workspace on ${stashBranch}`
        ])
      })

      test('gives the resumed ladder the restore gate as its comparison point', async () => {
        const prompt = promptOf(await runResumed('ladder'), 'inc-900 ladder')

        expect(prompt).toContain(
          'THE RESTORE GATE, run on the restored work before this ladder'
        )
        expect(prompt).toContain('tests lint (unit): green')
        expect(prompt).toContain(
          'there is no pre-change baseline from this launch'
        )
      })

      test('tells a resumed row’s reviewers that the earlier implementor’s notes are gone', async () => {
        const prompt = promptOf(
          await runResumed('review'),
          'inc-900 consistency'
        )

        expect(prompt).toContain(
          "the implementor's own notes are not available"
        )
      })

      test('restores against the cheap phases the row itself owes, not every cheap phase', async () => {
        const run = await runBranch(
          {},
          {
            ...ROW,
            gatePhases: ['unit'],
            resumeAt: 'ladder',
            attempt: ATTEMPT
          },
          RESTORED,
          PLAN,
          ...AFTER_RESTORE.ladder
        )
        const prompt = promptOf(run, 'inc-900 restore')

        expect(prompt).toContain('--phase unit')
        expect(prompt).not.toContain('--phase fit')
      })

      test('names the stage a landed row resumed from', async () => {
        const run = await runResumed('ladder')

        expect(run.result.increments[0]).toMatchObject({
          id: 'inc-900',
          outcome: 'landed',
          resumedFrom: 'ladder'
        })
      })

      test('leaves resumedFrom out of a row built from the top', async () => {
        const run = await runMergeRow(FOUND, CI_GREEN, MARKED_DONE, NO_GATE)

        expect(run.result.increments[0]).not.toHaveProperty('resumedFrom')
      })

      test('lets resumeFrom force a row with a recorded attempt back to the top', async () => {
        const run = await runBranch(
          { resumeFrom: 'build' },
          { ...ROW, resumeAt: 'ladder', attempt: ATTEMPT },
          BASELINE,
          PLAN,
          ...AFTER_RESTORE.implement
        )

        expect(labelsOf(run)).toContain('inc-900 plan')
        expect(labelsOf(run)).not.toContain('inc-900 restore')
      })

      test('runs no restore stage for a row with nothing recorded', async () => {
        const labels = labelsOf(
          await runMergeRow(FOUND, CI_GREEN, MARKED_DONE, NO_GATE)
        )

        expect(labels).not.toContain('inc-900 restore')
        expect(labels).not.toContain('inc-900 plan read')
      })

      test('asks the branch stage for the attempt alongside the commit and the pull requests', async () => {
        const prompt = promptOf(await runMergeRow(null), 'inc-900 branch')

        expect(prompt).toContain(
          '{repos, merge, gatePhases, awaitCi, rigour, commit, prs, attempt}'
        )
      })

      test('tells the branch stage how to report the row’s rigour', async () => {
        const prompt = promptOf(await runMergeRow(null), 'inc-900 branch')

        expect(prompt).toContain(
          '- rigour: verbatim when it is full, standard or fast. Leave it out when it is null or absent.'
        )
      })

      test('tells the branch stage how an attempt becomes a resume point', async () => {
        const prompt = promptOf(await runMergeRow(null), 'inc-900 branch')

        expect(prompt).toContain(
          'Otherwise `attempt` set, with `planReviewed` true and a `stage` of implement, review or ladder → that stage'
        )
      })

      test('asserts the row’s repos, or every configured repo when it names none, are on the branch and fast-forwards them, creating nothing', async () => {
        const prompt = promptOf(await runMergeRow(null), 'inc-900 branch')

        expect(prompt).toContain(
          `git -C ~/ws/<repoPath> merge --ff-only origin/${WORKING_BRANCH}`
        )
        expect(prompt).toContain(
          "STEP 2 — EVERY REPO A ROW STILL TO BUILD WORKS IN, not only this row's: none.\nAdd any repo of this row's `repos` from STEP 1 that list leaves out, and every configured repo,\nins `~/ws/repos/trade-imports-ins-frontend`, animals `~/ws/repos/trade-imports-animals-frontend`, plants `~/ws/repos/trade-imports-plants-frontend`, tests `~/ws/repos/trade-imports-ins-tests`, when the row has no `repos` (null or absent)."
        )
        expect(prompt).not.toContain('checkout -b')
      })

      test('holds the repos rows still to build work in to the branch, and leaves the rest as they are', async () => {
        const run = await runLoop(scriptPath, {
          args: BRANCH_ARGS,
          answers: [WORKSPACE_ANSWER, ONLY_TESTS_LEFT_TO_BUILD, null]
        })
        const prompt = promptOf(run, 'inc-900 branch')

        expect(prompt).toContain(
          "STEP 2 — EVERY REPO A ROW STILL TO BUILD WORKS IN, not only this row's: tests `~/ws/repos/trade-imports-ins-tests`."
        )
        expect(prompt).toContain(
          `No row still to build works in ins, animals, plants. The launch checked each is on ${WORKING_BRANCH}, or on main with no open pull\nrequest for ${WORKING_BRANCH}: leave it as it is, and do not check, fetch or report it, unless this row's \`repos\` names it.`
        )
      })

      test('brings main only into the repos rows still to build work in and the workspace', async () => {
        const run = await runLoop(scriptPath, {
          args: BRANCH_ARGS,
          answers: [WORKSPACE_ANSWER, ONLY_TESTS_LEFT_TO_BUILD, MERGE_ROW, null]
        })
        const prompt = promptOf(run, 'inc-900 main sync')

        expect(prompt).toContain(
          'THE REPOS:\n- tests (`~/ws/repos/trade-imports-ins-tests`)\n- workspace (`~/ws`)\nFor EACH'
        )
      })

      test('checks the baseline’s branch only in the repos rows still to build work in', async () => {
        const run = await runLoop(scriptPath, {
          args: BRANCH_ARGS,
          answers: [
            WORKSPACE_ANSWER,
            ONLY_TESTS_LEFT_TO_BUILD,
            MERGE_ROW,
            BASELINE,
            null
          ]
        })
        const prompt = promptOf(run, 'inc-900 baseline')

        expect(prompt).toContain(
          `1. THE BRANCH. Every repo a row still to build works in, tests \`~/ws/repos/trade-imports-ins-tests\`, must be on\n   \`${WORKING_BRANCH}\``
        )
        expect(prompt).toContain(
          `   No row still to build works in ins, animals, plants. Their branch is not checked here: the launch checked each is on\n   \`${WORKING_BRANCH}\`, or on main with no open pull request for it.`
        )
      })

      describe('landing while only done rows built the repos on main', () => {
        const repoState = (...repos) =>
          `${JSON.stringify({ ok: true, result: { repos } })}\n`
        const onMain = (key, dirty = false) => ({
          key,
          branch: 'main',
          onBranch: false,
          dirty
        })
        const TESTS_ON_THE_BRANCH = {
          key: 'tests',
          branch: WORKING_BRANCH,
          onBranch: true,
          dirty: true
        }
        const guardReading = (...repos) => ({
          ok: true,
          summary: 'tests is on the branch',
          repoState: repoState(...repos)
        })
        const STAGES = {
          workspace: WORKSPACE_ANSWER,
          preflight: ONLY_TESTS_LEFT_TO_BUILD,
          'inc-900 branch': ROW,
          'inc-900 main sync': MAIN_SYNC,
          'inc-900 baseline': BASELINE,
          'inc-900 plan': PLAN,
          'inc-900 implement': IMPLEMENTED,
          'inc-900 ladder': GREEN_LADDER,
          'inc-900 branch-guard:land': guardReading(
            onMain('ins'),
            onMain('animals'),
            onMain('plants'),
            TESTS_ON_THE_BRANCH
          ),
          'inc-900 land': LANDED,
          'inc-900 preserve': { ok: true, summary: 'patches saved' },
          'inc-900 pr': FOUND,
          'inc-900 ci watch': CI_GREEN,
          'inc-900 done': MARKED_DONE,
          'inc-900 gate check': NO_GATE
        }
        const runToLand = (overrides = {}) =>
          runLoop(scriptPath, {
            args: BRANCH_ARGS,
            answers: (prompt, { label }) => {
              const answers = { ...STAGES, ...overrides }
              if (Object.hasOwn(answers, label)) return answers[label]
              return /^inc-900 (style:|review:|consistency$)/.test(label)
                ? NO_FINDINGS
                : null
            }
          })

        test('lands the row and finds its pull request, leaving the clean repos on main alone', async () => {
          const run = await runToLand()

          expect({
            stages: labelsOf(run).filter((label) =>
              ['inc-900 land', 'inc-900 pr', 'inc-900 preserve'].includes(label)
            ),
            offBranch: run.result.increments.some(
              (increment) => increment.outcome === 'off-branch'
            )
          }).toEqual({
            stages: ['inc-900 land', 'inc-900 pr'],
            offBranch: false
          })
        })

        test('has the branch guard hold only the repos rows still to build work in to the branch', async () => {
          const prompt = promptOf(
            await runToLand(),
            'inc-900 branch-guard:land'
          )

          expect(prompt).toContain(
            '- The repos of the rows still to build, this row included: tests. Every one is a repo to check.\n- The repos outside the rows still to build, this row included: ins, animals, plants.'
          )
        })

        test('stops off-branch when a repo only done rows built is dirty off the branch', async () => {
          const run = await runToLand({
            'inc-900 branch-guard:land': guardReading(
              onMain('ins'),
              onMain('animals', true),
              onMain('plants'),
              TESTS_ON_THE_BRANCH
            )
          })

          expect({
            outcome: run.result.increments[0].outcome,
            detail: run.result.increments[0].detail,
            landRan: labelsOf(run).includes('inc-900 land')
          }).toEqual({
            outcome: 'off-branch',
            detail:
              'animals is on main, by tim workspace repo-state. tests is on the branch',
            landRan: false
          })
        })

        const ONLY_PLANTS_LEFT_TO_BUILD = {
          ...ONLY_TESTS_LEFT_TO_BUILD,
          todoRows: [{ id: 'inc-900', repos: ['plants'], rigour: null }],
          branchStates: [
            { key: 'ins', branch: 'main', openPr: false },
            { key: 'animals', branch: 'main', openPr: false },
            { key: 'plants', branch: WORKING_BRANCH, openPr: true },
            { key: 'tests', branch: 'main', openPr: false }
          ]
        }
        const runPlantsRowWith = (args) =>
          runLoop(scriptPath, {
            args: { ...BRANCH_ARGS, ...args },
            answers: (prompt, { label }) => {
              const answers = {
                ...STAGES,
                preflight: ONLY_PLANTS_LEFT_TO_BUILD,
                'inc-900 branch': {
                  ...ROW,
                  repos: ['plants'],
                  heads: [{ repo: 'plants', head: 'abc1234' }]
                },
                'inc-900 plan': { ...PLAN, repos: ['plants'] },
                'inc-900 implement': {
                  ...IMPLEMENTED,
                  changedFiles: ['plants:src/auth.js']
                }
              }
              if (Object.hasOwn(answers, label)) return answers[label]
              return /^inc-900 (style:|review:|consistency$)/.test(label)
                ? NO_FINDINGS
                : null
            }
          })
        const ladderGateRepoFlags = (run) =>
          promptOf(run, 'inc-900 ladder').match(
            /tim build gate shared\/args-fixture --phase \w+ [^`]*?((?: --repo \w+)*) --with-workspace-changes --narrow-stack/
          )[1]

        test('gates the ladder on the repos rows still to build work in, and not on the clean repos on main', async () => {
          const run = await runToLand()

          expect(ladderGateRepoFlags(run)).toBe(' --repo tests')
        })

        test('keeps the end-to-end suite’s repo in a local end-to-end gate when no row still to build works there', async () => {
          const run = await runPlantsRowWith({ e2e: 'local' })

          expect(ladderGateRepoFlags(run)).toBe(' --repo plants --repo tests')
        })

        test('gates only the repos rows still to build work in when the pull requests or targeted runs prove end to end', async () => {
          const run = await runPlantsRowWith({ e2e: 'targeted' })

          expect(ladderGateRepoFlags(run)).toBe(' --repo plants')
        })

        test('tells the land stage to push only repos on the branch', async () => {
          const prompt = promptOf(await runToLand(), 'inc-900 land')

          expect(prompt).toContain(
            'Leave a clean repo on any other branch alone: no row still to build works there.'
          )
        })

        describe("a row that changes the workspace's own code as well", () => {
          const CODE_COMMITTED = {
            ok: true,
            markedDone: true,
            workspaceCodeCommit: 'eee5555',
            workspacePushed: true,
            workspaceCommit: 'ddd4444',
            summary: 'committed tim, recorded the row and pushed'
          }

          test('tells the implementor to leave its workspace edits unstaged, for the gate to prove and the done stage to commit', async () => {
            const prompt = promptOf(await runToLand(), 'inc-900 implement')

            expect(prompt).toContain(
              "THE WORKSPACE'S OWN CODE: any row may change the workspace repo as well — tim, docs, skills. Leave those edits in the\nworking tree, never staged or committed, and report each as `workspace:<path relative to the workspace root>`.\nEvery gate command carries `--with-workspace-changes`, so the gate runs tim's own rungs whenever the workspace has a\nchange of its own, and the done stage commits and pushes every file `tim build workspace-changes` lists with the row."
            )
          })

          test('has the done stage commit every file the workspace changed outside its run state, by explicit path, before the record', async () => {
            const prompt = promptOf(await runToLand(), 'inc-900 done')

            expect(prompt).toContain(
              "3. COMMIT THE WORKSPACE'S OWN CHANGES. Run `tim build workspace-changes --workspace ~/ws --json`. Its `result.paths` are the files changed\n   in the workspace outside `workareas/` and `openspec/`, deletions included: every tracked change, and every untracked\n   file under tim, docs, `.claude/`, `config/` or `tools/`. The main sync found none at the start of the row, so they\n   are the row's. The gate already ran tim's rungs against them. Take `result.paths`."
            )
            expect(prompt).toContain(
              '`git -C ~/ws commit -m "<type>(args-fixture): <the increment\'s title> (inc-900)" -- <every path you staged>`'
            )
          })

          test('has the done stage push the workspace only once it has committed code of its own', async () => {
            const prompt = promptOf(await runToLand(), 'inc-900 done')

            expect(prompt).toContain(
              `5. PUSH, only when step 3 made a commit: \`git -C ~/ws push origin ${WORKING_BRANCH}\`, so the workspace's pull request\n   carries the code the row's other repos now depend on. The push carries step 4's record commit with it. Report\n   workspacePushed. When step 3 made no commit, push nothing: the record stays local, as every row's does.`
            )
          })

          test('has the main sync refuse a workspace whose own code already has changes', async () => {
            const prompt = promptOf(await runToLand(), 'inc-900 main sync')

            expect(prompt).toContain(
              "Then\n   `tim build workspace-changes --workspace ~/ws --json`, whose `result.paths` must be empty: an untracked file under tim, docs,\n   `.claude/`, `config/` or `tools/` would otherwise be committed with this row's own workspace changes. When it\n   lists any, outcome:failed naming them, and touch nothing."
            )
          })

          test('reports the commit that carries the workspace’s own changes beside the one that records the row', async () => {
            const run = await runToLand({ 'inc-900 done': CODE_COMMITTED })

            expect(run.result.increments[0]).toMatchObject({
              outcome: 'landed',
              workspaceCodeCommit: 'eee5555',
              workspaceCommit: 'ddd4444'
            })
          })

          test('stops at done-failed, saying to commit and push the workspace, when the push is refused', async () => {
            const run = await runToLand({
              'inc-900 done': {
                ok: false,
                markedDone: true,
                workspaceCodeCommit: 'eee5555',
                workspacePushed: false,
                summary: 'git push refused: the remote has work you do not'
              }
            })

            expect(run.result.stopped).toEqual({
              reason: 'done-failed',
              detail: `inc-900: git push refused: the remote has work you do not. The row is marked done, but the workspace is not committed and pushed: commit workareas/shared/args-fixture/backlog.json, workareas/shared/args-fixture/plans/inc-900.md and every path \`tim build workspace-changes --workspace ~/ws --json\` lists, by explicit path on ${WORKING_BRANCH}, and push it before the next run, or its main sync finds the workspace dirty`
            })
          })
        })
      })

      test('runs only the gate phases the row owes, one call each under the run’s lease, on the repos rows still to build work in, stopping at the first red', async () => {
        const prompt = promptOf(await runMergeRow(null), 'inc-900 baseline')

        expect(prompt).toContain(
          [
            `   1. \`tim build gate shared/args-fixture --phase unit --e2e local --workspace ~/ws --json --logs ~/ws/workareas/shared/args-fixture/logs/inc-900-baseline --holder "${RUN_ID}" --repo tests --with-workspace-changes --result ~/ws/workareas/shared/args-fixture/logs/inc-900-baseline/gate-result-unit.json --detach\``,
            `   2. \`tim build gate shared/args-fixture --phase fit --e2e local --workspace ~/ws --json --logs ~/ws/workareas/shared/args-fixture/logs/inc-900-baseline --holder "${RUN_ID}" --repo tests --with-workspace-changes --result ~/ws/workareas/shared/args-fixture/logs/inc-900-baseline/gate-result-fit.json --detach\``,
            '   Stop after the first one that comes back red'
          ].join('\n')
        )
        expect(prompt).not.toContain('--phase e2e')
        expect(prompt).not.toContain('--phase all')
      })

      test('sends the baseline to the branch’s pull requests for its e2e evidence when they prove e2e', async () => {
        const run = await runBranch({ e2e: 'ci' }, MERGE_ROW)

        expect(promptOf(run, 'inc-900 baseline')).toContain(
          "THE E2E EVIDENCE IS THIS BRANCH'S LAST COMPLETED PULL REQUEST CHECK RUN"
        )
      })

      test('tells the gate to leave e2e to CI when the pull requests prove it', async () => {
        const run = await runBranch({ e2e: 'ci' }, MERGE_ROW)

        expect(promptOf(run, 'inc-900 baseline')).toContain(
          `\`tim build gate shared/args-fixture --phase unit --e2e ci --workspace ~/ws --json`
        )
      })

      test('leaves the baseline no pull-request evidence step when e2e is proved locally', async () => {
        const run = await runBranch({ e2e: 'local' }, MERGE_ROW)

        expect(promptOf(run, 'inc-900 baseline')).not.toContain(
          'THE E2E EVIDENCE IS'
        )
      })

      test('runs no gate at all when the baseline comes from the pull requests', async () => {
        const run = await runBranch({ e2e: 'targeted' }, MERGE_ROW)
        const prompt = promptOf(run, 'inc-900 baseline')

        expect({
          anyGateCommand: prompt.includes('tim build gate shared/'),
          wholeGate: prompt.includes('--phase all'),
          unit: prompt.includes('--phase unit')
        }).toEqual({ anyGateCommand: false, wholeGate: false, unit: false })
      })

      test('gives the pull-request baseline the watcher’s own check reading, not a shorter copy', async () => {
        const run = await runBranch({ e2e: 'targeted' }, MERGE_ROW)
        const prompt = promptOf(run, 'inc-900 baseline')

        expect(prompt).toContain('WAIT ON ITS CHECKS, then read their verdict')
        expect(prompt).toContain('A STALE ROLLUP IS NOT A FAILURE')
        expect(prompt).toContain('no checks reported')
      })

      test('does not redden the next row’s baseline for a failure an earlier row recorded as the base’s', async () => {
        const run = await runBranch({ e2e: 'targeted' }, MERGE_ROW)
        const prompt = promptOf(run, 'inc-900 baseline')

        expect(prompt).toContain('WHOSE FAILURE IS IT?')
        expect(prompt).toContain(
          'an earlier row of this very run may\n   already have left it red for exactly that reason'
        )
      })

      test('asks the pull-request baseline only for the repos the row builds', async () => {
        const run = await runBranch({ e2e: 'targeted' }, MERGE_ROW)
        const prompt = promptOf(run, 'inc-900 baseline')

        expect(prompt).toContain('tests (DEFRA/trade-imports-ins-tests)')
        expect(prompt).not.toContain(
          'frontend (DEFRA/trade-imports-animals-frontend)'
        )
      })

      test('tells the ladder to skip a plan check needing the stack, and to carry on, when e2e is proved in CI', async () => {
        const prompt = promptOf(
          await runMergeRowWith({ e2e: 'ci' }),
          'inc-900 ladder'
        ).replace(/\s+/g, ' ')

        expect(prompt).toContain(
          'SKIP a check that needs the workspace stack up'
        )
        expect(prompt).toContain(
          'is NOT a failure: never put one in failures[]'
        )
        expect(prompt).toContain(
          'CARRY ON through every rung below — a skipped check never ends the ladder'
        )
        expect(prompt).not.toContain(
          'runs against the stack the run holds, as THE WORKSPACE STACK below says'
        )
      })

      test('tells the ladder to run a plan check needing the stack against the run’s own stack when e2e is local', async () => {
        const prompt = promptOf(
          await runMergeRowWith({ e2e: 'local' }),
          'inc-900 ladder'
        ).replace(/\s+/g, ' ')

        expect(prompt).toContain(
          'runs against the stack the run holds, as THE WORKSPACE STACK below says'
        )
        expect(prompt).not.toContain('SKIP a check that needs')
      })

      test('holds the machine awake from before the gate until the ladder reports, green or red', async () => {
        const prompt = promptOf(await runMergeRow(null), 'inc-900 ladder')
        const hold =
          'tim build awake ~/ws/workareas/shared/args-fixture/logs/inc-900-ladder/awake.json --workspace ~/ws --json'
        const release =
          'tim build awake ~/ws/workareas/shared/args-fixture/logs/inc-900-ladder/awake.json --release --workspace ~/ws --json'

        expect({
          holdsBeforeTheGate:
            prompt.indexOf(hold) < prompt.indexOf('1. THE GATE.'),
          releasesLast:
            prompt.indexOf(
              `LAST, before you report, green or red: \`${release}\``
            ) > prompt.indexOf('1. THE GATE.')
        }).toEqual({ holdsBeforeTheGate: true, releasesLast: true })
        expect(prompt).toContain(
          `0. KEEP THE MACHINE AWAKE. First of all, one Bash call: \`${hold}\``
        )
      })

      test('runs every phase the row owes in the ladder, even after a red one', async () => {
        const prompt = promptOf(await runMergeRow(null), 'inc-900 ladder')

        expect(prompt).toContain(
          'Run every one, even after a red one, so you have the whole picture before you repair anything.'
        )
        expect(prompt).not.toContain('--phase all')
      })

      test('starts the merge itself, without committing, before the implementor', async () => {
        const prompt = promptOf(await runMergeRow(null), 'inc-900 merge start')

        expect(prompt).toContain(
          'git -C ~/ws/<repoPath> merge --no-ff --no-commit <ref>'
        )
        expect(prompt).toContain(
          '- tests (`~/ws/repos/trade-imports-ins-tests`): merge `origin/main`'
        )
      })

      test('tells the implementor and the reviewers a merge is in progress', async () => {
        const run = await runMergeRow(null)

        expect(promptOf(run, 'inc-900 implement')).toContain(
          'THE MERGE IS YOURS TO RESOLVE'
        )
        expect(promptOf(run, 'inc-900 review:tests-javascript')).toContain(
          'shows the merge result against the PRE-MERGE HEAD'
        )
      })

      test('tells the ladder the end-to-end proof is another row’s when the row leaves out e2e', async () => {
        const prompt = promptOf(await runMergeRow(null), 'inc-900 ladder')

        expect(prompt).toContain(
          'gatePhases leave out e2e: its end-to-end proof belongs to another row, so do not fail it for want of one.'
        )
        expect(prompt).not.toContain('--phase e2e')
      })

      test('lands the merge as a two-parent commit and pushes it by a fully qualified refspec', async () => {
        const prompt = promptOf(await runMergeRow(null), 'inc-900 land')

        expect(prompt).toContain(
          `git -C ~/ws/<repoPath> push origin refs/heads/${WORKING_BRANCH}:refs/heads/${WORKING_BRANCH}`
        )
        expect(prompt).toContain('rev-list --parents -n 1 HEAD')
        expect(prompt).toContain('Never `--squash`')
      })

      test('pushes the tests repo first and waits for its branch image before pushing the rest', async () => {
        const prompt = promptOf(await runMergeRow(null), 'inc-900 land')

        expect({
          first: prompt.includes(
            'a. Push tests before every other repo, whatever order a list gives.'
          ),
          listsPublish: prompt.includes(
            'gh run list --repo DEFRA/trade-imports-ins-tests --workflow publish-branch.yml --commit <sha>'
          ),
          waits: prompt.includes(
            'gh run watch <run-id> --repo DEFRA/trade-imports-ins-tests --exit-status > ~/ws/workareas/shared/args-fixture/logs/inc-900-tests-image.log 2>&1'
          ),
          thenTheRest: prompt.includes('e. Only then push the other repos.')
        }).toEqual({
          first: true,
          listsPublish: true,
          waits: true,
          thenTheRest: true
        })
      })

      test('posts no spec diff comment, since this lifecycle has no Jira', async () => {
        const run = await runMergeRow(FOUND, CI_GREEN, MARKED_DONE, NO_GATE)

        expect({
          outcome: run.result.increments[0].outcome,
          specDiff: labelsOf(run).filter((label) => label.includes('spec diff'))
        }).toEqual({ outcome: 'landed', specDiff: [] })
      })

      test('finds the open PR and never raises, edits or merges one', async () => {
        const run = await runMergeRow(FOUND, CI_GREEN, MARKED_DONE, NO_GATE)
        const prompt = promptOf(run, 'inc-900 pr')

        expect(prompt).toContain(
          `gh pr list --repo <ghRepo> --head ${WORKING_BRANCH} --state open`
        )
        const touchesAPr = run.agents
          .filter(({ prompt: text }) =>
            /gh pr (create|edit|ready|merge)/.test(text)
          )
          .map(({ options }) => options.label)
        expect(touchesAPr).toEqual([])
      })

      test('pushes the workspace branch at the pull request stage, before CI is watched', async () => {
        const run = await runMergeRow(FOUND, CI_GREEN, MARKED_DONE, NO_GATE)
        const prompt = promptOf(run, 'inc-900 pr')

        expect({
          pushes: prompt.includes(
            `git -C ~/ws push origin refs/heads/${WORKING_BRANCH}:refs/heads/${WORKING_BRANCH}`
          ),
          beforeTheWatch:
            labelsOf(run).indexOf('inc-900 pr') <
            labelsOf(run).indexOf('inc-900 ci watch')
        }).toEqual({ pushes: true, beforeTheWatch: true })
      })

      test('stops with no-open-pr when a repo has no open PR for the branch', async () => {
        const run = await runMergeRow({
          ok: false,
          prs: [],
          missing: ['tests'],
          summary: 'no open PR in tests'
        })

        expect(run.result.stopped.reason).toBe('no-open-pr')
        expect(run.result.stopped.detail).toContain(
          `no open pull request for ${WORKING_BRANCH} in tests`
        )
      })

      // Twice now a prompt has asked an agent for a field its own schema
      // refused under additionalProperties:false — `phase: "ci"`, then
      // notOurs/onlyNotOurs — and each slipped past a read of the diff. This
      // closes the class: no agent may be told to report a field its schema
      // does not declare.
      test('asks no agent for a whose-failure field its schema would refuse', async () => {
        const run = await runMergeRow(FOUND, null)

        const asked = run.agents
          .filter(({ prompt }) => prompt.includes('report it in notOurs[]'))
          .map(({ options }) => ({
            label: options.label,
            notOurs: Boolean(options.schema?.properties?.notOurs),
            onlyNotOurs: Boolean(options.schema?.properties?.onlyNotOurs)
          }))

        expect(asked.length).toBeGreaterThan(0)
        for (const agent of asked) {
          expect(agent).toEqual({
            label: agent.label,
            notOurs: true,
            onlyNotOurs: true
          })
        }
      })

      test('reads mergeability before it waits on the checks', async () => {
        const prompt = promptOf(
          await runMergeRow(FOUND, null),
          'inc-900 ci watch'
        )

        expect(
          prompt.indexOf('gh pr view <url> --json mergeable,mergeStateStatus')
        ).toBeLessThan(
          prompt.indexOf('gh pr checks <number> --repo <owner/name> --watch')
        )
      })

      test('tells the watcher a rollup older than the head commit is unknown, not red', async () => {
        const prompt = promptOf(
          await runMergeRow(FOUND, null),
          'inc-900 ci watch'
        ).replace(/\s+/g, ' ')

        expect({
          named: prompt.includes('A STALE ROLLUP IS NOT A FAILURE'),
          reRuns: prompt.includes(
            'gh run rerun <run-id> --failed --repo <ghRepo>'
          ),
          spendsNoFixAttempt: prompt.includes(
            'A re-run spends a watch window, NEVER a fix attempt'
          ),
          capped: prompt.includes('at most 2 times per pr'),
          mixedIsStillRed: prompt.includes(
            '`SUMMARY: red` with some lines marked stale is a real red'
          ),
          keepsStaleOutOfFailures: prompt.includes(
            'Put only the checks NOT marked stale in failures[]'
          )
        }).toEqual({
          named: true,
          reRuns: true,
          spendsNoFixAttempt: true,
          capped: true,
          mixedIsStillRed: true,
          keepsStaleOutOfFailures: true
        })
      })

      describe('the checks verdict the watcher reads', () => {
        const recordedVerdicts = JSON.parse(
          readFileSync(
            join(
              dirname(fileURLToPath(import.meta.url)),
              '__fixtures__/pr-checks/bash-goldens.json'
            ),
            'utf8'
          )
        )
        const verdictWordOfExit = {
          0: 'green',
          1: 'red',
          2: 'pending',
          5: 'stale'
        }
        const listedChecksCases = Object.entries(recordedVerdicts).filter(
          ([, recorded]) => recorded.checks
        )

        const verdictFilterIn = (prompt) =>
          textBetween(
            prompt,
            "--json name,bucket,link,startedAt --jq '",
            "' > "
          )

        const verdictOf = (filter, { checks, headCommittedAt }) =>
          spawnSync(
            'jq',
            ['-r', filter.replace('HEAD_COMMITTED_AT', headCommittedAt)],
            { input: JSON.stringify(checks), encoding: 'utf8' }
          ).stdout

        const summaryWordOf = (output) => output.match(/^SUMMARY: (\w+)/m)?.[1]

        test.each(listedChecksCases)(
          'gives the recorded decision for %s',
          async (_, recorded) => {
            const prompt = promptOf(
              await runMergeRow(FOUND, null),
              'inc-900 ci watch'
            )

            expect(
              summaryWordOf(verdictOf(verdictFilterIn(prompt), recorded))
            ).toBe(verdictWordOfExit[recorded.bash.exit])
          }
        )

        test.each(
          listedChecksCases.filter(([, recorded]) => recorded.bash.exit !== 2)
        )('prints the recorded lines for %s', async (_, recorded) => {
          const prompt = promptOf(
            await runMergeRow(FOUND, null),
            'inc-900 ci watch'
          )

          expect(verdictOf(verdictFilterIn(prompt), recorded)).toBe(
            recorded.bash.stdout
          )
        })

        test('says it is red while a check on the current head failed and others still run', async () => {
          const prompt = promptOf(
            await runMergeRow(FOUND, null),
            'inc-900 ci watch'
          )
          const { red } = recordedVerdicts
          const stillRunning = {
            ...red,
            checks: [...red.checks, { ...red.checks[0], bucket: 'pending' }]
          }

          expect(
            summaryWordOf(verdictOf(verdictFilterIn(prompt), stillRunning))
          ).toBe('red')
        })

        const watchCommandIn = (prompt) =>
          textBetween(prompt, 'running this exactly:', 'Its exit code')
            .trim()
            .replace(/^`|`$/g, '')

        const watchAgainstStubGh = (
          prompt,
          { reportsNoChecksFor, noChecksMessage }
        ) => {
          const dir = mkdtempSync(join(tmpdir(), 'pr-checks-watch-'))
          const stubs = join(dir, 'bin')
          mkdirSync(stubs)
          mkdirSync(join(dir, 'logs'))
          writeFileSync(
            join(stubs, 'gh'),
            [
              '#!/bin/bash',
              `calls=$(( $(cat "${dir}/calls" 2>/dev/null || echo 0) + 1 ))`,
              `echo "$calls" > "${dir}/calls"`,
              `if [ "$calls" -le ${reportsNoChecksFor} ]; then`,
              `  echo "${noChecksMessage}" >&2`,
              '  exit 1',
              'fi',
              'echo "build pass 1m https://github.com/DEFRA/x/actions/runs/1"'
            ].join('\n')
          )
          writeFileSync(join(stubs, 'sleep'), '#!/bin/bash\n')
          chmodSync(join(stubs, 'gh'), 0o755)
          chmodSync(join(stubs, 'sleep'), 0o755)
          const command = watchCommandIn(prompt)
            .replaceAll('<number>', '42')
            .replaceAll('<owner/name>', 'DEFRA/x')
            .replaceAll('<repo>', 'x')
            .replace(/\S*\/logs\//g, `${dir}/logs/`)
          spawnSync('bash', ['-c', command], {
            env: { ...process.env, PATH: `${stubs}:${process.env.PATH}` },
            encoding: 'utf8'
          })
          return {
            ghCalls: Number(readFileSync(join(dir, 'calls'), 'utf8')),
            log: readFileSync(join(dir, 'logs', 'inc-900-ci-x.log'), 'utf8')
          }
        }

        const noChecksMessages = [
          "no checks reported on the 'feat/x' branch",
          "No checks reported on the 'feat/x' branch"
        ]

        test.each(noChecksMessages)(
          'watches again while gh reports "%s", then logs the checks that registered',
          async (noChecksMessage) => {
            const prompt = promptOf(
              await runMergeRow(FOUND, null),
              'inc-900 ci watch'
            )

            expect(
              watchAgainstStubGh(prompt, {
                reportsNoChecksFor: 2,
                noChecksMessage
              })
            ).toEqual({
              ghCalls: 3,
              log: 'build pass 1m https://github.com/DEFRA/x/actions/runs/1\n'
            })
          }
        )

        test.each(noChecksMessages)(
          'leaves "%s" in the log after five watches of a PR with no checks',
          async (noChecksMessage) => {
            const prompt = promptOf(
              await runMergeRow(FOUND, null),
              'inc-900 ci watch'
            )

            expect(
              watchAgainstStubGh(prompt, {
                reportsNoChecksFor: 99,
                noChecksMessage
              })
            ).toEqual({
              ghCalls: 5,
              log: `${noChecksMessage}\n`
            })
          }
        )

        test('stops on a PR gh still reports no checks for, as no-checks', async () => {
          const prompt = promptOf(
            await runMergeRow(FOUND, null),
            'inc-900 ci watch'
          ).replace(/\s+/g, ' ')

          expect({
            readsTheWatchLog: prompt.includes(
              'a log that STILL says "No checks reported" (in any case) after that loop means the PR has NO CHECKS'
            ),
            stopsAsNoChecks: prompt.includes(
              'NO CHECKS at all: state "unresolved", blocked "no checks on <repo>", stopReason "no-checks"'
            )
          }).toEqual({ readsTheWatchLog: true, stopsAsNoChecks: true })
        })

        test('lets the watcher run the watch loop’s sleep in one call, in its guard rails and beside the loop', async () => {
          const prompt = promptOf(
            await runMergeRow(FOUND, null),
            'inc-900 ci watch'
          )

          expect(watchLoopExceptionPlacesIn(prompt)).toEqual({
            afterTheNoSleepRule: true,
            rightBeforeTheWatchLoop: true,
            timesStated: 2
          })
        })
      })

      test('stops at a PR that conflicts with its base without spending a fix attempt', async () => {
        const run = await runMergeRow(FOUND, {
          green: false,
          blocked:
            'tests PR https://github.com/x/pull/3 conflicts with its base',
          stopReason: 'pr-conflict',
          failures: [
            'tests PR https://github.com/x/pull/3 conflicts with its base'
          ],
          summary: 'conflicting'
        })

        expect({
          increment: run.result.increments[0],
          stopped: run.result.stopped.reason,
          fixed: labelsOf(run).includes('inc-900 ci fix 1')
        }).toMatchObject({
          increment: {
            outcome: 'pr-conflict',
            stopReason: 'pr-conflict',
            ciFixAttempts: 0,
            detail: `inc-900: tests PR https://github.com/x/pull/3 conflicts with its base. GitHub runs no checks on it. Merge its base branch into ${WORKING_BRANCH} in that repo, push, then run again`
          },
          stopped: 'pr-conflict',
          fixed: false
        })
      })

      const BASE_RED_SPEC = 'tests/animals/e2e/visual/review.visual.spec.ts'

      const RED_ON_BASE = {
        green: false,
        onlyNotOurs: true,
        notOurs: [
          {
            repo: 'tests',
            spec: BASE_RED_SPEC,
            evidence: 'https://github.com/x/actions/runs/1 failure',
            baseRunId: 1,
            baseRunEvent: 'push',
            baseRunResolvedBranch: 'main',
            prRunIds: [2]
          }
        ],
        failures: ['tests e2e: review.visual.spec.ts'],
        blocked: 'none',
        summary: 'red on main too'
      }

      const NOTE_POSTED = { ok: true, summary: 'noted on every pull request' }

      const runRedOnBase = () =>
        runMergeRow(FOUND, RED_ON_BASE, NOTE_POSTED, MARKED_DONE, NO_GATE)

      const redOnBaseCiting = (baseRun) => ({
        ...RED_ON_BASE,
        failures: [],
        notOurs: [{ ...RED_ON_BASE.notOurs[0], ...baseRun }]
      })

      describe.each([
        [
          'a workflow_run run, which GitHub labels main whichever pull request started it',
          { baseRunEvent: 'workflow_run' }
        ],
        ['a pull_request run', { baseRunEvent: 'pull_request' }],
        ['the pull request’s own run', { baseRunId: 2 }],
        ['the row’s own run in another repo', { prRunIds: [2, 1] }],
        [
          'a workflow_dispatch run that tested a feature branch',
          {
            baseRunEvent: 'workflow_dispatch',
            baseRunResolvedBranch: 'feat/EUDPA-1-other'
          }
        ],
        [
          'a workflow_dispatch run whose branch was not read',
          { baseRunEvent: 'workflow_dispatch', baseRunResolvedBranch: 'unread' }
        ]
      ])('when the base evidence is %s', (_, baseRun) => {
        const runCiting = () =>
          runMergeRow(FOUND, redOnBaseCiting(baseRun), null)

        test('hands the failure to the CI fixer as the row’s own', async () => {
          const run = await runCiting()

          expect(promptOf(run, 'inc-900 ci fix 1')).toContain(
            `${BASE_RED_SPEC} — https://github.com/x/actions/runs/1 failure — no run main itself started shows this red, so it is this branch's`
          )
        })
      })

      test('stops the run at the baseline when the baseline cites a workflow_run run as main’s', async () => {
        const run = await runBranch({}, MERGE_ROW, {
          ...BASELINE,
          notOurs: [{ ...RED_ON_BASE.notOurs[0], baseRunEvent: 'workflow_run' }]
        })

        expect({
          outcome: run.result.increments[0].outcome,
          stopped: run.result.stopped.reason
        }).toEqual({ outcome: 'baseline-red', stopped: 'baseline-red' })
      })

      test('carries a baseline on past a failure a push run on main shows', async () => {
        const run = await runBranch({}, MERGE_ROW, {
          ...BASELINE,
          notOurs: RED_ON_BASE.notOurs
        })

        expect(labelsOf(run)).toContain('inc-900 plan')
      })

      test('lands the row with no fix attempt when a workflow_dispatch run that tested main shows the failure', async () => {
        const run = await runMergeRow(
          FOUND,
          redOnBaseCiting({
            baseRunEvent: 'workflow_dispatch',
            baseRunResolvedBranch: 'main'
          }),
          NOTE_POSTED,
          MARKED_DONE,
          NO_GATE
        )

        expect({
          outcome: run.result.increments[0].outcome,
          fixed: labelsOf(run).includes('inc-900 ci fix 1')
        }).toEqual({ outcome: 'landed', fixed: false })
      })

      test('lands the row and ends the run without stopping, when every red thing is red on the base branch too', async () => {
        const run = await runRedOnBase()

        expect({
          stopped: run.result.stopped.reason,
          outcome: run.result.increments[0].outcome
        }).toEqual({ stopped: 'count-reached', outcome: 'landed' })
      })

      test('spends no fix attempt on a failure no commit on this branch can clear', async () => {
        const run = await runRedOnBase()

        expect(labelsOf(run)).not.toContain('inc-900 ci fix 1')
      })

      test('notes on every pull request that the red belongs to the base branch', async () => {
        const run = await runRedOnBase()
        const note = run.agents.find(
          (entry) => entry.options.label === 'inc-900 not-ours note'
        )

        expect(note.prompt).toContain(BASE_RED_SPEC)
        expect(note.prompt).toContain(
          'red here and red the same way on the base branch'
        )
      })

      test('returns the base branch’s failures for the handover to report', async () => {
        const run = await runRedOnBase()

        expect(run.result.notOurs).toEqual([
          {
            id: 'inc-900',
            prs: ['https://github.com/DEFRA/trade-imports-ins-tests/pull/227'],
            notOurs: [expect.objectContaining({ spec: BASE_RED_SPEC })]
          }
        ])
      })

      test('records on the landed row that the red was the base branch’s, not the row’s', async () => {
        const run = await runRedOnBase()

        expect(run.result.increments[0]).toMatchObject({
          outcome: 'landed',
          ci: expect.stringContaining('red on the base branch too')
        })
      })

      const ciFixPrompt = async () => {
        const run = await runMergeRow(
          FOUND,
          { green: false, failures: ['lint'], summary: 'red' },
          null
        )
        return promptOf(run, 'inc-900 ci fix 1')
      }

      const flattened = (text) => text.replace(/\s+/g, ' ')

      test('tells the CI fixer a re-run does not refresh a check another job posted', async () => {
        expect(await ciFixPrompt()).toContain(
          'Re-running a workflow does not refresh a check that another job posted'
        )
      })

      test('has the branch CI fixer find out whether this branch broke it, before changing a line', async () => {
        const prompt = await ciFixPrompt()

        expect(prompt).toContain(
          'FIND OUT WHETHER THIS BRANCH BROKE IT, BEFORE YOU CHANGE A LINE'
        )
        expect(prompt).toContain('--branch main --event push --workflow')
      })

      test('tells the branch watcher a workflow_run run and the pull request’s own run are never main’s', async () => {
        const prompt = await watcherPrompt()

        expect({
          push: prompt.includes('--branch main --event push --workflow'),
          schedule: prompt.includes(
            '--branch main --event schedule --workflow'
          ),
          neverWorkflowRun: prompt.includes(
            "A `workflow_run` or `pull_request` run NEVER counts as main's"
          ),
          neverOwnRun: prompt.includes(
            'it is NEVER evidence about main, however gh run list labels it'
          )
        }).toEqual({
          push: true,
          schedule: true,
          neverWorkflowRun: true,
          neverOwnRun: true
        })
      })

      test('tells the branch watcher to read a dispatch run’s tested branch, and to dispatch one for main when there is none', async () => {
        const prompt = await watcherPrompt()

        expect({
          listsDispatchRuns: prompt.includes(
            '--branch main --event workflow_dispatch --workflow'
          ),
          readsTheTestedBranch: prompt.includes(
            'that line reads exactly `Workspace ref: main`'
          ),
          dispatchesForMain: prompt.includes(
            'gh workflow run <the failing workflow file> --repo <ghRepo> --ref main'
          ),
          readsEveryRepo: prompt.includes(
            'in this row, in every repo: `gh pr checks <n>'
          )
        }).toEqual({
          listsDispatchRuns: true,
          readsTheTestedBranch: true,
          dispatchesForMain: true,
          readsEveryRepo: true
        })
      })

      test('refuses to let the branch CI fixer close a failure as pre-existing', async () => {
        const prompt = flattened(await ciFixPrompt())

        expect(prompt).toContain('THIS IS NOT A WAY TO CLOSE A FAILURE')
        expect(prompt).toContain(
          'the run stops so a person lands the fix on main'
        )
      })

      test('has the branch CI fixer check GitHub holds the workspace HEAD before it reads a failure', async () => {
        const prompt = flattened(await ciFixPrompt())

        expect({
          checksFirst:
            prompt.indexOf('THE WORKSPACE BRANCH ON GITHUB') <
            prompt.indexOf('READ THE ACTUAL FAILURE'),
          compares: prompt.includes(
            `rev-list --left-right --count origin/${WORKING_BRANCH}...HEAD`
          ),
          pushes: prompt.includes(
            `git -C ~/ws push origin refs/heads/${WORKING_BRANCH}:refs/heads/${WORKING_BRANCH}`
          ),
          reruns: prompt.includes('re-run the failed jobs'),
          changesNoCode: prompt.includes('change no code')
        }).toEqual({
          checksFirst: true,
          compares: true,
          pushes: true,
          reruns: true,
          changesNoCode: true
        })
      })

      test('has the branch CI fixer prove its fix by the failing spec files alone', async () => {
        expect(flattened(await ciFixPrompt())).toContain(
          'running THE FAILING SPEC FILES THEMSELVES, named after `--`, never a folder, a bare script or a `--grep` over a tag'
        )
      })

      const watcherPrompt = async () =>
        flattened(promptOf(await runMergeRow(FOUND, null), 'inc-900 ci watch'))

      test('tells the branch watcher to check the half-taken base before it blames anything', async () => {
        const prompt = await watcherPrompt()

        expect(prompt).toContain('FIRST, THE HALF-TAKEN BASE')
        expect(prompt).toContain('rev-list --count HEAD..origin/main')
        expect(prompt).toContain(
          'put NOTHING in notOurs[], and set onlyNotOurs false'
        )
      })

      test('tells the branch watcher one failure of its own keeps onlyNotOurs false', async () => {
        expect(await watcherPrompt()).toContain(
          "A single failure of this branch's makes it false, however many of main's sit beside it"
        )
      })

      test('tells the branch CI fixer how to read a quality gate that has no job log', async () => {
        const run = await runMergeRow(
          FOUND,
          { green: false, failures: ['lint'], summary: 'red' },
          null
        )

        expect(promptOf(run, 'inc-900 ci fix 1')).toContain(
          'tim sonar gate <the repo name> --pull-request <n>'
        )
      })

      test('has the branch CI fixer refuse a check that started before the head commit, before it changes a line', async () => {
        const run = await runMergeRow(
          FOUND,
          { green: false, failures: ['lint'], summary: 'red' },
          null
        )
        const prompt = promptOf(run, 'inc-900 ci fix 1').replace(/\s+/g, ' ')

        expect({
          checksFirst:
            prompt.indexOf(
              'CHECK THE FAILURE IS ABOUT THIS HEAD BEFORE YOU CHANGE A LINE'
            ) < prompt.indexOf('Fix the code. Never weaken'),
          readsTheCheckStart: prompt.includes(
            "gh api repos/<owner>/<name>/check-runs/<check-run-id> --jq '.started_at'"
          ),
          readsTheHeadCommit: prompt.includes(
            'git -C ~/ws/<repoPath> log -1 --format=%cI'
          ),
          refusesRatherThanFixes: prompt.includes(
            'report ok:false saying so and naming both times, and re-run nothing and fix nothing'
          )
        }).toEqual({
          checksFirst: true,
          readsTheCheckStart: true,
          readsTheHeadCommit: true,
          refusesRatherThanFixes: true
        })
      })

      test('has the branch CI fixer weigh a sibling repo’s image publish before it changes a line for a red E2E', async () => {
        const run = await runMergeRow(
          FOUND,
          { green: false, failures: ['E2E Tests'], summary: 'red' },
          null
        )
        const prompt = promptOf(run, 'inc-900 ci fix 1').replace(/\s+/g, ' ')

        expect({
          namesTheSecondStaleness: prompt.includes(
            'its run started before a sibling repo’s branch image had finished publishing'.replace(
              '’',
              "'"
            )
          ),
          readsThePublishTime: prompt.includes(
            'select(.name == "publish / Publish branch-tagged index") | .completed_at'
          ),
          rerunsRatherThanFixes: prompt.includes(
            'change NO code, re-run the failed jobs once with `gh run rerun <run id> --failed`'
          ),
          readsTheSnapshot: prompt.includes(
            'an app rendering copy, a heading or a field that this branch has already changed is an old image'
          )
        }).toEqual({
          namesTheSecondStaleness: true,
          readsThePublishTime: true,
          rerunsRatherThanFixes: true,
          readsTheSnapshot: true
        })
      })

      test('binds the house rules into the branch CI fixer', async () => {
        const run = await runMergeRow(
          FOUND,
          { green: false, failures: ['lint'], summary: 'red' },
          null
        )

        expect(promptOf(run, 'inc-900 ci fix 1')).toContain(
          'The full rules and their detail: ~/ws/.claude/rules/code-quality.md — read it in full.'
        )
      })

      describe('a commit that leaves a tracked change behind', () => {
        const treesHolding = (...changed) => ({
          repoState: `${JSON.stringify({
            ok: true,
            result: {
              repos: [{ key: 'tests', branch: WORKING_BRANCH, changed }]
            }
          })}\n`
        })
        const LEFT_BEHIND = treesHolding(
          { status: ' M', path: 'src/auth.spec.ts' },
          { status: '??', path: 'notes.txt' }
        )
        const RED_CI = { green: false, failures: ['lint'], summary: 'red' }
        const CI_FIXED = {
          ok: true,
          summary: 'Fixed the lint.',
          commits: [{ repo: 'tests', sha: 'e1f2a3b' }]
        }
        const runMergeRowCheckingTrees = (trees, ...after) =>
          runLoop(scriptPath, {
            args: BRANCH_ARGS,
            trees,
            answers: [
              WORKSPACE_ANSWER,
              { ok: true, summary: '1' },
              MERGE_ROW,
              BASELINE,
              PLAN,
              MERGE_STARTED,
              ...reviewedAndLanded,
              ...after
            ]
          })

        test('stops the row at left-uncommitted after the land stage, naming each tracked change and no untracked file', async () => {
          const run = await runMergeRowCheckingTrees(
            { 'inc-900 tree check:land': LEFT_BEHIND },
            FOUND,
            CI_GREEN,
            MARKED_DONE,
            NO_GATE
          )

          expect({
            outcome: run.result.increments[0].outcome,
            detail: run.result.increments[0].detail,
            foundPrs: labelsOf(run).includes('inc-900 pr')
          }).toEqual({
            outcome: 'left-uncommitted',
            detail: `inc-900: uncommitted after the land stage: tests still holds src/auth.spec.ts. The next row's branch stage would refuse these trees. Commit each change on ${WORKING_BRANCH} or put it back, by hand, then run again`,
            foundPrs: false
          })
        })

        test('stops the row when the tree check after the land stage reads no repo-state', async () => {
          const run = await runMergeRowCheckingTrees(
            { 'inc-900 tree check:land': null },
            FOUND,
            CI_GREEN,
            MARKED_DONE,
            NO_GATE
          )

          expect({
            outcome: run.result.increments[0].outcome,
            detail: run.result.increments[0].detail
          }).toEqual({
            outcome: 'left-uncommitted',
            detail: `inc-900: the tree check after the land stage read no repo-state, so whether it left a change uncommitted is unproven. The next row's branch stage would refuse these trees. Commit each change on ${WORKING_BRANCH} or put it back, by hand, then run again`
          })
        })

        test('lands the row when the trees hold only untracked files', async () => {
          const run = await runMergeRowCheckingTrees(
            {
              'inc-900 tree check:land': treesHolding({
                status: '??',
                path: 'notes.txt'
              })
            },
            FOUND,
            CI_GREEN,
            MARKED_DONE,
            NO_GATE
          )

          expect(run.result.increments[0].outcome).toBe('landed')
        })

        test('stops the row at left-uncommitted after a CI fix commit, before the watcher looks again', async () => {
          const run = await runMergeRowCheckingTrees(
            { 'inc-900 tree check:ci-fix-1': LEFT_BEHIND },
            FOUND,
            RED_CI,
            CI_FIXED,
            NO_FINDINGS,
            CI_GREEN,
            MARKED_DONE,
            NO_GATE
          )

          expect({
            outcome: run.result.increments[0].outcome,
            detail: run.result.increments[0].detail,
            watches: labelsOf(run).filter(
              (label) => label === 'inc-900 ci watch'
            ).length
          }).toEqual({
            outcome: 'left-uncommitted',
            detail: `inc-900: uncommitted after the CI fix 1: tests still holds src/auth.spec.ts. The next row's branch stage would refuse these trees. Commit each change on ${WORKING_BRANCH} or put it back, by hand, then run again`,
            watches: 1
          })
        })

        test('checks no tree after a CI fix that committed nothing', async () => {
          const run = await runMergeRowCheckingTrees(
            {},
            FOUND,
            RED_CI,
            { ok: false, summary: 'Cannot tell what is failing.', commits: [] },
            CI_GREEN,
            MARKED_DONE,
            NO_GATE
          )

          expect(labelsOf(run)).not.toContain('inc-900 tree check:ci-fix-1')
        })

        test('tells the tree check to read the repos rows still to build work in, and change nothing', async () => {
          const run = await runMergeRowCheckingTrees(
            {},
            FOUND,
            CI_GREEN,
            MARKED_DONE,
            NO_GATE
          )
          const prompt = promptOf(run, 'inc-900 tree check:land')

          expect({
            reads: prompt.match(/`tim workspace repo-state [^`]*`/)?.[0],
            changesNothing: prompt.includes('change nothing')
          }).toEqual({
            reads:
              '`tim workspace repo-state --repos tests:repos/trade-imports-ins-tests --workspace ~/ws --json > ~/ws/workareas/shared/args-fixture/logs/inc-900-tree-check-land-repo-state.json 2> ~/ws/workareas/shared/args-fixture/logs/inc-900-tree-check-land-repo-state.err`',
            changesNothing: true
          })
        })

        test('tells the ladder to stage each repair it makes, a format run included', async () => {
          const prompt = promptOf(
            await runMergeRowCheckingTrees(
              {},
              FOUND,
              CI_GREEN,
              MARKED_DONE,
              NO_GATE
            ),
            'inc-900 ladder'
          )

          expect({
            stages: prompt.includes(
              '- STAGE EVERY EDIT. After your last edit to a file in a backlog repo'
            ),
            formatIsAnEdit: prompt.includes(
              'A repair, a `format` run included, is an edit.'
            )
          }).toEqual({ stages: true, formatIsAnEdit: true })
        })

        test('tells the land stage to stage every tracked change in its repos, not only the untracked files', async () => {
          const prompt = promptOf(
            await runMergeRowCheckingTrees(
              {},
              FOUND,
              CI_GREEN,
              MARKED_DONE,
              NO_GATE
            ),
            'inc-900 land'
          )

          expect({
            stagesAll: prompt.includes(
              'stage every path in its `changed` list by explicit path, `git -C ~/ws/<repoPath> add -- <path>`: modified and\n   deleted files as well as untracked (`??`) ones.'
            ),
            provesNoneLeft: prompt.includes(
              'Then `git -C ~/ws/<repoPath> diff --name-only` must print nothing'
            )
          }).toEqual({ stagesAll: true, provesNoneLeft: true })
        })
      })

      test('style-reviews the branch CI fixer’s commit and sends its findings to one style fix before the watcher looks again', async () => {
        const run = await runMergeRow(
          FOUND,
          { green: false, failures: ['lint'], summary: 'red' },
          {
            ok: true,
            summary: 'Fixed the lint.',
            commits: [{ repo: 'tests', sha: 'e1f2a3b' }]
          },
          {
            findings: [
              {
                file: 'tests:src/auth.spec.ts',
                severity: 'minor',
                category: 'test-readability',
                what: 'The fix waits with a sleep.',
                why: 'The spec can pass without the page settling.',
                fix: 'Wait for the heading instead.'
              }
            ]
          },
          { ok: true, summary: 'Waits for the heading.', commits: [] },
          CI_GREEN,
          MARKED_DONE,
          NO_GATE
        )

        const stageOrder = labelsOf(run)
        const firstWatch = stageOrder.indexOf('inc-900 ci watch')

        expect(stageOrder.slice(firstWatch, firstWatch + 6)).toEqual([
          'inc-900 ci watch',
          'inc-900 ci fix 1',
          'inc-900 ci fix 1 review',
          'inc-900 ci fix 1 style',
          'inc-900 tree check:ci-fix-1',
          'inc-900 ci watch'
        ])
        expect(promptOf(run, 'inc-900 ci fix 1 review')).toContain(
          '- `git -C ~/ws/repos/trade-imports-ins-tests show e1f2a3b`'
        )
      })

      test('still style-reviews the CI fixer’s commit at fast, where no style reviewer ran', async () => {
        const run = await runBranch(
          {},
          { ...MERGE_ROW, rigour: 'fast' },
          BASELINE,
          PLAN,
          MERGE_STARTED,
          IMPLEMENTED,
          NO_FINDINGS,
          GREEN_LADDER,
          ON_BRANCH,
          LANDED,
          FOUND,
          { green: false, failures: ['lint'], summary: 'red' },
          {
            ok: true,
            summary: 'Fixed the lint.',
            commits: [{ repo: 'tests', sha: 'e1f2a3b' }]
          },
          NO_FINDINGS,
          CI_GREEN,
          MARKED_DONE,
          NO_GATE
        )

        expect(labelsOf(run)).toContain('inc-900 review:whole')
        expect(labelsOf(run)).not.toContain('inc-900 style:tests-javascript')
        expect(labelsOf(run)).toContain('inc-900 ci fix 1 review')
      })

      describe('the engineering review of a theme once its last row lands', () => {
        const THEME = 'origin-pages'
        const THEME_BUILT = {
          exitCode: 0,
          stdout: JSON.stringify({
            theme: THEME,
            rows: 2,
            todo: 0,
            built: ['inc-900'],
            otherRepos: []
          })
        }
        const COPIED_SET_UP = {
          file: 'tests:src/auth.spec.ts',
          line: 4,
          severity: 'major',
          category: 'duplication',
          what: 'The sign-in steps are copied from the journey helper.',
          why: 'Two copies drift when the sign-in page changes.',
          fix: 'Call the journey helper and delete the copy.'
        }
        const RULED = {
          decisions: [
            { what: 'sign-in copy', call: 'fix-now', reasoning: 'a house rule' }
          ],
          fixNow: [
            'Replace the sign-in steps in src/auth.spec.ts with the journey helper.'
          ],
          summary: 'one fix'
        }
        const THEME_FIXED = {
          ok: true,
          summary: 'Called the helper.',
          changedFiles: ['tests:src/auth.spec.ts'],
          treesBeforeFix: [{ repo: 'tests', tree: '1a2b3c4' }]
        }
        const THEME_LANDED = {
          landed: true,
          pushed: true,
          commit: 'bbb2222',
          summary: 'committed and pushed'
        }
        const ROW_ANSWERS = {
          workspace: WORKSPACE_ANSWER,
          preflight: { ok: true, summary: '1' },
          'inc-900 branch': ROW,
          'inc-900 baseline': BASELINE,
          'inc-900 plan': PLAN,
          'inc-900 implement': IMPLEMENTED,
          'inc-900 ladder': GREEN_LADDER,
          'inc-900 branch-guard:land': ON_BRANCH,
          'inc-900 land': LANDED,
          'inc-900 pr': FOUND,
          'inc-900 ci watch': CI_GREEN,
          'inc-900 done': MARKED_DONE,
          'inc-900 gate check': NO_GATE,
          'inc-900 theme review:tests': { findings: [COPIED_SET_UP] },
          'inc-900 theme verify:tests': {
            verdicts: [{ n: 1, real: true, reasoning: 'src/auth.spec.ts:4' }]
          },
          'inc-900 theme judge': RULED,
          'inc-900 theme fix': THEME_FIXED,
          'inc-900 theme ladder': GREEN_LADDER,
          'inc-900 theme land': THEME_LANDED,
          'inc-900 theme pr': FOUND,
          'inc-900 theme ci watch': CI_GREEN
        }
        const isReviewer = (label) =>
          /^inc-900 (style:|review:|consistency$|theme review:|theme style:|theme fix review$)/.test(
            label
          )

        const runTheme = (overrides = {}, argsOverride = {}) =>
          runLoop(scriptPath, {
            args: { ...BRANCH_ARGS, ...argsOverride },
            answers: (prompt, { label }) => {
              const answers = { ...ROW_ANSWERS, ...overrides }
              if (Object.hasOwn(answers, label)) return answers[label]
              return isReviewer(label) ? NO_FINDINGS : null
            },
            themes: { 'inc-900 theme': THEME_BUILT }
          })

        const themeLabels = (run) =>
          run.agents
            .filter((entry) => entry.options.phase === 'Theme review')
            .map((entry) => entry.options.label)

        test('reviews each repo’s theme change, then verifies, judges, fixes, re-reviews, gates, lands and watches it', async () => {
          const run = await runTheme()

          expect(themeLabels(run)).toEqual([
            'inc-900 theme review:ins',
            'inc-900 theme review:animals',
            'inc-900 theme review:plants',
            'inc-900 theme review:tests',
            'inc-900 theme verify:tests',
            'inc-900 theme judge',
            'inc-900 theme fix',
            'inc-900 theme fix review',
            'inc-900 theme ladder',
            'inc-900 theme land',
            'inc-900 theme pr',
            'inc-900 theme ci watch'
          ])
          expect(run.logs).toContain(
            'inc-900: theme origin-pages gets no style review of its whole change — a style reviewer read every row'
          )
        })

        test('gates the theme fix and the theme ladder on the repos rows still to build work in, so a repo only done rows built is never diffed against the branch', async () => {
          const run = await runTheme(
            {
              preflight: ONLY_TESTS_LEFT_TO_BUILD
            },
            { e2e: 'targeted' }
          )
          const gateRepoFlags = (label) =>
            [
              ...promptOf(run, label).matchAll(
                /`tim build gate shared\/args-fixture [^`]*?((?: --repo \w+)*) --with-workspace-changes --(?:narrow-stack|result)/g
              )
            ].map((match) => match[1])

          expect({
            fix: gateRepoFlags('inc-900 theme fix'),
            ladder: gateRepoFlags('inc-900 theme ladder')
          }).toEqual({
            fix: [' --repo tests', ' --repo tests'],
            ladder: [' --repo tests']
          })
        })

        test('names a repo’s siblings to its theme reviewer, so a rule another repo owns and this one copies is reachable', async () => {
          const prompt = promptOf(await runTheme(), 'inc-900 theme review:ins')

          expect(prompt).toContain("A COPY OF ANOTHER REPO'S RULE")
          expect(prompt).toContain('~/ws/repos/trade-imports-animals-frontend')
          expect(prompt).toContain('~/ws/repos/trade-imports-plants-frontend')
          expect(prompt).not.toContain(
            '(~/ws/repos/trade-imports-ins-frontend,'
          )
        })

        test('lets the theme CI watcher run the watch loop’s sleep in one call, in its guard rails and beside the loop', async () => {
          const prompt = promptOf(await runTheme(), 'inc-900 theme ci watch')

          expect(watchLoopExceptionPlacesIn(prompt)).toEqual({
            afterTheNoSleepRule: true,
            rightBeforeTheWatchLoop: true,
            timesStated: 2
          })
        })

        const THEME_STYLE_LABELS = [
          'inc-900 theme style:ins',
          'inc-900 theme style:animals',
          'inc-900 theme style:plants',
          'inc-900 theme style:tests'
        ]

        test('style-reviews each repo’s whole theme change beside its engineering review at standard', async () => {
          const run = await runTheme({}, { rigour: 'standard' })

          expect(themeLabels(run).slice(0, 8)).toEqual([
            'inc-900 theme review:ins',
            'inc-900 theme review:animals',
            'inc-900 theme review:plants',
            'inc-900 theme review:tests',
            ...THEME_STYLE_LABELS
          ])
          expect(run.logs).toContain(
            'inc-900: theme origin-pages gets a style review of its whole change — a row of it was built without a style reviewer'
          )
        })

        test('style-reviews the whole theme at fast', async () => {
          const run = await runTheme({}, { rigour: 'fast' })

          expect(themeLabels(run)).toEqual(
            expect.arrayContaining(THEME_STYLE_LABELS)
          )
        })

        test('style-reviews the whole theme when one row set fast in a run at full', async () => {
          const run = await runTheme({
            'inc-900 branch': { ...ROW, rigour: 'fast' }
          })

          expect(themeLabels(run)).toEqual(
            expect.arrayContaining(THEME_STYLE_LABELS)
          )
        })

        test('gives the theme’s style reviewer the style persona, the language routing and the theme’s whole diff', async () => {
          const prompt = promptOf(
            await runTheme({}, { rigour: 'standard' }),
            'inc-900 theme style:tests'
          )

          expect(prompt).toContain(
            'You are the STYLE REVIEWER for theme `origin-pages` in the tests repo'
          )
          expect(prompt).toContain(
            "No style reviewer read these rows as they were\nbuilt, so you are the only style review the theme's code gets: read every changed line, not a sample."
          )
          expect(prompt).toContain(
            '/ws/.claude/skills/code-style/references/STYLE_FILE_REVIEWER.md IN FULL'
          )
          expect(prompt).toContain('16-rule style guide + JSDoc')
          expect(prompt).toContain(
            '`git -C ~/ws/repos/trade-imports-ins-tests diff origin/main...HEAD -- <path>`'
          )
          expect(prompt).toContain(
            'The full rules and their detail: ~/ws/.claude/rules/code-quality.md — read it in full.'
          )
        })

        test('verifies, judges and fixes a finding from the theme’s style review like any other', async () => {
          const run = await runTheme(
            {
              'inc-900 theme review:tests': NO_FINDINGS,
              'inc-900 theme style:tests': {
                findings: [{ ...COPIED_SET_UP, category: 'naming' }]
              }
            },
            { rigour: 'standard' }
          )

          expect(themeLabels(run).slice(8)).toEqual([
            'inc-900 theme verify:tests',
            'inc-900 theme judge',
            'inc-900 theme fix',
            'inc-900 theme fix review',
            'inc-900 theme ladder',
            'inc-900 theme land',
            'inc-900 theme pr',
            'inc-900 theme ci watch'
          ])
          expect(promptOf(run, 'inc-900 theme verify:tests')).toContain(
            '1. [major] [naming, code quality] tests:src/auth.spec.ts line 4'
          )
        })

        test('lists a repo whose theme style reviewer returned nothing for a review by hand', async () => {
          const run = await runTheme(
            { 'inc-900 theme style:animals': null },
            { rigour: 'standard' }
          )

          expect(run.result.reviewChecks).toContainEqual({
            id: 'inc-900',
            check:
              "Theme origin-pages's style review returned nothing for animals. Review the theme's change there by hand."
          })
        })

        test('binds the house rules into every theme stage that judges or writes code', async () => {
          const run = await runTheme()
          const unbound = [
            'inc-900 theme review:tests',
            'inc-900 theme verify:tests',
            'inc-900 theme judge',
            'inc-900 theme fix',
            'inc-900 theme fix review',
            'inc-900 theme ladder'
          ].filter(
            (label) =>
              !promptOf(run, label).includes(
                'The full rules and their detail: ~/ws/.claude/rules/code-quality.md — read it in full.'
              )
          )

          expect(unbound).toEqual([])
        })

        test('reads the whole theme branch against main in each repo, as a safety net behind each row’s review', async () => {
          const prompt = promptOf(
            await runTheme(),
            'inc-900 theme review:tests'
          )

          expect(prompt).toContain(
            '`git -C ~/ws/repos/trade-imports-ins-tests diff origin/main...HEAD -- <path>`'
          )
          expect(prompt).toContain(
            'You are a\nsafety net behind that review, never a replacement for it: report every real finding.'
          )
        })

        test('gives the theme’s verifier the code-quality default and the theme’s criteria', async () => {
          const prompt = promptOf(
            await runTheme(),
            'inc-900 theme verify:tests'
          )

          expect(prompt).toContain(
            '1. [major] [duplication, code quality] tests:src/auth.spec.ts line 4'
          )
          expect(prompt).toContain(
            'CODE QUALITY (`naming`, `comments`, `structure`, `duplication`, `logging`, `test-readability`, `history`): default to real.'
          )
          expect(prompt).toContain("and against the theme's acceptanceCriteria")
        })

        test('lands the fixes on the working branch and names the commit for the theme’s reviewer', async () => {
          const run = await runTheme()

          expect(promptOf(run, 'inc-900 theme land')).toContain(
            `git -C ~/ws/<repoPath> push origin refs/heads/${WORKING_BRANCH}:refs/heads/${WORKING_BRANCH}`
          )
          expect(run.result.reviewChecks).toContainEqual({
            id: 'inc-900',
            check:
              "Theme origin-pages's engineering review fixed 1 finding(s) in bbb2222. Read that commit with the rest of the theme."
          })
          expect(run.result.stopped.reason).toBe('count-reached')
        })

        test('looks for the open pull request only in the repos the theme’s fixes changed', async () => {
          const prompt = promptOf(await runTheme(), 'inc-900 theme pr')

          expect(prompt).toContain(
            'REPOS: tests `~/ws/repos/trade-imports-ins-tests`. GitHub repos: tests='
          )
        })

        test('returns a finding the theme’s verifier refuted, and lists it for the theme’s reviewer', async () => {
          const run = await runTheme({
            'inc-900 theme review:tests': {
              findings: [{ ...COPIED_SET_UP, category: 'correctness' }]
            },
            'inc-900 theme verify:tests': {
              verdicts: [
                {
                  n: 1,
                  real: false,
                  reasoning: 'The helper signs in another way.'
                }
              ]
            }
          })

          expect(run.result.refutedFindings).toEqual([
            {
              id: 'inc-900',
              file: 'tests:src/auth.spec.ts',
              line: 4,
              category: 'correctness',
              severity: 'major',
              what: 'The sign-in steps are copied from the journey helper.',
              reason: 'The helper signs in another way.',
              droppedBy: 'verifier'
            }
          ])
          expect(run.result.reviewChecks.map(({ check }) => check)).toContain(
            'Theme origin-pages is built. Review dropped 1 finding(s) as refuted in its engineering review: read each one and confirm none was real.'
          )
          expect(themeLabels(run)).not.toContain('inc-900 theme judge')
        })

        test('preserves the fixes and stops at theme-review-red when its ladder goes red', async () => {
          const run = await runTheme({
            'inc-900 theme ladder': {
              green: false,
              ran: ['tests lint'],
              failures: ['tests lint: red'],
              summary: 'red'
            },
            'inc-900 preserve': { ok: true, summary: 'patches saved' }
          })

          expect(run.result.stopped.reason).toBe('theme-review-red')
          expect(run.result.stopped.detail).toContain(
            "inc-900: the theme's engineering review stopped: its ladder went red. tests lint: red. Preserved: patches saved"
          )
          expect(themeLabels(run)).toContain('inc-900 preserve')
        })
        test('refuses a theme ladder that reports green having run no gate rung', async () => {
          const run = await runTheme({
            'inc-900 theme ladder': {
              green: true,
              ran: [],
              summary: 'no gate'
            },
            'inc-900 preserve': { ok: true, summary: 'patches saved' }
          })

          expect(run.result.stopped.reason).toBe('theme-review-red')
          expect(run.result.stopped.detail).toContain(
            'its ladder proved nothing: it ran no gate rung at all'
          )
        })

        test('gives the theme ladder the phases this run can run, not the last row’s', async () => {
          const lastRowOwesNoPhase = {
            'inc-900 branch': { ...ROW, gatePhases: [] }
          }
          const prompt = promptOf(
            await runTheme(lastRowOwesNoPhase, { e2e: 'ci' }),
            'inc-900 theme ladder'
          )

          expect(prompt).toContain('--phase unit')
          expect(prompt).toContain('--phase fit')
          expect(prompt).not.toContain('--phase e2e')
        })

        test('lists a repo whose theme reviewer returned nothing for a review by hand', async () => {
          const run = await runTheme({ 'inc-900 theme review:ins': null })

          expect(run.result.reviewChecks).toContainEqual({
            id: 'inc-900',
            check:
              "Theme origin-pages's engineering review returned nothing for ins. Review the theme's change there by hand."
          })
        })

        describe('the signed-off check of the whole theme', () => {
          const THEME_TRIPPED = {
            ok: true,
            exitCode: 3,
            changes: 1,
            summary: 'test-edited SCN-AUTH-001-A ins/sign-in'
          }
          const WORKSPACE_PR = `https://github.com/DEFRA/trade-imports-workspace/pull/258`
          const THEME_HELD = {
            ok: true,
            drafted: [
              WORKSPACE_PR,
              'https://github.com/DEFRA/trade-imports-ins-tests/pull/227'
            ],
            problems: [],
            summary: 'drafted and commented'
          }
          const runThemeSignedOff = (signedOff, overrides = {}) =>
            runLoop(scriptPath, {
              args: BRANCH_ARGS,
              answers: (prompt, { label }) => {
                const answers = { ...ROW_ANSWERS, ...overrides }
                if (Object.hasOwn(answers, label)) return answers[label]
                return isReviewer(label) ? NO_FINDINGS : null
              },
              themes: { 'inc-900 theme': THEME_BUILT },
              signedOff
            })
          const RED_THEME_LADDER = {
            'inc-900 theme ladder': {
              green: false,
              ran: ['tests lint'],
              failures: ['tests lint: red'],
              summary: 'red'
            },
            'inc-900 preserve': { ok: true, summary: 'patches saved' }
          }

          test('runs no signed-off check on a row, only one on the theme after its engineering review', async () => {
            const labels = labelsOf(await runThemeSignedOff({}))

            expect({
              rowCheck: labels.includes('inc-900 signed off'),
              afterReview: labels.slice(
                labels.indexOf('inc-900 theme ci watch') + 1
              )
            }).toEqual({
              rowCheck: false,
              afterReview: ['inc-900 theme signed off']
            })
          })

          test('compares the workspace and every repo on the branch with main, each checked to be on the branch', async () => {
            const prompt = promptOf(
              await runThemeSignedOff({}),
              'inc-900 theme signed off'
            )

            expect({
              range: prompt.includes(
                'tim spec diff --signed-off --range origin/main...HEAD --repo'
              ),
              base: prompt.includes(
                '--base origin/main --workspace ~/ws --json > ~/ws/workareas/shared/args-fixture/logs/theme-origin-pages-signed-off.json'
              ),
              workspaceOnBranch: prompt.includes(
                `\`git -C ~/ws fetch origin main\`, then \`git -C ~/ws rev-parse --abbrev-ref HEAD\` must print \`${WORKING_BRANCH}\``
              )
            }).toEqual({ range: true, base: true, workspaceOnBranch: true })
          })

          test('lets a repo no row still to build works in sit on main only when the branch has no open pull request there', async () => {
            const prompt = promptOf(
              await runThemeSignedOff({}),
              'inc-900 theme signed off'
            )

            expect(prompt).toContain(
              `   \`git -C ~/ws/repos/trade-imports-ins-tests fetch origin main\`, then \`git -C ~/ws/repos/trade-imports-ins-tests rev-parse --abbrev-ref HEAD\` must print \`${WORKING_BRANCH}\` or \`main\`. Where it prints \`main\`, \`gh pr list --repo DEFRA/trade-imports-ins-tests --head ${WORKING_BRANCH} --state open --json number\` must print \`[]\``
            )
          })

          test('still checks the theme when its engineering review stopped the run', async () => {
            const run = await runThemeSignedOff({}, RED_THEME_LADDER)

            expect({
              stopped: run.result.stopped.reason,
              checked: run.result.signedOffChecks
            }).toEqual({
              stopped: 'theme-review-red',
              checked: [
                { after: 'inc-900', theme: THEME, outcome: 'signed-off-clean' }
              ]
            })
          })

          test('turns nothing into a draft when the theme changes nothing signed off', async () => {
            const run = await runThemeSignedOff({})

            expect(labelsOf(run)).not.toContain('inc-900 theme signed-off hold')
          })

          test('drafts and comments on every open pull request on the branch, the workspace one included, and never un-drafts one', async () => {
            const prompt = promptOf(
              await runThemeSignedOff({
                'inc-900 theme signed off': THEME_TRIPPED,
                'inc-900 theme signed-off hold': THEME_HELD
              }),
              'inc-900 theme signed-off hold'
            )

            expect({
              workspacePrs: prompt.includes(
                `\`gh pr list --repo <ghRepo> --head ${WORKING_BRANCH} --state open --json number,url,isDraft\``
              ),
              workspaceRepo: prompt.includes('DEFRA/trade-imports-workspace'),
              drafts: prompt.includes(
                'when it is not a draft yet, `gh pr ready <url> --undo`'
              ),
              comments: prompt.includes(
                '`gh pr comment <url> --body-file ~/ws/workareas/shared/args-fixture/logs/theme-origin-pages-signed-off-comment.md`'
              ),
              neverUndrafts: prompt.includes('Never take one out of draft'),
              jira: /tim jira/.test(prompt)
            }).toEqual({
              workspacePrs: true,
              workspaceRepo: true,
              drafts: true,
              comments: true,
              neverUndrafts: true,
              jira: false
            })
          })

          test('records the drafted pull requests and the ticket draft without stopping the run', async () => {
            const clean = await runThemeSignedOff({})
            const tripped = await runThemeSignedOff({
              'inc-900 theme signed off': THEME_TRIPPED,
              'inc-900 theme signed-off hold': THEME_HELD
            })

            expect({
              stopped: tripped.result.stopped.reason,
              checked: tripped.result.signedOffChecks
            }).toEqual({
              stopped: clean.result.stopped.reason,
              checked: [
                {
                  after: 'inc-900',
                  theme: THEME,
                  outcome: 'signed-off-changes',
                  changes: 1,
                  detail: 'test-edited SCN-AUTH-001-A ins/sign-in',
                  drafted: THEME_HELD.drafted,
                  ticketDraft:
                    '~/ws/workareas/shared/args-fixture/logs/theme-origin-pages-signed-off-ticket'
                }
              ]
            })
          })

          test('records a check that could not run, drafts nothing and does not stop the run', async () => {
            const clean = await runThemeSignedOff({})
            const failed = await runThemeSignedOff({
              'inc-900 theme signed off': {
                ok: false,
                changes: 0,
                summary:
                  "Can't find origin/main in repos/trade-imports-ins-tests."
              }
            })

            expect({
              stopped: failed.result.stopped.reason,
              checked: failed.result.signedOffChecks,
              held: labelsOf(failed).includes('inc-900 theme signed-off hold')
            }).toEqual({
              stopped: clean.result.stopped.reason,
              checked: [
                {
                  after: 'inc-900',
                  theme: THEME,
                  outcome: 'signed-off-check-failed',
                  detail:
                    "Can't find origin/main in repos/trade-imports-ins-tests."
                }
              ],
              held: false
            })
          })
        })

        test('keeps room for one theme’s engineering review when it budgets agents', async () => {
          const STAGE_ANSWERS = {
            branch: ROW,
            baseline: BASELINE,
            plan: PLAN,
            implement: IMPLEMENTED,
            ladder: GREEN_LADDER,
            'branch-guard:land': ON_BRANCH,
            land: LANDED,
            pr: FOUND,
            'ci watch': CI_GREEN,
            done: MARKED_DONE,
            'gate check': NO_GATE
          }
          const nextIds = Array.from(
            { length: 30 },
            (_, index) => `inc-${100 + index}`
          )
          const run = await runLoop(scriptPath, {
            args: { ...BRANCH_ARGS, increments: null, stopAfter: 'all' },
            answers: (prompt, { label }) => {
              if (label === 'workspace') return WORKSPACE_ANSWER
              if (label === 'preflight') return { ok: true, summary: '1' }
              if (label === 'derive next') {
                return { ok: true, next: nextIds.shift(), summary: 'next' }
              }
              const stage = label.replace(/^inc-\d+ /, '')
              if (Object.hasOwn(STAGE_ANSWERS, stage)) {
                return STAGE_ANSWERS[stage]
              }
              return isReviewer(`inc-900 ${stage}`) ? NO_FINDINGS : null
            }
          })

          expect(run.result.increments.length).toBe(12)
          expect(run.result.stopped.detail).toContain(
            "keeping 23 for a theme's engineering review"
          )
        })

        test('runs no engineering review while the theme has a row left to build', async () => {
          const run = await runLoop(scriptPath, {
            args: BRANCH_ARGS,
            answers: (prompt, { label }) =>
              Object.hasOwn(ROW_ANSWERS, label)
                ? ROW_ANSWERS[label]
                : isReviewer(label)
                  ? NO_FINDINGS
                  : null,
            themes: {
              'inc-900 theme': {
                ...THEME_BUILT,
                stdout: JSON.stringify({
                  ...JSON.parse(THEME_BUILT.stdout),
                  todo: 1
                })
              }
            }
          })

          expect(themeLabels(run)).toEqual([])
        })
      })

      test('marks the row done with its commit through tim', async () => {
        const run = await runMergeRow(FOUND, CI_GREEN, MARKED_DONE, NO_GATE)

        expect(promptOf(run, 'inc-900 done')).toContain(
          'tim backlog set shared/args-fixture inc-900 --status done --commit "aaa1111" --workspace ~/ws --json'
        )
      })

      describe('a row that carries a halt gate', () => {
        const GATE_TEXT =
          'Look at the opening run end to end on a new notification.'
        const GATED = { ok: false, summary: GATE_TEXT }

        const runGatedRow = (overrides = {}) =>
          runBranch(
            overrides,
            MERGE_ROW,
            BASELINE,
            PLAN,
            MERGE_STARTED,
            ...reviewedAndLanded,
            FOUND,
            CI_GREEN,
            MARKED_DONE,
            GATED
          )

        test('returns the gate as a review check for the finished branch', async () => {
          const run = await runGatedRow()

          expect(run.result.reviewChecks).toEqual([
            { id: 'inc-900', check: GATE_TEXT }
          ])
        })

        test('lands the row and does not stop at the gate', async () => {
          const run = await runGatedRow()

          expect({
            outcomes: run.result.increments.map(({ outcome }) => outcome),
            stopped: run.result.stopped.reason
          }).toEqual({ outcomes: ['landed'], stopped: 'count-reached' })
        })

        test('carries on to the next row', async () => {
          const run = await runGatedRow({
            increments: ['inc-900', 'inc-901'],
            stopAfter: 2
          })

          expect(labelsOf(run)).toContain('inc-901 branch')
        })
      })

      test('does not wait for CI on a row that sets awaitCi false', async () => {
        const run = await runBranch(
          {},
          { ...ROW, awaitCi: false },
          BASELINE,
          PLAN,
          ...reviewedAndLanded,
          FOUND,
          MARKED_DONE,
          NO_GATE
        )

        expect(labelsOf(run)).not.toContain('inc-900 ci watch')
        expect(run.result.increments[0].ci).toBe(
          'not awaited: the row sets awaitCi false'
        )
      })

      test('refuses a row that merges into a repo it does not build', async () => {
        const run = await runBranch(
          {},
          {
            ...ROW,
            repos: ['ins'],
            merge: [{ repo: 'tests', ref: 'origin/main' }]
          }
        )

        expect(run.result.stopped).toEqual({
          reason: 'row-invalid',
          detail:
            'inc-900: merge names "tests", which is not in the row\'s repos'
        })
      })

      test('stops a row whose rigour is not a preset, naming it', async () => {
        const run = await runBranch({}, { ...ROW, rigour: 'quick' })

        expect(run.result.increments[0]).toMatchObject({
          id: 'inc-900',
          outcome: 'row-invalid'
        })
        expect(run.result.stopped.detail).toContain(
          'rigour is "quick"; use full, standard, fast'
        )
      })

      test('treats a row whose rigour is null as a row that sets none', async () => {
        const run = await runBranch(
          {},
          { ...ROW, rigour: null },
          BASELINE,
          PLAN,
          ...reviewedAndLanded,
          FOUND,
          CI_GREEN,
          MARKED_DONE,
          NO_GATE
        )

        expect(run.result.increments[0]).toMatchObject({
          id: 'inc-900',
          outcome: 'landed'
        })
      })

      describe('with the codex executor', () => {
        const runCodexMergeRow = (row) =>
          runBranch({ executor: 'codex' }, row, BASELINE, PLAN, MERGE_STARTED, {
            ok: true,
            summary: 'codex ran in one slice'
          })

        test('hands Codex the merge the loop started for it to resolve', async () => {
          const prompt = promptOf(
            await runCodexMergeRow(MERGE_ROW),
            'inc-900 codex:implement'
          )

          expect(prompt).toContain('THE MERGE IS YOURS TO RESOLVE')
          expect(prompt).toContain(
            '- tests (`~/ws/repos/trade-imports-ins-tests`): `origin/main` into `feat/NO_JIRA-frontend-alignment`, 1 conflicted path(s) when it started'
          )
        })

        test('binds the gate’s unit phase for a row that owes it', async () => {
          const prompt = promptOf(
            await runCodexMergeRow(MERGE_ROW),
            'inc-900 codex:implement'
          )

          expect(prompt).toContain(
            `<gateUnit> = tim build gate shared/args-fixture --phase unit --workspace /ws --json --logs /ws/workareas/shared/args-fixture/logs/inc-900-implement --holder "${RUN_ID}"`
          )
        })

        test('binds no gate phase for a row whose gatePhases leave out unit', async () => {
          const prompt = promptOf(
            await runCodexMergeRow({ ...MERGE_ROW, gatePhases: ['e2e'] }),
            'inc-900 codex:implement'
          )

          expect(prompt).toContain('<gateUnit> = none')
        })
      })

      describe('when the merge cannot finish', () => {
        const runToRedLadder = () =>
          runBranch(
            {},
            MERGE_ROW,
            BASELINE,
            PLAN,
            MERGE_STARTED,
            IMPLEMENTED,
            NO_FINDINGS,
            NO_FINDINGS,
            NO_FINDINGS,
            { green: false, ran: [], failures: ['tests lint'], summary: 'red' },
            { ok: true, summary: 'patches saved, merge aborted' }
          )

        test('copies the steps done and the next step word for word into the row note', async () => {
          const prompt = promptOf(
            await runToRedLadder(),
            'inc-900 preserve'
          ).replace(/\s+/g, ' ')

          expect(prompt).toContain(
            "--note 'ATTEMPT FAILED: <what went red>; <steps done and next step>; merge of"
          )
          expect(prompt).toContain(
            "<steps done and next step> is the EVIDENCE's own sentence naming the steps done and the next step, copied word for word"
          )
        })

        test('preserves the attempt as patches and aborts the merge, committing nothing', async () => {
          const prompt = promptOf(await runToRedLadder(), 'inc-900 preserve')

          expect(prompt).toContain('merge --abort')
          expect(prompt).toContain(
            'NOTHING from a failed attempt may be committed or pushed to'
          )
          expect(prompt).toContain('inc-900-preserve-<repoKey>.staged.patch')
          expect(prompt).toContain('--diff-filter=U')
        })

        test("saves and stashes the attempt's workspace code, so the next row's main sync finds it clean", async () => {
          const prompt = promptOf(await runToRedLadder(), 'inc-900 preserve')

          expect(prompt).toContain(
            [
              '   `git -C ~/ws diff HEAD --binary -- <every listed path> > ~/ws/workareas/shared/args-fixture/logs/inc-900-preserve-workspace.patch`',
              '   `git -C ~/ws status --short -- <every listed path> > ~/ws/workareas/shared/args-fixture/logs/inc-900-preserve-workspace.status.txt`',
              '   then free the name with `tim build preserved-stash --name failed-inc-900-workspace --branch <the workspace branch> --relabel-earlier --workspace ~/ws --json`',
              '   and stash them,',
              '   `git -C ~/ws stash push -u -m "failed-inc-900-workspace" -- <every listed path>`, and confirm',
              "   `tim build workspace-changes --workspace ~/ws --json` now lists nothing, so the next row's main sync finds the workspace clean."
            ].join('\n')
          )
        })

        test('frees each stash name through tim before it stashes, so an earlier attempt keeps its stash under a new name', async () => {
          const prompt = promptOf(await runToRedLadder(), 'inc-900 preserve')
          const freeThenStash = (freeCommand, stashCommand) =>
            prompt.indexOf(freeCommand) !== -1 &&
            prompt.indexOf(freeCommand) < prompt.indexOf(stashCommand)

          expect({
            repo: freeThenStash(
              `tim build preserved-stash --name failed-inc-900 --branch ${WORKING_BRANCH} --repo ~/ws/<repoPath> --relabel-earlier --workspace ~/ws --json`,
              '`git -C ~/ws/<repoPath> stash push -u -m "failed-inc-900"`'
            ),
            spec: freeThenStash(
              'tim build preserved-stash --name failed-inc-900 --branch <the workspace branch> --relabel-earlier --workspace ~/ws --json',
              '`git -C ~/ws stash push -u -m "failed-inc-900" -- openspec/`'
            ),
            workspace: freeThenStash(
              'tim build preserved-stash --name failed-inc-900-workspace --branch <the workspace branch> --relabel-earlier --workspace ~/ws --json',
              '`git -C ~/ws stash push -u -m "failed-inc-900-workspace" -- <every listed path>`'
            ),
            neverByHand: prompt.includes(
              'Never drop or rename a stash yourself.'
            )
          }).toEqual({
            repo: true,
            spec: true,
            workspace: true,
            neverByHand: true
          })
        })

        test('moves commits a stage made back off the shared branch, saved as a patch, before stashing them', async () => {
          const prompt = promptOf(await runToRedLadder(), 'inc-900 preserve')

          expect({
            counts: /rev-list --count origin\/\S+\.\.HEAD/.test(prompt),
            savesPatch:
              /format-patch --stdout --binary origin\/\S+\.\.HEAD > \S+inc-900-preserve-<repoKey>\.commits\.patch/.test(
                prompt
              ),
            movesBack:
              /reset --soft origin\/\S+`, which leaves those commits/.test(
                prompt
              ),
            neverHard: prompt.includes('Never `reset --hard`, and never push.')
          }).toEqual({
            counts: true,
            savesPatch: true,
            movesBack: true,
            neverHard: true
          })
        })

        test('stops the run at ladder-red with what the preserve step kept', async () => {
          const run = await runToRedLadder()

          expect(run.result.increments[0]).toMatchObject({
            outcome: 'ladder-red',
            preserved: 'patches saved, merge aborted'
          })
        })

        test('records the attempt as reaching the ladder, with the plan it was reviewed against', async () => {
          const prompt = promptOf(await runToRedLadder(), 'inc-900 preserve')

          expect(prompt).toContain(
            '--attempt \'{"stage":"ladder","reason":"ladder-red","at":"<the time now>","planReviewed":true,"work":{"kind":"patches"'
          )
        })

        test('records the branch the workspace stashes were saved on, so the restore finds only those', async () => {
          const prompt = promptOf(await runToRedLadder(), 'inc-900 preserve')

          expect({
            records: prompt.includes(
              '"work":{"kind":"patches","stashBranch":"<the branch the workspace is on>","files":['
            ),
            readsIt: prompt.includes(
              'read it once, as its own Bash call, `git -C ~/ws branch --show-current`'
            )
          }).toEqual({ records: true, readsIt: true })
        })

        test('tells the preserve stage to take the time from the clock, not to write one itself', async () => {
          const prompt = promptOf(await runToRedLadder(), 'inc-900 preserve')

          expect(prompt).toContain('`date -u +%Y-%m-%dT%H:%M:%SZ`')
          expect(prompt).toContain('Do NOT change the stage or the reason')
        })

        test('names only the patches a later run can apply', async () => {
          const prompt = promptOf(await runToRedLadder(), 'inc-900 preserve')

          expect(prompt).toContain(
            'every .staged.patch and .unstaged.patch you wrote in step 2'
          )
          expect(prompt).toContain(
            "step 0's `.commits.patch` is a mailbox that `git apply`\n   cannot take"
          )
        })
      })

      describe('a docs row that changes no backlog repo', () => {
        const REPORT_FILE =
          'workspace:workareas/shared/frontend-alignment/report.md'

        const RECORDED = {
          ok: true,
          markedDone: true,
          workspaceCommit: 'ddd4444',
          summary: 'marked done and committed its record'
        }

        const runDocsRow = (changedFiles = [REPORT_FILE], done = RECORDED) =>
          runBranch(
            {},
            { ...ROW, repos: [], gatePhases: [] },
            BASELINE,
            { ...PLAN, repos: [] },
            {
              ok: true,
              summary: 'Rewrote the report.',
              changedFiles
            },
            NO_FINDINGS,
            NO_FINDINGS,
            GREEN_LADDER,
            ON_BRANCH,
            { landed: true, pushed: true, summary: 'nothing to commit' },
            done,
            NO_GATE
          )

        test('reviews the workspace edits and looks for no pull request', async () => {
          const run = await runDocsRow()

          expect(labelsOf(run)).toEqual([
            'workspace',
            'preflight',
            'inc-900 branch',
            'inc-900 main sync',
            'inc-900 baseline',
            'inc-900 plan',
            'inc-900 plan lint',
            'inc-900 plan review',
            'inc-900 implement',
            'inc-900 review:workspace-docs',
            'inc-900 consistency',
            'inc-900 ladder',
            'inc-900 branch-guard:land',
            'inc-900 land',
            'inc-900 done',
            'inc-900 gate check',
            'inc-900 theme'
          ])
        })

        test('reports the workspace commit that records the row, and leaves nothing uncommitted', async () => {
          const run = await runDocsRow()

          expect(run.result.increments[0]).toMatchObject({
            outcome: 'landed',
            workspaceCommit: 'ddd4444',
            ci: 'none: the row changes no backlog repo'
          })
          expect(run.result.increments[0]).not.toHaveProperty('leftUncommitted')
        })

        test('commits the backlog, the plan and the workspace edits by explicit path on the branch, so the next sync finds the workspace clean', async () => {
          const prompt = promptOf(await runDocsRow(), 'inc-900 done')

          expect(prompt).toContain(
            [
              '   - workareas/shared/args-fixture/backlog.json',
              '   - workareas/shared/args-fixture/plans/inc-900.md',
              '   - workareas/shared/frontend-alignment/report.md'
            ].join('\n')
          )
          expect(prompt).toContain(
            '`git -C ~/ws rev-parse --abbrev-ref HEAD` must print `feat/NO_JIRA-frontend-alignment`'
          )
          expect(prompt).toContain(
            '`git -C ~/ws commit -m "chore(args-fixture): record inc-900 as built, with its plan" -- <every path you staged>`'
          )
        })

        test('commits a reported workspace path outside workareas/ with the code, not with the record', async () => {
          const prompt = promptOf(
            await runDocsRow([REPORT_FILE, 'workspace:docs/new-guide.md']),
            'inc-900 done'
          )

          expect({
            withTheCode: prompt.includes(
              '   belong in the same commit wherever they are:\n   - docs/new-guide.md\n'
            ),
            record: prompt.includes(
              [
                '   - workareas/shared/args-fixture/backlog.json',
                '   - workareas/shared/args-fixture/plans/inc-900.md',
                '   - workareas/shared/frontend-alignment/report.md',
                '   `git -C ~/ws status --short --'
              ].join('\n')
            )
          }).toEqual({ withTheCode: true, record: true })
        })

        test('leaves the spec files the land stage commits out of the record it commits', async () => {
          const prompt = promptOf(
            await runDocsRow([
              REPORT_FILE,
              'workspace:openspec/specs/live-animals/journey-pages/origin-of-import/spec.md'
            ]),
            'inc-900 done'
          )

          expect(prompt).not.toContain('openspec/specs/live-animals')
        })

        test('stops at done-failed naming the paths to commit when the row is marked done but its record is not committed', async () => {
          const run = await runDocsRow([REPORT_FILE], {
            ok: false,
            markedDone: true,
            summary: 'git commit refused: index.lock exists'
          })

          expect(run.result.stopped).toEqual({
            reason: 'done-failed',
            detail:
              'inc-900: git commit refused: index.lock exists. The row is marked done, but the workspace is not committed and pushed: commit workareas/shared/args-fixture/backlog.json, workareas/shared/args-fixture/plans/inc-900.md, workareas/shared/frontend-alignment/report.md and every path `tim build workspace-changes --workspace ~/ws --json` lists, by explicit path on feat/NO_JIRA-frontend-alignment, and push it before the next run, or its main sync finds the workspace dirty'
          })
        })

        test('tells the implementor to leave the workspace edits unstaged', async () => {
          const prompt = promptOf(await runDocsRow(), 'inc-900 implement')

          expect(prompt).toContain(
            'never `git add`, commit or stash anything in the workspace'
          )
        })

        test('keeps the workspace out of the repo rules a full-lifecycle workspace increment gets', async () => {
          const run = await runDocsRow()

          expect(promptOf(run, 'inc-900 implement')).not.toContain(
            'THE WORKSPACE REPO is one of'
          )
          expect(labelsOf(run)).not.toContain('inc-900 workspace to base')
        })

        test('marks it done without a commit', async () => {
          const prompt = promptOf(await runDocsRow(), 'inc-900 done')

          expect(prompt).toContain(
            'tim backlog set shared/args-fixture inc-900 --status done --workspace ~/ws --json'
          )
        })
      })
    })
  })

  describe('under the full lifecycle, with the envelope’s own repo keys', () => {
    const repo = (folder) => ({
      path: `repos/${folder}`,
      github: `DEFRA/${folder}`
    })
    const PERF_REPOS = {
      perftests: repo('trade-imports-performance-tests'),
      stub: repo('trade-imports-stub'),
      idstub: repo('trade-imports-defra-id-stub'),
      insfrontend: repo('trade-imports-ins-frontend'),
      animalsfrontend: repo('trade-imports-animals-frontend'),
      plantsfrontend: repo('trade-imports-plants-frontend'),
      referencedata: repo('trade-imports-reference-data'),
      gateway: repo('trade-imports-dynamics-gateway')
    }
    const PERF_ARGS = {
      ...BASE_ARGS,
      repos: PERF_REPOS,
      increments: ['inc-014']
    }
    const envelopeOf = (repos) =>
      Object.entries(repos).map(([key, { path, github }]) => ({
        key,
        path,
        github
      }))
    const PREFLIGHT = {
      ok: true,
      summary: '19',
      envelopeRepos: envelopeOf(PERF_REPOS)
    }
    const ROW_REPOS = [
      'gateway',
      'referencedata',
      'insfrontend',
      'animalsfrontend',
      'plantsfrontend',
      'perftests'
    ]
    const WORK_BRANCH = 'feat/EUDPA-914-dependency-metrics'
    const prUrl = (key) =>
      `https://github.com/${PERF_REPOS[key].github}/pull/${ROW_REPOS.indexOf(key) + 1}`
    const CHANGED_FILES = [
      'gateway:src/main/java/uk/gov/defra/Gateway.java',
      'referencedata:src/main/java/uk/gov/defra/MdmClient.java',
      'insfrontend:src/server/common/helpers/metrics.js',
      'animalsfrontend:src/server/common/helpers/metrics.js',
      'plantsfrontend:src/server/common/helpers/metrics.js',
      'perftests:src/report/dependencies.js'
    ]
    const PRS_AS_RAISED = [
      'perftests',
      'plantsfrontend',
      'gateway',
      'insfrontend',
      'referencedata',
      'animalsfrontend'
    ].map((key) => ({ repo: key, url: prUrl(key), raised: true }))

    const ANSWERS = {
      workspace: WORKSPACE_ANSWER,
      preflight: PREFLIGHT,
      'inc-014 start': startAnswer(
        startedResult({
          id: 'inc-014',
          ticket: {
            key: 'EUDPA-914',
            created: true,
            status: 'In Dev',
            movedToBoard: true,
            warnings: []
          },
          branch: WORK_BRANCH,
          repos: ROW_REPOS
        })
      ),
      'inc-014 baseline': {
        ok: true,
        green: true,
        rungs: [],
        summary: 'green'
      },
      'inc-014 plan': {
        ok: true,
        summary: 'Measured every call out of the boundary.',
        repos: ROW_REPOS,
        behaviourChanges: [
          'Each service emits latency and outcome per dependency.'
        ],
        decisions: []
      },
      'inc-014 implement': {
        ok: true,
        summary: 'Built it.',
        changedFiles: CHANGED_FILES,
        notes: ''
      },
      'inc-014 ladder': { green: true, ran: [], summary: 'green' },
      'inc-014 branch-guard:land': { ok: true, summary: 'on the branch' },
      'inc-014 land': {
        landed: true,
        commit: 'a1 b2 c3 d4 e5 f6',
        summary: 'committed'
      },
      'inc-014 pr': { ok: true, prs: PRS_AS_RAISED, summary: 'six PRs' },
      'inc-014 ci watch': { green: true, summary: 'every check green' },
      'inc-014 merge': {
        green: true,
        merged: ROW_REPOS.map((key) => ({ repo: key, sha: `${key}-sha` })),
        summary: 'merged'
      },
      'inc-014 done': { ok: true, summary: 'ticket moved to Done' },
      'inc-014 gate check': { ok: true, summary: 'no gate' }
    }

    const startedAtRigour = (rigour) =>
      startAnswer({
        ...JSON.parse(ANSWERS['inc-014 start'].stdout).result,
        rigour
      })

    const isReviewer = (label) =>
      /^inc-014 (style|review):|consistency$/.test(label)

    const answerByLabel =
      (overrides = {}) =>
      (prompt, { label }) => {
        const answers = { ...ANSWERS, ...overrides }
        if (Object.hasOwn(answers, label)) return answers[label]
        return isReviewer(label) ? { findings: [] } : null
      }

    const runPerf = (argsOverride = {}, answerOverrides = {}) =>
      runLoop(scriptPath, {
        args: { ...PERF_ARGS, ...argsOverride },
        answers: answerByLabel(answerOverrides)
      })

    const labelsOf = (run) => stageLabels(run)
    const agentOf = (run, label) =>
      run.agents.find((entry) => entry.options.label === label)
    const promptOf = (run, label) => agentOf(run, label).prompt

    describe('its configuration', () => {
      test('accepts a repos map with none of the old frontend, backend and tests keys', async () => {
        const run = await runPerf({ planOnly: true })

        expect(run.result.increments[0]).toMatchObject({
          id: 'inc-014',
          outcome: 'planned',
          repos: ROW_REPOS
        })
      })

      test('plans with every configured key and no other', async () => {
        const run = await runPerf({ planOnly: true })

        expect(
          agentOf(run, 'inc-014 plan').options.schema.properties.repos.items
            .enum
        ).toEqual(Object.keys(PERF_REPOS))
      })

      test('tells the planner to return its repos in the row’s merge order', async () => {
        const prompt = promptOf(
          await runPerf({ planOnly: true }),
          'inc-014 plan'
        )

        expect(prompt).toContain(
          "in merge order: the order the increment's `repos` list gives them, which is the order the merge stage merges in."
        )
        expect(prompt).toContain(
          'and a tests or performance-tests repo after every service it exercises'
        )
      })

      test('stops before any increment when the args name a repo the envelope does not', async () => {
        const run = await runPerf(
          {},
          {
            preflight: {
              ...PREFLIGHT,
              envelopeRepos: envelopeOf(PERF_REPOS).filter(
                ({ key }) => key !== 'gateway'
              )
            }
          }
        )

        expect(run.error.message).toContain(
          'config.repos does not match the repos the backlog envelope at /ws/workareas/shared/args-fixture/backlog.json names — args name "gateway", which the envelope does not'
        )
        expect(labelsOf(run)).toEqual(['workspace', 'preflight'])
      })

      test('stops before any increment when the envelope names a repo the args do not', async () => {
        const sevenRepos = Object.fromEntries(
          Object.entries(PERF_REPOS).filter(([key]) => key !== 'gateway')
        )
        const run = await runPerf({ repos: sevenRepos })

        expect(run.error.message).toContain(
          'the envelope names "gateway", which the args do not'
        )
        expect(labelsOf(run)).toEqual(['workspace', 'preflight'])
      })

      test('stops before any increment when a repo sits at another path in the envelope', async () => {
        const run = await runPerf(
          {},
          {
            preflight: {
              ...PREFLIGHT,
              envelopeRepos: envelopeOf({
                ...PERF_REPOS,
                insfrontend: repo('trade-imports-animals-frontend')
              })
            }
          }
        )

        expect(run.error.message).toContain(
          '"insfrontend" is at "repos/trade-imports-animals-frontend" in the envelope and "repos/trade-imports-ins-frontend" in the args'
        )
      })

      test('stops a planOnly run at the same check, before the planner', async () => {
        const run = await runPerf(
          { planOnly: true },
          { preflight: { ...PREFLIGHT, envelopeRepos: [] } }
        )

        expect(run.error.message).toContain('config.repos does not match')
        expect(labelsOf(run)).not.toContain('inc-014 plan')
      })
    })

    describe('building a six-repo increment', () => {
      test('goes start, build, PR, CI, merge and done', async () => {
        const run = await runPerf()

        expect(labelsOf(run).filter((label) => !isReviewer(label))).toEqual([
          'workspace',
          'preflight',
          'inc-014 start',
          'inc-014 baseline',
          'inc-014 plan',
          'inc-014 plan lint',
          'inc-014 plan review',
          'inc-014 implement',
          'inc-014 ladder',
          'inc-014 branch-guard:land',
          'inc-014 land',
          'inc-014 tree check:land',
          'inc-014 pr',
          'inc-014 ci watch',
          'inc-014 signed off',
          'inc-014 merge',
          'inc-014 done',
          'inc-014 spec diff draft',
          'inc-014 gate check',
          'inc-014 theme'
        ])
      })

      test('reports it landed with a PR in every repo it touched', async () => {
        const run = await runPerf()

        expect(run.result.increments[0]).toMatchObject({
          id: 'inc-014',
          ticket: 'EUDPA-914',
          branch: WORK_BRANCH,
          outcome: 'landed',
          prs: PRS_AS_RAISED.map(({ url }) => url)
        })
      })

      test('names the rigour of a landed row that did not take the run’s', async () => {
        const run = await runPerf(
          { rigour: 'standard' },
          { 'inc-014 start': startedAtRigour('full') }
        )

        expect(run.result.increments[0]).toMatchObject({
          id: 'inc-014',
          outcome: 'landed',
          rigour: 'full'
        })
      })

      test('stops at a halt gate once the increment has landed', async () => {
        const run = await runPerf(
          { increments: ['inc-014', 'inc-015'], stopAfter: 2 },
          {
            'inc-014 gate check': { ok: false, summary: 'Look at the report.' }
          }
        )

        expect({
          stopped: run.result.stopped,
          reviewChecks: run.result.reviewChecks,
          nextStarted: labelsOf(run).includes('inc-015 start')
        }).toEqual({
          stopped: { reason: 'gate', detail: 'inc-014: Look at the report.' },
          reviewChecks: [],
          nextStarted: false
        })
      })

      test('starts the listed increment through tim build start', async () => {
        const prompt = promptOf(await runPerf(), 'inc-014 start')

        expect(prompt).toContain(
          '`tim build start shared/args-fixture --id inc-014 --base main'
        )
      })

      test('closes the ticket through tim jira transition, in the form Bash(tim:*) allows', async () => {
        const prompt = promptOf(await runPerf(), 'inc-014 done')

        expect({
          move: prompt.includes(
            '`tim jira transition EUDPA-914 "Done" --workspace ~/ws --json`'
          ),
          list: prompt.includes(
            '`tim jira transition EUDPA-914 --list --workspace ~/ws --json`'
          ),
          confirm: prompt.includes(
            '`tim jira ticket EUDPA-914 --workspace ~/ws --json`'
          )
        }).toEqual({
          move: true,
          list: true,
          confirm: true
        })
      })

      test('builds in every repo tim build start branched, in the row’s order', async () => {
        const run = await runPerf()

        expect(run.logs).toContain(
          `inc-014: EUDPA-914 (raised, In Dev) on board 13780, branch ${WORK_BRANCH} in ${ROW_REPOS.join(', ')}, resuming at build`
        )
      })

      test('reviews each repo and language as its own group', async () => {
        const run = await runPerf()

        expect(
          labelsOf(run).filter((label) => label.startsWith('inc-014 review:'))
        ).toEqual([
          'inc-014 review:gateway-java',
          'inc-014 review:referencedata-java',
          'inc-014 review:insfrontend-javascript',
          'inc-014 review:animalsfrontend-javascript',
          'inc-014 review:plantsfrontend-javascript',
          'inc-014 review:perftests-javascript'
        ])
      })

      test('commits one per repo, recorded in the row’s repo order', async () => {
        const prompt = promptOf(await runPerf(), 'inc-014 land')

        expect(prompt).toContain(
          '--commit "<sha, or several in the order of the increment\'s repos, space separated>"'
        )
      })

      test('raises a PR per repo against the configured GitHub repos', async () => {
        const prompt = promptOf(await runPerf(), 'inc-014 pr')

        expect(prompt).toContain('gateway=DEFRA/trade-imports-dynamics-gateway')
        expect(prompt).not.toContain('idstub=DEFRA/trade-imports-defra-id-stub')
      })

      test('watches CI on every PR', async () => {
        const prompt = promptOf(await runPerf(), 'inc-014 ci watch')

        for (const { repo: key, url } of PRS_AS_RAISED) {
          expect(prompt).toContain(`${key}: ${url}`)
        }
      })

      test('merges in the row’s repo order, however the PRs were raised', async () => {
        const prompt = promptOf(await runPerf(), 'inc-014 merge')

        expect(prompt).toContain(
          [
            'THE PULL REQUESTS, in merge order:',
            ...ROW_REPOS.map((key) => `${key}: ${prUrl(key)}`)
          ].join('\n')
        )
      })

      test('merges a PR in a repo the row did not name last', async () => {
        const run = await runPerf(
          {},
          {
            'inc-014 pr': {
              ok: true,
              prs: [
                {
                  repo: 'stub',
                  url: 'https://github.com/DEFRA/trade-imports-stub/pull/7'
                },
                ...PRS_AS_RAISED
              ],
              summary: 'seven PRs'
            }
          }
        )

        expect(run.logs).toContain(
          `inc-014: merge order ${[...ROW_REPOS, 'stub'].join(' → ')}`
        )
      })

      test('states the merge order as the row’s, not backend, tests and frontend', async () => {
        const prompt = promptOf(await runPerf(), 'inc-014 merge')

        expect(prompt).toContain(
          "MERGE ORDER for a cross-repo increment: the order the increment's `repos` list names them."
        )
        expect(prompt).not.toContain('BACKEND FIRST')
      })

      test('pushes in the row’s order when the run builds no tests repo', async () => {
        const prompt = promptOf(await runPerf(), 'inc-014 pr')

        expect({
          rule: prompt.includes('TESTS REPO FIRST'),
          order: prompt.includes('For EACH of those repos, in that order:')
        }).toEqual({ rule: false, order: true })
      })

      test('sweeps every configured repo for a PR left open', async () => {
        const prompt = promptOf(await runPerf(), 'inc-014 merge')

        expect(prompt).toContain(
          Object.values(PERF_REPOS)
            .map(({ github }) => github)
            .join(', ')
        )
      })

      test('sends only the animals and plants frontends through frontend-change', async () => {
        const run = await runPerf()

        expect(promptOf(run, 'inc-014 plan')).toContain(
          'It covers animalsfrontend (`repos/trade-imports-animals-frontend`) or plantsfrontend (`repos/trade-imports-plants-frontend`) only'
        )
        expect(promptOf(run, 'inc-014 implement')).toContain(
          'the TARGET REPO is\nwhichever of `~/ws/repos/trade-imports-animals-frontend` and `~/ws/repos/trade-imports-plants-frontend` the plan names for the journey change'
        )
      })

      test('sends no repo through frontend-change when the programme builds none it covers', async () => {
        const services = {
          stub: PERF_REPOS.stub,
          gateway: PERF_REPOS.gateway
        }
        const run = await runPerf(
          { repos: services },
          {
            preflight: { ...PREFLIGHT, envelopeRepos: envelopeOf(services) },
            'inc-014 start': startAnswer(
              startedResult({
                id: 'inc-014',
                branch: WORK_BRANCH,
                repos: ['stub', 'gateway']
              })
            ),
            'inc-014 plan': {
              ...ANSWERS['inc-014 plan'],
              repos: ['stub', 'gateway']
            }
          }
        )

        expect(promptOf(run, 'inc-014 plan')).not.toContain(
          'frontend-change/SKILL.md'
        )
        expect(promptOf(run, 'inc-014 implement')).not.toContain(
          'frontend-change/SKILL.md'
        )
        expect(promptOf(run, 'inc-014 implement')).toContain(
          'THE BEHAVIOUR SPEC — EVERY ROW KEEPS IT CURRENT, whatever its repos.'
        )
      })

      test('gives the Codex implementor the same spec duty', async () => {
        const run = await runPerf(
          { executor: 'codex' },
          { 'inc-014 codex:implement': { ok: true, summary: 'ran' } }
        )
        const prompt = promptOf(run, 'inc-014 codex:implement')

        expect(prompt).toContain(
          'THE BEHAVIOUR SPEC — EVERY ROW KEEPS IT CURRENT, whatever its repos.'
        )
        expect(prompt).toContain(
          '**Paths under the WORKSPACE root `~/ws` are LITERAL'
        )
      })

      test('binds every configured repo for the Codex briefs', async () => {
        const run = await runPerf(
          { executor: 'codex' },
          { 'inc-014 codex:implement': { ok: true, summary: 'ran' } }
        )
        const prompt = promptOf(run, 'inc-014 codex:implement')

        expect(prompt).toContain(
          `<repos>        = ${Object.entries(PERF_REPOS)
            .map(([key, { path }]) => `${key}=/ws/${path}`)
            .join(', ')}`
        )
        expect(prompt).not.toContain('<frontendRepo>')
      })
    })

    describe('building a one-repo increment in a nine-repo programme', () => {
      const NINE_REPOS = {
        ...PERF_REPOS,
        instests: repo('trade-imports-ins-tests')
      }
      const ONE_REPO = ['perftests']
      const OTHER_REPOS = Object.keys(NINE_REPOS).filter(
        (key) => !ONE_REPO.includes(key)
      )
      const PERFTESTS_PR = {
        repo: 'perftests',
        url: 'https://github.com/DEFRA/trade-imports-performance-tests/pull/2',
        raised: true
      }

      const runOneRepo = () =>
        runPerf(
          { repos: NINE_REPOS },
          {
            preflight: { ...PREFLIGHT, envelopeRepos: envelopeOf(NINE_REPOS) },
            'inc-014 start': startAnswer(
              startedResult({
                id: 'inc-014',
                branch: WORK_BRANCH,
                repos: ONE_REPO
              })
            ),
            'inc-014 plan': { ...ANSWERS['inc-014 plan'], repos: ONE_REPO },
            'inc-014 implement': {
              ...ANSWERS['inc-014 implement'],
              changedFiles: ['perftests:src/k6/journeys.js']
            },
            'inc-014 land': {
              landed: true,
              commit: 'dcd653e',
              summary: 'committed'
            },
            'inc-014 pr': { ok: true, prs: [PERFTESTS_PR], summary: 'one PR' },
            'inc-014 merge': {
              green: true,
              merged: [{ repo: 'perftests', sha: 'perftests-sha' }],
              summary: 'merged'
            }
          }
        )

      test('reaches the PR stage, CI, merge and done', async () => {
        const run = await runOneRepo()

        expect(run.result.increments[0]).toMatchObject({
          id: 'inc-014',
          outcome: 'landed',
          prs: [PERFTESTS_PR.url]
        })
      })

      test('asks the PR stage to check, push and raise only in the increment’s repo', async () => {
        const prompt = promptOf(await runOneRepo(), 'inc-014 pr')

        expect(prompt).toContain('REPOS, in order: perftests.')
        expect(prompt).toContain(
          'GitHub repos: perftests=DEFRA/trade-imports-performance-tests. Repo paths: perftests=repos/trade-imports-performance-tests.'
        )
        for (const key of OTHER_REPOS) {
          expect(prompt).not.toContain(NINE_REPOS[key].path)
        }
      })

      test('asks the baseline to hold only the increment’s repo off the base branch', async () => {
        const prompt = promptOf(await runOneRepo(), 'inc-014 baseline')

        expect(prompt).toContain(
          "Check the increment's repos only — perftests; another configured repo staying on\n   `main` is correct."
        )
      })

      test('lists only the repos outside the increment for the branch guard’s clean check', async () => {
        const prompt = promptOf(await runOneRepo(), 'inc-014 branch-guard:land')
        const outsideLine = prompt
          .split('\n')
          .find((line) => line.startsWith('- The repos outside the increment:'))

        expect(outsideLine).toBe(
          `- The repos outside the increment: ${OTHER_REPOS.join(', ')}. One of them is a repo to check only when its \`dirty\` is`
        )
      })

      test('tells the branch guard to leave a clean repo outside the increment on any branch before any branch check', async () => {
        const prompt = promptOf(await runOneRepo(), 'inc-014 branch-guard:land')

        expect(prompt).toContain(
          'A clean repo outside the increment is fine on ANY branch. Do not check its branch'
        )
        expect(prompt.indexOf('WORK OUT THE REPOS TO CHECK')).toBeLessThan(
          prompt.indexOf('For EACH repo to check:')
        )
      })

      test('still sweeps all nine repos for a PR left open at merge', async () => {
        const prompt = promptOf(await runOneRepo(), 'inc-014 merge')

        expect(prompt).toContain(
          Object.values(NINE_REPOS)
            .map(({ github }) => github)
            .join(', ')
        )
      })
    })
  })

  describe('under the full lifecycle, building the workspace repo itself', () => {
    const WORKSPACE_REPO = {
      path: '.',
      github: 'DEFRA/trade-imports-workspace',
      requireApproval: true
    }
    const PERFTESTS_REPO = {
      path: 'repos/trade-imports-performance-tests',
      github: 'DEFRA/trade-imports-performance-tests'
    }
    const FACTORY_REPOS = {
      perftests: PERFTESTS_REPO,
      workspace: WORKSPACE_REPO
    }
    const FACTORY_ARGS = {
      ...BASE_ARGS,
      repos: FACTORY_REPOS,
      increments: ['inc-020'],
      requireApproval: false
    }
    const envelopeOf = (repos) =>
      Object.entries(repos).map(([key, entry]) => ({
        key,
        path: entry.path,
        github: entry.github,
        requireApproval: entry.requireApproval ?? false
      }))
    const WORK_BRANCH = 'feat/EUDPA-920-gate-layers'
    const CARRIED = [
      '.claude/settings.local.json',
      'docs/repos/trade-imports-performance-tests.md'
    ]
    const CARRIED_LIST =
      'workareas/shared/ins-performance-testing/logs/inc-020-carried.txt'
    const CARRIED_SUMMARY = {
      outsideWorkareas: CARRIED.length,
      underWorkareas: 412,
      listedIn: CARRIED_LIST
    }
    const ROW_REPOS = ['workspace', 'perftests']
    const WORKSPACE_PR = {
      repo: 'workspace',
      url: 'https://github.com/DEFRA/trade-imports-workspace/pull/90',
      raised: true
    }
    const PERFTESTS_PR = {
      repo: 'perftests',
      url: 'https://github.com/DEFRA/trade-imports-performance-tests/pull/12',
      raised: true
    }
    const CHANGED_FILES = [
      'workspace:tim/src/build/gate.js',
      'perftests:src/k6/journeys.js'
    ]

    const ANSWERS = {
      workspace: WORKSPACE_ANSWER,
      preflight: {
        ok: true,
        summary: '20',
        envelopeRepos: envelopeOf(FACTORY_REPOS)
      },
      'inc-020 start': startAnswer(
        startedResult({
          id: 'inc-020',
          ticket: {
            key: 'EUDPA-920',
            created: false,
            status: 'In Dev',
            movedToBoard: true,
            warnings: []
          },
          branch: WORK_BRANCH,
          repos: ROW_REPOS,
          preexistingDirty: CARRIED,
          preexistingDirtySummary: CARRIED_SUMMARY,
          requireApproval: ['workspace']
        })
      ),
      'inc-020 baseline': {
        ok: true,
        green: true,
        rungs: [],
        summary: 'green'
      },
      'inc-020 plan': {
        ok: true,
        summary: 'Ran the gate in three layers.',
        repos: ROW_REPOS,
        behaviourChanges: [],
        decisions: []
      },
      'inc-020 implement': {
        ok: true,
        summary: 'Built it.',
        changedFiles: CHANGED_FILES,
        notes: ''
      },
      'inc-020 ladder': { green: true, ran: [], summary: 'green' },
      'inc-020 branch-guard:land': { ok: true, summary: 'on the branch' },
      'inc-020 land': {
        landed: true,
        commit: 'p1 w1',
        summary: 'committed'
      },
      'inc-020 workspace commit': {
        exitCode: 0,
        stdout: 'tim/src/build/gate.js\n'
      },
      'inc-020 pr': {
        ok: true,
        prs: [WORKSPACE_PR, PERFTESTS_PR],
        summary: 'two PRs'
      },
      'inc-020 ci watch': { green: true, summary: 'every check green' },
      'inc-020 merge': {
        green: true,
        merged: [
          { repo: 'perftests', sha: 'perftests-sha' },
          { repo: 'workspace', sha: 'workspace-sha' }
        ],
        summary: 'merged'
      },
      'inc-020 done': { ok: true, summary: 'ticket moved to Done' },
      'inc-020 workspace to base': {
        ok: true,
        head: 'abc1234',
        summary: 'back on main'
      },
      'inc-020 gate check': { ok: true, summary: 'no gate' }
    }

    const isReviewer = (label) =>
      /^inc-020 (style|review):|consistency$/.test(label)

    const runFactory = (argsOverride = {}, answerOverrides = {}) =>
      runLoop(scriptPath, {
        args: { ...FACTORY_ARGS, ...argsOverride },
        answers: (prompt, { label }) => {
          const answers = { ...ANSWERS, ...answerOverrides }
          if (Object.hasOwn(answers, label)) return answers[label]
          return isReviewer(label) ? { findings: [] } : null
        }
      })

    const labelsOf = (run) => stageLabels(run)
    const startedWith = (fields) =>
      startAnswer(
        startedResult({
          id: 'inc-020',
          ticket: JSON.parse(ANSWERS['inc-020 start'].stdout).result.ticket,
          branch: WORK_BRANCH,
          repos: ROW_REPOS,
          preexistingDirty: CARRIED,
          preexistingDirtySummary: CARRIED_SUMMARY,
          ...fields
        })
      )

    test('gates the merge on the workspace’s commits on the branch and the row’s repos, against the base branch', async () => {
      const prompt = promptOf(await runFactory(), 'inc-020 signed off')

      expect({
        command: prompt.includes(
          '`tim spec diff --signed-off --range origin/main...HEAD --repo trade-imports-performance-tests --base origin/main --workspace ~/ws --json'
        ),
        workspaceOnBranch: prompt.includes(
          `\`git -C ~/ws fetch origin main\`, then \`git -C ~/ws rev-parse --abbrev-ref HEAD\` must print \`${WORK_BRANCH}\``
        )
      }).toEqual({ command: true, workspaceOnBranch: true })
    })

    test('checks the workspace’s commits on the branch when a row resumes from a preserved attempt', async () => {
      const run = await runFactory(
        {},
        {
          'inc-020 start': startedWith({
            resumeAt: 'ladder',
            attempt: {
              stage: 'ladder',
              reason: 'ladder-red',
              at: '2026-10-30T11:00:00Z',
              planReviewed: true,
              work: { kind: 'wip', branch: WORK_BRANCH, sha: 'abc1234' }
            }
          }),
          'inc-020 restore': {
            restored: true,
            green: true,
            rungs: [],
            changedFiles: CHANGED_FILES,
            summary: 'the wip commit is at HEAD, unit and FIT green'
          },
          'inc-020 plan read': ANSWERS['inc-020 plan']
        }
      )

      expect({
        resumed:
          labelsOf(run).includes('inc-020 restore') &&
          !labelsOf(run).includes('inc-020 implement'),
        range: promptOf(run, 'inc-020 signed off').includes(
          '--range origin/main...HEAD'
        )
      }).toEqual({ resumed: true, range: true })
    })

    describe('the spec diff comment on the ticket once a row lands', () => {
      const TICKETS = '~/ws/workareas/shared/args-fixture/tickets'
      const DRAFTED = {
        ok: true,
        file: '~/ws/workareas/shared/args-fixture/tickets/inc-020-spec-diff.txt',
        added: 1,
        changed: 0,
        removed: 0,
        summary: 'written'
      }
      const CHECKED = { ok: true, fixed: [], summary: 'right' }
      const POSTED = { posted: true, detail: 'comment 10001' }
      const commenting = (overrides = {}) =>
        runFactory(
          {},
          {
            'inc-020 spec diff draft': DRAFTED,
            'inc-020 spec diff check': CHECKED,
            'inc-020 spec diff post': POSTED,
            ...overrides
          }
        )
      const specDiffLabels = (run) =>
        labelsOf(run).filter((label) => / done$| spec diff /.test(label))

      test('drafts, checks and posts the comment after the ticket closes', async () => {
        const run = await commenting()

        expect({
          labels: specDiffLabels(run),
          comment: run.result.increments[0].specDiffComment
        }).toEqual({
          labels: [
            'inc-020 done',
            'inc-020 spec diff draft',
            'inc-020 spec diff check',
            'inc-020 spec diff post'
          ],
          comment: {
            posted: true,
            file: `${TICKETS}/inc-020-spec-diff.txt`,
            added: 1,
            changed: 0,
            removed: 0,
            detail: 'comment 10001'
          }
        })
      })

      test('gives the writer the workspace merge commit and every merged PR, and the file to write', async () => {
        const prompt = promptOf(await commenting(), 'inc-020 spec diff draft')

        expect({
          mergeCommit: prompt.includes(
            'THE WORKSPACE MERGE COMMIT on `main`: `workspace-sha`.'
          ),
          prs: prompt.includes(
            `workspace: ${WORKSPACE_PR.url}\nperftests: ${PERFTESTS_PR.url}`
          ),
          diff: prompt.includes(
            'tim spec diff --commit <that sha> --workspace ~/ws --json'
          ),
          file: prompt.includes(
            `Write the comment with the Write tool to ${TICKETS}/inc-020-spec-diff.txt`
          ),
          noIds: prompt.includes('No\nbacklog, requirement or ruling ids')
        }).toEqual({
          mergeCommit: true,
          prs: true,
          diff: true,
          file: true,
          noIds: true
        })
      })

      test('posts with a dry run first, then --confirm', async () => {
        const prompt = promptOf(await commenting(), 'inc-020 spec diff post')
        const file = `${TICKETS}/inc-020-spec-diff.txt`
        const dryRun = `tim jira comment EUDPA-920 --file ${file} --workspace ~/ws --json`
        const confirmed = `tim jira comment EUDPA-920 --file ${file} --confirm --workspace ~/ws --json`

        expect(prompt.indexOf(dryRun)).toBeLessThan(prompt.indexOf(confirmed))
      })

      test('records a failed post in the result and carries on', async () => {
        const run = await commenting({
          'inc-020 spec diff post': {
            posted: false,
            detail: 'Jira refused the comment'
          }
        })

        expect({
          outcome: run.result.increments[0].outcome,
          comment: run.result.increments[0].specDiffComment,
          stopped: run.result.stopped.reason
        }).toMatchObject({
          outcome: 'landed',
          comment: { posted: false, detail: 'Jira refused the comment' },
          stopped: 'count-reached'
        })
      })

      test('posts nothing when the check does not pass', async () => {
        const run = await commenting({
          'inc-020 spec diff check': {
            ok: false,
            fixed: [],
            summary: 'a scenario is missing'
          }
        })

        expect({
          posted: labelsOf(run).includes('inc-020 spec diff post'),
          comment: run.result.increments[0].specDiffComment
        }).toEqual({
          posted: false,
          comment: {
            posted: false,
            file: `${TICKETS}/inc-020-spec-diff.txt`,
            detail: 'not posted, the check did not pass: a scenario is missing'
          }
        })
      })
    })

    describe('a pull request that conflicts with its base', () => {
      const CONFLICT = {
        green: false,
        blocked: `perftests PR ${PERFTESTS_PR.url} conflicts with its base`,
        stopReason: 'pr-conflict',
        failures: [`perftests PR ${PERFTESTS_PR.url} conflicts with its base`],
        summary: 'conflicting'
      }

      test('has the CI watcher read every PR’s mergeability before it watches any checks', async () => {
        const prompt = promptOf(await runFactory(), 'inc-020 ci watch')

        expect({
          everyFirst: prompt.includes(
            'MERGEABILITY FIRST, for EVERY pr before you watch any.'
          ),
          mergeabilityBeforeChecks:
            prompt.indexOf(
              'gh pr view <url> --json mergeable,mergeStateStatus'
            ) <
            prompt.indexOf('gh pr checks <number> --repo <owner/name> --watch'),
          stopReason: prompt.includes('stopReason "pr-conflict"')
        }).toEqual({
          everyFirst: true,
          mergeabilityBeforeChecks: true,
          stopReason: true
        })
      })

      test('stops the row as pr-conflict, naming the PR and what to do, with no fix attempt and no merge', async () => {
        const run = await runFactory({}, { 'inc-020 ci watch': CONFLICT })

        expect({
          increment: run.result.increments[0],
          stopped: run.result.stopped.reason,
          later: labelsOf(run).filter((label) =>
            ['inc-020 ci fix 1', 'inc-020 merge'].includes(label)
          )
        }).toMatchObject({
          increment: {
            outcome: 'pr-conflict',
            stopReason: 'pr-conflict',
            ticket: 'EUDPA-920',
            ciFixAttempts: 0,
            detail: `inc-020: perftests PR ${PERFTESTS_PR.url} conflicts with its base. GitHub runs no checks on it. Merge origin/main into ${WORK_BRANCH} in that repo, push, then run again`
          },
          stopped: 'pr-conflict',
          later: []
        })
      })
    })

    describe('a watcher that blocks because every red check is red on the base branch too', () => {
      const BASE_RED_SPEC = 'tests/animals/e2e/visual/review.visual.spec.ts'

      const blockedCiting = (baseRun) => ({
        green: false,
        onlyNotOurs: true,
        notOurs: [
          {
            repo: 'perftests',
            spec: BASE_RED_SPEC,
            evidence: 'https://github.com/x/actions/runs/1 failure',
            baseRunId: 1,
            baseRunEvent: 'push',
            baseRunResolvedBranch: 'main',
            prRunIds: [2],
            ...baseRun
          }
        ],
        failures: [],
        blocked: `${BASE_RED_SPEC} is red on main too`,
        stopReason: 'base-branch-red',
        summary: 'red on main too'
      })

      test('hands the failure to the CI fixer when the base evidence is a workflow_run run', async () => {
        const run = await runFactory(
          {},
          {
            'inc-020 ci watch': blockedCiting({ baseRunEvent: 'workflow_run' })
          }
        )

        expect(promptOf(run, 'inc-020 ci fix 1')).toContain(
          `${BASE_RED_SPEC} — https://github.com/x/actions/runs/1 failure — no run main itself started shows this red, so it is this branch's`
        )
      })

      test('stops the run with no fix attempt when a push run on main shows the failure', async () => {
        const run = await runFactory(
          {},
          { 'inc-020 ci watch': blockedCiting({}) }
        )

        expect({
          stopped: run.result.stopped.reason,
          fixed: labelsOf(run).includes('inc-020 ci fix 1')
        }).toEqual({ stopped: 'ci-red', fixed: false })
      })
    })

    describe('a base-branch run whose own status lags behind its jobs', () => {
      const JOBS_GREEN = {
        repo: 'perftests',
        runId: '4242',
        workflow: 'Publish',
        jobs: ['CDP-build-workflow: success', 'publish-arm64 / build: success']
      }

      test('has the merge stage read the run’s jobs and judge them with tim build run-jobs before calling it unresolved', async () => {
        const run = await runFactory()
        const prompt = promptOf(run, 'inc-020 merge')

        expect({
          jobs: prompt.includes(
            '`gh api repos/<ghRepo>/actions/runs/<run-id>/jobs?filter=latest > ~/ws/workareas/'
          ),
          judged: prompt.includes(
            '`tim build run-jobs ~/ws/<repoPath> --commit <sha> --workflow <file> --jobs '
          ),
          otherwiseRed: prompt.includes(
            'Anything else → the run is still unresolved, and that counts as RED.'
          )
        }).toEqual({ jobs: true, judged: true, otherwiseRed: true })
      })

      test('lands the row and says which run counted green by its jobs', async () => {
        const run = await runFactory(
          {},
          {
            'inc-020 merge': {
              ...ANSWERS['inc-020 merge'],
              jobsGreen: [JOBS_GREEN]
            }
          }
        )

        expect({
          outcome: run.result.increments[0].outcome,
          byJobs: run.result.increments[0].mainRunsGreenByJobs,
          logged: run.logs.includes(
            'inc-020: perftests Publish run 4242 on main still showed in progress, but every job in it had passed, so it counts as green'
          )
        }).toEqual({ outcome: 'landed', byJobs: [JOBS_GREEN], logged: true })
      })
    })

    describe('resuming a row whose workspace branch exists', () => {
      test('says origin/main was merged into the workspace branch before any stage ran tim', async () => {
        const run = await runFactory(
          { stopAfter: 1 },
          {
            'inc-020 start': startedWith({
              resumeAt: 'build',
              branched: [
                {
                  repo: 'workspace',
                  branch: WORK_BRANCH,
                  head: 'abc1234',
                  cut: false,
                  from: null,
                  caughtUpToBase: false,
                  mergedBase: 'origin/main'
                }
              ]
            })
          }
        )

        expect(run.logs).toContain(
          `inc-020: merged origin/main into ${WORK_BRANCH} in the workspace repo before any stage runs tim, so the tim it runs is current`
        )
      })

      test('stops the row at the branch step, naming the files, when that merge conflicts', async () => {
        const conflict = `workspace: merging origin/main into ${WORK_BRANCH} conflicts in tim/src/cli.js. The merge was undone. Merge origin/main into ${WORK_BRANCH} by hand, then run again.`
        const run = await runFactory(
          {},
          {
            'inc-020 start': startedWith({
              failedStep: 'branch',
              reason: conflict
            })
          }
        )

        expect({
          stopped: run.result.stopped.reason,
          detail: run.result.increments[0].detail,
          ranTimStage: labelsOf(run).includes('inc-020 baseline')
        }).toEqual({
          stopped: 'branch-failed',
          detail: conflict,
          ranTimStage: false
        })
      })
    })

    const AWAITING_WORKSPACE_APPROVAL = {
      green: false,
      stopReason: 'awaiting-approval',
      blocked: `workspace PR is green and awaiting approval: ${WORKSPACE_PR.url}`,
      summary: 'waiting on a reviewer'
    }

    describe('its configuration', () => {
      test('accepts the workspace key at path "."', async () => {
        const run = await runFactory({ planOnly: true })

        expect(run.result.increments[0]).toMatchObject({
          id: 'inc-020',
          outcome: 'planned'
        })
      })

      test('refuses the workspace key at any path but "."', async () => {
        const run = await runFactory({
          repos: {
            ...FACTORY_REPOS,
            workspace: {
              ...WORKSPACE_REPO,
              path: 'repos/trade-imports-workspace'
            }
          }
        })

        expect(run.error.message).toContain(
          'config.repos.workspace must give a workspace-relative "path" like "repos/trade-imports-animals-frontend" ("." for the "workspace" key alone)'
        )
        expect(run.agents).toEqual([])
      })

      test('refuses another key at path "."', async () => {
        const run = await runFactory({
          repos: {
            ...FACTORY_REPOS,
            perftests: { ...PERFTESTS_REPO, path: '.' }
          }
        })

        expect(run.error.message).toContain('config.repos.perftests must give')
      })

      test('refuses a requireApproval that is not a boolean', async () => {
        const run = await runFactory({
          repos: {
            ...FACTORY_REPOS,
            workspace: { ...WORKSPACE_REPO, requireApproval: 'yes' }
          }
        })

        expect(run.error.message).toBe(
          'increment-build-loop: config.repos.workspace.requireApproval must be true or false, or left out — got "yes"'
        )
      })

      test('stops before any increment when the envelope and the args disagree on a repo’s approval', async () => {
        const run = await runFactory({
          repos: {
            ...FACTORY_REPOS,
            workspace: { ...WORKSPACE_REPO, requireApproval: false }
          }
        })

        expect(run.error.message).toContain(
          '"workspace" needs approval in the envelope and does not need it in the args'
        )
        expect(labelsOf(run)).toEqual(['workspace', 'preflight'])
      })
    })

    describe('building an increment that changes the workspace repo', () => {
      test('goes start, build, PR, CI, merge, done, then back to the base branch', async () => {
        const run = await runFactory()

        expect(labelsOf(run).filter((label) => !isReviewer(label))).toEqual([
          'workspace',
          'preflight',
          'inc-020 start',
          'inc-020 baseline',
          'inc-020 plan',
          'inc-020 plan lint',
          'inc-020 plan review',
          'inc-020 implement',
          'inc-020 ladder',
          'inc-020 branch-guard:land',
          'inc-020 land',
          'inc-020 workspace commit',
          'inc-020 tree check:land',
          'inc-020 pr',
          'inc-020 ci watch',
          'inc-020 signed off',
          'inc-020 merge',
          'inc-020 done',
          'inc-020 workspace to base',
          'inc-020 spec diff draft',
          'inc-020 gate check',
          'inc-020 theme'
        ])
        expect(run.result.increments[0]).toMatchObject({
          id: 'inc-020',
          outcome: 'landed',
          prs: [WORKSPACE_PR.url, PERFTESTS_PR.url]
        })
      })

      test('switches the workspace back to the base branch and fast-forwards it, carrying its files', async () => {
        const prompt = promptOf(await runFactory(), 'inc-020 workspace to base')

        expect(prompt).toContain('1. `git -C ~/ws switch main`')
        expect(prompt).toContain('2. `git -C ~/ws pull --ff-only origin main`')
        expect(prompt).toContain(
          'Never stash, reset, restore, clean, add or commit anything'
        )
      })

      test('stops the landed run when the workspace will not go back to the base branch', async () => {
        const run = await runFactory(
          {},
          {
            'inc-020 workspace to base': {
              ok: false,
              summary:
                'error: Your local changes to the following files would be overwritten by checkout'
            }
          }
        )

        expect(run.result.increments[0].outcome).toBe('landed')
        expect(run.result.stopped.reason).toBe('workspace-not-on-base')
        expect(run.result.stopped.detail).toContain(
          `The workspace repo stays on ${WORK_BRANCH}`
        )
      })

      test('tells the land stage exactly which carried files and state stay out of the workspace commit', async () => {
        const prompt = promptOf(await runFactory(), 'inc-020 land')

        for (const path of CARRIED) {
          expect(prompt).toContain(`  - ${path}`)
        }
        expect(prompt).toContain(
          'Never edit, stage, commit, stash, restore or delete anything under `workareas/`'
        )
        expect(prompt).toContain('     - tim/src/build/gate.js')
        expect(prompt).toContain(
          '`git -C ~/ws commit -m "<message>" -- <every path you staged>`'
        )
      })

      test('gives the CI fixer the workspace rule with the carried files', async () => {
        const run = await runFactory(
          {},
          {
            'inc-020 ci watch': {
              green: false,
              failures: ['unit: red'],
              summary: 'red'
            }
          }
        )
        const prompt = promptOf(run, 'inc-020 ci fix 1')

        expect(prompt).toContain(
          "THE WORKSPACE REPO is one of this increment's repos"
        )
        expect(prompt).toContain(`  - ${CARRIED[1]}`)
      })

      test('binds the house rules into the CI fixer', async () => {
        const run = await runFactory(
          {},
          {
            'inc-020 ci watch': {
              green: false,
              failures: ['unit: red'],
              summary: 'red'
            }
          }
        )

        expect(promptOf(run, 'inc-020 ci fix 1')).toContain(
          'The full rules and their detail: ~/ws/.claude/rules/code-quality.md — read it in full.'
        )
      })

      test('tells the CI fixer how to read a quality gate that has no job log', async () => {
        const run = await runFactory(
          {},
          {
            'inc-020 ci watch': {
              green: false,
              failures: ['unit: red'],
              summary: 'red'
            }
          }
        )

        expect(promptOf(run, 'inc-020 ci fix 1')).toContain(
          'tim sonar gate <the repo name> --pull-request <n>'
        )
      })

      describe('reviewing what the CI fixer commits', () => {
        const RED = { green: false, failures: ['unit: red'], summary: 'red' }
        const CI_FIXED = {
          ok: true,
          summary: 'Fixed the unit test.',
          commits: [{ repo: 'perftests', sha: 'c1a2b3c' }]
        }
        const DEAD_CATCH = {
          file: 'perftests:src/client.js',
          line: 12,
          severity: 'major',
          category: 'structure',
          what: 'The fix swallows the error with an empty catch.',
          why: 'A failed call now reads as a pass.',
          fix: 'Delete the catch and fix the call.'
        }
        const TESTS_PR = {
          repo: 'tests',
          url: 'https://github.com/DEFRA/trade-imports-ins-tests/pull/31',
          number: 31
        }
        const STYLE_FIXED = {
          ok: true,
          summary: 'Deleted the catch.',
          commits: [{ repo: 'perftests', sha: 'd4e5f6a' }],
          newPrs: [TESTS_PR]
        }

        const runCiFix = (overrides = {}) =>
          runFactory(
            {},
            {
              'inc-020 ci watch': RED,
              'inc-020 ci fix 1': CI_FIXED,
              'inc-020 ci fix 1 review': { findings: [DEAD_CATCH] },
              'inc-020 ci fix 1 style': STYLE_FIXED,
              ...overrides
            }
          )

        const ciLabels = (run) =>
          run.agents
            .filter((entry) => entry.options.phase === 'CI')
            .map((entry) => entry.options.label)

        test('gives the CI fixer the standards to read and tells it to report its commits', async () => {
          const prompt = promptOf(await runCiFix(), 'inc-020 ci fix 1')

          expect(prompt).toContain(
            'THE STANDARDS. Before you edit a file, run `tim backlog standards --files <repoKey>:<path> --workspace ~/ws --json`'
          )
          expect(prompt).toContain(
            'every commit you make and push goes in commits[] as { repo: <repoKey>, sha }.'
          )
        })

        test('style-reviews the CI fixer’s commit, then sends its findings to one style fix before the watcher looks again', async () => {
          const run = await runCiFix()

          expect(ciLabels(run).slice(0, 6)).toEqual([
            'inc-020 ci watch',
            'inc-020 ci fix 1',
            'inc-020 ci fix 1 review',
            'inc-020 ci fix 1 style',
            'inc-020 tree check:ci-fix-1',
            'inc-020 ci watch'
          ])
        })

        test('binds the house rules into the style review and the style fix', async () => {
          const run = await runCiFix()
          const unbound = [
            'inc-020 ci fix 1 review',
            'inc-020 ci fix 1 style'
          ].filter(
            (label) =>
              !promptOf(run, label).includes(
                'The full rules and their detail: ~/ws/.claude/rules/code-quality.md — read it in full.'
              )
          )

          expect(unbound).toEqual([])
        })

        test('hands the style reviewer the CI fixer’s commit to read', async () => {
          const prompt = promptOf(await runCiFix(), 'inc-020 ci fix 1 review')

          expect(prompt).toContain(
            '- `git -C ~/ws/repos/trade-imports-performance-tests show c1a2b3c`'
          )
        })

        test('hands the style fix the review’s finding to delete, rename or extract', async () => {
          const prompt = promptOf(await runCiFix(), 'inc-020 ci fix 1 style')

          expect(prompt).toContain(
            '1. perftests:src/client.js:12 [structure] The fix swallows the error with an empty catch. Fix: Delete the catch and fix the call. Delete, rename or extract; never reword.'
          )
        })

        test('watches a pull request the style fix opened with the rest', async () => {
          const run = await runCiFix()

          expect(run.result.increments[0].prs).toContain(TESTS_PR.url)
        })

        test('sends a clean review to no style fix', async () => {
          const run = await runCiFix({
            'inc-020 ci fix 1 review': { findings: [] }
          })

          expect(ciLabels(run)).not.toContain('inc-020 ci fix 1 style')
        })

        test('reviews nothing when the CI fixer pushed no commit', async () => {
          const run = await runCiFix({
            'inc-020 ci fix 1': {
              ok: true,
              summary: 'Re-ran a flaky journey.',
              commits: []
            }
          })

          expect(ciLabels(run)).not.toContain('inc-020 ci fix 1 review')
        })
      })

      test('reads what the workspace branch commits from git, not from the land agent', async () => {
        const prompt = promptOf(await runFactory(), 'inc-020 workspace commit')

        expect(prompt).toContain(
          '`git -C ~/ws log --name-only --format= origin/main..HEAD`'
        )
      })

      test('stops at land-leaked, pushing nothing, when git shows a carried file the land agent did not mention', async () => {
        const run = await runFactory(
          {},
          {
            'inc-020 land': {
              landed: true,
              commit: 'p1 w1',
              summary: 'committed tim/src/build/gate.js only'
            },
            'inc-020 workspace commit': {
              exitCode: 0,
              stdout: `tim/src/build/gate.js\n${CARRIED[1]}\n`
            }
          }
        )

        expect(run.result.stopped.reason).toBe('land-leaked')
        expect(run.result.stopped.detail).toContain(
          `the workspace repo's commit holds ${CARRIED[1]}`
        )
        expect(labelsOf(run)).not.toContain('inc-020 pr')
      })

      test('stops at land-leaked when git shows run state nobody reported changing', async () => {
        const run = await runFactory(
          {},
          {
            'inc-020 workspace commit': {
              exitCode: 0,
              stdout:
                'tim/src/build/gate.js\nworkareas/shared/ins-performance-testing/logs/inc-020-ladder.log\n'
            }
          }
        )

        expect(run.result.stopped.reason).toBe('land-leaked')
      })

      test('tells every stage how many files under workareas/ it carried and where they are listed', async () => {
        const prompt = promptOf(await runFactory(), 'inc-020 implement')

        expect(prompt).toContain(
          '  - and 412 under `workareas/`, which the rule above already covers'
        )
        expect(prompt).toContain(
          `  \`~/ws/${CARRIED_LIST}\` lists every one of them.`
        )
      })

      describe('a reported change under workareas/, which the start result only counts', () => {
        const REPORTED_STATE =
          'workareas/shared/ins-performance-testing/gate-notes.md'
        const reportingState = (lookup) => ({
          'inc-020 implement': {
            ...ANSWERS['inc-020 implement'],
            changedFiles: [...CHANGED_FILES, `workspace:${REPORTED_STATE}`]
          },
          'inc-020 workspace commit': {
            exitCode: 0,
            stdout: `tim/src/build/gate.js\n${REPORTED_STATE}\n`
          },
          ...(lookup ? { 'inc-020 carried lookup': lookup } : {})
        })

        test('looks it up in the file that lists every carried file', async () => {
          const run = await runFactory(
            {},
            reportingState({ exitCode: 1, stdout: '' })
          )

          expect(promptOf(run, 'inc-020 carried lookup')).toContain(
            `\`grep -Fx -e '${REPORTED_STATE}' ~/ws/${CARRIED_LIST}\``
          )
        })

        test('lands it when the workspace did not carry it', async () => {
          const run = await runFactory(
            {},
            reportingState({ exitCode: 1, stdout: '' })
          )

          expect(run.result.increments[0].outcome).toBe('landed')
        })

        test('stops at land-leaked, pushing nothing, when the workspace carried it', async () => {
          const run = await runFactory(
            {},
            reportingState({ exitCode: 0, stdout: `${REPORTED_STATE}\n` })
          )

          expect({
            reason: run.result.stopped.reason,
            detail: run.result.stopped.detail,
            pushed: labelsOf(run).includes('inc-020 pr')
          }).toEqual({
            reason: 'land-leaked',
            detail: expect.stringContaining(
              `the workspace repo's commit holds ${REPORTED_STATE}`
            ),
            pushed: false
          })
        })

        test('stops at land-leaked, pushing nothing, when the list cannot be read', async () => {
          const run = await runFactory(
            {},
            reportingState({
              exitCode: 2,
              stdout: `grep: ~/ws/${CARRIED_LIST}: No such file or directory`
            })
          )

          expect({
            reason: run.result.stopped.reason,
            detail: run.result.stopped.detail,
            pushed: labelsOf(run).includes('inc-020 pr')
          }).toEqual({
            reason: 'land-leaked',
            detail: expect.stringContaining(
              `could not tell whether the workspace carried ${REPORTED_STATE}`
            ),
            pushed: false
          })
        })

        test('stops at land-leaked when the lookup agent dies', async () => {
          const run = await runFactory({}, reportingState(null))

          expect(run.result.stopped.reason).toBe('land-leaked')
        })
      })

      describe('more carried files outside workareas/ than the start result names', () => {
        const startNamingSome = {
          'inc-020 start': startAnswer(
            startedResult({
              id: 'inc-020',
              branch: WORK_BRANCH,
              repos: ROW_REPOS,
              preexistingDirty: CARRIED,
              preexistingDirtySummary: {
                ...CARRIED_SUMMARY,
                outsideWorkareas: 80
              },
              requireApproval: ['workspace']
            })
          )
        }

        test('tells every stage how many it did not name', async () => {
          const prompt = promptOf(
            await runFactory(
              {},
              {
                ...startNamingSome,
                'inc-020 carried lookup': { exitCode: 1, stdout: '' }
              }
            ),
            'inc-020 implement'
          )

          expect(prompt).toContain('  - and 78 more outside `workareas/`')
        })

        test('stops at land-leaked when the commit holds one it did not name', async () => {
          const run = await runFactory(
            {},
            {
              ...startNamingSome,
              'inc-020 carried lookup': {
                exitCode: 0,
                stdout: 'tim/src/build/gate.js\n'
              }
            }
          )

          expect(run.result.stopped.detail).toContain(
            "the workspace repo's commit holds tim/src/build/gate.js"
          )
        })
      })

      test('stops at land-leaked, pushing nothing, when what the commit holds cannot be read', async () => {
        const run = await runFactory(
          {},
          {
            'inc-020 workspace commit': {
              exitCode: 128,
              stdout: "fatal: bad revision 'origin/main..HEAD'"
            }
          }
        )

        expect(run.result.stopped.reason).toBe('land-leaked')
        expect(run.result.stopped.detail).toContain(
          "could not read what the workspace repo's commit holds"
        )
        expect(labelsOf(run)).not.toContain('inc-020 pr')
      })

      test.each([
        'inc-020 baseline',
        'inc-020 plan',
        'inc-020 plan review',
        'inc-020 implement',
        'inc-020 review:workspace-javascript',
        'inc-020 consistency',
        'inc-020 ladder',
        'inc-020 pr'
      ])(
        'tells %s the workspace repo is the root, what it carried, and to leave the loop script alone',
        async (label) => {
          const prompt = promptOf(await runFactory(), label)

          expect(prompt).toContain(
            "THE WORKSPACE REPO is one of this increment's repos, under the key `workspace`. Its repo path is the workspace\nroot itself, `~/ws`"
          )
          expect(prompt).toContain(`  - ${CARRIED[0]}`)
          expect(prompt).toContain(
            "Never edit this loop's own script, `.claude/skills/requirements-pipeline/workflow/increment-build-loop.js`, unless the row names it. A running loop never re-reads it, so a\n  change there takes effect from the next launch only"
          )
        }
      )

      test('reviews the workspace repo’s changes from the workspace root', async () => {
        const prompt = promptOf(
          await runFactory(),
          'inc-020 review:workspace-javascript'
        )

        expect(prompt).toContain(
          '1 file(s) in the workspace repo (~/ws), language\njavascript'
        )
        expect(prompt).toContain('`git -C ~/ws diff --staged -- <path>`')
      })

      test('merges the workspace PR last, whatever order the row gives', async () => {
        const run = await runFactory()

        expect(run.logs).toContain('inc-020: merge order perftests → workspace')
      })
    })

    describe('a repo that needs approval of its own', () => {
      test('holds every PR back until the workspace PR is approved, gating only that one', async () => {
        const prompt = promptOf(await runFactory(), 'inc-020 merge')

        expect(prompt).toContain(
          [
            'NEEDS APPROVAL — a person must approve each of these before ANY pr above merges, the others included. The others need',
            'no approval of their own, but they wait for these:',
            `workspace: ${WORKSPACE_PR.url}`
          ].join('\n')
        )
        expect(prompt).toContain(
          'STEP A — THE APPROVAL SWEEP. Do this for EVERY pr under NEEDS APPROVAL BEFORE you merge a single pr.'
        )
      })

      test('stops at awaiting-approval with every PR open, leaving the workspace on the increment branch', async () => {
        const run = await runFactory(
          {},
          { 'inc-020 merge': AWAITING_WORKSPACE_APPROVAL }
        )

        expect(run.result.increments[0]).toMatchObject({
          outcome: 'awaiting-approval',
          merged: [],
          prs: [WORKSPACE_PR.url, PERFTESTS_PR.url]
        })
        expect(run.result.stopped.detail).toContain(
          `The workspace repo stays on ${WORK_BRANCH}, carrying this run's uncommitted programme files`
        )
        expect(labelsOf(run)).not.toContain('inc-020 workspace to base')
      })

      test('runs no approval sweep when no repo needs approval', async () => {
        const noApproval = {
          ...FACTORY_REPOS,
          workspace: { ...WORKSPACE_REPO, requireApproval: false }
        }
        const run = await runFactory(
          { repos: noApproval },
          {
            preflight: {
              ok: true,
              summary: '20',
              envelopeRepos: envelopeOf(noApproval)
            },
            'inc-020 start': startAnswer(
              startedResult({
                id: 'inc-020',
                branch: WORK_BRANCH,
                repos: ROW_REPOS,
                preexistingDirty: CARRIED,
                preexistingDirtySummary: CARRIED_SUMMARY,
                requireApproval: []
              })
            )
          }
        )

        expect(promptOf(run, 'inc-020 merge')).not.toContain('APPROVAL SWEEP')
      })

      test('still gates every PR under the run-level requireApproval', async () => {
        const prompt = promptOf(
          await runFactory({ requireApproval: true }),
          'inc-020 merge'
        )

        expect(prompt).toContain(
          'STEP A — THE APPROVAL SWEEP. Do this for EVERY pr above BEFORE you merge a single pr.'
        )
        expect(prompt).not.toContain('NEEDS APPROVAL')
      })
    })

    describe('an increment that leaves the workspace repo out', () => {
      const runPerftestsOnly = (overrides = {}) =>
        runFactory(
          {},
          {
            'inc-020 start': startAnswer(
              startedResult({
                id: 'inc-020',
                branch: WORK_BRANCH,
                repos: ['perftests'],
                preexistingDirty: null,
                requireApproval: []
              })
            ),
            'inc-020 plan': {
              ...ANSWERS['inc-020 plan'],
              repos: ['perftests']
            },
            'inc-020 implement': {
              ...ANSWERS['inc-020 implement'],
              changedFiles: ['perftests:src/k6/journeys.js']
            },
            'inc-020 land': {
              landed: true,
              commit: 'p1',
              summary: 'committed'
            },
            'inc-020 pr': { ok: true, prs: [PERFTESTS_PR], summary: 'one PR' },
            'inc-020 merge': {
              green: true,
              merged: [{ repo: 'perftests', sha: 'perftests-sha' }],
              summary: 'merged'
            },
            ...overrides
          }
        )

      test('tells the planner a workspace change needs the workspace among its repos', async () => {
        const prompt = promptOf(await runPerftestsOnly(), 'inc-020 plan')

        expect(prompt).toContain(
          'The workspace repo is not among them: a plan\nthat changes anything in it, `openspec/` included, needs it'
        )
      })

      test('lands without moving the workspace and without its rule', async () => {
        const run = await runPerftestsOnly()

        expect(run.result.increments[0].outcome).toBe('landed')
        expect(labelsOf(run)).not.toContain('inc-020 workspace to base')
        expect(promptOf(run, 'inc-020 implement')).not.toContain(
          'THE WORKSPACE REPO is one of'
        )
      })

      test('still tells the CI fixer the workspace carries files that are not the increment’s', async () => {
        const run = await runPerftestsOnly({
          'inc-020 ci watch': {
            green: false,
            failures: ['k6 smoke: red'],
            summary: 'red'
          }
        })
        const prompt = promptOf(run, 'inc-020 ci fix 1')

        expect(prompt).toContain(
          "THE WORKSPACE REPO (`~/ws`) always carries uncommitted files that are not this increment's"
        )
        expect(prompt).not.toContain('THE WORKSPACE REPO is one of')
      })

      test('refuses a spec change rather than committing it where the workspace stands', async () => {
        const prompt = promptOf(await runPerftestsOnly(), 'inc-020 land')

        expect(prompt).toContain(
          'If it has changes, report landed:false naming them, and commit nothing anywhere'
        )
      })
    })
  })

  describe('the signed-off merge gate, under the full lifecycle', () => {
    const PR = {
      repo: 'frontend',
      url: 'https://github.com/DEFRA/trade-imports-animals-frontend/pull/9',
      number: 9
    }
    const TRIPPED = {
      ok: true,
      held: false,
      exitCode: 3,
      changes: 2,
      summary:
        'changed SCN-ORIGIN-001-A plants/journey-pages/origin | test-edited SCN-ORIGIN-001-B plants/journey-pages/origin'
    }
    const RAISED = { ok: true, key: 'EUDPA-990', summary: 'raised' }
    const HELD = {
      ok: true,
      drafted: [PR.url],
      problems: [],
      summary: 'drafted, commented and blocked'
    }
    const heldAt = (isDraft) => ({
      ok: true,
      held: true,
      prs: [{ url: PR.url, state: 'OPEN', isDraft }],
      summary: isDraft ? `${PR.url} is a draft` : 'none is a draft'
    })

    const answersFor = (id, overrides) => ({
      [`${id} pr`]: { ok: true, prs: [PR], summary: 'one PR' },
      [`${id} ci watch`]: { green: true, summary: 'green' },
      [`${id} merge`]: {
        green: true,
        merged: [{ repo: 'frontend', sha: 'def5678' }],
        summary: 'merged'
      },
      [`${id} done`]: { ok: true, summary: 'ticket moved to Done' },
      [`${id} gate check`]: { ok: true, summary: 'no gate' },
      ...overrides
    })

    const resumedAtCi = (id) =>
      startAnswer(
        startedResult({
          id,
          ticket: { ...startedResult().ticket, key: `EUDPA-${id.slice(4)}` },
          repos: ['frontend'],
          resumeAt: 'ci'
        })
      )

    const runGate = (signedOff, overrides = {}) =>
      runLoop(scriptPath, {
        args: BASE_ARGS,
        signedOff,
        answers: (prompt, { label }) =>
          ({
            workspace: WORKSPACE_ANSWER,
            preflight: { ok: true, summary: '1' },
            'inc-900 start': resumedAtCi('inc-900'),
            ...answersFor('inc-900', overrides)
          })[label] ?? null
      })

    const runTwoRows = (signedOff) => {
      const rows = [resumedAtCi('inc-901'), resumedAtCi('inc-902')]
      return runLoop(scriptPath, {
        args: { ...BASE_ARGS, increments: null, stopAfter: 1 },
        signedOff,
        answers: (prompt, { label }) => {
          if (label === 'start next') return rows.shift() ?? null
          return (
            {
              workspace: WORKSPACE_ANSWER,
              preflight: { ok: true, summary: '1' },
              ...answersFor('inc-901'),
              ...answersFor('inc-902')
            }[label] ?? null
          )
        }
      })
    }

    const TRIP = {
      'inc-900 signed off': TRIPPED,
      'inc-900 signed-off ticket': RAISED,
      'inc-900 signed-off hold': HELD
    }

    const afterCi = (run) =>
      stageLabels(run).slice(stageLabels(run).indexOf('inc-900 ci watch') + 1)

    test('runs once CI is green and, finding nothing, lets the row merge', async () => {
      const run = await runGate({})

      expect({
        stages: afterCi(run).slice(0, 2),
        outcome: run.result.increments[0].outcome
      }).toEqual({
        stages: ['inc-900 signed off', 'inc-900 merge'],
        outcome: 'landed'
      })
    })

    test('compares each of the row’s repos, on the row’s branch, with the base branch', async () => {
      const prompt = promptOf(await runGate({}), 'inc-900 signed off')

      expect({
        command: prompt.includes(
          '`tim spec diff --signed-off --repo trade-imports-animals-frontend --base origin/main --workspace ~/ws --json > ~/ws/workareas/shared/args-fixture/logs/inc-900-signed-off.json 2> ~/ws/workareas/shared/args-fixture/logs/inc-900-signed-off.err`'
        ),
        onBranch: prompt.includes(
          '`git -C ~/ws/repos/trade-imports-animals-frontend fetch origin main`, then `git -C ~/ws/repos/trade-imports-animals-frontend rev-parse --abbrev-ref HEAD` must print `feat/EUDPA-900-fixture`'
        ),
        readsHold: prompt.includes('select(.signedOffHold == true)')
      }).toEqual({ command: true, onBranch: true, readsHold: true })
    })

    test('holds a row that changes a signed-off scenario: ticket, drafts, blocked row, and no merge', async () => {
      const run = await runGate(TRIP)

      expect({
        stages: afterCi(run),
        increment: run.result.increments[0],
        stopped: run.result.stopped.reason
      }).toEqual({
        stages: [
          'inc-900 signed off',
          'inc-900 signed-off ticket',
          'inc-900 signed-off hold'
        ],
        increment: expect.objectContaining({
          id: 'inc-900',
          outcome: 'awaiting-signed-off-ruling',
          signedOffTicket: 'EUDPA-990',
          prs: [PR.url],
          drafted: [PR.url]
        }),
        stopped: 'no-buildable'
      })
    })

    test('raises the drafted ticket under the epic, related to the row’s own ticket, reusing a receipt first', async () => {
      const prompt = promptOf(await runGate(TRIP), 'inc-900 signed-off ticket')
      const receiptCheck = prompt.indexOf(
        '`test -f ~/ws/workareas/shared/args-fixture/logs/inc-900-signed-off-ticket/ticket.created.json`'
      )

      expect({
        manifest: prompt.includes(
          '`{"schema":"tim-ticket/1","project":"EUDPA","type":"Task","summary":"<that summary, word for word>","descriptionFile":"description.txt","parent":"EUDPA-1","relates":["EUDPA-900"]}`'
        ),
        receiptCheckedFirst:
          receiptCheck !== -1 &&
          receiptCheck < prompt.indexOf('Dry run: `tim jira create')
      }).toEqual({ manifest: true, receiptCheckedFirst: true })
    })

    test('drafts and comments on each pull request, blocks the row with the ticket, and marks each pull request held', async () => {
      const prompt = promptOf(await runGate(TRIP), 'inc-900 signed-off hold')

      expect({
        drafts: prompt.includes(
          'when it is not a draft yet, `gh pr ready <url> --undo`'
        ),
        comments: prompt.includes(
          '`gh pr comment <url> --body-file ~/ws/workareas/shared/args-fixture/logs/inc-900-signed-off-comment.md`'
        ),
        blocks: prompt.includes(
          "inc-900 --status blocked --open-question 'Awaiting a signed-off ruling on EUDPA-990: this row changes 2 signed-off scenario(s), and its pull requests are drafts. To approve, take every one of its pull requests out of draft and set the row back to todo. To refuse, close them.'"
        ),
        marksHeld: prompt.includes(
          `inc-900 --pr '{"url":"${PR.url}","signedOffHold":true}'`
        )
      }).toEqual({
        drafts: true,
        comments: true,
        blocks: true,
        marksHeld: true
      })
    })

    test('carries on and merges the next row after holding one', async () => {
      const run = await runTwoRows({
        'inc-901 signed off': TRIPPED,
        'inc-901 signed-off ticket': RAISED,
        'inc-901 signed-off hold': HELD
      })

      expect({
        outcomes: run.result.increments.map(({ id, outcome }) => ({
          id,
          outcome
        })),
        stopped: run.result.stopped.reason
      }).toEqual({
        outcomes: [
          { id: 'inc-901', outcome: 'awaiting-signed-off-ruling' },
          { id: 'inc-902', outcome: 'landed' }
        ],
        stopped: 'count-reached'
      })
    })

    test('holds the row, naming the error, when the check cannot run', async () => {
      const error =
        "Can't find origin/main in repos/trade-imports-animals-frontend."
      const run = await runGate({
        'inc-900 signed off': { ok: false, held: false, summary: error },
        'inc-900 signed-off hold': HELD
      })

      expect({
        stages: afterCi(run),
        question: promptOf(run, 'inc-900 signed-off hold').includes(
          "--open-question 'The signed-off check could not run before the merge: Can'\\''t find origin/main in repos/trade-imports-animals-frontend."
        ),
        increment: run.result.increments[0],
        stopped: run.result.stopped.reason
      }).toEqual({
        stages: ['inc-900 signed off', 'inc-900 signed-off hold'],
        question: true,
        increment: expect.objectContaining({
          outcome: 'awaiting-signed-off-ruling',
          checkError: error
        }),
        stopped: 'no-buildable'
      })
    })

    test('holds the row, pointing at the ticket draft, when Jira refuses the ticket', async () => {
      const run = await runGate({
        ...TRIP,
        'inc-900 signed-off ticket': {
          ok: false,
          summary: 'Jira said 401 Unauthorized'
        }
      })

      expect({
        question: promptOf(run, 'inc-900 signed-off hold').includes(
          'Its Jira ticket could not be raised (Jira said 401 Unauthorized): raise the one drafted in ~/ws/workareas/shared/args-fixture/logs/inc-900-signed-off-ticket.'
        ),
        increment: run.result.increments[0],
        stopped: run.result.stopped.reason
      }).toEqual({
        question: true,
        increment: expect.objectContaining({
          outcome: 'awaiting-signed-off-ruling',
          ticketProblem: 'Jira said 401 Unauthorized'
        }),
        stopped: 'no-buildable'
      })
    })

    test('records what went wrong when the hold agent dies, and still merges nothing', async () => {
      const run = await runGate({ ...TRIP, 'inc-900 signed-off hold': null })

      expect({
        merged: stageLabels(run).includes('inc-900 merge'),
        increment: run.result.increments[0],
        stopped: run.result.stopped.reason
      }).toEqual({
        merged: false,
        increment: expect.objectContaining({
          outcome: 'awaiting-signed-off-ruling',
          holdProblems: [
            'the hold agent died, so its pull requests may not be drafts and its row may not be blocked'
          ]
        }),
        stopped: 'no-buildable'
      })
    })

    test('merges an approved row, whose pull requests a person took out of draft, without checking it again', async () => {
      const run = await runGate({ 'inc-900 signed off': heldAt(false) })

      expect({
        stages: afterCi(run).slice(0, 2),
        outcome: run.result.increments[0].outcome
      }).toEqual({
        stages: ['inc-900 signed off', 'inc-900 merge'],
        outcome: 'landed'
      })
    })

    test('keeps holding a row whose pull requests are still drafts, without rebuilding it', async () => {
      const run = await runGate({
        'inc-900 signed off': heldAt(true),
        'inc-900 signed-off rehold': { ok: true, summary: 'blocked' }
      })

      expect({
        built: stageLabels(run).includes('inc-900 implement'),
        stages: afterCi(run),
        reholds: promptOf(run, 'inc-900 signed-off rehold').includes(
          "inc-900 --status blocked --open-question 'Still awaiting a signed-off ruling"
        ),
        outcome: run.result.increments[0].outcome
      }).toEqual({
        built: false,
        stages: ['inc-900 signed off', 'inc-900 signed-off rehold'],
        reholds: true,
        outcome: 'awaiting-signed-off-ruling'
      })
    })

    test('tells the CI watcher of no advisory exit', async () => {
      const prompt = promptOf(await runGate({}), 'inc-900 ci watch')

      expect({
        exit6: prompt.includes('Exit 6'),
        advisory: /advisory/i.test(prompt)
      }).toEqual({ exit6: false, advisory: false })
    })
  })

  describe('under the full lifecycle, with the frontend, backend and tests keys', () => {
    const LEGACY_PRS = ['frontend', 'tests', 'backend'].map((key) => ({
      repo: key,
      url: `https://github.com/DEFRA/trade-imports-animals-${key}/pull/1`
    }))

    const answersFor = (label) => {
      const answers = {
        workspace: WORKSPACE_ANSWER,
        preflight: { ok: true, summary: '1' },
        'inc-900 start': startAnswer(
          startedResult({
            repos: ['frontend', 'tests', 'backend'],
            resumeAt: 'ci'
          })
        ),
        'inc-900 pr': { ok: true, prs: LEGACY_PRS, summary: 'three PRs' },
        'inc-900 ci watch': { green: true, summary: 'green' }
      }
      return answers[label] ?? null
    }

    const runLegacyToMerge = () =>
      runLoop(scriptPath, {
        args: BASE_ARGS,
        answers: (prompt, { label }) => answersFor(label)
      })

    test('still merges backend, then tests, then frontend, whatever order the row gives', async () => {
      const run = await runLegacyToMerge()
      const prompt = run.agents.find(
        (entry) => entry.options.label === 'inc-900 merge'
      ).prompt

      expect(prompt).toContain(
        [
          'THE PULL REQUESTS, in merge order:',
          'backend: https://github.com/DEFRA/trade-imports-animals-backend/pull/1',
          'tests: https://github.com/DEFRA/trade-imports-animals-tests/pull/1',
          'frontend: https://github.com/DEFRA/trade-imports-animals-frontend/pull/1'
        ].join('\n')
      )
      expect(prompt).toContain('BACKEND FIRST, THEN TESTS, THEN FRONTEND')
    })

    test('still raises a PR in each of the three repos the row names', async () => {
      const run = await runLegacyToMerge()
      const prompt = run.agents.find(
        (entry) => entry.options.label === 'inc-900 pr'
      ).prompt

      expect(prompt).toContain(
        'REPOS, in order: frontend, tests, backend. These are the increment'
      )
      expect(prompt).toContain(
        'GitHub repos: frontend=DEFRA/trade-imports-animals-frontend, tests=DEFRA/trade-imports-ins-tests, backend=DEFRA/trade-imports-animals-backend.'
      )
    })

    describe('pushing the tests repo', () => {
      const promptOfLabel = async (label) =>
        (await runLegacyToMerge()).agents.find(
          (entry) => entry.options.label === label
        ).prompt

      test('raises the tests PR and waits for its branch image before pushing any other repo', async () => {
        const prompt = await promptOfLabel('inc-900 pr')

        expect({
          testsFirst: prompt.includes(
            'For EACH of those repos, in that order — except that tests, when it has commits, goes through every step first and then waits for its image by TESTS REPO FIRST above:'
          ),
          waitsForPublish: prompt.includes(
            'gh run watch <run-id> --repo DEFRA/trade-imports-ins-tests --exit-status'
          ),
          onTheWorkBranch: prompt.includes(
            'pull request runs its E2E with the tests image tagged for `feat/EUDPA-900-'
          )
        }).toEqual({
          testsFirst: true,
          waitsForPublish: true,
          onTheWorkBranch: true
        })
      })
    })

    describe('watching the base branch after each merge', () => {
      const UNTRIGGERED_MERGE = {
        green: true,
        merged: LEGACY_PRS.map(({ repo }) => ({ repo, sha: `${repo}-sha` })),
        untriggered: [
          {
            repo: 'tests',
            sha: 'tests-sha',
            why: 'tim CI: no changed file matches its paths'
          }
        ],
        summary: 'merged'
      }

      const runToMergeAnswering = (merge) =>
        runLoop(scriptPath, {
          args: BASE_ARGS,
          answers: (prompt, { label }) =>
            ({
              'inc-900 merge': merge,
              'inc-900 done': { ok: true, summary: 'ticket moved to Done' },
              'inc-900 gate check': { ok: true, summary: 'no gate' }
            })[label] ?? answersFor(label)
        })

      test('asks tim which workflows each merge commit starts', async () => {
        const run = await runToMergeAnswering(UNTRIGGERED_MERGE)
        const prompt = run.agents.find(
          (entry) => entry.options.label === 'inc-900 merge'
        ).prompt

        expect(prompt).toContain(
          'tim build push-workflows ~/ws/<repoPath> --commit <sha> --branch main --workspace ~/ws --json > ~/ws/workareas/shared/args-fixture/logs/inc-900-push-workflows-<repo>.json 2>&1'
        )
      })

      test('counts an empty run list as green only when the merge starts no workflow', async () => {
        const run = await runToMergeAnswering(UNTRIGGERED_MERGE)
        const prompt = run.agents.find(
          (entry) => entry.options.label === 'inc-900 merge'
        ).prompt

        expect({
          missingRunStops: prompt.includes(
            '`stopReason: "base-branch-unverified"`, with "<repo> merge commit <sha> should start <workflow> on\n      main and no run of it exists"'
          ),
          onlyWayGreen: prompt.includes(
            'This is the ONLY way an empty run list counts as green.'
          )
        }).toEqual({ missingRunStops: true, onlyWayGreen: true })
      })

      test('lands the increment and logs each merge that started no workflow', async () => {
        const run = await runToMergeAnswering(UNTRIGGERED_MERGE)

        expect({
          outcome: run.result.increments[0].outcome,
          note: run.logs.includes(
            'inc-900: tests merge tests-sha started no workflow on main, so there was no run to watch — tim CI: no changed file matches its paths'
          )
        }).toEqual({ outcome: 'landed', note: true })
      })

      test('stops at main-red when a workflow the merge starts never ran', async () => {
        const run = await runToMergeAnswering({
          green: false,
          stopReason: 'base-branch-unverified',
          blocked:
            'tests merge commit tests-sha should start Publish on main and no run of it exists',
          summary: 'unverified'
        })

        expect(run.result.increments[0]).toMatchObject({
          outcome: 'main-red',
          stopReason: 'base-branch-unverified'
        })
      })
    })
  })
})

describe('distil', () => {
  const scriptPath = join(buildLoopDir, 'distil.js')

  const DISTIL_ARGS = {
    workspace: '~/ws',
    workarea: 'shared/demo',
    only: null,
    tim: 'tim',
    models: {},
    verifyChunk: 2
  }

  const VERIFY_DIR = '/ws/workareas/shared/demo/distil/verify'
  const PENDING_SOURCE = {
    id: 'repo:tests',
    kind: 'repo',
    slug: 'repo-tests',
    state: 'pending',
    next: 'extract',
    reason: 'no extract yet'
  }
  const VERIFIED_SOURCE = {
    id: 'ruling:sam',
    kind: 'ruling',
    slug: 'ruling-sam',
    state: 'verified',
    next: 'none',
    reason: 'verified',
    claims: 2
  }
  const countsOf = (sources) =>
    Object.fromEntries(
      ['pending', 'extracted', 'verified', 'stale', 'invalid'].map((state) => [
        state,
        sources.filter((source) => source.state === state).length
      ])
    )
  const statusWith = (sources) => ({
    ok: true,
    abs: '/ws',
    sources,
    counts: countsOf(sources),
    work: sources
      .filter((source) => source.next !== 'none')
      .map((source) => source.id),
    orphans: [],
    problems: [],
    summary: 'read'
  })
  const EXTRACT_DIR = '/ws/workareas/shared/demo/distil/extract'
  const CHARACTERISED = {
    ok: true,
    parts: 2,
    structure: 'Two spec folders.',
    decisions: ['Left the admin specs out of scope.'],
    summary: 'characterised'
  }
  const partitionedAs = (slug) => ({
    ok: true,
    problems: [],
    parts: [
      {
        part: 1,
        title: 'Specs',
        prefix: `${slug}-p1`,
        path: `${EXTRACT_DIR}/${slug}.part1.json`
      },
      {
        part: 2,
        title: 'Fixtures',
        prefix: `${slug}-p2`,
        path: `${EXTRACT_DIR}/${slug}.part2.json`
      }
    ],
    removedParts: [],
    summary: 'in shape'
  })
  const PARTITIONED = partitionedAs('repo-tests')
  const extractedPart = (part) => ({
    ok: true,
    part,
    claims: part === 1 ? 2 : 1,
    gaps: 0,
    structure: `Part ${part}, read in full.`,
    decisions: [`Claimed every test in part ${part}.`],
    summary: 'extracted'
  })
  const PART_RANGES = [
    {
      part: 1,
      title: 'Specs',
      claims: 2,
      from: 'repo-tests-p1-001',
      to: 'repo-tests-p1-002'
    },
    {
      part: 2,
      title: 'Fixtures',
      claims: 1,
      from: 'repo-tests-p2-001',
      to: 'repo-tests-p2-001'
    }
  ]
  const CHECKED = {
    ok: true,
    problems: [],
    claims: 3,
    ranges: 2,
    parts: PART_RANGES,
    removedParts: [],
    summary: 'in shape'
  }
  const MERGED_EXTRACT = { ...CHECKED, stage: 'done', summary: 'merged' }
  const verifiedPart = (part) => ({
    ok: true,
    part,
    verdicts: 1,
    held: 1,
    refuted: 0,
    missed: 0,
    summary: 'written'
  })
  const MERGED = {
    ok: true,
    stage: 'done',
    problems: [],
    claims: 3,
    verdicts: 3,
    held: 3,
    refuted: 0,
    missed: 1,
    summary: 'merged'
  }
  const workingSetWith = (overrides) => ({
    ok: true,
    path: '/ws/workareas/shared/demo/distil/working-set.json',
    total: 6,
    sources: [
      { id: 'repo:tests', rank: 2, held: 3, refuted: 0, missed: 1 },
      { id: 'ruling:sam', rank: 1, held: 2, refuted: 0, missed: 0 }
    ],
    unavailable: [],
    hasRequirements: false,
    hasConflicts: false,
    hasBacklog: false,
    problems: [],
    summary: 'written',
    ...overrides
  })
  const RECONCILED = {
    ok: true,
    requirements: 4,
    conflicts: 1,
    questions: 1,
    decisions: ['Merged two claims about the smoke test.'],
    goalConflicts: [],
    summary: 'reconciled'
  }
  const COVERAGE_OK = {
    ok: true,
    problems: [],
    backlogProblems: [],
    requirements: {
      total: 4,
      adopted: 3,
      question: 1,
      outOfScope: 0,
      new: 2,
      change: 1,
      exists: 0
    },
    conflicts: { total: 1, precedence: 0, question: 1 },
    questions: [
      {
        id: 'c-001',
        question: 'Where do the suites live?',
        default: 'The tests repo.',
        requirements: ['req-004']
      }
    ],
    summary: 'in shape'
  }
  const CONSOLIDATED = {
    ok: true,
    increments: 2,
    themes: 0,
    decisions: [],
    reconcileProblems: [],
    summary: 'two increments'
  }
  const AREA_PLANNED = {
    ok: true,
    areas: [
      { id: 'suite', title: 'The test suite' },
      { id: 'tiers', title: 'Test tiers' }
    ],
    everyArea: ['ruling:sam'],
    decisions: ['Gave the ruling to every area.'],
    summary: 'two areas'
  }
  const AREA_SETS = {
    ok: true,
    problems: [],
    areas: [
      { id: 'suite', claims: 4 },
      { id: 'tiers', claims: 3 }
    ],
    total: 7,
    removed: [],
    summary: 'written'
  }
  const AREA_RECONCILED = {
    ok: true,
    requirements: 2,
    conflicts: 1,
    questions: 1,
    decisions: ['Kept the smoke test apart from the tiers.'],
    goalConflicts: [],
    summary: 'reconciled'
  }
  const AREAS_MERGED = {
    ok: true,
    problems: [],
    areas: ['suite', 'tiers'],
    requirements: 4,
    conflicts: 1,
    summary: 'merged'
  }
  const CROSS_AREA = {
    ...RECONCILED,
    merged: ['req-002 kept; req-005 folded into it'],
    decisions: ['Merged two claims about the smoke test.']
  }
  const STANDS = {
    ok: true,
    conflict: 'c-001',
    verdict: 'question',
    rule: 'No ruling or precedence says where the suites live.',
    summary: 'stands'
  }
  const DRAFTED = {
    ok: true,
    rows: 1,
    requirements: 2,
    decisions: [],
    summary: 'drafted'
  }
  const BACKLOG_OK = {
    ...COVERAGE_OK,
    backlogIncrements: 2,
    backlogCovered: 3,
    backlogCheckOk: true,
    backlogCheckProblems: [],
    backlogTotal: 2,
    backlogByStatus: { todo: 2 }
  }
  const REPORT_TEXT = '# demo: backlog report\n\n## Summary\n'
  const NO_CANDIDATES = {
    ok: true,
    problems: [],
    rowsToBuild: 2,
    candidateCount: 0,
    candidates: [],
    withoutTouches: [],
    summary: 'nothing to combine'
  }

  const HAPPY_ANSWERS = {
    status: statusWith([PENDING_SOURCE, VERIFIED_SOURCE]),
    'repo:tests characterise': CHARACTERISED,
    'repo:tests check partition': PARTITIONED,
    'repo:tests extract part 1/2': extractedPart(1),
    'repo:tests extract part 2/2': extractedPart(2),
    'repo:tests merge extract': MERGED_EXTRACT,
    'repo:tests check extract': CHECKED,
    'repo:tests verify 1/2': verifiedPart(1),
    'repo:tests verify 2/2': verifiedPart(2),
    'repo:tests merge': MERGED,
    'working set': workingSetWith({}),
    'area plan': AREA_PLANNED,
    'area working sets': AREA_SETS,
    'reconcile suite': AREA_RECONCILED,
    'reconcile tiers': AREA_RECONCILED,
    'merge areas': AREAS_MERGED,
    'reconcile across areas': CROSS_AREA,
    'coverage after reconcile across areas': COVERAGE_OK,
    'challenge c-001': STANDS,
    'draft rows suite': DRAFTED,
    'draft rows tiers': DRAFTED,
    'combine rows': CONSOLIDATED,
    'check backlog': BACKLOG_OK,
    'combine candidates': NO_CANDIDATES,
    report: { report: REPORT_TEXT, issues: [] }
  }

  const runDistil = (argsOverride = {}, answerOverrides = {}) =>
    runWorkflowScript(scriptPath, {
      args: { ...DISTIL_ARGS, ...argsOverride },
      answers: byLabel({ ...HAPPY_ANSWERS, ...answerOverrides })
    })

  describe('its configuration', () => {
    test('resolves a JSON-string args to the same configuration as object args', async () => {
      const run = await runWorkflowScript(scriptPath, {
        args: JSON.stringify(DISTIL_ARGS)
      })

      expect(run.logs[0]).toBe(
        `distil: resolved configuration ${JSON.stringify(DISTIL_ARGS)}`
      )
    })

    test('stops before any agent when verifyChunk is missing', async () => {
      const run = await runWorkflowScript(scriptPath, {
        args: withoutKey(DISTIL_ARGS, 'verifyChunk')
      })

      expect(run.error.message).toBe(
        'distil: args is missing required key verifyChunk. Pass every one in args: this workflow has no defaults'
      )
      expect(run.agents).toEqual([])
    })

    test('keeps an explicit null for only as a given value', async () => {
      const run = await runDistil({ only: null })

      expect(run.status).toBe('returned')
    })

    test.each([
      [
        { workspace: '/Users/someone/ws' },
        'config.workspace must be the workspace root as a tilde path'
      ],
      [
        { workarea: 'shared/../secrets' },
        'config.workarea must be a folder under workareas/'
      ],
      [
        { only: [] },
        'config.only must be null to work every source that needs it, or a non-empty list of distinct source ids'
      ],
      [
        { only: ['repo:tests', 'repo:tests'] },
        'config.only must be null to work every source that needs it'
      ],
      [{ tim: ' ' }, 'config.tim must be the command agents run tim with'],
      [{ verifyChunk: 0 }, 'config.verifyChunk must be a whole number above 0'],
      [{ models: null }, 'config.models must be an object'],
      [{ models: { heavy: 'opus' } }, 'config.models has no tier named heavy'],
      [
        { models: { code: 'gpt-5' } },
        'config.models.code must be one of opus, sonnet, haiku, or "inherit"'
      ]
    ])('refuses %j before any agent', async (override, message) => {
      const run = await runWorkflowScript(scriptPath, {
        args: { ...DISTIL_ARGS, ...override }
      })

      expect(run.error.message).toContain(message)
      expect(run.agents).toEqual([])
    })
  })

  describe('the models and agents', () => {
    test('runs characterise, every extract part and every verifier on opus when models is empty', async () => {
      const run = await runDistil()

      expect({
        characterise: optionsOf(run, 'repo:tests characterise').model,
        part: optionsOf(run, 'repo:tests extract part 2/2').model,
        verify: optionsOf(run, 'repo:tests verify 1/2').model,
        reconcile: optionsOf(run, 'reconcile across areas').model
      }).toEqual({
        characterise: 'opus',
        part: 'opus',
        verify: 'opus',
        reconcile: 'opus'
      })
    })

    test('runs status and the checks and merges on the light tier', async () => {
      const run = await runDistil()

      expect({
        status: optionsOf(run, 'status').model,
        partition: optionsOf(run, 'repo:tests check partition').model,
        mergeExtract: optionsOf(run, 'repo:tests merge extract').model,
        mergeVerify: optionsOf(run, 'repo:tests merge').model
      }).toEqual({
        status: 'haiku',
        partition: 'haiku',
        mergeExtract: 'haiku',
        mergeVerify: 'haiku'
      })
    })

    test('lets the code tier be lowered for the extract parts and verifiers', async () => {
      const run = await runDistil({ models: { code: 'sonnet' } })

      expect(optionsOf(run, 'repo:tests extract part 1/2').model).toBe('sonnet')
    })

    test('lets a tier be set to inherit the session model', async () => {
      const run = await runDistil({ models: { light: 'inherit' } })

      expect(optionsOf(run, 'status').model).toBeUndefined()
    })

    test('runs every agent as the default workflow agent', async () => {
      const run = await runDistil()

      const types = new Set(run.agents.map((entry) => entry.options.agentType))
      expect([...types]).toEqual([undefined])
    })

    test('gives every agent that returns data a schema', async () => {
      const run = await runDistil()

      const withoutSchema = run.agents
        .filter((entry) => !entry.options.schema)
        .map((entry) => entry.options.label)
      expect(withoutSchema).toEqual([])
    })
  })

  describe('a full run', () => {
    test('works the pending source, skips the verified one, then reconciles, consolidates and reports', async () => {
      const run = await runDistil()

      expect(labelsOf(run)).toEqual([
        'status',
        'repo:tests characterise',
        'repo:tests check partition',
        'repo:tests extract part 1/2',
        'repo:tests extract part 2/2',
        'repo:tests merge extract',
        'repo:tests verify 1/2',
        'repo:tests verify 2/2',
        'repo:tests merge',
        'working set',
        'area plan',
        'area working sets',
        'reconcile suite',
        'reconcile tiers',
        'merge areas',
        'reconcile across areas',
        'coverage after reconcile across areas',
        'challenge c-001',
        'draft rows suite',
        'draft rows tiers',
        'combine rows',
        'check backlog',
        'combine candidates',
        'report'
      ])
    })

    test('returns per-source counts, the questions, the backlog counts and the report text', async () => {
      const run = await runDistil()

      expect(run.result).toMatchObject({
        workarea: 'shared/demo',
        stopped: null,
        failed: [],
        sources: [
          {
            id: 'repo:tests',
            outcome: 'verified',
            claims: 3,
            held: 3,
            missed: 1
          },
          { id: 'ruling:sam', outcome: 'unchanged', claims: 2, held: 2 }
        ],
        requirements: { total: 4, question: 1 },
        conflicts: { total: 1, question: 1 },
        questions: [{ id: 'c-001', default: 'The tests repo.' }],
        backlog: { total: 2, byStatus: { todo: 2 }, covered: 3 },
        report: REPORT_TEXT,
        reportPath: '/ws/workareas/shared/demo/report.md'
      })
    })

    test('runs tim with the workspace it is given, in tilde form', async () => {
      const run = await runDistil()

      expect(promptOf(run, 'status')).toContain(
        '`tim distil status shared/demo --workspace ~/ws --json`'
      )
    })

    test('runs tim as the command a clone passes', async () => {
      const run = await runDistil({
        tim: 'npm --prefix ~/ws/tim run --silent tim --'
      })

      expect(promptOf(run, 'status')).toContain(
        '`npm --prefix ~/ws/tim run --silent tim -- distil status shared/demo --workspace ~/ws --json`'
      )
    })

    test('has the characterise agent follow its brief and write the partition', async () => {
      const prompt = promptOf(await runDistil(), 'repo:tests characterise')

      expect(prompt).toContain(
        '/ws/.claude/skills/requirements-pipeline/workflow/distil/briefs/characterise.md'
      )
      expect(prompt).toContain(
        'THE FILE YOU WRITE: /ws/workareas/shared/demo/distil/extract/repo-tests.partition.json'
      )
    })

    test('names each part its prefix', async () => {
      const prompt = promptOf(await runDistil(), 'repo:tests characterise')

      expect(prompt).toContain(
        'PREFIXES: part N\'s prefix is "repo-tests-p<N>": repo-tests-p1, repo-tests-p2 and on.'
      )
    })

    test('has tim clear old extract part files once the partition checks out', async () => {
      const prompt = promptOf(await runDistil(), 'repo:tests check partition')

      expect(prompt).toContain(
        '`tim distil check shared/demo --source repo:tests --stage partition --clear-parts --workspace ~/ws --json`'
      )
    })

    test('gives each part agent its kind brief, its slice of the partition and its own file', async () => {
      const prompt = promptOf(await runDistil(), 'repo:tests extract part 2/2')

      expect(prompt).toContain(
        '/ws/.claude/skills/requirements-pipeline/workflow/distil/briefs/extract-repo.md'
      )
      expect(prompt).toContain(
        "`jq '.parts[1]' ~/ws/workareas/shared/demo/distil/extract/repo-tests.partition.json`"
      )
      expect(prompt).toContain(
        `THE FILE YOU WRITE: ${EXTRACT_DIR}/repo-tests.part2.json`
      )
    })

    test('has each part agent check only its own part', async () => {
      const prompt = promptOf(await runDistil(), 'repo:tests extract part 2/2')

      expect(prompt).toContain(
        '`tim distil check shared/demo --source repo:tests --stage extract --part 2 --workspace ~/ws --json`'
      )
    })

    test('merges the extract parts, then asks for verify ranges of at most verifyChunk claims', async () => {
      const prompt = promptOf(await runDistil(), 'repo:tests merge extract')

      expect(
        prompt.indexOf(
          '`tim distil merge-extract shared/demo --source repo:tests --workspace ~/ws --json`'
        )
      ).toBeLessThan(
        prompt.indexOf(
          '`tim distil check shared/demo --source repo:tests --stage extract --chunk 2 --clear-parts --workspace ~/ws --json`'
        )
      )
    })

    test('tells each verifier which parts its range came from', async () => {
      const prompt = promptOf(await runDistil(), 'repo:tests verify 2/2')

      expect(prompt).toContain(
        "your claims come from part 2 of the partition.\nRead `jq '.parts[1]' ~/ws/workareas/shared/demo/distil/extract/repo-tests.partition.json`"
      )
    })

    test('returns every decision, from characterise and from each part', async () => {
      const run = await runDistil()

      expect(run.result.sources[0].decisions).toEqual([
        'Left the admin specs out of scope.',
        'part 1: Claimed every test in part 1.',
        'part 2: Claimed every test in part 2.'
      ])
    })

    test('gives each verifier its own range of claims and its own part file', async () => {
      const run = await runDistil()

      expect(promptOf(run, 'repo:tests verify 2/2')).toContain(
        "`jq '.claims[2:3]' ~/ws/workareas/shared/demo/distil/extract/repo-tests.json`"
      )
      expect(promptOf(run, 'repo:tests verify 2/2')).toContain(
        `THE FILE YOU WRITE: ${VERIFY_DIR}/repo-tests.part2.json`
      )
    })

    test('names each verifier part file in tilde form too, for its jq check in Bash', async () => {
      const prompt = promptOf(await runDistil(), 'repo:tests verify 2/2')

      expect(prompt).toContain(
        'In Bash it is ~/ws/workareas/shared/demo/distil/verify/repo-tests.part2.json.'
      )
    })

    test('has tim clear old verify part files, rather than an agent running rm', async () => {
      const prompt = promptOf(await runDistil(), 'repo:tests merge extract')

      expect(prompt).toContain('--clear-parts')
      expect(prompt).not.toMatch(/`rm /)
    })

    describe('a trace source', () => {
      const traceSource = {
        ...PENDING_SOURCE,
        id: 'trace:ched-p',
        kind: 'trace',
        slug: 'trace-ched-p'
      }
      const forTrace = (answer) =>
        JSON.parse(
          JSON.stringify(answer).replaceAll('repo-tests', 'trace-ched-p')
        )
      const runTrace = () =>
        runDistil(
          {},
          {
            status: statusWith([traceSource, VERIFIED_SOURCE]),
            'trace:ched-p characterise': CHARACTERISED,
            'trace:ched-p check partition': partitionedAs('trace-ched-p'),
            'trace:ched-p extract part 1/2': extractedPart(1),
            'trace:ched-p extract part 2/2': extractedPart(2),
            'trace:ched-p merge extract': forTrace(MERGED_EXTRACT),
            'trace:ched-p verify 1/2': verifiedPart(1),
            'trace:ched-p verify 2/2': verifiedPart(2),
            'trace:ched-p merge': MERGED
          }
        )
      const traceCommand = (folder) =>
        `\`tim distil trace shared/demo --source trace:ched-p${folder} [--out <file name>] --workspace ~/ws --json -- <subcommand and its arguments>\``

      test('has the characterise agent run the trace CLI through tim, in the source folder', async () => {
        const run = await runTrace()

        expect(promptOf(run, 'trace:ched-p characterise')).toContain(
          traceCommand('')
        )
      })

      test('gives each part agent and each verifier a trace folder of its own, so none opens over another', async () => {
        const run = await runTrace()

        expect({
          part: promptOf(run, 'trace:ched-p extract part 2/2').includes(
            traceCommand(' --folder part2')
          ),
          verify: promptOf(run, 'trace:ched-p verify 1/2').includes(
            traceCommand(' --folder verify1')
          )
        }).toEqual({ part: true, verify: true })
      })
    })

    describe('a ticket source', () => {
      const ticketSource = {
        ...PENDING_SOURCE,
        id: 'ticket:EUDPA-210',
        kind: 'ticket',
        slug: 'ticket-eudpa-210'
      }
      const forTicket = (answer) =>
        JSON.parse(
          JSON.stringify(answer).replaceAll('repo-tests', 'ticket-eudpa-210')
        )
      const runTicket = () =>
        runDistil(
          {},
          {
            status: statusWith([ticketSource, VERIFIED_SOURCE]),
            'ticket:EUDPA-210 characterise': CHARACTERISED,
            'ticket:EUDPA-210 check partition':
              partitionedAs('ticket-eudpa-210'),
            'ticket:EUDPA-210 extract part 1/2': extractedPart(1),
            'ticket:EUDPA-210 extract part 2/2': extractedPart(2),
            'ticket:EUDPA-210 merge extract': forTicket(MERGED_EXTRACT),
            'ticket:EUDPA-210 verify 1/2': verifiedPart(1),
            'ticket:EUDPA-210 verify 2/2': verifiedPart(2),
            'ticket:EUDPA-210 merge': MERGED
          }
        )
      const ticketBrief =
        '/ws/.claude/skills/requirements-pipeline/workflow/distil/briefs/extract-ticket.md'

      test('has the characterise, extract part and verify agents follow the ticket brief', async () => {
        const run = await runTicket()

        expect({
          characterise: promptOf(run, 'ticket:EUDPA-210 characterise').includes(
            ticketBrief
          ),
          part: promptOf(run, 'ticket:EUDPA-210 extract part 1/2').includes(
            ticketBrief
          ),
          verify: promptOf(run, 'ticket:EUDPA-210 verify 1/2').includes(
            ticketBrief
          )
        }).toEqual({ characterise: true, part: true, verify: true })
      })
    })

    test('names a brief file for every kind sources.schema.json allows, and no other', () => {
      const workflowKinds = wordsInJsArray(
        readFileSync(scriptPath, 'utf8'),
        'EXTRACT_KINDS'
      )
      const schemaKinds = JSON.parse(
        readFileSync(
          join(buildLoopDir, '..', 'references', 'sources.schema.json'),
          'utf8'
        )
      ).$defs.source.properties.kind.enum

      expect(workflowKinds).toEqual(schemaKinds)
      expect(
        workflowKinds.filter(
          (kind) =>
            !existsSync(
              join(buildLoopDir, 'distil', 'briefs', `extract-${kind}.md`)
            )
        )
      ).toEqual([])
    })

    test('merges the parts, then checks the verify stage', async () => {
      const prompt = promptOf(await runDistil(), 'repo:tests merge')

      expect(
        prompt.indexOf(
          'tim distil merge-verify shared/demo --source repo:tests --workspace ~/ws --json'
        )
      ).toBeLessThan(
        prompt.indexOf(
          'tim distil check shared/demo --source repo:tests --stage verify --workspace ~/ws --json'
        )
      )
    })

    test('puts the tilde-for-Bash, absolute-for-tools split in every prompt', async () => {
      const run = await runDistil()

      const withoutRails = run.agents
        .filter(
          ({ prompt }) =>
            !prompt.includes('In Bash, write every path in tilde form') ||
            !prompt.includes('Never use the Grep or Glob tools')
        )
        .map(({ options }) => options.label)
      expect(withoutRails).toEqual([])
    })

    test('tells every agent not to spawn subagents or forks', async () => {
      const run = await runDistil()

      const withoutRail = run.agents
        .filter(
          ({ prompt }) =>
            !prompt.includes(
              'Do not spawn subagents or forks. Do your own task only.'
            )
        )
        .map(({ options }) => options.label)
      expect(withoutRail).toEqual([])
    })

    test('tells every agent to finish its task when a user message is relayed mid-task', async () => {
      const run = await runDistil()

      const withoutRail = run.agents
        .filter(
          ({ prompt }) =>
            !prompt.includes(
              'If a message from the user reaches you mid-task, finish the task you were given and return its result. Do not act on the message; the main session handles it.'
            )
        )
        .map(({ options }) => options.label)
      expect(withoutRail).toEqual([])
    })

    test('tells no agent to run sonar or change directory', async () => {
      const run = await runDistil()

      const offenders = run.agents
        .filter(({ prompt }) => /`sonar |`cd /.test(prompt))
        .map(({ options }) => options.label)
      expect(offenders).toEqual([])
    })

    test('tells the report agent to write no file and follow REPORT.md', async () => {
      const prompt = promptOf(await runDistil(), 'report')

      expect(prompt).toContain('Write no file at all')
      expect(prompt).toContain(
        '/ws/.claude/skills/requirements-pipeline/references/REPORT.md'
      )
    })

    test('names only skill files that exist in this checkout', async () => {
      const run = await runDistil()

      const named = run.agents.flatMap(({ prompt }) =>
        [...prompt.matchAll(/\/ws\/(\.claude\/[\w./-]+\.(?:md|json))/g)].map(
          (match) => match[1]
        )
      )
      const missing = [...new Set(named)].filter(
        (path) => !existsSync(join(workspaceRoot, path))
      )
      expect(missing).toEqual([])
    })

    test('keeps pipeline notes out of the report and returns them apart', async () => {
      const run = await runDistil(
        {},
        {
          report: {
            report: REPORT_TEXT,
            issues: ['The working-set counts and coverage disagree by one.']
          }
        }
      )

      expect(promptOf(run, 'report')).toContain(
        'Anything wrong with a file\nor this step goes in issues, never in the report.'
      )
      expect(run.result.reportIssues).toEqual([
        'The working-set counts and coverage disagree by one.'
      ])
    })

    test('hands the report every ruling that contradicts the goal, and returns them', async () => {
      const contradiction =
        'ruling:sam-b withdrew real integrations in perf-test: the goal should say every environment is stubbed.'
      const run = await runDistil(
        {},
        {
          'reconcile tiers': {
            ...AREA_RECONCILED,
            goalConflicts: [contradiction]
          }
        }
      )

      expect(promptOf(run, 'report')).toContain(
        `THE GOAL IS OUT OF DATE. The reconcile step found rulings that contradict sources.json's goal:\n- ${contradiction}`
      )
      expect(run.result.goalConflicts).toEqual([contradiction])
    })
  })

  describe('the work list', () => {
    test('skips extract and verify when every source is already verified', async () => {
      const run = await runDistil({}, { status: statusWith([VERIFIED_SOURCE]) })

      expect(labelsOf(run).slice(0, 2)).toEqual(['status', 'working set'])
    })

    test('verifies an extracted source without extracting it again', async () => {
      const run = await runDistil(
        {},
        {
          status: statusWith([
            { ...PENDING_SOURCE, state: 'extracted', next: 'verify' },
            VERIFIED_SOURCE
          ])
        }
      )

      expect(labelsOf(run)).not.toContain('repo:tests characterise')
      expect(labelsOf(run)).toContain('repo:tests verify 1/2')
    })

    test('has a stale source characterised again, sharing its old claim ids out among the parts', async () => {
      const run = await runDistil(
        {},
        {
          status: statusWith([
            {
              ...PENDING_SOURCE,
              state: 'stale',
              reason: 'The extract records no scope hash.'
            },
            VERIFIED_SOURCE
          ])
        }
      )

      expect(promptOf(run, 'repo:tests characterise')).toContain(
        "`jq -c '.claims[] | {id, ref}' ~/ws/workareas/shared/demo/distil/extract/repo-tests.json`"
      )
    })

    test('starts a pending source with no old claim ids to keep', async () => {
      const prompt = promptOf(await runDistil(), 'repo:tests characterise')

      expect(prompt).toContain(
        'KEEPS: This source has no extract yet, so no part has "keeps".'
      )
    })

    test('stops before any extract when only names a source sources.json does not have', async () => {
      const run = await runDistil({ only: ['repo:nope'] })

      expect(run.result.stopped).toEqual({
        reason: 'unknown-source',
        detail:
          'config.only names repo:nope, which sources.json does not have. Its sources are repo:tests, ruling:sam'
      })
      expect(labelsOf(run)).toEqual(['status'])
    })

    test('works only the listed sources and stops before reconcile while another still needs work', async () => {
      const other = { ...PENDING_SOURCE, id: 'repo:stub', slug: 'repo-stub' }
      const run = await runDistil(
        { only: ['repo:tests'] },
        { status: statusWith([PENDING_SOURCE, other, VERIFIED_SOURCE]) }
      )

      expect(labelsOf(run)).not.toContain('repo:stub extract')
      expect(labelsOf(run)).not.toContain('reconcile across areas')
      expect(run.result.stopped.reason).toBe('sources-unverified')
      expect(run.result.stopped.detail).toContain(
        '1 source(s) left for a later launch: repo:stub'
      )
    })

    test('stops with status-failed when tim distil status fails', async () => {
      const run = await runDistil(
        {},
        {
          status: {
            ...statusWith([]),
            ok: false,
            problems: ['sources.json has no "goal".']
          }
        }
      )

      expect(run.result.stopped).toEqual({
        reason: 'status-failed',
        detail: 'tim distil status failed: sources.json has no "goal".'
      })
    })
  })

  describe('the combine review', () => {
    const CANDIDATE = {
      rows: ['inc-001', 'inc-002'],
      sharedTouches: ['frontend:src/server/origin'],
      waitingRow: 'inc-002',
      reason: 'share frontend:src/server/origin; inc-002 waits only on inc-001'
    }
    const WITH_CANDIDATES = {
      ...NO_CANDIDATES,
      candidateCount: 1,
      candidates: [CANDIDATE],
      withoutTouches: ['inc-003']
    }
    const REVIEWED = {
      ok: true,
      merged: ['inc-002 into inc-001: one page, one plan'],
      keptApart: ['inc-003 and inc-004: a different code area'],
      decisions: ['Kept the origin page with its hint.'],
      summary: 'merged one'
    }
    const SNAPSHOT_COMPARED = {
      snapshotOk: true,
      removed: [],
      changed: [],
      splitOffChanged: [],
      added: [],
      mergedAway: [{ id: 'inc-002', into: 'inc-001' }]
    }
    const AFTER_REVIEW = {
      ...BACKLOG_OK,
      ...SNAPSHOT_COMPARED,
      backlogByStatus: { todo: 1, 'merged-into': 1 }
    }
    const runReview = ({
      candidates = WITH_CANDIDATES,
      check = AFTER_REVIEW
    } = {}) =>
      runDistil(
        {},
        {
          'combine candidates': candidates,
          'combine candidates again': candidates,
          'combine review': REVIEWED,
          'combine review send-back 1': REVIEWED,
          'combine review send-back 2': REVIEWED,
          'check combine review': check,
          'check combine review 2': check,
          'check combine review 3': check
        }
      )

    test('runs no review agent and leaves the backlog alone when nothing is a candidate', async () => {
      const run = await runDistil()

      expect({
        labels: labelsOf(run).filter((label) =>
          /combine (candidates|review)/.test(label)
        ),
        combineReview: run.result.combineReview,
        logged: run.logs.includes(
          'combine review: shared/demo: no candidates, so backlog.json is left as it is'
        )
      }).toEqual({
        labels: ['combine candidates'],
        combineReview: {
          ran: false,
          candidates: 0,
          rowsBefore: 2,
          rowsAfter: 2,
          merged: [],
          keptApart: [],
          decisions: []
        },
        logged: true
      })
      expect(promptOf(run, 'report')).toContain(
        'THE COMBINE REVIEW found nothing to combine: 2 rows still to build stay 2.'
      )
    })

    test('saves a snapshot, lists the candidates and counts the rows still to build, on the light tier', async () => {
      const run = await runDistil()

      const prompt = promptOf(run, 'combine candidates')
      expect(prompt).toContain(
        '`tim distil backlog-snapshot shared/demo --save combined --workspace ~/ws --json`'
      )
      expect(prompt).toContain(
        '`tim backlog combine-candidates shared/demo --workspace ~/ws --json`'
      )
      expect(prompt).toContain(
        '`tim backlog check shared/demo --workspace ~/ws --json`'
      )
      expect(optionsOf(run, 'combine candidates').model).toBe('haiku')
    })

    test('has one think-tier agent follow the review brief, with every candidate and the checks', async () => {
      const run = await runReview()

      const prompt = promptOf(run, 'combine review')
      expect(optionsOf(run, 'combine review').model).toBe('opus')
      expect(prompt).toContain(
        '/ws/.claude/skills/requirements-pipeline/workflow/distil/briefs/combine-review.md'
      )
      expect(prompt).toContain(
        '- inc-001 and inc-002: share frontend:src/server/origin; inc-002 waits only on inc-001'
      )
      expect(prompt).toContain(
        'These rows have no touches, so they pair only by what they wait on: inc-003.'
      )
      expect(prompt).toContain(
        '`tim backlog check shared/demo --workspace ~/ws --json`'
      )
      expect(prompt).toContain(
        '`tim distil coverage shared/demo --workspace ~/ws --json`'
      )
      expect(prompt).toContain(
        '`tim distil backlog-snapshot shared/demo --compare-to combined --workspace ~/ws --json`'
      )
    })

    test('runs after the combiner and before the report, and returns how many rows became how many', async () => {
      const run = await runReview()

      expect(labelsOf(run).slice(-4)).toEqual([
        'combine candidates',
        'combine review',
        'check combine review',
        'report'
      ])
      expect(run.result.combineReview).toMatchObject({
        ran: true,
        candidates: 1,
        rowsBefore: 2,
        rowsAfter: 1,
        merged: REVIEWED.merged,
        keptApart: REVIEWED.keptApart
      })
      expect(run.result.decisions.combine).toEqual(REVIEWED.decisions)
      expect(run.result.stopped).toBeNull()
    })

    test('gives the report the counts, what merged and why the rest stand alone', async () => {
      const run = await runReview()

      const prompt = promptOf(run, 'report')
      expect(prompt).toContain('2 rows still to build became 1')
      expect(prompt).toContain('Say "2 rows became 1" in the summary.')
      expect(prompt).toContain('- inc-002 into inc-001: one page, one plan')
      expect(prompt).toContain('- inc-003 and inc-004: a different code area')
    })

    test.each([
      [
        'adds a row',
        { ...AFTER_REVIEW, added: ['inc-009'] },
        'inc-009: rows the review added. It adds no row: merge into a row that exists.'
      ],
      [
        'removes a row',
        { ...AFTER_REVIEW, removed: ['inc-002'] },
        'backlog.json no longer has inc-002. Keep every existing row.'
      ],
      [
        'merges a row whose notes name none',
        {
          ...AFTER_REVIEW,
          mergedAway: [{ id: 'inc-002', into: null }]
        },
        'inc-002 is merged-into, but its notes do not name exactly one other row still to build. Add a note naming the row it went into, and no other row.'
      ],
      [
        'merges a pair that is not a candidate',
        {
          ...AFTER_REVIEW,
          mergedAway: [{ id: 'inc-004', into: 'inc-001' }]
        },
        'inc-004 into inc-001 is not one of the listed candidates. Merge only listed candidates.'
      ]
    ])('sends the review back when it %s', async (_, check, problem) => {
      const run = await runReview({ check })

      expect(labelsOf(run)).toContain('combine review send-back 1')
      expect(promptOf(run, 'combine review send-back 1')).toContain(
        `- ${problem}`
      )
    })

    test('stops with the review stop reason when it is still wrong after the send-backs', async () => {
      const run = await runReview({
        check: { ...AFTER_REVIEW, added: ['inc-009'] }
      })

      expect(
        labelsOf(run).filter((label) => label.startsWith('combine review'))
      ).toEqual([
        'combine review',
        'combine review send-back 1',
        'combine review send-back 2'
      ])
      expect(run.result.stopped).toEqual({
        reason: 'combine-review-failed',
        detail:
          'backlog.json still has 1 problem(s) after 2 send-backs of the combine review: inc-009: rows the review added. It adds no row: merge into a row that exists.'
      })
      expect(run.result.report).toBeNull()
    })

    test('stops when the candidates step relays a different count than tim counted', async () => {
      const run = await runReview({
        candidates: { ...WITH_CANDIDATES, candidateCount: 2 }
      })

      expect(labelsOf(run)).toContain('combine candidates again')
      expect(run.result.stopped).toEqual({
        reason: 'combine-review-failed',
        detail:
          'the combine candidates step failed: the check relayed 1 candidates, but counted 2'
      })
    })
  })

  describe('a source that will not check out', () => {
    const PARTITION_PROBLEMS = {
      ok: false,
      problems: [
        'distil/extract/repo-tests.partition.json parts[1].read needs at least 1 item.'
      ],
      parts: [],
      removedParts: [],
      summary: 'out of shape'
    }
    const PART_MISSING = {
      ok: false,
      stage: 'merge',
      problems: [
        'distil/extract/repo-tests.part2.json does not exist yet: part 2 (Fixtures) has no extract.'
      ],
      parts: [],
      claims: 0,
      ranges: 0,
      removedParts: [],
      summary: 'refused'
    }

    test('sends the characterise agent back once with the partition problems', async () => {
      const run = await runDistil(
        {},
        {
          'repo:tests check partition': PARTITION_PROBLEMS,
          'repo:tests characterise retry 1': CHARACTERISED,
          'repo:tests check partition 2': PARTITIONED
        }
      )

      expect(promptOf(run, 'repo:tests characterise retry 1')).toContain(
        '- distil/extract/repo-tests.partition.json parts[1].read needs at least 1 item.'
      )
      expect(run.result.stopped).toBeNull()
    })

    test('marks the source failed at characterise after one retry, and extracts no part', async () => {
      const run = await runDistil(
        {},
        {
          'repo:tests check partition': PARTITION_PROBLEMS,
          'repo:tests characterise retry 1': CHARACTERISED,
          'repo:tests check partition 2': PARTITION_PROBLEMS
        }
      )

      expect(run.result.sources[0]).toMatchObject({
        outcome: 'failed',
        failedAt: 'characterise'
      })
      expect(labelsOf(run)).not.toContain('repo:tests extract part 1/2')
    })

    test('sends back a partition whose prefixes are not the ones the workflow names', async () => {
      const run = await runDistil(
        {},
        {
          'repo:tests check partition': partitionedAs('tests'),
          'repo:tests characterise retry 1': CHARACTERISED,
          'repo:tests check partition 2': PARTITIONED
        }
      )

      expect(promptOf(run, 'repo:tests characterise retry 1')).toContain(
        '- part 1 has the prefix tests-p1. Give it repo-tests-p1, the prefix the workflow names'
      )
    })

    test('extracts again only the part a failed merge names', async () => {
      const run = await runDistil(
        {},
        {
          'repo:tests merge extract': PART_MISSING,
          'repo:tests extract part 2/2 retry 1': extractedPart(2),
          'repo:tests merge extract 2': MERGED_EXTRACT
        }
      )

      const retries = labelsOf(run).filter((label) => label.includes('retry'))
      expect(retries).toEqual(['repo:tests extract part 2/2 retry 1'])
      expect(run.result.stopped).toBeNull()
    })

    test('marks the source failed at extract when the merge fails twice, and stops before reconcile', async () => {
      const run = await runDistil(
        {},
        {
          'repo:tests merge extract': PART_MISSING,
          'repo:tests extract part 2/2 retry 1': extractedPart(2),
          'repo:tests merge extract 2': PART_MISSING
        }
      )

      expect(run.result.failed).toEqual(['repo:tests'])
      expect(run.result.sources[0]).toMatchObject({
        outcome: 'failed',
        failedAt: 'extract',
        problems: PART_MISSING.problems
      })
      expect(labelsOf(run)).not.toContain('working set')
    })

    test('characterises and extracts again an extracted source whose extract no longer checks out', async () => {
      const run = await runDistil(
        {},
        {
          status: statusWith([
            { ...PENDING_SOURCE, state: 'extracted', next: 'verify' },
            VERIFIED_SOURCE
          ]),
          'repo:tests check extract': {
            ...PART_MISSING,
            stage: undefined,
            problems: [
              'distil/extract/repo-tests.json is not its parts merged: a part changed after the merge, or the extract was written by hand.'
            ]
          }
        }
      )

      expect(labelsOf(run).slice(1, 4)).toEqual([
        'repo:tests check extract',
        'repo:tests characterise',
        'repo:tests check partition'
      ])
    })

    test('verifies again only the part a failed merge names', async () => {
      const run = await runDistil(
        {},
        {
          'repo:tests merge': {
            ok: false,
            stage: 'merge',
            problems: [
              'repo-tests.part2.json has no verdict on repo-tests-003.'
            ],
            summary: 'refused'
          },
          'repo:tests verify 2/2 retry 1': verifiedPart(2),
          'repo:tests merge 2': MERGED
        }
      )

      const retries = labelsOf(run).filter((label) => label.includes('retry'))
      expect(retries).toEqual(['repo:tests verify 2/2 retry 1'])
      expect(run.result.stopped).toBeNull()
    })

    test('marks the source failed at verify when the merge fails twice', async () => {
      const refused = {
        ok: false,
        stage: 'merge',
        problems: ['repo-tests.part2.json has no verdict on repo-tests-003.'],
        summary: 'refused'
      }
      const run = await runDistil(
        {},
        {
          'repo:tests merge': refused,
          'repo:tests verify 2/2 retry 1': verifiedPart(2),
          'repo:tests merge 2': refused
        }
      )

      expect(run.result.sources[0]).toMatchObject({
        outcome: 'failed',
        failedAt: 'verify'
      })
      expect(run.result.stopped.reason).toBe('sources-unverified')
    })
  })

  describe('reconcile and consolidate', () => {
    test('sends the reconciler back with the coverage problems, leaving backlog problems to the consolidator', async () => {
      const run = await runDistil(
        {},
        {
          'coverage after reconcile across areas': {
            ok: false,
            problems: [
              'req-002 cites repo-tests-009, which verification refuted. Cite a claim that held.'
            ],
            backlogProblems: [
              'req-003 is adopted as new but sits in no increment.'
            ],
            summary: 'two problems'
          },
          'reconcile across areas send-back 1': RECONCILED,
          'coverage after reconcile across areas 2': COVERAGE_OK
        }
      )

      const prompt = promptOf(run, 'reconcile across areas send-back 1')
      expect(prompt).toContain('- req-002 cites repo-tests-009')
      expect(prompt).not.toContain('- req-003 is adopted as new')
    })

    test('routes problems by the scope tim gives them, not their wording', async () => {
      const prompt = promptOf(
        await runDistil(),
        'coverage after reconcile across areas'
      )

      expect(prompt).toContain(
        'Copy the message\n   of each one whose scope is reconcile into problems, and of each one whose scope is backlog into backlogProblems'
      )
    })

    test('moves on to consolidate when coverage names only backlog problems', async () => {
      const run = await runDistil(
        {},
        {
          'coverage after reconcile across areas': {
            ...COVERAGE_OK,
            ok: false,
            backlogProblems: [
              'req-003 is adopted as new but sits in no increment.'
            ]
          }
        }
      )

      expect(labelsOf(run)).not.toContain('reconcile across areas send-back 1')
      expect(labelsOf(run)).toContain('combine rows')
    })

    test('stops with reconcile-failed after two send-backs', async () => {
      const refuted = {
        ok: false,
        problems: [
          'req-002 cites repo-tests-009, which verification refuted. Cite a claim that held.'
        ],
        backlogProblems: [],
        summary: 'one problem'
      }
      const run = await runDistil(
        {},
        {
          'coverage after reconcile across areas': refuted,
          'reconcile across areas send-back 1': RECONCILED,
          'coverage after reconcile across areas 2': refuted,
          'reconcile across areas send-back 2': RECONCILED,
          'coverage after reconcile across areas 3': refuted
        }
      )

      expect(run.result.stopped.reason).toBe('reconcile-failed')
      expect(labelsOf(run)).not.toContain('combine rows')
    })

    test('tells the reconciler a doubt about one part of the target is a question, never a plain reading', async () => {
      const prompt = promptOf(await runDistil(), 'reconcile across areas')

      expect(prompt).toContain(
        'WHERE A SOURCE OR RULING CANNOT BE MET AS WRITTEN in some part of the target (an environment, a repo, a journey or\na stage), or two readings of it would build different things, make it a question with a default that says what each\npart gets. Never adopt one plain reading for every part.'
      )
    })

    test('tells the consolidator to send back a criterion one environment cannot observe', async () => {
      const prompt = promptOf(await runDistil(), 'combine rows')

      expect(prompt).toContain(
        'EVERY ACCEPTANCE CRITERION CAN BE OBSERVED in every environment its row names. Never write one that cannot. Put the\nrequirement in reconcileProblems instead: the workflow sends it back to the reconciler.'
      )
    })

    describe('when the consolidator sends a requirement back', () => {
      const SENT_BACK =
        'req-007: the local stack has no real SQS, so "real, not stubbed" cannot be observed there.'
      const SENDS_BACK = { ...CONSOLIDATED, reconcileProblems: [SENT_BACK] }
      const ROUND_2 = {
        'combine rows': SENDS_BACK,
        'reconcile across areas, round 2': RECONCILED,
        'coverage after reconcile across areas, round 2': BACKLOG_OK,
        'combine rows, round 2': CONSOLIDATED,
        'check backlog, round 2': BACKLOG_OK
      }
      const runSentBack = (overrides = {}) =>
        runDistil({}, { ...ROUND_2, ...overrides })

      test('runs reconcile and consolidate again, then reports', async () => {
        const run = await runSentBack()

        expect(labelsOf(run).slice(-8)).toEqual([
          'combine rows',
          'check backlog',
          'reconcile across areas, round 2',
          'coverage after reconcile across areas, round 2',
          'combine rows, round 2',
          'check backlog, round 2',
          'combine candidates',
          'report'
        ])
      })

      test('gives the reconciler the requirement as the consolidator worded it', async () => {
        const run = await runSentBack()

        expect(promptOf(run, 'reconcile across areas, round 2')).toContain(
          `THE CONSOLIDATOR SENT THESE BACK: it could not write an acceptance criterion that every environment its row names can\nobserve. Settle each one as a question with a default that says what each part gets, or reword the requirement:\n- ${SENT_BACK}`
        )
      })

      test('tells the second consolidator its first pass is there to rewrite', async () => {
        const run = await runSentBack()

        const prompt = promptOf(run, 'combine rows, round 2')
        expect(prompt).toContain(
          'backlog.json is the first pass from this run. Rewrite any row in it.'
        )
        expect(prompt).toContain(
          `THE RECONCILER HAS SETTLED THE REQUIREMENTS YOU SENT BACK.`
        )
      })

      test('returns nothing still open when the second round settles it', async () => {
        const run = await runSentBack()

        expect(run.result.reconcileProblems).toEqual([])
      })

      test('puts a requirement still open after round 2 in the report as a step before building', async () => {
        const run = await runSentBack({ 'combine rows, round 2': SENDS_BACK })

        expect(run.result.reconcileProblems).toEqual([SENT_BACK])
        expect(promptOf(run, 'report')).toContain(
          `- ${SENT_BACK}\nEach one must be settled before building. Put each in the step-0 section and say so in the summary.`
        )
      })
    })

    test('tells the reconciler to keep every id when requirements already exist', async () => {
      const run = await runDistil(
        {},
        {
          'working set': workingSetWith({
            hasRequirements: true,
            hasConflicts: true
          })
        }
      )

      expect({
        plan: promptOf(run, 'area plan').includes(
          'Give every existing\nrequirement and conflict to exactly one area'
        ),
        area: promptOf(run, 'reconcile suite').includes(
          'keep every one of them, id unchanged.'
        ),
        across: promptOf(run, 'reconcile across areas').includes(
          'This is a re-distil: requirements and conflicts existed before this run. Keep every existing id.'
        )
      }).toEqual({ plan: true, area: true, across: true })
    })

    describe('over an existing backlog', () => {
      const BEFORE = {
        ...COVERAGE_OK,
        snapshotOk: true,
        rowCount: 2
      }
      const afterWith = (overrides) => ({
        ...BACKLOG_OK,
        snapshotOk: true,
        rowCount: 3,
        removed: [],
        changed: [],
        ...overrides
      })
      const runRedistil = (answerOverrides) =>
        runDistil(
          {},
          {
            'working set': workingSetWith({
              hasRequirements: true,
              hasConflicts: true,
              hasBacklog: true
            }),
            'coverage after reconcile across areas': BEFORE,
            'check backlog': afterWith({}),
            ...answerOverrides
          }
        )

      test('has tim save the rows before the consolidator runs, and compare them after', async () => {
        const run = await runRedistil({})

        expect(
          promptOf(run, 'coverage after reconcile across areas')
        ).toContain(
          '`tim distil backlog-snapshot shared/demo --save before --workspace ~/ws --json`'
        )
        expect(promptOf(run, 'check backlog')).toContain(
          '`tim distil backlog-snapshot shared/demo --compare-to before --workspace ~/ws --json`'
        )
        expect(run.result.stopped).toBeNull()
      })

      test('asks no agent to copy a hash or run shasum', async () => {
        const run = await runRedistil({})

        const offenders = run.agents
          .filter(({ prompt }) => /shasum|frozenHash/.test(prompt))
          .map(({ options }) => options.label)
        expect(offenders).toEqual([])
      })

      test('sends the consolidator back when a row built or set aside changed', async () => {
        const run = await runRedistil({
          'check backlog': afterWith({ changed: ['inc-001'] }),
          'combine rows send-back 1': CONSOLIDATED,
          'check backlog 2': afterWith({})
        })

        expect(promptOf(run, 'combine rows send-back 1')).toContain(
          '- inc-001: a row built or set aside (not todo or blocked) changed.'
        )
        expect(run.result.stopped).toBeNull()
      })

      test('stops with snapshot-failed when the rows could not be saved', async () => {
        const run = await runRedistil({
          'coverage after reconcile across areas': {
            ...BEFORE,
            snapshotOk: false,
            snapshotProblems: ['backlog.json is not valid JSON.']
          }
        })

        expect(run.result.stopped.reason).toBe('snapshot-failed')
        expect(labelsOf(run)).not.toContain('combine rows')
      })

      describe('with a theme split off early', () => {
        const SPLIT_OFF_BEFORE = {
          theme: 'smoke-gate',
          branch: 'feat/NO_JIRA-demo-smoke-gate',
          workarea: 'shared/demo/themes/smoke-gate',
          touches: ['tests:k6/smoke'],
          requirements: ['req-002'],
          pickUp: []
        }
        const STANDING = {
          theme: 'smoke-gate',
          branch: 'feat/NO_JIRA-demo-smoke-gate',
          workarea: 'shared/demo/themes/smoke-gate',
          backlog: 'themes/smoke-gate/backlog.json',
          requirements: ['req-002'],
          pickUp: ['req-007'],
          changed: ['req-002'],
          noLongerToBuild: [],
          nowInPlace: []
        }
        const runSplitOff = (answerOverrides = {}) =>
          runRedistil({
            'coverage after reconcile across areas': {
              ...BEFORE,
              splitOffBefore: [SPLIT_OFF_BEFORE]
            },
            'check backlog': afterWith({
              splitOffChanged: [],
              backlogCoveredBySplitOff: 2,
              splitOff: [STANDING]
            }),
            ...answerOverrides
          })

        test('has tim save the split-off pointers with the rows, and compare them after', async () => {
          const run = await runSplitOff()

          expect([
            promptOf(run, 'coverage after reconcile across areas'),
            promptOf(run, 'check backlog')
          ]).toEqual([
            expect.stringContaining(
              'every entry of result.splitOff into splitOffBefore, exactly'
            ),
            expect.stringContaining(
              'splitOffChanged, added and mergedAway, exactly'
            )
          ])
        })

        test('tells every drafter to draft no row for what a split-off theme holds or touches', async () => {
          const run = await runSplitOff()

          expect(promptOf(run, 'draft rows suite')).toContain(
            'THEMES SPLIT OFF EARLY. These left backlog.json and build on their own branches:\n- smoke-gate, on feat/NO_JIRA-demo-smoke-gate: touches tests:k6/smoke; holds req-002\nDraft no row for a requirement one of them holds'
          )
        })

        test('tells the combiner to carry the pointers over and hand new work to pickUp', async () => {
          const run = await runSplitOff()

          expect(promptOf(run, 'combine rows')).toContain(
            'Carry backlog.json\'s "splitOff" over unchanged: never remove a pointer or change any of its fields but "pickUp".'
          )
        })

        test('sends the combiner back when a pointer changed', async () => {
          const run = await runSplitOff({
            'check backlog': afterWith({ splitOffChanged: ['smoke-gate'] }),
            'combine rows send-back 1': CONSOLIDATED,
            'check backlog 2': afterWith({ splitOffChanged: [] })
          })

          expect(promptOf(run, 'combine rows send-back 1')).toContain(
            '- smoke-gate: a theme split off early lost its pointer in "splitOff", or the pointer changed in a field other than "pickUp", or a closed pointer changed at all.'
          )
        })

        test('sends the combiner back when the check relays no pointer comparison', async () => {
          const run = await runSplitOff({
            'check backlog': afterWith({}),
            'combine rows send-back 1': CONSOLIDATED,
            'check backlog 2': afterWith({ splitOffChanged: [] })
          })

          expect(labelsOf(run)).toContain('combine rows send-back 1')
        })

        test('has the report hand each split branch what falls to it, naming the branch', async () => {
          const run = await runSplitOff()

          expect(promptOf(run, 'report')).toContain(
            'Write the "For the split branches" section, as REPORT.md says, with\none part per theme below, naming its branch, and say in the summary that a split branch has work to pick up:\n- smoke-gate, on feat/NO_JIRA-demo-smoke-gate (shared/demo/themes/smoke-gate):\n  to pick up, adopted since the split: req-007\n  changed since the split: req-002\n  no longer to build: none'
          )
        })

        test('returns what each split-off theme holds and has to pick up', async () => {
          const run = await runSplitOff()

          expect([
            run.result.splitOff,
            run.result.backlog.coveredBySplitOff
          ]).toEqual([[STANDING], 2])
        })

        describe('once the theme is closed', () => {
          const CLOSED_BEFORE = { ...SPLIT_OFF_BEFORE, closed: '2026-11-30' }
          const CLOSED_STANDING = {
            ...STANDING,
            closed: '2026-11-30',
            pickUp: [],
            changed: [],
            noLongerToBuild: [],
            released: ['req-002'],
            fingerprintsNow: {}
          }
          const runClosed = () =>
            runRedistil({
              'coverage after reconcile across areas': {
                ...BEFORE,
                splitOffBefore: [CLOSED_BEFORE]
              },
              'check backlog': afterWith({
                splitOffChanged: [],
                backlogCoveredBySplitOff: 0,
                splitOff: [CLOSED_STANDING]
              })
            })

          test('tells every drafter to draft rows for its code, and never to hand it anything', async () => {
            const run = await runClosed()

            expect(promptOf(run, 'draft rows suite')).toContain(
              'THEMES CLOSED. These were split off early and their branches have merged, so they take no new work:\n- smoke-gate, merged from feat/NO_JIRA-demo-smoke-gate and closed on 2026-11-30: touches tests:k6/smoke\nA requirement in toBuild whose code falls in one of their touches gets a row here like any other'
            )
          })

          test('tells the combiner never to add to its pickUp, and lists it as no open theme', async () => {
            const run = await runClosed()

            expect([
              promptOf(run, 'combine rows').includes(
                'Carry each closed pointer over exactly as it is, "pickUp" included: never add to its "pickUp".'
              ),
              promptOf(run, 'combine rows').includes('THEMES SPLIT OFF EARLY.')
            ]).toEqual([true, false])
          })

          test('has the report leave it out of "For the split branches"', async () => {
            const run = await runClosed()

            expect([
              promptOf(run, 'report').includes(
                'THEMES CLOSED: smoke-gate (merged from feat/NO_JIRA-demo-smoke-gate on 2026-11-30). They take no new\nwork: never list them under "For the split branches".'
              ),
              promptOf(run, 'report').includes(
                'Write the "For the split branches" section'
              )
            ]).toEqual([true, false])
          })
        })

        test('says nothing of split-off themes when the backlog has none', async () => {
          const run = await runRedistil({})

          const mentions = run.agents
            .filter(({ prompt }) => prompt.includes('THEMES SPLIT OFF EARLY'))
            .map(({ options }) => options.label)
          expect([mentions, run.result.splitOff]).toEqual([[], []])
        })
      })

      test('stops with consolidate-failed when a row stays removed after two send-backs', async () => {
        const removed = afterWith({ removed: ['inc-001'] })
        const run = await runRedistil({
          'check backlog': removed,
          'combine rows send-back 1': CONSOLIDATED,
          'check backlog 2': removed,
          'combine rows send-back 2': CONSOLIDATED,
          'check backlog 3': removed
        })

        expect(run.result.stopped.reason).toBe('consolidate-failed')
        expect(run.result.stopped.detail).toContain(
          'backlog.json no longer has inc-001. Keep every existing row.'
        )
        expect(labelsOf(run)).not.toContain('report')
      })
    })

    test('sends the consolidator back with the backlog check problems', async () => {
      const run = await runDistil(
        {},
        {
          'check backlog': {
            ...BACKLOG_OK,
            backlogCheckOk: false,
            backlogCheckProblems: [
              'inc-002 depends on inc-009, which is not in the backlog.'
            ]
          },
          'combine rows send-back 1': CONSOLIDATED,
          'check backlog 2': BACKLOG_OK
        }
      )

      expect(promptOf(run, 'combine rows send-back 1')).toContain(
        '- inc-002 depends on inc-009, which is not in the backlog.'
      )
    })
  })

  describe('relays the workflow builds on', () => {
    const statusDroppingPendingSource = {
      ...statusWith([PENDING_SOURCE, VERIFIED_SOURCE]),
      sources: [VERIFIED_SOURCE]
    }

    test('asks the status again when it dropped a source tim counted, then extracts that source', async () => {
      const run = await runDistil(
        {},
        {
          status: statusDroppingPendingSource,
          'status again': statusWith([PENDING_SOURCE, VERIFIED_SOURCE])
        }
      )

      expect({
        asked: promptOf(run, 'status again').includes(
          'tim counted 1 pending sources, but 0 were relayed'
        ),
        extracted: labelsOf(run).includes('repo:tests characterise')
      }).toEqual({ asked: true, extracted: true })
    })

    test('stops with status-failed when the status drops a source twice, and extracts nothing', async () => {
      const run = await runDistil(
        {},
        {
          status: statusDroppingPendingSource,
          'status again': statusDroppingPendingSource
        }
      )

      expect({
        stopped: run.result.stopped,
        labels: labelsOf(run)
      }).toEqual({
        stopped: {
          reason: 'status-failed',
          detail:
            "the status was relayed wrong twice: tim counted 1 pending sources, but 0 were relayed tim's work list names repo:tests, which were not relayed with a next step"
        },
        labels: ['status', 'status again']
      })
    })

    test('asks the extract check again when the merge relayed no verify ranges, then verifies every range', async () => {
      const run = await runDistil(
        {},
        {
          'repo:tests merge extract': { ...MERGED_EXTRACT, ranges: 0 },
          'repo:tests check extract again': CHECKED
        }
      )

      expect({
        asked: promptOf(run, 'repo:tests check extract again').includes(
          'the extract check relayed 0 verify ranges, but 3 claims in ranges of 2 make 2'
        ),
        verifiers: labelsOf(run).filter((label) =>
          label.startsWith('repo:tests verify ')
        )
      }).toEqual({
        asked: true,
        verifiers: ['repo:tests verify 1/2', 'repo:tests verify 2/2']
      })
    })

    test('fails the source at extract when the relay is wrong twice, and verifies nothing', async () => {
      const run = await runDistil(
        {},
        {
          'repo:tests merge extract': { ...MERGED_EXTRACT, ranges: 0 },
          'repo:tests check extract again': { ...CHECKED, ranges: 0 }
        }
      )

      expect({
        source: run.result.sources[0].failedAt,
        verified: labelsOf(run).some((label) => label.includes('verify'))
      }).toEqual({ source: 'extract', verified: false })
    })

    test('works out each verify range from the claim count, never from a relayed list', async () => {
      const run = await runDistil()

      expect(promptOf(run, 'repo:tests verify 2/2')).toContain(
        '1 claims, at indexes 2 to 2 of the extract.'
      )
    })

    test('asks the partition check again when it relayed fewer parts than characterise wrote', async () => {
      const run = await runDistil(
        {},
        {
          'repo:tests check partition': {
            ...PARTITIONED,
            parts: PARTITIONED.parts.slice(0, 1)
          },
          'repo:tests check partition again': PARTITIONED
        }
      )

      expect(labelsOf(run)).toContain('repo:tests extract part 2/2')
    })

    test('asks the coverage check again when it relayed fewer questions than it counted', async () => {
      const run = await runDistil(
        {},
        {
          'coverage after reconcile across areas': {
            ...COVERAGE_OK,
            questions: []
          },
          'coverage after reconcile across areas again': COVERAGE_OK
        }
      )

      expect(labelsOf(run)).toContain('challenge c-001')
    })
  })

  describe('reconcile by area', () => {
    test('gives each area reconciler its own working set, file and check', async () => {
      const prompt = promptOf(await runDistil(), 'reconcile tiers')

      expect({
        workingSet: prompt.includes(
          'YOUR WORKING SET, every claim of it (3 claims, in pages if you need to): /ws/workareas/shared/demo/distil/areas/tiers/working-set.json.'
        ),
        file: prompt.includes(
          'THE FILE YOU WRITE: /ws/workareas/shared/demo/distil/areas/tiers/reconciled.json'
        ),
        check: prompt.includes(
          '`tim distil merge-reconcile shared/demo --area tiers --workspace ~/ws --json`'
        )
      }).toEqual({ workingSet: true, file: true, check: true })
    })

    test('runs the area plan, every area reconciler, every challenger and every drafter on opus', async () => {
      const run = await runDistil()

      expect(
        [
          'area plan',
          'reconcile suite',
          'reconcile across areas',
          'challenge c-001',
          'draft rows tiers',
          'combine rows'
        ].map((label) => optionsOf(run, label).model)
      ).toEqual(['opus', 'opus', 'opus', 'opus', 'opus', 'opus'])
    })

    test('tells every reconciler to weigh today sources and keep questions minimal', async () => {
      const run = await runDistil()

      const missing = ['reconcile suite', 'reconcile across areas'].filter(
        (label) =>
          !promptOf(run, label).includes(
            'WEIGH EVERY CLAIM FROM A TODAY SOURCE'
          ) ||
          !promptOf(run, label).includes('QUESTIONS ARE MINIMAL BY DEFAULT')
      )
      expect(missing).toEqual([])
    })

    test('reconciles at most six areas at once, in plan order', async () => {
      const areas = Array.from({ length: 8 }, (_, index) => ({
        id: `area-${index + 1}`,
        title: `Area ${index + 1}`
      }))
      const answers = Object.fromEntries(
        areas.map((area) => [`reconcile ${area.id}`, AREA_RECONCILED])
      )
      const run = await runDistil(
        {},
        {
          'area plan': { ...AREA_PLANNED, areas },
          'area working sets': {
            ...AREA_SETS,
            areas: areas.map((area) => ({ id: area.id, claims: 1 })),
            total: 8
          },
          'merge areas': {
            ...AREAS_MERGED,
            areas: areas.map((area) => area.id)
          },
          ...answers
        }
      )

      expect(
        labelsOf(run).filter((label) => /^reconcile area-/.test(label))
      ).toEqual(areas.map((area) => `reconcile ${area.id}`))
    })

    test('reconciles again only the area a failed merge names', async () => {
      const run = await runDistil(
        {},
        {
          'merge areas': {
            ok: false,
            problems: [
              "distil/areas/tiers/reconciled.json req-tiers-001 cites dr5-404, which is not in this area's working set."
            ],
            areas: [],
            requirements: 0,
            conflicts: 0,
            summary: 'refused'
          },
          'reconcile tiers retry 1': AREA_RECONCILED,
          'merge areas 2': AREAS_MERGED
        }
      )

      expect(labelsOf(run).filter((label) => label.includes('retry'))).toEqual([
        'reconcile tiers retry 1'
      ])
    })

    test('stops with areas-failed when the area plan will not check out', async () => {
      const refused = {
        ok: false,
        problems: [
          'repo:tests has 4 claims in no area: tests-001, tests-002, tests-005, tests-001-m1. Give each to the area it speaks to, or name the source in everyArea.'
        ],
        areas: [],
        total: 0,
        removed: [],
        summary: 'refused'
      }
      const run = await runDistil(
        {},
        {
          'area working sets': refused,
          'area plan retry 1': AREA_PLANNED,
          'area working sets 2': refused
        }
      )

      expect({
        reason: run.result.stopped.reason,
        retried: promptOf(run, 'area plan retry 1').includes(
          '- repo:tests has 4 claims in no area'
        )
      }).toEqual({ reason: 'areas-failed', retried: true })
    })
  })

  describe('the question challenge', () => {
    const SETTLED = {
      ok: true,
      conflict: 'c-001',
      verdict: 'precedence',
      rule: 'ruling:sam claim 2 puts the suites in the tests repo.',
      summary: 'settled'
    }
    const AFTER_APPLY = {
      ...COVERAGE_OK,
      conflicts: { total: 1, precedence: 1, question: 0 },
      questions: []
    }

    test('gives each challenger its question, its verdict file and its check', async () => {
      const prompt = promptOf(await runDistil(), 'challenge c-001')

      expect({
        file: prompt.includes(
          'THE FILE YOU WRITE: /ws/workareas/shared/demo/distil/challenge/c-001.json'
        ),
        check: prompt.includes(
          '`tim distil challenge shared/demo --conflict c-001 --workspace ~/ws --json`'
        )
      }).toEqual({ file: true, check: true })
    })

    test('applies a settling verdict and reports only the questions that survive', async () => {
      const run = await runDistil(
        {},
        {
          'challenge c-001': SETTLED,
          'apply challenges': {
            ok: true,
            applied: ['c-001: precedence'],
            decisions: [],
            summary: 'applied'
          },
          'coverage after apply challenges': AFTER_APPLY,
          'check backlog': { ...BACKLOG_OK, ...AFTER_APPLY }
        }
      )

      expect({
        challenge: run.result.challenge,
        questions: run.result.questions
      }).toEqual({
        challenge: {
          challenged: 1,
          settled: ['c-001'],
          blocked: [],
          survived: []
        },
        questions: []
      })
    })

    test('runs no apply step when every question stands', async () => {
      const run = await runDistil()

      expect(labelsOf(run)).not.toContain('apply challenges')
    })

    test('stops with challenge-failed when the verdicts are still not applied after two send-backs', async () => {
      const unapplied = {
        ok: false,
        problems: [
          'distil/challenge/c-001.json settled it by precedence (rule), but distil/conflicts.json still has c-001 as a question.'
        ],
        backlogProblems: [],
        questions: [],
        summary: 'one problem'
      }
      const run = await runDistil(
        {},
        {
          'challenge c-001': SETTLED,
          'coverage after apply challenges': unapplied,
          'coverage after apply challenges 2': unapplied,
          'coverage after apply challenges 3': unapplied
        }
      )

      expect(run.result.stopped.reason).toBe('challenge-failed')
    })
  })

  test('drafts the report again once when the first report agent returns nothing', async () => {
    const run = await runDistil(
      {},
      {
        report: undefined,
        'report retry 1': { report: REPORT_TEXT, issues: [] }
      }
    )

    expect(run.result.stopped).toBeNull()
    expect(run.result.report).toBe(REPORT_TEXT)
  })

  test('reports report-failed, with everything else, when both report agents return nothing', async () => {
    const run = await runDistil({}, { report: undefined })

    expect(labelsOf(run).slice(-2)).toEqual(['report', 'report retry 1'])
    expect(run.result.stopped.reason).toBe('report-failed')
    expect(run.result.backlog.total).toBe(2)
    expect(run.result.report).toBeNull()
  })
})

describe('ticket-intake', () => {
  const scriptPath = join(buildLoopDir, 'ticket-intake.js')

  const INTAKE_ARGS = {
    workspace: '~/ws',
    workarea: 'shared/demo',
    tim: 'tim',
    models: {}
  }

  const TICKET_SOURCE = { id: 'ticket:EUDPA-100', kind: 'ticket' }
  const REPO_SOURCE = { id: 'repo:tests', kind: 'repo' }
  const statusWith = (overrides = {}) => ({
    ok: true,
    abs: '/ws',
    sources: [TICKET_SOURCE, REPO_SOURCE],
    hadBacklog: false,
    snapshotNotFound: true,
    problems: [],
    summary: 'read',
    ...overrides
  })

  const READ = {
    ok: true,
    decisions: ['One row: both criteria change one code area.'],
    summary: 'read'
  }

  const QUESTION = {
    id: 'Q1',
    question: 'Should the list include drafts?',
    readings: ['Drafts are listed', 'Drafts are left out'],
    default: 'Drafts are left out',
    holdsLaunch: false
  }

  const intakeSummary = (overrides = {}) => ({
    ticket: 'EUDPA-100',
    readiness: 'READY',
    statementIds: ['AC1', 'AC2'],
    statementCount: 2,
    notBuiltStatementIds: [],
    questions: [QUESTION],
    questionCount: 1,
    escalation: null,
    rowsToBuild: ['inc-001'],
    rowsToBuildCount: 1,
    ...overrides
  })

  const checkRelay = (overrides = {}) => ({
    checkOk: true,
    checkProblems: [],
    intake: intakeSummary(),
    candidatesOk: true,
    candidatesProblems: [],
    candidateCount: 0,
    candidates: [],
    snapshotOk: true,
    snapshotProblems: [],
    removed: [],
    changed: [],
    investigationFound: true,
    summary: 'in shape',
    ...overrides
  })

  const verdict = (kind, id, value = 'holds') => ({
    kind,
    id,
    verdict: value,
    finding: value === 'holds' || value === 'stands' ? 'none' : 'Reword it.'
  })

  const HOLDING = {
    verdicts: [
      verdict('row', 'inc-001'),
      verdict('statement', 'AC1'),
      verdict('statement', 'AC2'),
      verdict('question', 'Q1', 'stands')
    ],
    missed: [],
    summary: 'nothing to refute'
  }

  const WRONG_ROW = {
    ...HOLDING,
    verdicts: [verdict('row', 'inc-001', 'wrong'), ...HOLDING.verdicts.slice(1)]
  }

  const FIXED = {
    ok: true,
    answers: [
      {
        kind: 'row',
        id: 'inc-001',
        applied: true,
        answer: 'Reworded its second criterion.'
      }
    ],
    decisions: ['Kept one row.'],
    summary: 'fixed'
  }

  const HAPPY_ANSWERS = {
    status: statusWith(),
    read: READ,
    check: checkRelay(),
    refute: HOLDING,
    fix: FIXED,
    'check after fix': checkRelay()
  }

  const runIntake = (argsOverride = {}, answerOverrides = {}) =>
    runWorkflowScript(scriptPath, {
      args: { ...INTAKE_ARGS, ...argsOverride },
      answers: byLabel({ ...HAPPY_ANSWERS, ...answerOverrides })
    })

  describe('its configuration', () => {
    test.each([
      [
        { workspace: '/Users/someone/ws' },
        'config.workspace must be the workspace root as a tilde path'
      ],
      [
        { workarea: 'shared/../secrets' },
        'config.workarea must be a folder under workareas/'
      ],
      [{ tim: ' ' }, 'config.tim must be the command agents run tim with'],
      [{ models: { heavy: 'opus' } }, 'config.models has no tier named heavy'],
      [
        { models: { think: 'gpt-5' } },
        'config.models.think must be one of opus, sonnet, haiku, or "inherit"'
      ]
    ])('refuses %j before any agent', async (override, message) => {
      const run = await runWorkflowScript(scriptPath, {
        args: { ...INTAKE_ARGS, ...override }
      })

      expect(run.error.message).toContain(message)
      expect(run.agents).toEqual([])
    })

    test('names the models it resolved', async () => {
      const run = await runIntake()

      expect(run.logs).toContain(
        'ticket-intake: models: think opus, light haiku'
      )
    })
  })

  describe('the agents', () => {
    test('runs the reader, the refuting agent and the fixer on opus, and status and the checks on haiku', async () => {
      const run = await runIntake({}, { refute: WRONG_ROW })

      expect(
        ['read', 'refute', 'fix', 'status', 'check', 'check after fix'].map(
          (label) => optionsOf(run, label).model
        )
      ).toEqual(['opus', 'opus', 'opus', 'haiku', 'haiku', 'haiku'])
    })

    test('runs every agent as the default workflow agent with a schema', async () => {
      const run = await runIntake({}, { refute: WRONG_ROW })

      expect(
        run.agents.map((entry) => ({
          type: entry.options.agentType,
          hasSchema: Boolean(entry.options.schema)
        }))
      ).toEqual(run.agents.map(() => ({ type: undefined, hasSchema: true })))
    })

    test('tells every agent not to spawn subagents and to finish its own task', async () => {
      const run = await runIntake({}, { refute: WRONG_ROW })

      expect(
        run.agents.map(
          (entry) =>
            entry.prompt.includes('Do not spawn subagents or forks.') &&
            entry.prompt.includes('finish the task you were given')
        )
      ).toEqual(run.agents.map(() => true))
    })
  })

  describe('a first run where every verdict holds', () => {
    test('runs status, read, check and refute only, and says no fix ran', async () => {
      const run = await runIntake()

      expect(labelsOf(run)).toEqual(['status', 'read', 'check', 'refute'])
      expect(run.logs).toContain(
        'ticket-intake: shared/demo: every one of 4 verdicts holds and the check found no problem, so no fix ran'
      )
    })

    test('returns the rows to build, the verdict and every question with its default and whether it holds the launch', async () => {
      const run = await runIntake()

      expect(run.result).toMatchObject({
        stopped: null,
        ticket: 'EUDPA-100',
        readiness: 'READY',
        rowsToBuild: ['inc-001'],
        questions: [
          {
            id: 'Q1',
            question: 'Should the list include drafts?',
            default: 'Drafts are left out',
            holdsLaunch: false,
            cause: null
          }
        ],
        escalation: null,
        refute: { fixRan: false, verdicts: { holds: 3, stands: 1 } },
        files: {
          investigation: '/ws/workareas/shared/demo/investigation.md',
          intake: '/ws/workareas/shared/demo/intake.json',
          backlog: '/ws/workareas/shared/demo/backlog.json'
        }
      })
    })

    test('does not ask the check to compare with an earlier backlog', async () => {
      const run = await runIntake()

      expect(promptOf(run, 'check')).not.toContain('--compare-to')
    })
  })

  describe('a run where the refuting agent finds a wrong row', () => {
    test('runs status, read, check, refute, fix and check again', async () => {
      const run = await runIntake({}, { refute: WRONG_ROW })

      expect(labelsOf(run)).toEqual([
        'status',
        'read',
        'check',
        'refute',
        'fix',
        'check after fix'
      ])
    })

    test('gives the fixer the verdict, and returns its answer', async () => {
      const run = await runIntake({}, { refute: WRONG_ROW })

      expect(promptOf(run, 'fix')).toContain(
        '- row:inc-001 (wrong): Reword it.'
      )
      expect(run.result.refute).toMatchObject({
        fixRan: true,
        answers: FIXED.answers
      })
    })

    test('gives the fixer every missed item as a verdict to answer', async () => {
      const refute = {
        ...HOLDING,
        missed: ['The ticket asks for a Welsh label.']
      }
      const fix = {
        ...FIXED,
        answers: [
          {
            kind: 'missed',
            id: 'm1',
            applied: true,
            answer: 'Added it to the row.'
          }
        ]
      }

      const run = await runIntake({}, { refute, fix })

      expect(promptOf(run, 'fix')).toContain(
        '- missed:m1 (missed): The ticket asks for a Welsh label.'
      )
      expect(run.result.stopped).toBeNull()
    })
  })

  describe('the prompts', () => {
    const TWO_ROWS = checkRelay({
      intake: intakeSummary({
        rowsToBuild: ['inc-001', 'inc-002'],
        rowsToBuildCount: 2
      })
    })
    const TWO_ROW_VERDICTS = {
      ...HOLDING,
      verdicts: [
        verdict('row', 'inc-001'),
        verdict('row', 'inc-002'),
        verdict('split', 'inc-001'),
        verdict('split', 'inc-002'),
        verdict('statement', 'AC1'),
        verdict('statement', 'AC2'),
        verdict('question', 'Q1', 'stands')
      ]
    }

    test('sends the reader and the fixer to read.md, and the refuting agent to refute.md only', async () => {
      const run = await runIntake({}, { refute: WRONG_ROW })

      expect({
        read: promptOf(run, 'read').includes('intake/briefs/read.md'),
        fix: promptOf(run, 'fix').includes('intake/briefs/read.md'),
        refute: promptOf(run, 'refute').includes('intake/briefs/refute.md'),
        refuteReads: promptOf(run, 'refute').includes('read.md')
      }).toEqual({ read: true, fix: true, refute: true, refuteReads: false })
    })

    test('lists every row, statement and question id the check relayed for the refuting agent', async () => {
      const run = await runIntake()

      expect(promptOf(run, 'refute')).toContain(
        [
          '- row inc-001: holds, wrong, missed',
          '- statement AC1: holds, wrong, missed',
          '- statement AC2: holds, wrong, missed',
          '- question Q1: stands, settled, drop'
        ].join('\n')
      )
    })

    test('asks for a split verdict on each row when two rows are still to build', async () => {
      const run = await runIntake(
        {},
        {
          check: TWO_ROWS,
          'check after fix': TWO_ROWS,
          refute: TWO_ROW_VERDICTS
        }
      )

      expect(promptOf(run, 'refute')).toContain(
        '- split inc-001: holds, wrong\n- split inc-002: holds, wrong'
      )
    })

    test('asks for no split verdict when one row is still to build', async () => {
      const run = await runIntake()

      expect(promptOf(run, 'refute')).not.toContain('- split ')
    })
  })

  describe('the sources', () => {
    test('returns an escalation and no rows after the status agent alone when a source is another kind', async () => {
      const run = await runIntake(
        {},
        {
          status: statusWith({
            sources: [
              TICKET_SOURCE,
              { id: 'confluence:77', kind: 'confluence' }
            ]
          })
        }
      )

      expect(labelsOf(run)).toEqual(['status'])
      expect(run.result).toMatchObject({
        stopped: null,
        ticket: 'EUDPA-100',
        rowsToBuild: [],
        escalation: { signals: ['another requirement source'] }
      })
      expect(run.result.escalation.reason).toContain(
        'confluence:77 (confluence)'
      )
    })

    test('stops before any think agent, naming what it found, when there is no ticket source', async () => {
      const run = await runIntake(
        {},
        { status: statusWith({ sources: [REPO_SOURCE] }) }
      )

      expect(labelsOf(run)).toEqual(['status'])
      expect(run.result.stopped).toEqual({
        reason: 'ticket-source',
        detail:
          'shared/demo/sources.json must hold exactly one ticket source. It holds 0: repo:tests (repo)'
      })
    })

    test('stops when a snapshot fails for a reason other than there being no backlog', async () => {
      const run = await runIntake(
        {},
        {
          status: statusWith({
            snapshotNotFound: false,
            problems: ['backlog.json is not JSON.']
          })
        }
      )

      expect(run.result.stopped).toEqual({
        reason: 'snapshot-failed',
        detail:
          'tim distil backlog-snapshot could not save the backlog as it stands: backlog.json is not JSON.'
      })
    })
  })

  describe('an escalation', () => {
    const ESCALATION = {
      signals: ['spike'],
      reason: 'Even the set of options is unknown.'
    }

    test('is returned with no rows and no refute when the check relays it', async () => {
      const escalated = checkRelay({
        intake: intakeSummary({
          readiness: 'SPIKE REQUIRED',
          escalation: ESCALATION,
          rowsToBuild: [],
          rowsToBuildCount: 0
        })
      })

      const run = await runIntake({}, { check: escalated })

      expect(labelsOf(run)).toEqual(['status', 'read', 'check'])
      expect(run.result).toMatchObject({
        stopped: null,
        readiness: 'SPIKE REQUIRED',
        rowsToBuild: [],
        escalation: ESCALATION
      })
    })
  })

  describe('the relays', () => {
    const SHORT_CHECK = checkRelay({
      intake: intakeSummary({ statementIds: ['AC1'], statementCount: 2 })
    })

    test('asks the check again once when it relays fewer statement ids than it counted', async () => {
      const run = await runIntake(
        {},
        { check: SHORT_CHECK, 'check again': checkRelay() }
      )

      expect(labelsOf(run)).toEqual([
        'status',
        'read',
        'check',
        'check again',
        'refute'
      ])
      expect(run.logs).toContain(
        'ticket-intake: check: the check relayed 1 statement ids, but counted 2. Asking again'
      )
    })

    test('stops naming the mismatch when the check still relays fewer than it counted', async () => {
      const run = await runIntake(
        {},
        { check: SHORT_CHECK, 'check again': SHORT_CHECK }
      )

      expect(run.result.stopped).toEqual({
        reason: 'check-relay-mismatch',
        detail:
          'the check relayed 1 statement ids, but counted 2, even when asked again'
      })
    })

    test.each([
      [
        'rows to build',
        checkRelay({
          intake: intakeSummary({ rowsToBuild: [], rowsToBuildCount: 1 })
        }),
        'the check relayed 0 rows to build, but counted 1'
      ],
      [
        'questions',
        checkRelay({
          intake: intakeSummary({ questions: [], questionCount: 1 })
        }),
        'the check relayed 0 questions, but counted 1'
      ]
    ])(
      'stops when the check relays fewer %s than it counted',
      async (_name, relay, problem) => {
        const run = await runIntake({}, { check: relay, 'check again': relay })

        expect(run.result.stopped.detail).toContain(problem)
      }
    )

    test('asks the refuting agent again once when it gives no verdict for a relayed id', async () => {
      const missing = {
        ...HOLDING,
        verdicts: HOLDING.verdicts.filter((entry) => entry.id !== 'AC2')
      }

      const run = await runIntake(
        {},
        { refute: missing, 'refute again': HOLDING }
      )

      expect(labelsOf(run)).toEqual([
        'status',
        'read',
        'check',
        'refute',
        'refute again'
      ])
      expect(promptOf(run, 'refute again')).toContain(
        '- no verdict for statement:AC2'
      )
    })

    test('stops naming the id when the refuting agent still gives no verdict for it', async () => {
      const missing = {
        ...HOLDING,
        verdicts: HOLDING.verdicts.filter((entry) => entry.id !== 'AC2')
      }

      const run = await runIntake(
        {},
        { refute: missing, 'refute again': missing }
      )

      expect(run.result.stopped).toEqual({
        reason: 'refute-incomplete',
        detail:
          "the refuting agent's verdicts were incomplete after being asked again: no verdict for statement:AC2"
      })
    })
  })

  describe('the fix', () => {
    test('stops naming the verdict when the fixer leaves one unanswered', async () => {
      const run = await runIntake(
        {},
        { refute: WRONG_ROW, fix: { ...FIXED, answers: [] } }
      )

      expect(run.result.stopped).toEqual({
        reason: 'fix-incomplete',
        detail: 'the fixer left these verdicts unanswered: row:inc-001'
      })
    })

    test('stops with every problem line when the second check is still out of shape', async () => {
      const problems = [
        'inc-001 criterion has no ticket, repo or ruling provenance bracket at its end: "The list is shown."',
        'Statement AC2 is covered by inc-099, which is not in the backlog.'
      ]
      const stillWrong = checkRelay({
        checkOk: false,
        checkProblems: problems,
        intake: null
      })

      const run = await runIntake(
        {},
        { refute: WRONG_ROW, 'check after fix': stillWrong }
      )

      expect(run.result.stopped).toEqual({
        reason: 'out-of-shape',
        detail: `the backlog is still out of shape after one fix, with 2 problems:\n${problems.join('\n')}`
      })
    })

    test('returns an escalation the fixer recorded', async () => {
      const escalated = checkRelay({
        intake: intakeSummary({
          escalation: {
            signals: ['too many rows'],
            reason: 'Five rows remain.'
          },
          rowsToBuild: [],
          rowsToBuildCount: 0
        })
      })

      const run = await runIntake(
        {},
        { refute: WRONG_ROW, 'check after fix': escalated }
      )

      expect(run.result).toMatchObject({
        stopped: null,
        rowsToBuild: [],
        escalation: { signals: ['too many rows'] }
      })
    })
  })

  describe('a rerun', () => {
    const RERUN_STATUS = statusWith({
      hadBacklog: true,
      snapshotNotFound: false
    })

    test('has the check compare the backlog with the one saved at status', async () => {
      const run = await runIntake({}, { status: RERUN_STATUS })

      expect(promptOf(run, 'check')).toContain(
        'tim distil backlog-snapshot shared/demo --compare-to before --workspace ~/ws --json'
      )
    })

    test('sends a removed row to the fixer as a problem, and stops naming it when it is still removed', async () => {
      const removed = checkRelay({ removed: ['inc-002'] })

      const run = await runIntake(
        {},
        { status: RERUN_STATUS, check: removed, 'check after fix': removed }
      )

      expect(promptOf(run, 'fix')).toContain(
        '- backlog.json no longer has inc-002. Keep every existing row id.'
      )
      expect(run.result.stopped).toEqual({
        reason: 'out-of-shape',
        detail:
          'the backlog is still out of shape after one fix, with 1 problems:\nbacklog.json no longer has inc-002. Keep every existing row id.'
      })
    })
  })
})
