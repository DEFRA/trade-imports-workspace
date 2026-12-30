import { describe, expect, test } from 'vitest'
import {
  OVERRIDES,
  cases,
  expectedRunOf,
  replayUpgradeCase
} from './__fixtures__/npm-upgrade-workspace.js'

const RUN_ARGS = cases['reset-overrides'][0].args
const TRIAL_FOLDER = 'trade-imports-animals-frontend/override-trial'
const TRIAL_LOCK = `${TRIAL_FOLDER}/package-lock.json`
const TRIAL_PACKAGE_JSON = `${TRIAL_FOLDER}/package.json`
const LINUX_WATCHER_KEY = '"node_modules/@parcel/watcher-linux-x64-glibc"'
const reasonFor = (npmCommand) =>
  `${npmCommand} left entries that npm ci needs out of package-lock.json: @parcel/watcher-linux-x64-glibc (for node_modules/@parcel/watcher)`

const resetWithPlatformPackages = (queues) =>
  replayUpgradeCase('reset-overrides', {
    name: JSON.stringify(queues),
    args: RUN_ARGS,
    overrides: OVERRIDES,
    auditRules: [],
    platformPackages: true,
    queues
  })

describe('#resetOverrides', () => {
  test.each(
    cases['reset-overrides'].map((fixtureCase) => [
      fixtureCase.name,
      fixtureCase
    ])
  )(
    'Should do what reset-overrides.sh did: %s',
    async (name, fixtureCase) => {
      const timRun = await replayUpgradeCase('reset-overrides', fixtureCase)

      expect(timRun).toEqual(expectedRunOf('reset-overrides', name))
    },
    60_000
  )

  test('Should stop, with the trial lockfile put back, when npm update drops a platform package that is still declared', async () => {
    const timRun = await resetWithPlatformPackages({
      update: ['drop-platform']
    })

    expect(timRun.exitCode).toBe(1)
    expect(JSON.parse(timRun.stdout)).toMatchObject({
      status: 'stopped',
      commit: null,
      reason: reasonFor('npm update')
    })
    expect(timRun.repo.log).toBe('<COMMIT 1> Fixture repo\n')
    expect(timRun.files[TRIAL_LOCK]).toContain(LINUX_WATCHER_KEY)
    expect(timRun.files[TRIAL_LOCK]).not.toContain('"version": "3.0.3"')
  }, 60_000)

  test('Should stop, with the trial package.json put back, when npm update changes it and drops a platform package', async () => {
    const timRun = await resetWithPlatformPackages({
      update: ['drop-platform-package-json']
    })

    expect(timRun.exitCode).toBe(1)
    expect(JSON.parse(timRun.stdout).reason).toBe(reasonFor('npm update'))
    expect(timRun.files[TRIAL_PACKAGE_JSON]).not.toContain('"^3.0.3"')
  }, 60_000)

  test('Should stop when the trial npm install drops a platform package that is still declared', async () => {
    const timRun = await resetWithPlatformPackages({
      installLock: ['drop-platform']
    })

    expect(timRun.exitCode).toBe(1)
    expect(JSON.parse(timRun.stdout)).toMatchObject({
      status: 'stopped',
      commit: null,
      reason: reasonFor('npm install')
    })
    expect(timRun.repo.log).toBe('<COMMIT 1> Fixture repo\n')
    expect(timRun.files[TRIAL_LOCK]).toContain(LINUX_WATCHER_KEY)
  }, 60_000)

  test('Should stop in the next trial, deciding no override, when a failed npm install left the lockfile without a platform package', async () => {
    const timRun = await resetWithPlatformPackages({
      installLock: ['drop-platform', 'keep'],
      installAll: [1, 0]
    })

    expect(timRun.exitCode).toBe(1)
    expect(JSON.parse(timRun.stdout)).toMatchObject({
      status: 'stopped',
      commit: null,
      kept: [],
      removed: [],
      reason: reasonFor('npm install')
    })
    expect(timRun.repo.log).toBe('<COMMIT 1> Fixture repo\n')
  }, 60_000)

  test('Should stop, with the repo put back to HEAD, when npm install after the copy-back drops a platform package', async () => {
    const timRun = await resetWithPlatformPackages({
      installLock: ['keep', 'drop-platform']
    })

    expect(timRun.exitCode).toBe(1)
    expect(JSON.parse(timRun.stdout)).toMatchObject({
      status: 'stopped',
      commit: null,
      reason: reasonFor('npm install')
    })
    expect(timRun.repo.log).toBe('<COMMIT 1> Fixture repo\n')
  }, 60_000)

  test('Should commit when npm update drops a platform package its parent no longer declares', async () => {
    const timRun = await resetWithPlatformPackages({
      update: ['retire-platform']
    })

    expect(timRun.exitCode).toBe(0)
    expect(JSON.parse(timRun.stdout)).toMatchObject({
      status: 'committed',
      reason: null
    })
    expect(timRun.repo.packageLock).not.toContain(LINUX_WATCHER_KEY)
  }, 60_000)
})
