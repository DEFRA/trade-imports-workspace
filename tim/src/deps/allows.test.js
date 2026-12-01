import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { closeHttpMocks, installHttpMocks } from '../test-support/http-mock.js'
import { createNpmRegistryClient } from '../clients/npm-registry-client.js'
import {
  CROSS_SPAWN_7_1_0_PUBLISHED,
  CROSS_SPAWN_ALLOW,
  HAND_WRITTEN_AUDIT_CI_TEXT,
  createDepsWorkspace,
  fixtureDependencySetsAllowing,
  writeAuditCi
} from '../test-support/deps-workspace.js'
import { allowAdvisory, isAdvisoryId, liftAllow } from './allows.js'
import { syncAuditCiConfig } from './audit-ci-file.js'
import { loadDependencySets } from './dependency-sets.js'
import { localDateOf } from './holds.js'

const REGISTRY = 'https://registry.npmjs.org'
const FRONTEND = 'trade-imports-animals-frontend'
const PROTOTYPE = 'trade-imports-plants-prototype'
const DAY_MS = 24 * 60 * 60 * 1000
const ONE_DAY_AFTER_RELEASE = new Date('2026-11-29T18:48:48.000Z')
const DEPENDENCY_SETS_PATH = join('config', 'dependency-sets.json')

const { since, expiry, ...CROSS_SPAWN_REQUEST } = CROSS_SPAWN_ALLOW

let root
let mockPool

beforeEach(() => {
  ;({ mockPool } = installHttpMocks())
})

