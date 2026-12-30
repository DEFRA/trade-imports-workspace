import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { createNpmRegistryClient } from '../clients/npm-registry-client.js'
import { closeHttpMocks, installHttpMocks } from '../test-support/http-mock.js'
import {
  allowAdvisory,
  auditStateFolder,
  forgetAllowlistEntries,
  removeAllowlistEntries,
  resolveRepoCheckout,
  runAuditBaseline,
  runUpgradeGate
} from './audit.js'
import {
  cases,
  EMPTY_REPORT,
  GHSA,
  REPO,
  REPO_FOLDER,
  RUN_ID,
  stageAuditWorkspace,
  stageFakeCommands
} from './__fixtures__/npm-audit-workspace.js'
import {
  expectSameAsBash,
  goldenRunOf,
  nowOf,
  replayAuditCase,
  runnerWith
} from './__fixtures__/npm-audit-replay.js'

describe.each(['baseline', 'allow', 'forget'])(
  '#%s matches the Bash',
  (commandName) => {
    test.each(
      cases[commandName].map((fixtureCase) => [fixtureCase.name, fixtureCase])
    )(
      'Should do what the Bash did: %s',
      async (name, fixtureCase) => {
        const timRun = await replayAuditCase(commandName, fixtureCase)

        expectSameAsBash(timRun, goldenRunOf(commandName, name), fixtureCase)
      },
      30_000
    )
  }
)

const staging = []

afterEach(() => {
  staging.splice(0).forEach((staged) => staged.remove())
})

const stage = (fixtureCase) => {
  const staged = stageAuditWorkspace(fixtureCase)
  const fakes = stageFakeCommands(fixtureCase)
  staging.push(staged, fakes)
  return {
    root: staged.root,
    fakeBin: fakes.bin,
    request: {
      workspaceRoot: staged.root,
      runId: RUN_ID,
      repo: REPO,
      now: nowOf(fixtureCase),
      runCommand: runnerWith(fakes)
    }
  }
}

const auditConfigOf = (root) =>
  JSON.parse(readFileSync(join(root, REPO_FOLDER, 'audit-ci.jsonc'), 'utf8'))

