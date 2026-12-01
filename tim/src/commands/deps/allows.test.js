import { readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { z } from 'zod'
import { envelopeOf, runTimInWorkspace } from '../../test-support/tim-cli.js'
import {
  CROSS_SPAWN_ALLOW,
  createDepsWorkspace,
  fixtureDependencySetsAllowing,
  writeAuditCi
} from '../../test-support/deps-workspace.js'
import { localDateOf } from '../../deps/holds.js'
import { renderAllowText, renderAuditCiText } from './allows.js'

const FRONTEND = 'trade-imports-animals-frontend'
const AUDIT_CI_PATH = join('repos', FRONTEND, 'audit-ci.jsonc')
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
      firstFix: z.string(),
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

const startOfUtcDay = (moment) =>
  new Date(
    Date.UTC(moment.getUTCFullYear(), moment.getUTCMonth(), moment.getUTCDate())
  )

const utcDayOf = (moment) => moment.toISOString().slice(0, 10)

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

const workspaceAllowingCrossSpawn = () => {
  root = createDepsWorkspace({
    dependencySets: fixtureDependencySetsAllowing([CROSS_SPAWN_ALLOW])
  })
  writeAuditCi(root, FRONTEND)
}

describe('tim deps allow', () => {
  test('Should record the allow dated today, ending on the first UTC day at least 10 days after the fix came out', async () => {
    root = createDepsWorkspace()
    writeAuditCi(root, FRONTEND)
    const yesterday = new Date(startOfUtcDay(new Date()).getTime() - DAY_MS)
    const publishedAt = new Date(yesterday.getTime() + DAY_MS / 2)
    registry = await startRegistryPublishing(publishedAt.toISOString())

    const run = await runTimInWorkspace(root, allowArgs, { env: registry.env })

    const allow = {
      ...CROSS_SPAWN_ALLOW,
      since: localDateOf(new Date()),
      expiry: utcDayOf(new Date(yesterday.getTime() + 11 * DAY_MS))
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
        firstFix: '7.1.0',
        installableFrom: new Date(
          publishedAt.getTime() + 7 * DAY_MS
        ).toISOString(),
        regenerate: [FRONTEND]
      },
      onDisk: [allow]
    })
  })

  test('Should round the expiry up to the next UTC day when run in a timezone far ahead of UTC', async () => {
    root = createDepsWorkspace()
    writeAuditCi(root, FRONTEND)
    const today = startOfUtcDay(new Date())
    const lateYesterday = new Date(today.getTime() - 30 * 60 * 1000)
    registry = await startRegistryPublishing(lateYesterday.toISOString())

    const run = await runTimInWorkspace(root, allowArgs, {
      env: { ...registry.env, TZ: 'Pacific/Kiritimati' }
    })

    expect({
      exitCode: run.exitCode,
      expiry: envelopeOf(run).result.allow.expiry
    }).toEqual({
      exitCode: 0,
      expiry: utcDayOf(new Date(today.getTime() + 10 * DAY_MS))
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

  test('Should exit 2 when the advisory already has an allow', async () => {
    workspaceAllowingCrossSpawn()
    registry = await startRegistryPublishing(daysAgo(1).toISOString())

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
        (arg) => ![CROSS_SPAWN_ALLOW.owner, '--owner'].includes(arg)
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
  test('Should exit 1 on --check, saying to regenerate, when the file lacks an allowed entry', async () => {
    workspaceAllowingCrossSpawn()

    const run = await runTimInWorkspace(root, [
      'deps',
      'audit-ci',
      FRONTEND,
      '--check'
    ])

    expect({ exitCode: run.exitCode, stdout: run.stdout.trim() }).toEqual({
      exitCode: 1,
      stdout: `${AUDIT_CI_PATH} does not match the allows. Run the command with --write to regenerate it.`
    })
  })

  test('Should report written false the second time --write runs', async () => {
    workspaceAllowingCrossSpawn()

    const first = await runDeps('audit-ci', FRONTEND, '--write')
    const second = await runDeps('audit-ci', FRONTEND, '--write')

    expect(
      [first, second].map((run) => envelopeOf(run).result.written)
    ).toEqual([true, false])
  })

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
      firstFix: '7.1.1',
      installableFrom: '2026-12-05T18:48:48.000Z',
      regenerate: [FRONTEND]
    })

    expect(text).toBe(
      [
        'Allowed GHSA-ghv9-86vm-4v8m in cross-spawn until 2026-12-09 in config/dependency-sets.json.',
        'Regenerate the audit-ci config of each repo it covers:',
        `  tim deps audit-ci ${FRONTEND} --write`,
        'npm will install cross-spawn 7.1.1 from 2026-12-05T18:48:48.000Z. Then bump cross-spawn to it and run:',
        '  tim deps lift GHSA-ghv9-86vm-4v8m'
      ].join('\n')
    )
  })
})

describe('#renderAuditCiText', () => {
  test.each([
    [{ mode: 'print', content: '{}\n' }, '{}'],
    [{ mode: 'write', written: true }, `Wrote ${AUDIT_CI_PATH}.`],
    [
      { mode: 'write', written: false },
      `${AUDIT_CI_PATH} is already up to date.`
    ],
    [{ mode: 'check', upToDate: true }, `${AUDIT_CI_PATH} matches the allows.`],
    [
      { mode: 'check', upToDate: false },
      `${AUDIT_CI_PATH} does not match the allows. Run the command with --write to regenerate it.`
    ]
  ])('Should report %o as %s', (result, expected) => {
    expect(renderAuditCiText({ path: AUDIT_CI_PATH, ...result })).toBe(expected)
  })
})
