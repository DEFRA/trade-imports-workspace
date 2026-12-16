import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import nock from 'nock'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createNpmRegistryClient } from '../clients/npm-registry-client.js'
import {
  AXE_HOLD,
  fixtureDependencySetsHolding
} from '../test-support/deps-workspace.js'
import {
  PARKED_STATE_FILE,
  cachedPublishTimes,
  classifyRelease,
  driftSections,
  loadParkedUpgrades
} from './drift-sections.js'

const FRONTEND = 'trade-imports-animals-frontend'
const NOW = new Date('2026-12-16T07:00:00Z')

const dependencySetsWith = ({ holds = [], flagAfterDays = 3 } = {}) => {
  const fixture = fixtureDependencySetsHolding(holds)
  return {
    ...fixture,
    defaults: { ...fixture.defaults, flagAfterDays }
  }
}

const publishedOn = (times) => async () => times

const classify = ({
  packageName,
  current,
  times,
  holds,
  parked = [],
  flagAfterDays
}) =>
  classifyRelease({
    entry: { package: packageName, current },
    repo: FRONTEND,
    publishTimesOf: publishedOn(times),
    context: {
      dependencySets: dependencySetsWith({ holds, flagAfterDays }),
      parked,
      now: NOW
    }
  })

let root

beforeEach(() => {
  nock.disableNetConnect()
})

