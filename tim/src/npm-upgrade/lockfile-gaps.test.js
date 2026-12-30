import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import {
  lockfileGaps,
  lockfileGapsAt,
  newLockfileGaps,
  lockfileGapsReason
} from './lockfile-gaps.js'

const fixturePath = (name) =>
  new URL(`./__fixtures__/lockfiles/${name}.json`, import.meta.url)

const lockfileFixture = (name) =>
  JSON.parse(readFileSync(fixturePath(name), 'utf8'))

const withoutKeys = (lock, keys) => ({
  ...lock,
  packages: Object.fromEntries(
    Object.entries(lock.packages).filter(([key]) => !keys.includes(key))
  )
})

const OTHER_PLATFORM_KEYS = [
  'node_modules/@parcel/watcher-android-arm64',
  'node_modules/@parcel/watcher-linux-x64-musl'
]

describe('#lockfileGaps', () => {
  test('Should find no gap in a lockfile npm wrote whole', () => {
    expect(lockfileGaps(lockfileFixture('parcel-watcher-2.6.0'))).toEqual([])
  })

  test('Should name each optional platform package that has no entry, with the entry that declares it', () => {
    const pruned = withoutKeys(
      lockfileFixture('parcel-watcher-2.6.0'),
      OTHER_PLATFORM_KEYS
    )

    expect(lockfileGaps(pruned)).toEqual([
      {
        name: '@parcel/watcher-android-arm64',
        neededBy: 'node_modules/@parcel/watcher'
      },
      {
        name: '@parcel/watcher-linux-x64-musl',
        neededBy: 'node_modules/@parcel/watcher'
      }
    ])
  })

  test('Should resolve a dependency from a nested node_modules folder before the top one', () => {
    const lock = {
      packages: {
        '': { dependencies: { outer: '^1.0.0' } },
        'node_modules/outer': { dependencies: { inner: '^2.0.0' } },
        'node_modules/outer/node_modules/inner': { version: '2.0.0' }
      }
    }

    expect(lockfileGaps(lock)).toEqual([])
  })

  test('Should resolve a dependency from the top node_modules folder when no nested one holds it', () => {
    const lock = {
      packages: {
        '': { dependencies: { outer: '^1.0.0' } },
        'node_modules/outer': { dependencies: { '@scope/inner': '^2.0.0' } },
        'node_modules/@scope/inner': { version: '2.0.0' }
      }
    }

    expect(lockfileGaps(lock)).toEqual([])
  })

  test('Should name a missing dev dependency of the root', () => {
    const lock = {
      packages: { '': { devDependencies: { vitest: '^4.0.0' } } }
    }

    expect(lockfileGaps(lock)).toEqual([{ name: 'vitest', neededBy: '(root)' }])
  })
})

describe('#newLockfileGaps', () => {
  test('Should find no new gap when an update drops a platform package the new version no longer declares', () => {
    const before = lockfileGaps(lockfileFixture('parcel-watcher-2.5.0'))
    const after = lockfileGaps(lockfileFixture('parcel-watcher-2.6.0'))

    expect(newLockfileGaps(before, after)).toEqual([])
  })

  test('Should return only the gaps the earlier lockfile did not have', () => {
    const before = [{ name: 'date-fns', neededBy: '(root)' }]
    const after = [
      { name: 'date-fns', neededBy: '(root)' },
      {
        name: '@parcel/watcher-android-arm64',
        neededBy: 'node_modules/@parcel/watcher'
      }
    ]

    expect(newLockfileGaps(before, after)).toEqual([
      {
        name: '@parcel/watcher-android-arm64',
        neededBy: 'node_modules/@parcel/watcher'
      }
    ])
  })
})

describe('#lockfileGapsAt', () => {
  const folders = []

  afterEach(() => {
    folders.splice(0).forEach((folder) => rmSync(folder, { recursive: true }))
  })

  test('Should find no gap when the folder has no lockfile', () => {
    const folder = mkdtempSync(join(tmpdir(), 'lockfile-gaps-'))
    folders.push(folder)

    expect(lockfileGapsAt(join(folder, 'package-lock.json'))).toEqual([])
  })
})

describe('#lockfileGapsReason', () => {
  test('Should name the command, and each gap with the entry that needs it', () => {
    const gaps = [
      {
        name: '@parcel/watcher-linux-x64-glibc',
        neededBy: 'node_modules/@parcel/watcher'
      },
      { name: 'date-fns', neededBy: '(root)' }
    ]

    expect(lockfileGapsReason('npm update', gaps)).toBe(
      'npm update left entries that npm ci needs out of package-lock.json: @parcel/watcher-linux-x64-glibc (for node_modules/@parcel/watcher), date-fns (for (root))'
    )
  })
})
