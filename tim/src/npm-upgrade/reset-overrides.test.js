import { describe, expect, test } from 'vitest'
import {
  OVERRIDES,
  cases,
  expectedRunOf,
  replayUpgradeCase
} from './__fixtures__/npm-upgrade-workspace.js'

const RUN_ARGS = cases['reset-overrides'][0].args
const TRIAL_LOCK =
  'trade-imports-animals-frontend/override-trial/package-lock.json'

const resetWithPlatformPackages = (update) =>
  replayUpgradeCase('reset-overrides', {
    name: update,
    args: RUN_ARGS,
    overrides: OVERRIDES,
    auditRules: [],
    platformPackages: true,
    queues: { update: [update] }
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
    const timRun = await resetWithPlatformPackages('drop-platform')

    expect(timRun.exitCode).toBe(1)
    expect(JSON.parse(timRun.stdout)).toMatchObject({
      status: 'stopped',
      commit: null,
      reason:
        'npm update left entries that npm ci needs out of package-lock.json: @parcel/watcher-linux-x64-glibc (for node_modules/@parcel/watcher)'
    })
    expect(timRun.repo.log).toBe('<COMMIT 1> Fixture repo\n')
    expect(timRun.files[TRIAL_LOCK]).toContain(
      '"node_modules/@parcel/watcher-linux-x64-glibc"'
    )
    expect(timRun.files[TRIAL_LOCK]).not.toContain('"version": "3.0.3"')
  }, 60_000)

  test('Should commit when npm update drops a platform package its parent no longer declares', async () => {
    const timRun = await resetWithPlatformPackages('retire-platform')

    expect(timRun.exitCode).toBe(0)
    expect(JSON.parse(timRun.stdout)).toMatchObject({
      status: 'committed',
      reason: null
    })
    expect(timRun.repo.packageLock).not.toContain(
      '"node_modules/@parcel/watcher-linux-x64-glibc"'
    )
  }, 60_000)
})