describe('#runUpgradeGate', () => {
  const upgrade = { packageName: '@hapi/hapi', target: '21.4.0' }

  test('Should be green with nothing allowlisted when the audit is clean', async () => {
    const { request } = stage({ report: EMPTY_REPORT })

    const gate = await runUpgradeGate({ ...request, ...upgrade })

    expect(gate).toEqual({ status: 'green', reason: null, allowlisted: [] })
  })

  test('Should be red and name every advisory that has a fix', async () => {
    const { request } = stage({ auditExit: 1 })

    const gate = await runUpgradeGate({ ...request, ...upgrade })

    expect(gate).toEqual({
      status: 'red',
      reason: `audit red after upgrading @hapi/hapi to 21.4.0 on an advisory with a fix: ${GHSA.ws} (ws 8.17.1), ${GHSA.braces} (braces 3.0.3)`,
      allowlisted: []
    })
  })

  test('Should be red without an owner and expiry when only advisories with no fix fail', async () => {
    const { request } = stage({
      auditExit: 1,
      registry: { braces: ['3.0.2'], 'basic-ftp': ['5.0.5'], ws: ['8.16.0'] }
    })

    const gate = await runUpgradeGate({ ...request, ...upgrade })

    expect(gate).toEqual({
      status: 'red',
      reason: `audit red after upgrading @hapi/hapi to 21.4.0 on advisories with no fix (${GHSA.ws} ${GHSA.basicFtp} ${GHSA.braces}); pass --allowlist-owner and --expiry-days to allowlist them`,
      allowlisted: []
    })
  })

  test('Should allowlist each advisory with no fix, then go green when the audit passes again', async () => {
    const { root, request } = stage({
      auditExit: [1, 0],
      auditConfig: {
        high: true,
        allowlist: [
          { [GHSA.braces]: { active: true, notes: 'n', expiry: '2099-01-01' } },
          { [GHSA.ws]: { active: true, notes: 'n', expiry: '2099-01-01' } }
        ]
      },
      registry: { braces: ['3.0.2'], 'basic-ftp': ['5.0.5'], ws: ['8.16.0'] }
    })

    const gate = await runUpgradeGate({
      ...request,
      ...upgrade,
      allowlistOwner: 'Sam',
      expiryDays: '30'
    })

    expect(gate).toEqual({
      status: 'green',
      reason: null,
      allowlisted: [GHSA.basicFtp]
    })
    expect(auditConfigOf(root).allowlist.at(-1)).toEqual({
      [GHSA.basicFtp]: {
        active: true,
        notes:
          'basic-ftp FTP command injection: no fixed release; arrived with @hapi/hapi 21.4.0. Owner: Sam',
        expiry: '2026-12-14'
      }
    })
  })

  test('Should be red and keep the GHSAs it wrote when the audit stays red after allowlisting', async () => {
    const { request } = stage({
      auditExit: 1,
      registry: { braces: ['3.0.2'], 'basic-ftp': ['5.0.5'], ws: ['8.16.0'] }
    })

    const gate = await runUpgradeGate({
      ...request,
      ...upgrade,
      allowlistOwner: 'Sam',
      expiryDays: '30'
    })

    expect(gate).toEqual({
      status: 'red',
      reason: `audit still red after allowlisting ${GHSA.ws} ${GHSA.basicFtp} ${GHSA.braces} for @hapi/hapi 21.4.0`,
      allowlisted: [GHSA.ws, GHSA.basicFtp, GHSA.braces]
    })
  })

  test('Should be red and name the GHSA it could not allowlist', async () => {
    const { request } = stage({
      auditExit: 1,
      registry: { braces: ['3.0.2'], 'basic-ftp': ['5.0.5'], ws: ['8.16.0'] },
      npmAuditReport: EMPTY_REPORT
    })

    const gate = await runUpgradeGate({
      ...request,
      ...upgrade,
      allowlistOwner: 'Sam',
      expiryDays: '30'
    })

    expect(gate).toEqual({
      status: 'red',
      reason: `audit red after upgrading @hapi/hapi to 21.4.0; could not allowlist ${GHSA.ws}`,
      allowlisted: []
    })
  })

  test('Should report that the audit could not run when audit-ci gives no report', async () => {
    const { request } = stage({ report: 'not json', auditExit: 1 })

    const gate = await runUpgradeGate({ ...request, ...upgrade })

    expect(gate).toEqual({
      status: 'not_run',
      reason: 'audit could not run after upgrading @hapi/hapi to 21.4.0',
      allowlisted: []
    })
  })

  test('Should save its audit under a label made from the package and target', async () => {
    const { root, request } = stage({ report: EMPTY_REPORT })

    await runUpgradeGate({ ...request, ...upgrade })

    const summary = JSON.parse(
      readFileSync(
        join(
          auditStateFolder(root, RUN_ID, REPO),
          `audit.${REPO}.upgrade-_hapi_hapi-21.4.0.summary.json`
        ),
        'utf8'
      )
    )
    expect(summary.label).toBe('upgrade-_hapi_hapi-21.4.0')
  })
})

describe('#runAuditBaseline', () => {
  test('Should save the report audit-ci printed byte for byte', async () => {
    const { root, request } = stage({ report: EMPTY_REPORT })

    const summary = await runAuditBaseline(request)

    expect(readFileSync(summary.snapshot, 'utf8')).toBe(
      `${JSON.stringify(EMPTY_REPORT, null, 2)}\n`
    )
    expect(summary.snapshot).toBe(
      join(auditStateFolder(root, RUN_ID, REPO), `audit.${REPO}.baseline.json`)
    )
  })

  test("Should give audit-ci the repo's settings with a full JSON report in place of its report type", async () => {
    const { root, fakeBin, request } = stage({ report: EMPTY_REPORT })
    const repoConfig = auditConfigOf(root)

    await runAuditBaseline(request)

    expect(
      JSON.parse(readFileSync(join(fakeBin, 'audit-ci-config-read'), 'utf8'))
    ).toEqual({
      ...repoConfig,
      'report-type': 'full',
      'output-format': 'json'
    })
  })

  test("Should leave the repo's audit-ci.jsonc as it was and delete the config it gave audit-ci", async () => {
    const { root, fakeBin, request } = stage({ report: EMPTY_REPORT })
    const repoConfigPath = join(root, REPO_FOLDER, 'audit-ci.jsonc')
    const repoConfigText = readFileSync(repoConfigPath, 'utf8')

    await runAuditBaseline(request)

    const givenConfigPath = readFileSync(
      join(fakeBin, 'audit-ci-config-path'),
      'utf8'
    ).trim()
    expect(readFileSync(repoConfigPath, 'utf8')).toBe(repoConfigText)
    expect(givenConfigPath).not.toBe(repoConfigPath)
    expect(existsSync(givenConfigPath)).toBe(false)
  })
})

