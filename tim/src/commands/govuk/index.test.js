import { afterEach, describe, expect, test } from 'vitest'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { ERROR, OK, USAGE } from '../../constants/exitCodes.js'
import { recordTimRun } from '../../test-support/bash-golden-harness.js'
import {
  asTimStartHint,
  plansCases,
  plansRefusals,
  readGovukGolden,
  renderCases,
  renderRefusals,
  RUN_ID,
  stageGovukWorkspace,
  summariesCases,
  summariesRefusals
} from '../../govuk/__fixtures__/govuk-workspace.js'

const golden = readGovukGolden()

const isJsonCase = (args) => args.includes('--json')

const textCasesOf = (cases) => cases.filter(({ args }) => !isJsonCase(args))

const jsonCasesOf = (cases) => cases.filter(({ args }) => isJsonCase(args))

const caseNamesOf = (cases) => cases.map(({ name }) => name)

const goldenTextRunsOf = (goldenRuns) =>
  goldenRuns.filter(({ input }) => !isJsonCase(input))

const goldenJsonRunsOf = (goldenRuns) =>
  goldenRuns.filter(
    ({ input, exitCode }) => isJsonCase(input) && exitCode === OK
  )

const goldenCaseNamesOf = (goldenRuns) =>
  goldenRuns.map(({ case: name }) => name)

const goldenRunOf = (goldenRuns, caseName) =>
  goldenRuns.find(({ case: name }) => name === caseName)

const bashRefusalAsEnvelopeError = (stderr) => stderr.replace(/\n$/, '')

const asTimArgs = (bashArgs) =>
  bashArgs.map((arg) => (arg === '--version' ? '--govuk-version' : arg))

const recordCase = async (command, { name, args }) => ({
  case: name,
  input: args,
  ...(await recordTimRun(staged, ['govuk', command, ...asTimArgs(args)]))
})

const withTimStartHint = (goldenRun) => ({
  ...goldenRun,
  stderr: asTimStartHint(goldenRun.stderr)
})

const envelopeResultOf = ({ case: name, exitCode, stdout }) => ({
  case: name,
  exitCode,
  result: JSON.parse(stdout).result
})

const goldenResultOf = ({ case: name, exitCode, stdout }) => ({
  case: name,
  exitCode,
  result: stdout === '' ? [] : JSON.parse(stdout)
})

let staged

afterEach(() => staged?.remove())

describe('tim govuk plans matches list-plans.sh and upgrade-status.sh', () => {
  const textCases = textCasesOf([...plansCases, ...plansRefusals])
  const jsonCases = jsonCasesOf(plansCases)

  test('Should cover every case the scripts were recorded on', () => {
    expect(caseNamesOf(textCases)).toEqual(
      goldenCaseNamesOf(goldenTextRunsOf(golden.plans))
    )
    expect(caseNamesOf(textCases)).toEqual(
      goldenCaseNamesOf(goldenTextRunsOf(golden.status))
    )
    expect(caseNamesOf(jsonCases)).toEqual(
      goldenCaseNamesOf(goldenJsonRunsOf(golden.plans))
    )
  })

  test.each(textCases)(
    'Should print the recorded text for $name',
    async (plansCase) => {
      staged = stageGovukWorkspace()

      const run = await recordCase('plans', plansCase)

      expect(run).toEqual(
        withTimStartHint(goldenRunOf(golden.plans, plansCase.name))
      )
      expect(run).toEqual(
        withTimStartHint(goldenRunOf(golden.status, plansCase.name))
      )
    }
  )

  test.each(jsonCases)(
    'Should give the recorded JSON as the envelope result for $name',
    async (plansCase) => {
      staged = stageGovukWorkspace()

      const run = await recordCase('plans', plansCase)

      expect(envelopeResultOf(run)).toEqual(
        goldenResultOf(goldenRunOf(golden.plans, plansCase.name))
      )
    }
  )

  test('Should refuse an unknown filter with an error envelope and exit 1', async () => {
    staged = stageGovukWorkspace()

    const run = await recordTimRun(staged, [
      'govuk',
      'plans',
      '--run-id',
      RUN_ID,
      '--filter',
      'later',
      '--json'
    ])

    expect(run.exitCode).toBe(ERROR)
    expect(JSON.parse(run.stdout).errors).toEqual([
      {
        code: 'USAGE',
        message: bashRefusalAsEnvelopeError(
          goldenRunOf(golden.plans, 'unknown filter').stderr
        )
      }
    ])
  })
})

describe('tim govuk summaries matches list-plan-summaries.sh', () => {
  const textCases = textCasesOf([...summariesCases, ...summariesRefusals])
  const jsonCases = jsonCasesOf(summariesCases)

  test('Should cover every case the script was recorded on', () => {
    expect(caseNamesOf(textCases)).toEqual(
      goldenCaseNamesOf(goldenTextRunsOf(golden.summaries))
    )
    expect(caseNamesOf(jsonCases)).toEqual(
      goldenCaseNamesOf(goldenJsonRunsOf(golden.summaries))
    )
  })

  test.each(textCases)(
    'Should print the recorded tab-separated lines for $name',
    async (summariesCase) => {
      staged = stageGovukWorkspace()

      const run = await recordCase('summaries', summariesCase)

      expect(run).toEqual(
        withTimStartHint(goldenRunOf(golden.summaries, summariesCase.name))
      )
    }
  )

  test.each(jsonCases)(
    'Should give the recorded rows as the envelope result for $name',
    async (summariesCase) => {
      staged = stageGovukWorkspace()

      const run = await recordCase('summaries', summariesCase)

      expect(envelopeResultOf(run)).toEqual(
        goldenResultOf(goldenRunOf(golden.summaries, summariesCase.name))
      )
    }
  )

  test('Should print nothing and exit 0 for an empty run folder', async () => {
    staged = stageGovukWorkspace()
    mkdirSync(join(staged.root, 'workareas/govuk-upgrades/EUDPA-302'))

    const run = await recordTimRun(staged, [
      'govuk',
      'summaries',
      '--run-id',
      'EUDPA-302'
    ])

    expect(run).toEqual({ exitCode: OK, stdout: '', stderr: '' })
  })
})

describe('tim govuk render-plan matches render-version-plan.sh', () => {
  const cases = [...renderCases, ...renderRefusals]

  test('Should cover every case the script was recorded on', () => {
    expect(caseNamesOf(cases)).toEqual(goldenCaseNamesOf(golden.render))
  })

  test.each(cases)(
    'Should print the recorded markdown for $name',
    async (renderCase) => {
      staged = stageGovukWorkspace()

      const run = await recordCase('render-plan', renderCase)

      expect(run).toEqual(goldenRunOf(golden.render, renderCase.name))
    }
  )

  test('Should give the markdown as the envelope result with --json', async () => {
    staged = stageGovukWorkspace()
    const [{ args }] = renderCases

    const run = await recordTimRun(staged, [
      'govuk',
      'render-plan',
      ...asTimArgs(args),
      '--json'
    ])

    expect(JSON.parse(run.stdout).result).toEqual({
      markdown: golden.render[0].stdout.replace(/\n$/, '')
    })
  })

  test('Should refuse a missing --govuk-version with exit 2', async () => {
    staged = stageGovukWorkspace()

    const run = await recordTimRun(staged, [
      'govuk',
      'render-plan',
      '--run-id',
      RUN_ID,
      '--repo',
      'trade-imports-animals-admin'
    ])

    expect(run).toEqual({
      exitCode: USAGE,
      stdout: '',
      stderr: 'Missing --govuk-version\n'
    })
  })
})