afterEach(() => {
  closeHttpMocks()
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const registry = () => createNpmRegistryClient({ registry: REGISTRY })

const answerCrossSpawnTimes = (
  times = {
    '7.0.6': '2024-11-18T09:47:31.000Z',
    '7.1.0': CROSS_SPAWN_7_1_0_PUBLISHED
  }
) => mockPool(REGISTRY).get('/cross-spawn').reply(200, { time: times })

const allowCrossSpawn = (
  request = CROSS_SPAWN_REQUEST,
  now = ONE_DAY_AFTER_RELEASE
) => allowAdvisory({ workspaceRoot: root, request, now, registry: registry() })

const workspaceWithAuditCi = (options) => {
  root = createDepsWorkspace(options)
  writeAuditCi(root, FRONTEND)
}

const dependencySetsText = () =>
  readFileSync(join(root, DEPENDENCY_SETS_PATH), 'utf8')

const utcDayOf = (moment) => moment.toISOString().slice(0, 10)

const isRealDate = (text) =>
  typeof text === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(text) &&
  !Number.isNaN(Date.parse(`${text}T00:00:00Z`)) &&
  utcDayOf(new Date(`${text}T00:00:00Z`)) === text

const threeMonthsAfter = (today) => {
  const limit = new Date(`${today}T00:00:00Z`)
  limit.setUTCMonth(limit.getUTCMonth() + 3)
  return utcDayOf(limit)
}

const recordProblems = (advisory, record, today) => {
  if (typeof record !== 'object' || record === null) {
    return [`${advisory}: must be {active, notes, expiry}`]
  }
  const { active, notes, expiry: recordExpiry } = record
  const expiryProblem = () => {
    if (!isRealDate(recordExpiry)) return 'expiry is not a real YYYY-MM-DD'
    if (recordExpiry <= today) return 'expired'
    if (recordExpiry > threeMonthsAfter(today)) return 'more than 3 months'
    return null
  }
  return [
    /^GHSA-[a-z0-9]{4}-[a-z0-9]{4}-[a-z0-9]{4}$/.test(advisory)
      ? null
      : 'key is not a GHSA ID',
    active === true ? null : 'active must be true',
    /\S.*Owner: \S/.test(String(notes ?? ''))
      ? null
      : 'notes need a reason and Owner',
    expiryProblem()
  ]
    .filter(Boolean)
    .map((problem) => `${advisory}: ${problem}`)
}

const ciAllowlistProblems = (allowlist, today) =>
  allowlist.flatMap((entry) =>
    typeof entry !== 'object' || entry === null || Array.isArray(entry)
      ? [`${JSON.stringify(entry)}: must be an object`]
      : Object.entries(entry).flatMap(([advisory, record]) =>
          recordProblems(advisory, record, today)
        )
  )

describe('#allowAdvisory', () => {
  test('Should record the allow to end on the first UTC day after the cooldown and grace days from the fix release', async () => {
    workspaceWithAuditCi()
    answerCrossSpawnTimes()

    const result = await allowCrossSpawn()

    const allow = {
      ...CROSS_SPAWN_ALLOW,
      since: localDateOf(ONE_DAY_AFTER_RELEASE),
      expiry: '2026-12-09'
    }
    expect({ result, allows: loadDependencySets(root).allows }).toEqual({
      result: {
        allow,
        firstFix: '7.1.0',
        installableFrom: '2026-12-05T18:48:48.000Z',
        regenerate: [FRONTEND]
      },
      allows: [allow]
    })
  })

  test.each([
    ['2026-11-28T00:00:00.000Z', '2026-12-08'],
    ['2026-11-28T00:00:00.001Z', '2026-12-09'],
    ['2026-11-28T23:59:59.999Z', '2026-12-09']
  ])(
    'Should set the expiry of a fix published at %s to %s, never before the fix clears the cooldown and grace days',
    async (published, expected) => {
      workspaceWithAuditCi()
      answerCrossSpawnTimes({ '7.1.0': published })

      const { allow } = await allowCrossSpawn()

      expect({
        expiry: allow.expiry,
        endsOnOrAfterGrace:
          Date.parse(`${allow.expiry}T00:00:00Z`) >=
          Date.parse(published) + 10 * DAY_MS
      }).toEqual({ expiry: expected, endsOnOrAfterGrace: true })
    }
  )

  test('Should date the fix from the earliest published stable release from --fixed-in in its major', async () => {
    workspaceWithAuditCi()
    answerCrossSpawnTimes({
      '7.0.4': '2024-01-01T00:00:00.000Z',
      '7.1.0-beta.0': '2026-11-24T00:00:00.000Z',
      '8.0.0': '2026-11-25T00:00:00.000Z',
      '7.1.0': '2026-11-26T12:00:00.000Z',
      '7.0.6': '2026-11-28T18:48:48.000Z'
    })

    const result = await allowCrossSpawn({
      ...CROSS_SPAWN_REQUEST,
      fixedIn: '7.0.5'
    })

    expect({
      firstFix: result.firstFix,
      installableFrom: result.installableFrom,
      expiry: result.allow.expiry
    }).toEqual({
      firstFix: '7.1.0',
      installableFrom: '2026-12-03T12:00:00.000Z',
      expiry: '2026-12-07'
    })
  })

  test('Should refuse a fix that has cleared the cooldown, saying to bump instead, and write nothing', async () => {
    workspaceWithAuditCi()
    answerCrossSpawnTimes()
    const before = dependencySetsText()

    await expect(
      allowCrossSpawn(CROSS_SPAWN_REQUEST, new Date('2026-12-05T18:48:48.000Z'))
    ).rejects.toMatchObject({
      code: 'USAGE',
      message:
        'cross-spawn 7.1.0 fixes GHSA-ghv9-86vm-4v8m and came out on 2026-11-28T18:48:48.000Z, more than the 7-day cooldown ago, so npm will install it. Bump cross-spawn to 7.1.0 or later instead of allowing GHSA-ghv9-86vm-4v8m.'
    })
    expect(dependencySetsText()).toBe(before)
  })

  test('Should refuse when any later fixed release, in any major, has cleared the cooldown', async () => {
    workspaceWithAuditCi()
    answerCrossSpawnTimes({
      '7.1.0': CROSS_SPAWN_7_1_0_PUBLISHED,
      '8.0.0': '2026-11-01T09:00:00.000Z'
    })

    await expect(allowCrossSpawn()).rejects.toMatchObject({
      code: 'USAGE',
      message:
        'cross-spawn 8.0.0 fixes GHSA-ghv9-86vm-4v8m and came out on 2026-11-01T09:00:00.000Z, more than the 7-day cooldown ago, so npm will install it. Bump cross-spawn to 8.0.0 or later instead of allowing GHSA-ghv9-86vm-4v8m.'
    })
  })

  test('Should refuse a --fixed-in with no published release from it in its major as NOT_FOUND', async () => {
    workspaceWithAuditCi()
    answerCrossSpawnTimes()

    await expect(
      allowCrossSpawn({ ...CROSS_SPAWN_REQUEST, fixedIn: '7.2.0' })
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message:
        'The npm registry has no cross-spawn release from 7.2.0 in major 7. Check --fixed-in against the advisory.'
    })
  })

  test('Should refuse an advisory that already has an allow, leaving it as it was, before asking the registry', async () => {
    workspaceWithAuditCi({
      dependencySets: fixtureDependencySetsAllowing([
        { ...CROSS_SPAWN_ALLOW, repos: [PROTOTYPE] }
      ])
    })
    const before = dependencySetsText()

    await expect(allowCrossSpawn()).rejects.toMatchObject({
      code: 'USAGE',
      message:
        'GHSA-ghv9-86vm-4v8m already has an allow until 2026-12-09, owned by Sam Farrington. tim does not replace or extend an allow: bump cross-spawn to 7.1.0 or later, then run tim deps lift GHSA-ghv9-86vm-4v8m.'
    })
    expect(dependencySetsText()).toBe(before)
  })

  test('Should refuse an advisory a repo already lets through in an entry written by hand, before asking the registry', async () => {
    root = createDepsWorkspace()
    writeAuditCi(root, FRONTEND, HAND_WRITTEN_AUDIT_CI_TEXT)

    await expect(
      allowCrossSpawn({
        ...CROSS_SPAWN_REQUEST,
        advisory: 'GHSA-4528-x5fx-h6hg',
        package: 'joi',
        fixedIn: '18.3.2'
      })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message: `The audit-ci.jsonc of ${FRONTEND} already lets GHSA-4528-x5fx-h6hg through in an entry tim deps allow did not write. A person owns that entry: leave it, or take it out before you allow the advisory.`
    })
  })

  test('Should refuse a repo with no audit-ci config, naming the repos that have one, before asking the registry', async () => {
    workspaceWithAuditCi()

    await expect(
      allowCrossSpawn({ ...CROSS_SPAWN_REQUEST, repos: [FRONTEND, PROTOTYPE] })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message: `${PROTOTYPE} has no audit-ci.jsonc. Repos with one: ${FRONTEND}.`
    })
  })

  test('Should refuse an advisory id that is not a GitHub one, before asking the registry', async () => {
    workspaceWithAuditCi()

    await expect(
      allowCrossSpawn({ ...CROSS_SPAWN_REQUEST, advisory: 'CVE-2024-21538' })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message:
        "The allow's advisory must be a GitHub advisory id, such as GHSA-ghv9-86vm-4v8m."
    })
  })

  test('Should refuse a fixed version that is not a version', async () => {
    workspaceWithAuditCi()

    await expect(
      allowCrossSpawn({ ...CROSS_SPAWN_REQUEST, fixedIn: '7.1.x' })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message: "The allow's fixedIn must be a version, such as 7.1.0."
    })
  })
})