describe('#allowAdvisory', () => {
  test('Should keep every other key of audit-ci.jsonc in its order', async () => {
    const { root, request } = stage({})
    const path = join(root, REPO_FOLDER, 'audit-ci.jsonc')
    writeFileSync(
      path,
      '{"report-type":"summary","allowlist":[],"high":true,"skip-dev":false}\n'
    )

    await allowAdvisory({
      ...request,
      ghsa: GHSA.basicFtp,
      reason: 'r',
      owner: 'Sam',
      expiryDays: '1'
    })

    expect(Object.keys(auditConfigOf(root))).toEqual([
      'report-type',
      'allowlist',
      'high',
      'skip-dev'
    ])
  })
})

describe('#forgetAllowlistEntries', () => {
  test('Should name the state file it read, whether or not it was there', () => {
    const { root } = stage({})

    const forgotten = forgetAllowlistEntries({
      workspaceRoot: root,
      runId: RUN_ID,
      repo: REPO,
      ghsas: [GHSA.braces]
    })

    expect(forgotten).toEqual({
      dropped: [GHSA.braces],
      state_file: join(
        auditStateFolder(root, RUN_ID, REPO),
        `allowlist.${REPO}.json`
      )
    })
  })
})

describe('#resolveRepoCheckout', () => {
  test('Should refuse a checkout that is not there', () => {
    const { root } = stage({ withoutRepo: true })

    expect(() =>
      resolveRepoCheckout({ workspaceRoot: root, repo: REPO })
    ).toThrow(`Repo not found: ${join(root, 'repos', REPO)}`)
  })
})

const REGISTRY_ORIGIN = 'https://registry.npmjs.org'

const WS_PUBLISH_TIMES = {
  '7.5.9': '2024-06-17T10:00:00.000Z',
  '7.5.10': '2026-11-28T18:48:00.000Z',
  '8.16.0': '2024-01-03T10:00:00.000Z',
  '8.17.1': '2026-11-27T09:00:00.000Z'
}

const registryAnswering = (packageName, publishTimes) => {
  installHttpMocks()
    .mockPool(REGISTRY_ORIGIN)
    .get(`/${packageName}`)
    .reply(200, {
      versions: Object.fromEntries(
        Object.keys(publishTimes).map((version) => [version, {}])
      ),
      time: publishTimes
    })
  return createNpmRegistryClient({ registry: REGISTRY_ORIGIN })
}

const stageWithDependencySets = (fixtureCase) => {
  const staged = stage(fixtureCase)
  mkdirSync(join(staged.root, 'config'))
  copyFileSync(
    new URL('../deps/fixtures/dependency-sets.json', import.meta.url),
    join(staged.root, 'config', 'dependency-sets.json')
  )
  return staged
}

const allowUntilInstallable = (request, overrides = {}) =>
  allowAdvisory({
    ...request,
    ghsa: GHSA.ws,
    reason: 'ws denial of service; fix inside the npm cooldown',
    owner: 'Sam Farrington',
    untilInstallable: true,
    now: new Date('2026-12-01T12:00:00Z'),
    registry: registryAnswering('ws', WS_PUBLISH_TIMES),
    ...overrides
  })

const basicFtpViaOf = (range) => ({
  source: 1000,
  name: 'basic-ftp',
  dependency: 'basic-ftp',
  title: 'basic-ftp FTP command injection.',
  url: `https://github.com/advisories/${GHSA.basicFtp}`,
  severity: 'critical',
  cwe: [],
  cvss: { score: 9.8 },
  range
})

const basicFtpReportWithRanges = (ranges) => ({
  auditReportVersion: 2,
  vulnerabilities: {
    'basic-ftp': {
      name: 'basic-ftp',
      severity: 'critical',
      isDirect: false,
      via: ranges.map(basicFtpViaOf),
      effects: [],
      range: ranges.join(' || '),
      nodes: [
        'node_modules/basic-ftp',
        'node_modules/legacy/node_modules/basic-ftp'
      ],
      fixAvailable: true
    }
  },
  metadata: { vulnerabilities: { total: 1 } }
})

const installBasicFtpVersions = (root, [topVersion, nestedVersion]) =>
  writeFileSync(
    join(root, REPO_FOLDER, 'package-lock.json'),
    JSON.stringify({
      name: REPO,
      lockfileVersion: 3,
      packages: {
        '': { name: REPO },
        'node_modules/basic-ftp': { version: topVersion },
        'node_modules/legacy/node_modules/basic-ftp': { version: nestedVersion }
      }
    })
  )