afterEach(() => {
  nock.cleanAll()
  nock.enableNetConnect()
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

describe('#classifyRelease', () => {
  test('Should give a release inside the cooldown as not taken yet, with the date the first newer one becomes installable', async () => {
    const classification = await classify({
      packageName: 'audit-ci',
      current: '^7.1.1',
      times: {
        '7.1.1': '2026-10-01T09:00:00Z',
        '8.0.0': '2026-12-12T09:00:00Z',
        '8.0.1-beta.1': '2026-12-13T09:00:00Z'
      }
    })

    expect(classification).toEqual({
      target: '8.0.0',
      section: 'notTakenYet',
      cause: 'cooldown',
      reason:
        'Inside the 7-day npm cooldown: 8.0.0 is installable from 2026-12-19.',
      installableOn: '2026-12-19'
    })
  })

  test('Should give a release a hold covers as not taken yet, with the range and what it clashes with', async () => {
    const classification = await classify({
      packageName: '@axe-core/playwright',
      current: '^4.13.0',
      times: { '4.14.0': '2026-11-01T09:00:00Z' },
      holds: [AXE_HOLD]
    })

    expect(classification).toEqual({
      target: '4.14.0',
      section: 'notTakenYet',
      cause: 'held',
      reason:
        'Held at 4.14.x since 2026-11-19, as it clashes with govuk-frontend.',
      installableOn: null
    })
  })

  test('Should judge an installable release below a held one instead of the held one', async () => {
    const classification = await classify({
      packageName: '@axe-core/playwright',
      current: '^4.12.0',
      times: {
        '4.13.0': '2026-11-01T09:00:00Z',
        '4.14.0': '2026-11-02T09:00:00Z'
      },
      holds: [AXE_HOLD]
    })

    expect(classification).toMatchObject({
      target: '4.13.0',
      section: 'worthFlagging',
      cause: 'ci-is-enough',
      installableOn: '2026-11-08'
    })
  })

  test('Should give a release the changelog-driven job has parked as not taken yet, with its reason', async () => {
    const classification = await classify({
      packageName: 'cssnano',
      current: '^9.9.0',
      times: { '10.0.0': '2026-11-01T09:00:00Z' },
      parked: [
        {
          package: 'cssnano',
          to: '10.x',
          repos: [FRONTEND],
          reason: 'Needs a person: the minifier drops a rule',
          date: '2026-12-10'
        }
      ]
    })

    expect(classification).toEqual({
      target: '10.0.0',
      section: 'notTakenYet',
      cause: 'parked',
      reason:
        'Parked by the changelog-driven job on 2026-12-10: Needs a person: the minifier drops a rule',
      installableOn: '2026-11-08'
    })
  })

  test.each([
    [
      'pino',
      '^10.4.0',
      '10.5.0',
      'ci-is-enough',
      "the deps-fix job, from Dependabot's pull request"
    ],
    [
      'pino',
      '^10.4.0',
      '11.0.0',
      'changelog-driven',
      'the changelog-driven job'
    ],
    [
      '@playwright/test',
      '^1.65.0',
      '1.66.0',
      'cross-repo-set',
      'the cross-repo-sets job, which moves the playwright set in every repo at once'
    ],
    [
      'govuk-frontend',
      '^6.5.0',
      '6.6.0',
      'cross-repo-set',
      'the changelog-driven job, one version at a time in every frontend'
    ]
  ])(
    'Should give %s %s to %s, installable within the grace period, as not taken yet for %s',
    async (packageName, current, target, cause, taker) => {
      const classification = await classify({
        packageName,
        current,
        times: { [target]: '2026-12-08T09:00:00Z' }
      })

      expect(classification).toEqual({
        target,
        section: 'notTakenYet',
        cause,
        reason: `Installable since 2026-12-15. It is for ${taker}, which has until 2026-12-18 before it is flagged.`,
        installableOn: '2026-12-15'
      })
    }
  )

  test('Should flag a release installable for longer than the grace period, counting from the first newer one installable', async () => {
    const classification = await classify({
      packageName: 'pino',
      current: '^10.4.0',
      times: {
        '10.5.0': '2026-12-01T09:00:00Z',
        '10.6.0': '2026-12-05T09:00:00Z'
      }
    })

    expect(classification).toEqual({
      target: '10.6.0',
      section: 'worthFlagging',
      cause: 'ci-is-enough',
      reason:
        "Installable since 2026-12-08, 7 days ago, and not taken yet. It is for the deps-fix job, from Dependabot's pull request.",
      installableOn: '2026-12-08'
    })
  })

  test('Should take the grace period from defaults.flagAfterDays', async () => {
    const classification = await classify({
      packageName: 'pino',
      current: '^10.4.0',
      times: { '10.5.0': '2026-12-01T09:00:00Z' },
      flagAfterDays: 10
    })

    expect(classification).toMatchObject({
      section: 'notTakenYet',
      reason: expect.stringContaining('which has until 2026-12-18')
    })
  })

  test('Should flag a range that names no version as unread', async () => {
    const classification = await classify({
      packageName: 'internal-tool',
      current: 'github:DEFRA/internal-tool',
      times: {}
    })

    expect(classification).toEqual({
      target: null,
      section: 'worthFlagging',
      cause: 'unread',
      reason:
        'Its range github:DEFRA/internal-tool names no version, so tim cannot tell which releases are newer.',
      installableOn: null
    })
  })

  test('Should flag a package the npm registry has no record of as unread', async () => {
    nock('https://registry.npmjs.org').get('/missing-package').reply(404, {})

    const classification = await classifyRelease({
      entry: { package: 'missing-package', current: '^1.0.0' },
      repo: FRONTEND,
      publishTimesOf: cachedPublishTimes(
        createNpmRegistryClient({ registry: 'https://registry.npmjs.org/' })
      ),
      context: { dependencySets: dependencySetsWith(), parked: [], now: NOW }
    })

    expect(classification).toEqual({
      target: null,
      section: 'worthFlagging',
      cause: 'unread',
      reason:
        'tim cannot read its releases from the npm registry: publishTimes(missing-package): the npm registry has no such package.',
      installableOn: null
    })
  })
})

describe('#cachedPublishTimes', () => {
  test('Should ask the npm registry about a package once, however often it is asked', async () => {
    nock('https://registry.npmjs.org')
      .get('/pino')
      .once()
      .reply(200, {
        versions: { '10.5.0': {} },
        time: { '10.5.0': '2026-12-01T09:00:00Z' }
      })
    const publishTimesOf = cachedPublishTimes(
      createNpmRegistryClient({ registry: 'https://registry.npmjs.org/' })
    )

    const answers = [await publishTimesOf('pino'), await publishTimesOf('pino')]

    expect(answers).toEqual([
      { '10.5.0': '2026-12-01T09:00:00Z' },
      { '10.5.0': '2026-12-01T09:00:00Z' }
    ])
  })
})

describe('#driftSections', () => {
  test('Should give one entry per package, release and reason, naming each repo, in each section', () => {
    const cooldown = {
      package: 'audit-ci',
      target: '8.0.0',
      section: 'notTakenYet',
      cause: 'cooldown',
      reason: 'Inside the cooldown.',
      installableOn: '2026-12-19'
    }
    const flagged = {
      package: 'pino',
      current: '^10.4.0',
      target: '10.6.0',
      section: 'worthFlagging',
      cause: 'ci-is-enough',
      reason: 'Not taken.',
      installableOn: '2026-12-08'
    }

    const sections = driftSections([
      {
        repo: FRONTEND,
        packages: [{ ...cooldown, current: '^7.1.1' }, flagged]
      },
      { repo: 'tim', packages: [{ ...cooldown, current: '^7.0.0' }] }
    ])

    expect(sections).toEqual({
      notTakenYet: [
        {
          package: 'audit-ci',
          target: '8.0.0',
          cause: 'cooldown',
          reason: 'Inside the cooldown.',
          installableOn: '2026-12-19',
          repos: [
            { repo: FRONTEND, current: '^7.1.1' },
            { repo: 'tim', current: '^7.0.0' }
          ]
        }
      ],
      worthFlagging: [
        {
          package: 'pino',
          target: '10.6.0',
          cause: 'ci-is-enough',
          reason: 'Not taken.',
          installableOn: '2026-12-08',
          repos: [{ repo: FRONTEND, current: '^10.4.0' }]
        }
      ]
    })
  })
})

describe('#loadParkedUpgrades', () => {
  const writeState = (text) => {
    root = mkdtempSync(join(tmpdir(), 'tim-parked-'))
    const path = join(root, PARKED_STATE_FILE)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }

  test('Should give no parked upgrades when the state file does not exist', () => {
    root = mkdtempSync(join(tmpdir(), 'tim-parked-'))

    expect(loadParkedUpgrades(root)).toEqual([])
  })

  test('Should give the parked upgrades the state file lists', () => {
    const parked = {
      package: 'cssnano',
      to: '10.0.0',
      repos: [FRONTEND],
      reason: 'Needs a person',
      date: '2026-12-10'
    }
    writeState(JSON.stringify({ runs: {}, parked: [parked] }))

    expect(loadParkedUpgrades(root)).toEqual([parked])
  })

  test('Should refuse a state file that is not valid JSON', () => {
    writeState('{')

    expect(() => loadParkedUpgrades(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: expect.stringMatching(
          /^workareas\/nightly\/changelog-driven\/state\.json is not valid JSON: /
        )
      })
    )
  })
})
