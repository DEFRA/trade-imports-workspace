import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { makeSnapshotFixture } from '../../test-support/snapshot-fixture.js'
import { readSnapshotRecord } from '../snapshot/record.js'
import { baselineTextOf } from './baseline.js'

const ORIGIN_PAGE = 'content/demo-set/pages/origin.md'

let fixture

beforeEach(async () => {
  fixture = await makeSnapshotFixture()
})
afterEach(() => fixture.remove())

const recordOf = () =>
  readSnapshotRecord({
    prototypeDir: fixture.prototypeDir,
    journey: fixture.journey
  })

const baseline = (path) =>
  baselineTextOf({
    prototypeDir: fixture.prototypeDir,
    record: recordOf(),
    path
  })

describe('#baselineTextOf', () => {
  test('gives the file from disk while it still has the recorded blob id, though git holds nothing', async () => {
    await fixture.runTim(['snapshot', fixture.journey])

    const text = await baseline(ORIGIN_PAGE)

    expect(text).toBe(
      readFileSync(join(fixture.prototypeDir, ORIGIN_PAGE), 'utf8')
    )
  })

  test('gives what tim wrote, from git, once the file has changed', async () => {
    await fixture.takeAndCommitJourney()
    fixture.editPrototypeFile(ORIGIN_PAGE, (text) =>
      text.replace('# Where did', '# From where did')
    )

    const text = await baseline(ORIGIN_PAGE)

    expect(text).toContain('# Where did')
  })

  test('gives nothing for a path the record does not list', async () => {
    await fixture.takeAndCommitJourney()

    expect(await baseline('content/demo-set/pages/unknown.md')).toBe(undefined)
  })

  test('refuses a changed file whose recorded blob git does not hold, saying to commit', async () => {
    await fixture.takeAndCommitJourney()
    fixture.editPrototypeFile(ORIGIN_PAGE, (text) => `${text}\nedited\n`)
    const record = recordOf()
    record.files[ORIGIN_PAGE] = 'a'.repeat(40)

    await expect(
      baselineTextOf({
        prototypeDir: fixture.prototypeDir,
        record,
        path: ORIGIN_PAGE
      })
    ).rejects.toThrow('Commit the journey, then try again.')
  })
})