describe('#allowAdvisory until the fix is installable', () => {
  afterEach(() => {
    closeHttpMocks()
  })

  test('Should expire on the UTC day after the last fix clears the cooldown, and name the cooldown as the block', async () => {
    const { request } = stageWithDependencySets({})

    const allowed = await allowUntilInstallable(request)

    expect(allowed).toEqual({
      repo: REPO,
      kind: 'fix_blocked_upstream',
      entry: {
        [GHSA.ws]: {
          active: true,
          notes:
            'ws denial of service; fix inside the npm cooldown. Fix blocked upstream: npm min-release-age (7 days): ws 7.5.10 cannot be installed until 2026-12-05 18:48 UTC. Owner: Sam Farrington',
          expiry: '2026-12-06'
        }
      }
    })
  })

  test('Should expire on the day after a fix that becomes installable at midnight UTC', async () => {
    const { request } = stageWithDependencySets({})

    const allowed = await allowUntilInstallable(request, {
      registry: registryAnswering('ws', {
        ...WS_PUBLISH_TIMES,
        '7.5.10': '2026-11-30T00:00:00.000Z'
      })
    })

    expect(allowed.entry[GHSA.ws].expiry).toBe('2026-12-08')
  })

  test('Should write the entry into audit-ci.jsonc', async () => {
    const { root, request } = stageWithDependencySets({})

    const allowed = await allowUntilInstallable(request)

    expect(auditConfigOf(root).allowlist).toEqual([allowed.entry])
  })

  test('Should shorten an entry that expires later', async () => {
    const { root, request } = stageWithDependencySets({
      auditConfig: {
        high: true,
        allowlist: [
          { [GHSA.ws]: { active: true, notes: 'n', expiry: '2027-01-01' } }
        ]
      }
    })

    await allowUntilInstallable(request)

    expect(auditConfigOf(root).allowlist[0][GHSA.ws].expiry).toBe('2026-12-06')
  })

  test('Should refuse to extend an entry that expires sooner', async () => {
    const { request } = stageWithDependencySets({
      auditConfig: {
        high: true,
        allowlist: [
          { [GHSA.ws]: { active: true, notes: 'n', expiry: '2026-12-04' } }
        ]
      }
    })

    await expect(allowUntilInstallable(request)).rejects.toMatchObject({
      code: 'REFUSED',
      message: `Refusing: ${REPO} already allowlists ${GHSA.ws} until 2026-12-04, and --until-installable never extends an entry. Ask a person whether to renew it with --expiry-days.`
    })
  })

  test('Should refuse an entry that already expires on the same day', async () => {
    const { request } = stageWithDependencySets({
      auditConfig: {
        high: true,
        allowlist: [
          { [GHSA.ws]: { active: true, notes: 'n', expiry: '2026-12-06' } }
        ]
      }
    })

    await expect(allowUntilInstallable(request)).rejects.toMatchObject({
      code: 'REFUSED',
      message: `Refusing: ${REPO} already allowlists ${GHSA.ws} until 2026-12-06, and --until-installable never extends an entry. Ask a person whether to renew it with --expiry-days.`
    })
  })

  test('Should refuse when one installed vulnerable version has no fixed release', async () => {
    const { root, request } = stageWithDependencySets({
      npmAuditReport: basicFtpReportWithRanges(['<5.0.5', '>=6.0.0'])
    })
    installBasicFtpVersions(root, ['5.0.4', '6.1.0'])

    await expect(
      allowUntilInstallable(request, {
        ghsa: GHSA.basicFtp,
        registry: registryAnswering('basic-ftp', {
          '5.0.4': '2024-01-01T00:00:00.000Z',
          '5.0.5': '2026-11-28T09:00:00.000Z',
          '6.1.0': '2025-01-01T00:00:00.000Z'
        })
      })
    ).rejects.toMatchObject({
      code: 'REFUSED',
      message: `Refusing: ${GHSA.basicFtp} (basic-ftp) has no fixed release above 6.1.0, which ${REPO} installs, so there is no date every installed version can be fixed. Use --expiry-days instead.`
    })
  })

  test('Should refuse a fix that has cleared the cooldown', async () => {
    const { request } = stageWithDependencySets({})

    await expect(
      allowUntilInstallable(request, { now: new Date('2026-12-06T00:00:00Z') })
    ).rejects.toMatchObject({
      code: 'REFUSED',
      message:
        'Refusing: ws 7.5.10 was published 2026-11-28 18:48 UTC and cleared the 7-day npm cooldown 2026-12-05 18:48 UTC. Bump ws instead.'
    })
  })

  test('Should refuse an expiry more than 3 months away', async () => {
    const { request } = stageWithDependencySets({})

    await expect(
      allowUntilInstallable(request, {
        registry: registryAnswering('ws', {
          ...WS_PUBLISH_TIMES,
          '7.5.10': '2027-03-01T09:00:00.000Z'
        })
      })
    ).rejects.toMatchObject({
      code: 'REFUSED',
      message:
        'Refusing: expiry 2027-03-09 is more than 3 months away (latest allowed 2027-03-01). ws 7.5.10 cannot be installed until 2027-03-08 09:00 UTC. Ask a person what to do.'
    })
  })

  test('Should refuse an advisory with no fixed release', async () => {
    const { request } = stageWithDependencySets({})

    await expect(
      allowUntilInstallable(request, {
        ghsa: GHSA.basicFtp,
        registry: registryAnswering('basic-ftp', {
          '5.0.4': '2024-01-01T00:00:00.000Z',
          '5.0.5': '2024-02-01T00:00:00.000Z'
        })
      })
    ).rejects.toMatchObject({
      code: 'REFUSED',
      message: `Refusing: ${GHSA.basicFtp} (basic-ftp) has no fixed release above the versions ${REPO} installs, so there is no date it can be installed. Use --expiry-days instead.`
    })
  })

  test('Should refuse --expiry-days beside it', async () => {
    const { request } = stageWithDependencySets({})

    await expect(
      allowUntilInstallable(request, { expiryDays: '7' })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message: expect.stringContaining(
        '--until-installable sets the expiry and what blocks the fix itself. Leave out --expiry-days and --blocked-by.'
      )
    })
  })
})

