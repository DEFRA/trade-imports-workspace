import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { closeHttpMocks, installHttpMocks } from '../test-support/http-mock.js'
import { createNpmRegistryClient } from '../clients/npm-registry-client.js'
import {
  CROSS_SPAWN_7_1_0_PUBLISHED,
  CROSS_SPAWN_ALLOW,
  createDepsWorkspace,
  fixtureDependencySetsAllowing,
  writeAuditCi
} from '../test-support/deps-workspace.js'
import {
  allowAdvisory,
  isAdvisoryId,
  liftAllow,
  reposWithAuditCi
} from './allows.js'
import { loadDependencySets } from './dependency-sets.js'

const REGISTRY = 'https://registry.npmjs.org'
const FRONTEND = 'trade-imports-animals-frontend'
const PROTOTYPE = 'trade-imports-plants-prototype'
const ONE_DAY_AFTER_RELEASE = new Date('2026-11-29T18:48:48.000Z')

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

const answerCrossSpawnTimes = () =>
  mockPool(REGISTRY)
    .get('/cross-spawn')
    .reply(200, {
      time: {
        '7.0.6': '2024-11-18T09:47:31.000Z',
        '7.1.0': CROSS_SPAWN_7_1_0_PUBLISHED
      }
    })

const allowCrossSpawn = (
  request = CROSS_SPAWN_REQUEST,
  now = ONE_DAY_AFTER_RELEASE
) => allowAdvisory({ workspaceRoot: root, request, now, registry: registry() })

const workspaceWithAuditCi = (options) => {
  root = createDepsWorkspace(options)
  writeAuditCi(root, FRONTEND)
}

describe('#allowAdvisory', () => {
  test('Should record the allow to end after the cooldown and grace days from the fix release, and list its repos to regenerate', async () => {
    workspaceWithAuditCi()
    answerCrossSpawnTimes()

    const result = await allowCrossSpawn()

    const allow = {
      ...CROSS_SPAWN_ALLOW,
      since: '2026-11-29',
      expiry: '2026-12-08T18:48:48.000Z'
    }
    expect({ result, allows: loadDependencySets(root).allows }).toEqual({
      result: {
        allow,
        replaced: null,
        installableFrom: '2026-12-05T18:48:48.000Z',
        regenerate: [FRONTEND]
      },
      allows: [allow]
    })
  })

  test('Should replace the allow an advisory has, and list the repos both cover', async () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAllowing([
        { ...CROSS_SPAWN_ALLOW, repos: [PROTOTYPE] }
      ])
    })
    writeAuditCi(root, FRONTEND)
    writeAuditCi(root, PROTOTYPE)
    answerCrossSpawnTimes()

    const result = await allowCrossSpawn()

    expect({
      replaced: result.replaced.repos,
      regenerate: result.regenerate,
      allows: loadDependencySets(root).allows.map(({ repos }) => repos)
    }).toEqual({
      replaced: [PROTOTYPE],
      regenerate: [FRONTEND, PROTOTYPE],
      allows: [[FRONTEND]]
    })
  })

  test('Should refuse a fix that has cleared the cooldown, saying to bump instead, and write nothing', async () => {
    workspaceWithAuditCi()
    answerCrossSpawnTimes()

    await expect(
      allowCrossSpawn(CROSS_SPAWN_REQUEST, new Date('2026-12-05T18:48:48.000Z'))
    ).rejects.toMatchObject({
      code: 'USAGE',
      message:
        'cross-spawn 7.1.0 came out on 2026-11-28T18:48:48.000Z, more than the 7-day cooldown ago, so npm will install it. Bump cross-spawn to 7.1.0 or later instead of allowing GHSA-ghv9-86vm-4v8m.'
    })
    expect(loadDependencySets(root).allows).toEqual([])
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
    const path = join(root, 'config', 'dependency-sets.json')
    const before = JSON.parse(readFileSync(path, 'utf8'))

    liftAllow({ workspaceRoot: root, advisory: CROSS_SPAWN_ALLOW.advisory })

    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({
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

describe('#reposWithAuditCi', () => {
  test('Should list the repos.json repos with an audit-ci config, sorted', () => {
    root = createDepsWorkspace()
    writeAuditCi(root, PROTOTYPE)
    writeAuditCi(root, FRONTEND)

    expect(reposWithAuditCi(root)).toEqual([FRONTEND, PROTOTYPE])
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