describe('#allowAdvisory with #syncAuditCiConfig', () => {
  test.each([
    ['the day after the fix', ONE_DAY_AFTER_RELEASE],
    [
      'the last moment of the cooldown',
      new Date(Date.parse(CROSS_SPAWN_7_1_0_PUBLISHED) + 7 * DAY_MS - 1)
    ]
  ])(
    'Should write an entry, allowed on %s, that meets every rule of the CI allowlist check, beside an entry written by hand',
    async (_when, now) => {
      root = createDepsWorkspace()
      const path = writeAuditCi(root, FRONTEND, HAND_WRITTEN_AUDIT_CI_TEXT)
      answerCrossSpawnTimes()
      await allowCrossSpawn(CROSS_SPAWN_REQUEST, now)

      syncAuditCiConfig({ workspaceRoot: root, repo: FRONTEND, mode: 'write' })

      const { allowlist } = JSON.parse(readFileSync(path, 'utf8'))
      expect({
        advisories: allowlist.flatMap((entry) => Object.keys(entry)),
        problems: ciAllowlistProblems(allowlist, utcDayOf(now))
      }).toEqual({
        advisories: ['GHSA-4528-x5fx-h6hg', CROSS_SPAWN_ALLOW.advisory],
        problems: []
      })
    }
  )
})

describe('#liftAllow', () => {
  test('Should remove the allow and list the repos to regenerate', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAllowing([CROSS_SPAWN_ALLOW])
    })

    const result = liftAllow({
      workspaceRoot: root,
      advisory: CROSS_SPAWN_ALLOW.advisory
    })

    expect({ result, allows: loadDependencySets(root).allows }).toEqual({
      result: { lifted: CROSS_SPAWN_ALLOW, regenerate: [FRONTEND] },
      allows: []
    })
  })

  test('Should leave the rest of the file as it was', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAllowing([CROSS_SPAWN_ALLOW])
    })
    const before = JSON.parse(dependencySetsText())

    liftAllow({ workspaceRoot: root, advisory: CROSS_SPAWN_ALLOW.advisory })

    expect(JSON.parse(dependencySetsText())).toEqual({
      ...before,
      allows: []
    })
  })

  test('Should refuse an advisory that is not allowed as NOT_FOUND', () => {
    root = createDepsWorkspace()

    expect(() =>
      liftAllow({ workspaceRoot: root, advisory: CROSS_SPAWN_ALLOW.advisory })
    ).toThrow(
      expect.objectContaining({
        code: 'NOT_FOUND',
        message:
          'GHSA-ghv9-86vm-4v8m is not allowed. Run tim deps holds to see the allowed advisories.'
      })
    )
  })
})

describe('#isAdvisoryId', () => {
  test.each([
    ['GHSA-ghv9-86vm-4v8m', true],
    ['@axe-core/playwright', false],
    ['CVE-2024-21538', false]
  ])('Should say whether %s is an advisory id: %s', (value, expected) => {
    expect(isAdvisoryId(value)).toBe(expected)
  })
})
