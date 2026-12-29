import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createNpmRegistryClient } from '../clients/npm-registry-client.js'
import {
  AXE_HOLD,
  fixtureDependencySetsHolding
} from '../test-support/deps-workspace.js'
import { closeHttpMocks, installHttpMocks } from '../test-support/http-mock.js'
import {
  CHANGELOG_DRIVEN_STATE_FILE,
  CROSS_REPO_SETS_STATE_FILE,
  cachedPublishTimes,
  classifyRelease,
  driftSections,
  loadParkedUpgrades
} from './drift-sections.js'

const FRONTEND = 'trade-imports-animals-frontend'
const NOW = new Date('2026-12-16T07:00:00Z')
const PUBLIC_REGISTRY = 'https://registry.npmjs.org'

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
  proposed,
  locked = null,
  source = 'dependency',
  times = {},
  holds,
  parked = [],
  flagAfterDays
}) =>
  classifyRelease({
    entry: { package: packageName, current, proposed, locked, source },
    repo: FRONTEND,
    publishTimesOf: publishedOn(times),
    context: {
      dependencySets: dependencySetsWith({ holds, flagAfterDays }),
      parked,
      now: NOW
    }
  })

const changelogDrivenParked = (overrides) => ({
  job: 'changelog-driven',
  package: 'cssnano',
  set: null,
  to: '10.x',
  repos: [FRONTEND],
  reason: 'Needs a person: the minifier drops a rule',
  date: '2026-12-10',
  ...overrides
})

let root
let http

beforeEach(() => {
  http = installHttpMocks()
})

