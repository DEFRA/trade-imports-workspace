import { rmSync } from 'node:fs'
import { afterEach, describe, expect, test } from 'vitest'
import { z } from 'zod'
import {
  NODE_SET_REPO,
  createNodeSetWorkspace
} from '../../test-support/node-set-workspace.js'
import { envelopeOf, runTimInWorkspace } from '../../test-support/tim-cli.js'
import { renderCheckText } from './check.js'

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const UNPINNED_WORKFLOW = '      - uses: actions/checkout@v7\n'

const workspaceWithWorkflow = (workflow) =>
  createNodeSetWorkspace({
    repoFiles: { '.github/workflows/check-pull-request.yml': workflow }
  })

const checkEnvelopeSchema = z.object({
  ok: z.literal(true),
  result: z.object({
    repo: z.string(),
    ref: z.string().nullable(),
    checks: z.array(z.string()),
    findings: z.array(
      z.object({
        check: z.string(),
        file: z.string(),
        line: z.number(),
        text: z.string(),
        message: z.string()
      })
    )
  })
})

describe('tim deps check', () => {
  test('Should list each finding as JSON and exit 1', async () => {
    ;({ root } = await workspaceWithWorkflow(UNPINNED_WORKFLOW))

    const run = await runTimInWorkspace(root, [
      'deps',
      'check',
      NODE_SET_REPO,
      '--json'
    ])

    const { result } = checkEnvelopeSchema.parse(envelopeOf(run))
    expect({
      exitCode: run.exitCode,
      findings: result.findings.map(({ check, file, line }) => ({
        check,
        file,
        line
      }))
    }).toEqual({
      exitCode: 1,
      findings: [
        {
          check: 'action-refs',
          file: '.github/workflows/check-pull-request.yml',
          line: 1
        }
      ]
    })
  })

  test('Should say it found nothing and exit 0 for a repo with no findings', async () => {
    ;({ root } = await workspaceWithWorkflow('jobs: {}\n'))

    const run = await runTimInWorkspace(root, [
      'deps',
      'check',
      NODE_SET_REPO,
      '--only',
      'action-refs'
    ])

    expect({ exitCode: run.exitCode, stdout: run.stdout }).toEqual({
      exitCode: 0,
      stdout: `${NODE_SET_REPO}: no findings from action-refs.`
    })
  })

  test('Should refuse a check it does not have as a usage error', async () => {
    ;({ root } = await workspaceWithWorkflow('jobs: {}\n'))

    const run = await runTimInWorkspace(root, [
      'deps',
      'check',
      NODE_SET_REPO,
      '--only',
      'licences'
    ])

    expect({ exitCode: run.exitCode, stderr: run.stderr }).toEqual({
      exitCode: 2,
      stderr:
        'Give --only as one of overrides, set-ranges, action-refs, stack-images, unmoved-pins, dockerfile-npm.'
    })
  })
})

describe('#renderCheckText', () => {
  test('Should print the repo, the ref, how many findings and a line for each', () => {
    const text = renderCheckText({
      repo: 'trade-imports-routing-proxy',
      ref: 'origin/main',
      checks: ['overrides', 'action-refs'],
      findings: [
        {
          check: 'action-refs',
          file: '.github/workflows/publish.yml',
          line: 12,
          text: 'uses: actions/checkout@v7',
          message: 'actions/checkout@v7 is not pinned to a full commit SHA.'
        }
      ]
    })

    expect(text).toBe(
      [
        'trade-imports-routing-proxy at origin/main: 1 findings from overrides, action-refs:',
        '  .github/workflows/publish.yml:12 (action-refs): actions/checkout@v7 is not pinned to a full commit SHA.'
      ].join('\n')
    )
  })
})
