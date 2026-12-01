import { readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { z } from 'zod'
import { envelopeOf, runTimInWorkspace } from '../../test-support/tim-cli.js'
import {
  CROSS_SPAWN_ALLOW,
  createDepsWorkspace,
  writeAuditCi
} from '../../test-support/deps-workspace.js'
import { localDateOf } from '../../deps/holds.js'
import { renderAllowText, renderAuditCiText } from './allows.js'

const FRONTEND = 'trade-imports-animals-frontend'
const DAY_MS = 24 * 60 * 60 * 1000

const allowShape = z
  .object({
    advisory: z.string(),
    package: z.string(),
    fixedIn: z.string(),
    repos: z.array(z.string()),
    reason: z.string(),
    owner: z.string(),
    link: z.string().optional(),
    since: z.string(),
    expiry: z.string()
  })
  .strict()

const allowEnvelope = z.object({
  ok: z.literal(true),
  schema_version: z.literal(1),
  result: z
    .object({
      allow: allowShape,
      replaced: allowShape.nullable(),
      installableFrom: z.string(),
      regenerate: z.array(z.string())
    })
    .strict()
})

let root
let registry

afterEach(async () => {
  await registry?.close()
  registry = undefined
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const startRegistryPublishing = async (publishedAt) => {
  const server = createServer((request, response) => {
    const known = request.url === '/cross-spawn'
    response.writeHead(known ? 200 : 404, {
      'content-type': 'application/json'
    })
    response.end(
      known ? JSON.stringify({ time: { '7.1.0': publishedAt } }) : '{}'
    )
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    env: {
      npm_config_registry: `http://127.0.0.1:${server.address().port}/`
    },
    close: () => new Promise((resolve) => server.close(resolve))
  }
}

const daysAgo = (days) => new Date(Date.now() - days * DAY_MS)

const allowArgs = [
  'deps',
  'allow',
  CROSS_SPAWN_ALLOW.advisory,
  '--package',
  CROSS_SPAWN_ALLOW.package,
  '--fixed-in',
  CROSS_SPAWN_ALLOW.fixedIn,
  '--repo',
  FRONTEND,
  '--reason',
  CROSS_SPAWN_ALLOW.reason,
  '--owner',
  CROSS_SPAWN_ALLOW.owner,
  '--link',
  CROSS_SPAWN_ALLOW.link,
  '--json'
]

const runDeps = (...args) =>
  runTimInWorkspace(root, ['deps', ...args, '--json'])

describe('tim deps allow', () => {
  test('Should record the allow dated today, ending 10 days after the fix came out', async () => {
    root = createDepsWorkspace()
    writeAuditCi(root, FRONTEND)
    const publishedAt = daysAgo(1)
    registry = await startRegistryPublishing(publishedAt.toISOString())

    const run = await runTimInWorkspace(root, allowArgs, { env: registry.env })

    const allow = {
      ...CROSS_SPAWN_ALLOW,
      since: localDateOf(new Date()),
      expiry: new Date(publishedAt.getTime() + 10 * DAY_MS).toISOString()
    }
    expect({
      exitCode: run.exitCode,
      result: allowEnvelope.parse(envelopeOf(run)).result,
      onDisk: JSON.parse(
        readFileSync(join(root, 'config', 'dependency-sets.json'), 'utf8')
      ).allows
    }).toEqual({
      exitCode: 0,
      result: {
        allow,
        replaced: null,
        installableFrom: new Date(
          publishedAt.getTime() + 7 * DAY_MS
        ).toISOString(),
        regenerate: [FRONTEND]
      },
      onDisk: [allow]
    })
  })

  test('Should exit 2 when the fix has cleared the cooldown', async () => {
    root = createDepsWorkspace()
    writeAuditCi(root, FRONTEND)
    registry = await startRegistryPublishing(daysAgo(8).toISOString())

    const run = await runTimInWorkspace(root, allowArgs, { env: registry.env })

    expect({
      exitCode: run.exitCode,
      code: envelopeOf(run).errors[0].code
    }).toEqual({ exitCode: 2, code: 'USAGE' })
  })

  test('Should refuse a missing --owner as a usage error', async () => {
    root = createDepsWorkspace()

    const run = await runTimInWorkspace(
      root,
      allowArgs.filter(
        (arg) => arg !== '--owner' && arg !== CROSS_SPAWN_ALLOW.owner
      )
    )

    expect({ exitCode: run.exitCode, errors: envelopeOf(run).errors }).toEqual({
      exitCode: 2,
      errors: [
        {
          code: 'USAGE',
          message: 'Give the person who owns the allow with --owner.'
        }
      ]
    })
  })
})

describe('tim deps audit-ci', () => {
  test('Should fail --check until the repo is regenerated after an allow', async () => {
    root = createDepsWorkspace()
    writeAuditCi(root, FRONTEND)
    registry = await startRegistryPublishing(daysAgo(1).toISOString())

    const before = await runDeps('audit-ci', FRONTEND, '--check')
    await runTimInWorkspace(root, allowArgs, { env: registry.env })
    const stale = await runDeps('audit-ci', FRONTEND, '--check')
    await runDeps('audit-ci', FRONTEND, '--write')
    const after = await runDeps('audit-ci', FRONTEND, '--check')

    expect([before.exitCode, stale.exitCode, after.exitCode]).toEqual([0, 1, 0])
  })

  test('Should fail --check again once the allow is lifted, until the repo is regenerated', async () => {
    root = createDepsWorkspace()
    writeAuditCi(root, FRONTEND)
    registry = await startRegistryPublishing(daysAgo(1).toISOString())
    await runTimInWorkspace(root, allowArgs, { env: registry.env })
    await runDeps('audit-ci', FRONTEND, '--write')

    const lift = await runDeps('lift', CROSS_SPAWN_ALLOW.advisory)
    const stale = await runDeps('audit-ci', FRONTEND, '--check')
    await runDeps('audit-ci', FRONTEND, '--write')
    const after = await runDeps('audit-ci', FRONTEND, '--check')

    expect({
      regenerate: envelopeOf(lift).result.regenerate,
      checks: [stale.exitCode, after.exitCode]
    }).toEqual({ regenerate: [FRONTEND], checks: [1, 0] })
  })

  test('Should refuse --write and --check together as a usage error', async () => {
    root = createDepsWorkspace()

    const run = await runDeps('audit-ci', FRONTEND, '--write', '--check')

    expect({ exitCode: run.exitCode, errors: envelopeOf(run).errors }).toEqual({
      exitCode: 2,
      errors: [{ code: 'USAGE', message: 'Give --write or --check, not both.' }]
    })
  })
})

describe('#renderAllowText', () => {
  test('Should say what was allowed, the command for each repo, and when to bump and lift', () => {
    const text = renderAllowText({
      allow: CROSS_SPAWN_ALLOW,
      replaced: null,
      installableFrom: '2026-12-05T18:48:48.000Z',
      regenerate: [FRONTEND]
    })

    expect(text).toBe(
      [
        'Allowed GHSA-ghv9-86vm-4v8m in cross-spawn until 2026-12-08T18:48:48.000Z in config/dependency-sets.json.',
        'Regenerate the audit-ci config of each repo it covers:',
        `  tim deps audit-ci ${FRONTEND} --write`,
        'npm will install cross-spawn 7.1.0 from 2026-12-05T18:48:48.000Z. Then bump cross-spawn to it and run:',
        '  tim deps lift GHSA-ghv9-86vm-4v8m'
      ].join('\n')
    )
  })

  test('Should say an allow was replaced', () => {
    const text = renderAllowText({
      allow: CROSS_SPAWN_ALLOW,
      replaced: CROSS_SPAWN_ALLOW,
      installableFrom: '2026-12-05T18:48:48.000Z',
      regenerate: [FRONTEND]
    })

    expect(text.split('\n')[0]).toBe(
      'Replaced the allow for GHSA-ghv9-86vm-4v8m in cross-spawn until 2026-12-08T18:48:48.000Z in config/dependency-sets.json.'
    )
  })
})

describe('#renderAuditCiText', () => {
  const path = join('repos', FRONTEND, 'audit-ci.jsonc')

  test.each([
    [{ mode: 'print', content: '{}\n' }, '{}'],
    [{ mode: 'write', written: true }, `Wrote ${path}.`],
    [{ mode: 'write', written: false }, `${path} is already up to date.`],
    [{ mode: 'check', upToDate: true }, `${path} matches the allows.`],
    [
      { mode: 'check', upToDate: false },
      `${path} does not match the allows. Run the command with --write to regenerate it.`
    ]
  ])('Should report %o as %s', (result, expected) => {
    expect(renderAuditCiText({ path, ...result })).toBe(expected)
  })
})