afterEach(() => {
  closeHttpMocks()
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

describe('#classifyRelease', () => {
  test('Should give a release inside the cooldown as not taken yet, with the date the first newer one becomes installable and the job that then takes it', async () => {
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
        'Inside the 7-day npm cooldown: 8.0.0 is installable from 19 December 2026. It is then for the changelog-driven job.',
      installableOn: '2026-12-19'
    })
  })

  test('Should name the cross-repo-sets job in the cooldown reason for a cross-repo set member', async () => {
    const classification = await classify({
      packageName: 'playwright',
      current: '^1.65.0',
      times: { '1.66.0': '2026-12-10T09:00:00Z' }
    })

    expect(classification.reason).toBe(
      'Inside the 7-day npm cooldown: 1.66.0 is installable from 17 December 2026. It is then for the cross-repo-sets job, which moves the playwright set in every repo at once.'
    )
  })

  test('Should keep a release published exactly the cooldown before now inside the cooldown, as tim deps versions --installable does', async () => {
    const classification = await classify({
      packageName: 'pino',
      current: '^10.4.0',
      times: { '10.5.0': '2026-12-09T07:00:00Z' }
    })

    expect(classification).toMatchObject({
      cause: 'cooldown',
      installableOn: '2026-12-16'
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
        'Held at 4.14.x since 19 November 2026, as it clashes with govuk-frontend.',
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
      parked: [changelogDrivenParked()]
    })

    expect(classification).toEqual({
      target: '10.0.0',
      section: 'notTakenYet',
      cause: 'parked',
      reason:
        'Parked at 10.x by the changelog-driven job on 10 December 2026: Needs a person: the minifier drops a rule',
      installableOn: '2026-11-08'
    })
  })

  test('Should keep a major parked at one version parked once a later release in that major is installable', async () => {
    const classification = await classify({
      packageName: 'cssnano',
      current: '^9.9.0',
      times: {
        '10.0.0': '2026-11-01T09:00:00Z',
        '10.0.1': '2026-12-01T09:00:00Z'
      },
      parked: [changelogDrivenParked({ to: '10.0.0' })]
    })

    expect(classification).toMatchObject({
      target: '10.0.1',
      section: 'notTakenYet',
      cause: 'parked'
    })
  })

  test('Should not count a parked entry for another repo', async () => {
    const classification = await classify({
      packageName: 'cssnano',
      current: '^9.9.0',
      times: { '10.0.0': '2026-11-01T09:00:00Z' },
      parked: [changelogDrivenParked({ repos: ['tim'] })]
    })

    expect(classification).toMatchObject({
      section: 'worthFlagging',
      cause: 'changelog-driven'
    })
  })

  test('Should give every member of a set the cross-repo-sets job has parked, in every repo, as parked', async () => {
    const classification = await classify({
      packageName: 'playwright-core',
      current: '^1.65.0',
      times: { '2.0.0': '2026-12-01T09:00:00Z' },
      parked: [
        {
          job: 'cross-repo-sets',
          package: '@playwright/test',
          set: 'playwright',
          to: '2.0.0',
          repos: null,
          reason: 'changelog-driven: a new major',
          date: '2026-12-15'
        }
      ]
    })

    expect(classification).toEqual({
      target: '2.0.0',
      section: 'notTakenYet',
      cause: 'parked',
      reason:
        'Parked at 2.0.0 by the cross-repo-sets job on 15 December 2026: changelog-driven: a new major',
      installableOn: '2026-12-08'
    })
  })

  test('Should give a new major of a cross-repo set as needing a person, not as the cross-repo-sets job', async () => {
    const classification = await classify({
      packageName: '@playwright/test',
      current: '^1.65.0',
      times: { '2.0.0': '2026-11-01T09:00:00Z' }
    })

    expect(classification).toEqual({
      target: '2.0.0',
      section: 'notTakenYet',
      cause: 'needs-a-person',
      reason:
        'Installable since 8 November 2026. It is a new major, so it is for a person: the cross-repo-sets job does not take a new major of the playwright set.',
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
        reason: `Installable since 15 December 2026. It is for ${taker}, which has until 18 December 2026 before it is flagged.`,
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
        "Installable since 8 December 2026, 7 days ago, and not taken yet. It is for the deps-fix job, from Dependabot's pull request.",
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
      reason: expect.stringContaining('which has until 18 December 2026')
    })
  })

  test('Should give a package whose lockfile already installs the newest release as up to date', async () => {
    const classification = await classify({
      packageName: 'zod',
      current: '^4.1.0',
      locked: '4.6.7',
      times: {
        '4.1.0': '2026-06-01T09:00:00Z',
        '4.6.7': '2026-08-01T09:00:00Z'
      }
    })

    expect(classification).toEqual({
      target: '4.6.7',
      section: 'upToDate',
      cause: 'locked',
      reason: 'Its lockfile already installs 4.6.7.',
      installableOn: null
    })
  })

  test('Should count the newer releases from the version the lockfile installs, not from the bottom of the range', async () => {
    const classification = await classify({
      packageName: 'pino',
      current: '^10.4.0',
      locked: '10.5.0',
      times: {
        '10.5.0': '2026-11-01T09:00:00Z',
        '10.6.0': '2026-12-08T09:00:00Z'
      }
    })

    expect(classification).toMatchObject({
      target: '10.6.0',
      section: 'notTakenYet',
      installableOn: '2026-12-15'
    })
  })

  test('Should give the npm version packageManager names to the cross-repo-sets job, with the Node set', async () => {
    const classification = await classify({
      packageName: 'npm',
      current: '11.19.0',
      proposed: '12.2.3',
      source: 'packageManager'
    })

    expect(classification).toEqual({
      target: '12.2.3',
      section: 'notTakenYet',
      cause: 'cross-repo-set',
      reason:
        'It is the npm version packageManager names. The cross-repo-sets job moves it with the Node set, as tim deps node status gives it.',
      installableOn: null
    })
  })

  test('Should flag a range that names no version as unread', async () => {
    const classification = await classify({
      packageName: 'internal-tool',
      current: 'github:DEFRA/internal-tool'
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
    http.mockPool(PUBLIC_REGISTRY).get('/missing-package').reply(404, {})

    const classification = await classifyRelease({
      entry: { package: 'missing-package', current: '^1.0.0' },
      repo: FRONTEND,
      publishTimesOf: cachedPublishTimes(
        createNpmRegistryClient({ registry: `${PUBLIC_REGISTRY}/` })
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
    http
      .mockPool(PUBLIC_REGISTRY)
      .get('/pino')
      .once()
      .reply(200, {
        versions: { '10.5.0': {} },
        time: { '10.5.0': '2026-12-01T09:00:00Z' }
      })
    const publishTimesOf = cachedPublishTimes(
      createNpmRegistryClient({ registry: `${PUBLIC_REGISTRY}/` })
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
  const writeState = (stateFile, text) => {
    root ??= mkdtempSync(join(tmpdir(), 'tim-parked-'))
    const path = join(root, stateFile)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, text)
  }

  test('Should give no parked upgrades when neither state file exists', () => {
    root = mkdtempSync(join(tmpdir(), 'tim-parked-'))

    expect(loadParkedUpgrades(root)).toEqual([])
  })

  test('Should give the parked upgrades of both jobs, one entry per package of a parked set move', () => {
    writeState(
      CHANGELOG_DRIVEN_STATE_FILE,
      JSON.stringify({
        runs: {},
        parked: [
          {
            package: 'cssnano',
            to: '10.0.0',
            repos: [FRONTEND],
            reason: 'Needs a person',
            group: '',
            groupMembers: [],
            clashesWith: '',
            date: '2026-12-10'
          }
        ]
      })
    )
    writeState(
      CROSS_REPO_SETS_STATE_FILE,
      JSON.stringify({
        runs: {},
        parked: [
          {
            set: 'playwright',
            targets: { '@playwright/test': '2.0.0', playwright: '2.0.0' },
            reason: 'changelog-driven: a new major',
            date: '2026-12-15'
          }
        ]
      })
    )

    expect(loadParkedUpgrades(root)).toEqual([
      {
        job: 'changelog-driven',
        package: 'cssnano',
        set: null,
        to: '10.0.0',
        repos: [FRONTEND],
        reason: 'Needs a person',
        date: '2026-12-10'
      },
      {
        job: 'cross-repo-sets',
        package: '@playwright/test',
        set: 'playwright',
        to: '2.0.0',
        repos: null,
        reason: 'changelog-driven: a new major',
        date: '2026-12-15'
      },
      {
        job: 'cross-repo-sets',
        package: 'playwright',
        set: 'playwright',
        to: '2.0.0',
        repos: null,
        reason: 'changelog-driven: a new major',
        date: '2026-12-15'
      }
    ])
  })

  test('Should refuse a changelog-driven parked entry with no date, naming the file, the package and the field', () => {
    writeState(
      CHANGELOG_DRIVEN_STATE_FILE,
      JSON.stringify({
        runs: {},
        parked: [
          {
            package: 'sass',
            to: '2.1.0',
            repos: [FRONTEND],
            reason: 'vite declares peerOptional sass ^1.70.0',
            parkedOn: '2026-12-25'
          }
        ]
      })
    )

    expect(() => loadParkedUpgrades(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'workareas/nightly/changelog-driven/state.json: parked entry sass: date is missing: give it as YYYY-MM-DD, such as 2026-12-25.'
      })
    )
  })

  test('Should refuse a cross-repo-sets parked entry whose date is not YYYY-MM-DD, naming the set', () => {
    writeState(
      CROSS_REPO_SETS_STATE_FILE,
      JSON.stringify({
        runs: {},
        parked: [
          {
            set: 'playwright',
            targets: { '@playwright/test': '2.0.0' },
            reason: 'changelog-driven: a new major',
            date: '25 December 2026'
          }
        ]
      })
    )

    expect(() => loadParkedUpgrades(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'workareas/nightly/cross-repo-sets/state.json: parked entry playwright: date must be a date as YYYY-MM-DD.'
      })
    )
  })

  test('Should refuse a state file that is not valid JSON, naming it', () => {
    writeState(CROSS_REPO_SETS_STATE_FILE, '{')

    expect(() => loadParkedUpgrades(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: expect.stringMatching(
          /^workareas\/nightly\/cross-repo-sets\/state\.json is not valid JSON: /
        )
      })
    )
  })
})
