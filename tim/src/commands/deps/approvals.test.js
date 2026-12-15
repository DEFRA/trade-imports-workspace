import { describe, test, expect, afterEach } from 'vitest'
import { rmSync } from 'node:fs'
import { z } from 'zod'
import { renderApprovalsText } from './approvals.js'
import { approvedChangeSchema } from '../../deps/dependency-sets.js'
import { runTimInWorkspace, envelopeOf } from '../../test-support/tim-cli.js'
import {
  MOJ_SASS_IMPORTER_APPROVAL,
  SPRINGDOC_APPROVAL,
  createDepsWorkspace,
  fixtureDependencySetsApproving
} from '../../test-support/deps-workspace.js'

const approvalsEnvelope = z.object({
  ok: z.literal(true),
  schema_version: z.literal(1),
  result: z.object({ approvedChanges: z.array(approvedChangeSchema) }).strict()
})

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const runApprovals = (...args) =>
  runTimInWorkspace(root, ['deps', 'approvals', ...args, '--json'])

const approvingBoth = () =>
  createDepsWorkspace({
    dependencySets: fixtureDependencySetsApproving([
      MOJ_SASS_IMPORTER_APPROVAL,
      SPRINGDOC_APPROVAL
    ])
  })

describe('tim deps approvals', () => {
  test('Should list the approved change that covers the package, version and repo as JSON', async () => {
    root = approvingBoth()

    const run = await runApprovals(
      '@ministryofjustice/frontend',
      '--to',
      '13.0.0',
      '--repo',
      'trade-imports-animals-frontend'
    )

    expect({
      exitCode: run.exitCode,
      result: approvalsEnvelope.parse(envelopeOf(run)).result
    }).toEqual({
      exitCode: 0,
      result: { approvedChanges: [MOJ_SASS_IMPORTER_APPROVAL] }
    })
  })

  test('Should list none for a version outside every approved range', async () => {
    root = approvingBoth()

    const run = await runApprovals(
      '@ministryofjustice/frontend',
      '--to',
      '14.0.0'
    )

    expect(approvalsEnvelope.parse(envelopeOf(run)).result).toEqual({
      approvedChanges: []
    })
  })

  test('Should refuse a version that is not exact as a usage error', async () => {
    root = approvingBoth()

    const run = await runApprovals('--to', '13.x')

    expect({ exitCode: run.exitCode, errors: envelopeOf(run).errors }).toEqual({
      exitCode: 2,
      errors: [
        {
          code: 'USAGE',
          message:
            '--to must be an exact version, such as 13.0.0. You gave "13.x".'
        }
      ]
    })
  })
})

describe('#renderApprovalsText', () => {
  test('Should say when no approved change matches', () => {
    expect(renderApprovalsText({ approvedChanges: [] })).toBe(
      'No approved changes match.'
    )
  })

  test('Should give each approved change its versions, approver, date, repos, change, in-place text and reason', () => {
    const text = renderApprovalsText({
      approvedChanges: [MOJ_SASS_IMPORTER_APPROVAL]
    })

    expect(text).toBe(
      [
        '@ministryofjustice/frontend 13.x, approved by Sam Farrington on 2026-12-15',
        '  Repos: trade-imports-animals-frontend',
        `  Change: ${MOJ_SASS_IMPORTER_APPROVAL.change}`,
        '  In place when the repo holds: new NodePackageImporter()',
        `  ${MOJ_SASS_IMPORTER_APPROVAL.reason}`
      ].join('\n')
    )
  })
})
