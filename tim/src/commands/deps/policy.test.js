import { describe, test, expect, afterEach } from 'vitest'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { renderPolicyText } from './policy.js'
import { runTimInWorkspace, envelopeOf } from '../../test-support/tim-cli.js'
import { holdSchema } from '../../deps/dependency-sets.js'
import {
  AXE_HOLD,
  createDepsWorkspace,
  fixtureDependencySetsHolding
} from '../../test-support/deps-workspace.js'
import {
  BRANCH,
  commitAll,
  createRepoOnBranchFromMain
} from '../../test-support/branched-repo.js'
import { depsCheckoutPath } from '../../deps/checkout.js'

const FRONTEND = 'trade-imports-animals-frontend'

const lockfileWithGlobAsking = (range) =>
  JSON.stringify({
    lockfileVersion: 3,
    packages: {
      '': { devDependencies: { glob: '^11.0.0' } },
      'node_modules/glob': { dependencies: { minimatch: range } },
      'node_modules/minimatch': { version: '10.2.6' }
    }
  })

const envelopeSchema = z.object({
  ok: z.literal(true),
  schema_version: z.literal(1),
  result: z
    .object({
      package: z.string(),
      from: z.string(),
      to: z.string(),
      jump: z.enum(['major', 'minor', 'patch', 'prerelease']),
      set: z.string().nullable(),
      scope: z.enum(['repo', 'cross-repo']).nullable(),
      hold: holdSchema.nullable(),
      policy: z.enum(['ci-is-enough', 'changelog-driven', 'held']),
      reason: z.string(),
      parents: z
        .array(z.object({ package: z.string(), range: z.string() }).strict())
        .nullable()
    })
    .strict()
})

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const runPolicy = (...args) =>
  runTimInWorkspace(root, ['deps', 'policy', ...args, '--json'])

describe('tim deps policy', () => {
  test('Should print the policy of a set member as JSON', async () => {
    root = createDepsWorkspace()

    const run = await runPolicy(
      'govuk-frontend',
      '--from',
      '6.5.0',
      '--to',
      '6.6.0'
    )

    const { set, policy } = envelopeSchema.parse(envelopeOf(run)).result
    expect({ exitCode: run.exitCode, set, policy }).toEqual({
      exitCode: 0,
      set: 'govuk-frontend',
      policy: 'changelog-driven'
    })
  })

  test.each([
    ['trade-imports-animals-frontend', 'held'],
    ['tim', 'ci-is-enough']
  ])(
    'Should count a hold only in the repo --repo %s names, giving %s',
    async (repo, expected) => {
      root = createDepsWorkspace({
        dependencySets: fixtureDependencySetsHolding([AXE_HOLD])
      })

      const run = await runPolicy(
        AXE_HOLD.package,
        '--from',
        '4.13.0',
        '--to',
        '4.14.0',
        '--repo',
        repo
      )

      const { policy } = envelopeSchema.parse(envelopeOf(run)).result
      expect({ exitCode: run.exitCode, policy }).toEqual({
        exitCode: 0,
        policy: expected
      })
    }
  )

  test.each([
    ['^10.0.0 || ^11.0.0', 'ci-is-enough'],
    ['^10.0.0', 'changelog-driven']
  ])(
    'Should read the parents of a package no package.json names from the lockfile on origin/main, giving glob asking for %s %s',
    async (range, expected) => {
      root = createDepsWorkspace()
      await createRepoOnBranchFromMain(depsCheckoutPath(root, FRONTEND), {
        'package.json': '{}',
        'package-lock.json': lockfileWithGlobAsking(range)
      })

      const run = await runPolicy(
        'minimatch',
        '--from',
        '10.2.6',
        '--to',
        '11.0.18',
        '--repo',
        FRONTEND
      )

      const { policy, parents } = envelopeSchema.parse(envelopeOf(run)).result
      expect({ exitCode: run.exitCode, policy, parents }).toEqual({
        exitCode: 0,
        policy: expected,
        parents: [{ package: 'glob', range }]
      })
    }
  )

  test('Should read the lockfile at the ref --ref names', async () => {
    root = createDepsWorkspace()
    const checkout = depsCheckoutPath(root, FRONTEND)
    await createRepoOnBranchFromMain(checkout, {
      'package.json': '{}',
      'package-lock.json': lockfileWithGlobAsking('^10.0.0')
    })
    writeFileSync(
      join(checkout, 'package-lock.json'),
      lockfileWithGlobAsking('^11.0.0')
    )
    await commitAll(checkout, 'glob 11')

    const run = await runPolicy(
      'minimatch',
      '--from',
      '10.2.6',
      '--to',
      '11.0.18',
      '--repo',
      FRONTEND,
      '--ref',
      BRANCH
    )

    expect(envelopeSchema.parse(envelopeOf(run)).result.policy).toBe(
      'ci-is-enough'
    )
  })

  test('Should refuse a missing --to as a usage error', async () => {
    root = createDepsWorkspace()

    const run = await runPolicy('lodash', '--from', '4.17.20')

    expect({ exitCode: run.exitCode, errors: envelopeOf(run).errors }).toEqual({
      exitCode: 2,
      errors: [{ code: 'USAGE', message: 'Give the target version with --to.' }]
    })
  })

  test('Should refuse a version range as a usage error', async () => {
    root = createDepsWorkspace()

    const run = await runPolicy(
      'lodash',
      '--from',
      '^4.17.20',
      '--to',
      '4.17.21'
    )

    expect({
      exitCode: run.exitCode,
      code: envelopeOf(run).errors[0].code
    }).toEqual({ exitCode: 2, code: 'USAGE' })
  })
})

describe('#renderPolicyText', () => {
  test('Should say the policy, the upgrade, the set and the reason', () => {
    const text = renderPolicyText({
      package: 'lodash',
      from: '4.16.0',
      to: '4.17.0',
      jump: 'minor',
      set: null,
      scope: null,
      policy: 'ci-is-enough',
      reason: 'lodash is in no set, and a minor upgrade needs only green CI.'
    })

    expect(text).toBe(
      [
        'lodash 4.16.0 to 4.17.0: ci-is-enough',
        'Upgrade: minor',
        'Set: none',
        'lodash is in no set, and a minor upgrade needs only green CI.'
      ].join('\n')
    )
  })
})
