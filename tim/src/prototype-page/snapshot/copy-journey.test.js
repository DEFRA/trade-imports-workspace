import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { makeSnapshotFixture } from '../../test-support/snapshot-fixture.js'
import { blobTextWithFinalNewline } from '../../spec/diff.js'
import { journeyDifferencesOf } from '../not-built-yet/compare-journey.js'
import { blobIdOf } from './blob-id.js'
import { copyJourney } from './copy-journey.js'

let fixture

beforeEach(async () => {
  fixture = await makeSnapshotFixture()
  await fixture.takeAndCommitJourney()
})
afterEach(() => fixture.remove())

const FIXED_TIME = new Date('2026-12-16T12:00:00Z')

const copy = (name, extra = {}) =>
  copyJourney({
    workspaceRoot: fixture.root,
    journey: fixture.journey,
    name,
    now: () => FIXED_TIME,
    ...extra
  })

const readPrototypeFile = (path) =>
  readFileSync(join(fixture.prototypeDir, path), 'utf8')

describe('#copyJourney', () => {
  test('answers the copy, its address and every file it wrote', async () => {
    const copied = await copy('demo-trial')

    expect(copied).toMatchObject({
      journey: fixture.journey,
      name: 'demo-trial',
      address: '/demo-trial'
    })
    expect(copied.files).toContain('snapshots/demo-trial/snapshot.json')
    expect(
      copied.files.every((path) => existsSync(join(fixture.prototypeDir, path)))
    ).toBe(true)
  })

  test('records when and from which journey the copy was made, with the same source', async () => {
    await copy('demo-trial')

    const original = JSON.parse(
      readPrototypeFile(`snapshots/${fixture.journey}/snapshot.json`)
    )
    const copied = JSON.parse(
      readPrototypeFile('snapshots/demo-trial/snapshot.json')
    )
    expect(copied.copiedFrom).toEqual({
      journey: fixture.journey,
      copiedAt: '2026-12-16T12:00:00.000Z'
    })
    expect(copied.source).toEqual(original.source)
  })

  test('starts a copy with no move reports and copies every other file of the journey', async () => {
    fixture.writePrototypeFile(
      `snapshots/${fixture.journey}/moves/2026-12-16-aaaaaaa-bbbbbbb/report.json`,
      '{}'
    )
    fixture.writePrototypeFile(`content/${fixture.journey}/notes.txt`, 'mine')

    const copied = await copy('demo-trial')

    expect(copied.files.filter((path) => path.includes('/moves/'))).toEqual([])
    expect(
      existsSync(join(fixture.prototypeDir, 'snapshots/demo-trial/moves'))
    ).toBe(false)
    expect(readPrototypeFile('content/demo-trial/notes.txt')).toBe('mine')
  })

  test('starts a copy with no real-changes report and copies every other file of the journey', async () => {
    fixture.writePrototypeFile(
      `snapshots/${fixture.journey}/real-changes/report.json`,
      '{}'
    )
    fixture.writePrototypeFile(`content/${fixture.journey}/notes.txt`, 'mine')

    const copied = await copy('demo-trial')

    expect(
      copied.files.filter((path) => path.includes('/real-changes/'))
    ).toEqual([])
    expect(
      existsSync(
        join(fixture.prototypeDir, 'snapshots/demo-trial/real-changes')
      )
    ).toBe(false)
    expect(readPrototypeFile('content/demo-trial/notes.txt')).toBe('mine')
  })

  test('copies the original list of what is not built yet under the copy name', async () => {
    const listPath = `snapshots/${fixture.journey}/not-built-yet.json`
    const list = { journey: fixture.journey, commit: 'abc', items: [] }
    fixture.writePrototypeFile(listPath, JSON.stringify(list))

    const copied = await copy('demo-trial')

    expect(fixture.notBuiltYetListOf('demo-trial')).toEqual({
      ...list,
      journey: 'demo-trial'
    })
    expect(copied.files).toContain('snapshots/demo-trial/not-built-yet.json')
  })

  test('refuses a name the journeys list already holds', async () => {
    fixture.writePrototypeFile(
      'app/config/shared/journeys.yaml',
      'journeys:\n  - id: taken-name\n'
    )

    await expect(copy('taken-name')).rejects.toThrow(
      'taken-name is a journey the design prototype already lists'
    )
  })

  test('says what it refused when it is given a log', async () => {
    const logged = []

    await expect(
      copy('tools', {
        log: (message, fields) => logged.push([message, fields.name])
      })
    ).rejects.toThrow('an address the design prototype uses itself')

    expect(logged).toEqual([['Refused a copy', 'tools']])
  })

  test('refuses a journey with no record and logs the refusal once with the journey and the name', async () => {
    const logged = []

    await expect(
      copyJourney({
        workspaceRoot: fixture.root,
        journey: 'no-such-journey',
        name: 'demo-trial',
        log: (message, { journey, name }) =>
          logged.push([message, journey, name])
      })
    ).rejects.toThrow(/no-such-journey/)

    expect(logged).toEqual([
      ['Refused a copy', 'no-such-journey', 'demo-trial']
    ])
  })

  test('records the blob of the copy journey file as rewritten, and git holds it', async () => {
    await copy('demo-trial')

    const copiedRecord = JSON.parse(
      readPrototypeFile('snapshots/demo-trial/snapshot.json')
    )
    const blobId = copiedRecord.files['content/demo-trial/journey.yaml']
    expect(blobId).toBe(
      blobIdOf(readPrototypeFile('content/demo-trial/journey.yaml'))
    )
    expect(await blobTextWithFinalNewline(fixture.prototypeDir, blobId)).toBe(
      readPrototypeFile('content/demo-trial/journey.yaml')
    )
  })

  test('compares an uncommitted copy with one edited page as only that page changed', async () => {
    await copy('demo-trial')
    fixture.editPrototypeFile('content/demo-trial/pages/origin.md', (text) =>
      text.replace('# Where did', '# From where did')
    )

    const { items } = await journeyDifferencesOf({
      workspaceRoot: fixture.root,
      journey: 'demo-trial'
    })

    expect(items).toEqual([
      {
        kind: 'changed-string',
        where: 'heading',
        copyKey: 'title',
        from: 'Where did the consignment come from?',
        to: 'From where did the consignment come from?',
        page: 'origin',
        requirements: JSON.parse(
          readPrototypeFile('snapshots/demo-trial/snapshot.json')
        ).pages.origin.requirements
      }
    ])
  })
})
