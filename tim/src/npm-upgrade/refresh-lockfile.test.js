import { describe, expect, test } from 'vitest'
import {
  cases,
  expectedRunOf,
  replayUpgradeCase
} from './__fixtures__/npm-upgrade-workspace.js'

const RUN_ARGS = cases['refresh-lockfile'][0].args

const refreshWithPlatformPackages = (update) =>
  replayUpgradeCase('refresh-lockfile', {
    name: update,
    args: RUN_ARGS,
    platformPackages: true,
    queues: { update: [update] }
  })

describe('#refreshLockfile', () => {
  test.each(
    cases['refresh-lockfile'].map((fixtureCase) => [
      fixtureCase.name,
      fixtureCase
    ])
  )(
    'Should do what refresh-lockfile.sh did: %s',
    async (name, fixtureCase) => {
      const timRun = await replayUpgradeCase('refresh-lockfile', fixtureCase)

      expect(timRun).toEqual(expectedRunOf('refresh-lockfile', name))
    },
    60_000
  )

  test('Should roll back when npm update drops a platform package that is still declared', async () => {
    const timRun = await refreshWithPlatformPackages('drop-platform')

    expect(timRun.exitCode).toBe(1)
    expect(JSON.parse(timRun.stdout)).toMatchObject({
      status: 'rolled_back',
      commit: null,
      reason:
        'npm update left entries that npm ci needs out of package-lock.json: @parcel/watcher-linux-x64-glibc (for node_modules/@parcel/watcher)'
    })
    expect(timRun.repo.log).toBe('<COMMIT 1> Fixture repo\n')
    expect(timRun.repo.packageLock).toContain(
      '"node_modules/@parcel/watcher-linux-x64-glibc"'
    )
  }, 60_000)

  test('Should commit when npm update drops a platform package its parent no longer declares', async () => {
    const timRun = await refreshWithPlatformPackages('retire-platform')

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