describe('#removeAllowlistEntries', () => {
  const allowlisted = {
    high: true,
    allowlist: [
      { [GHSA.ws]: { active: true, notes: 'n', expiry: '2026-12-09' } },
      { [GHSA.braces]: { active: true, notes: 'n', expiry: '2026-12-09' } }
    ]
  }

  test('Should remove the entry from audit-ci.jsonc once the audit no longer reports it', async () => {
    const { root, request } = stage({
      auditConfig: allowlisted,
      npmAuditReport: EMPTY_REPORT
    })

    const removed = await removeAllowlistEntries({
      ...request,
      ghsas: [GHSA.ws, GHSA.basicFtp]
    })

    expect(removed).toEqual({
      repo: REPO,
      removed: [GHSA.ws],
      not_allowlisted: [GHSA.basicFtp],
      config_file: join(root, REPO_FOLDER, 'audit-ci.jsonc')
    })
    expect(auditConfigOf(root).allowlist).toEqual([allowlisted.allowlist[1]])
  })

  test('Should leave audit-ci.jsonc as it is when none of the GHSAs has an entry', async () => {
    const compactConfig = `${JSON.stringify(allowlisted)}\n`
    const { root, request } = stage({
      auditConfig: compactConfig,
      npmAuditReport: EMPTY_REPORT
    })

    await removeAllowlistEntries({ ...request, ghsas: [GHSA.basicFtp] })

    expect(
      readFileSync(join(root, REPO_FOLDER, 'audit-ci.jsonc'), 'utf8')
    ).toBe(compactConfig)
  })

  test('Should drop the entry from the run state too', async () => {
    const { root, request } = stage({
      auditConfig: allowlisted,
      npmAuditReport: EMPTY_REPORT,
      withPriorState: true
    })

    await removeAllowlistEntries({ ...request, ghsas: [GHSA.braces] })

    const state = JSON.parse(
      readFileSync(
        join(auditStateFolder(root, RUN_ID, REPO), `allowlist.${REPO}.json`),
        'utf8'
      )
    )
    expect(state.entries.map((row) => row.ghsa)).toEqual([GHSA.basicFtp])
  })

  test('Should refuse, and leave audit-ci.jsonc alone, while the audit still reports it', async () => {
    const { root, request } = stage({ auditConfig: allowlisted })

    await expect(
      removeAllowlistEntries({ ...request, ghsas: [GHSA.ws] })
    ).rejects.toMatchObject({
      code: 'REFUSED',
      message: `Refusing: ${REPO}'s audit still reports ${GHSA.ws}. Take the fix first, then remove the entry.`
    })
    expect(auditConfigOf(root)).toEqual(allowlisted)
  })
})
