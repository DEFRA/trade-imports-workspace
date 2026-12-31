import { describe, expect, test } from 'vitest'
import { unpinnedActionRefsIn } from './action-refs.js'

const SHA = 'df8fcbf68e4d0aa897a60b23717c13dec6bfe079'
const ALLOWED = ['DEFRA/cdp-build-action', 'DEFRA/trade-imports-workspace']

const workflowOf = (lines) => ({
  file: '.github/workflows/check.yml',
  text: `${lines.join('\n')}\n`
})

const messagesOf = (findings) =>
  findings.map(({ line, message }) => ({ line, message }))

describe('#unpinnedActionRefsIn', () => {
  test('Should name a tag, a branch other than an allowed @main and a SHA with no version comment', () => {
    const workflow = workflowOf([
      'jobs:',
      '  build:',
      '    steps:',
      '      - uses: actions/checkout@v7',
      '      - uses: SonarSource/sonarqube-scan-action@master',
      `      - uses: anothrNick/github-tag-action@${SHA}`,
      '      - uses: DEFRA/trade-imports-performance-tests/.github/workflows/smoke.yml@main'
    ])

    const findings = unpinnedActionRefsIn(workflow, ALLOWED)

    expect(messagesOf(findings)).toEqual([
      {
        line: 4,
        message:
          'actions/checkout@v7 is not pinned to a full commit SHA. Pin the SHA with its release as a comment, such as "@<40-character SHA> # v1.2.3". Only DEFRA/cdp-build-action and DEFRA/trade-imports-workspace may use @main.'
      },
      {
        line: 5,
        message:
          'SonarSource/sonarqube-scan-action@master is not pinned to a full commit SHA. Pin the SHA with its release as a comment, such as "@<40-character SHA> # v1.2.3". Only DEFRA/cdp-build-action and DEFRA/trade-imports-workspace may use @main.'
      },
      {
        line: 6,
        message: `anothrNick/github-tag-action@${SHA} has no version comment. Add the release the SHA is, such as "# v1.2.3".`
      },
      {
        line: 7,
        message:
          'DEFRA/trade-imports-performance-tests/.github/workflows/smoke.yml@main is not pinned to a full commit SHA. Pin the SHA with its release as a comment, such as "@<40-character SHA> # v1.2.3". Only DEFRA/cdp-build-action and DEFRA/trade-imports-workspace may use @main.'
      }
    ])
  })

  test('Should accept a SHA with a version comment, an allowed @main, a local action, a Docker image and a commented-out step', () => {
    const workflow = workflowOf([
      `      - uses: SonarSource/sonarqube-scan-action@${SHA} # v9.0.0`,
      `        uses: "actions/checkout@${SHA}" #v7.0.1`,
      '        uses: DEFRA/cdp-build-action/build@main',
      '    uses: DEFRA/trade-imports-workspace/.github/workflows/e2e-tests.yml@main',
      '        uses: ./.github/workflows/sonarcloud.yml',
      '        uses: docker://alpine:3.21',
      '#        uses: SonarSource/sonarqube-scan-action@v5'
    ])

    expect(unpinnedActionRefsIn(workflow, ALLOWED)).toEqual([])
  })

  test('Should give the file, line and text of each finding, and say no repo may use @main when none is allowed', () => {
    const workflow = workflowOf([
      '      - uses: DEFRA/cdp-build-action/build@main'
    ])

    expect(unpinnedActionRefsIn(workflow, [])).toEqual([
      {
        check: 'action-refs',
        file: '.github/workflows/check.yml',
        line: 1,
        text: '- uses: DEFRA/cdp-build-action/build@main',
        message:
          'DEFRA/cdp-build-action/build@main is not pinned to a full commit SHA. Pin the SHA with its release as a comment, such as "@<40-character SHA> # v1.2.3". No action may use @main.'
      }
    ])
  })
})
