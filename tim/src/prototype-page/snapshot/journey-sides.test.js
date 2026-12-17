import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { picturedSuite } from '../../test-support/recorded-suite.js'
import {
  useTakenSnapshotFixture,
  retitleChange
} from '../../test-support/snapshot-fixture.js'
import { copyJourney } from './copy-journey.js'
import {
  newPicturesOf,
  newSnapshotOf,
  oldPicturesOf,
  recordedTexts
} from './journey-sides.js'
import { pageFilePathOf, journeyYamlPathOf } from './move-outcomes.js'
import { realSetOf } from '../../commands/prototype/real-frontends.js'

const suite = picturedSuite('first')

const fixture = useTakenSnapshotFixture(suite)

const recordOf = (journey) =>
  JSON.parse(
    readFileSync(
      join(fixture.prototypeDir, `snapshots/${journey}/snapshot.json`),
      'utf8'
    )
  )

const snapshotAtTip = async (journey) => {
  const commit = await fixture.commitToMain({
    changes: [retitleChange('origin', 'Where was it sent from?')],
    message: 'engineering changes'
  })
  const second = picturedSuite('second')
  return newSnapshotOf({
    workspaceRoot: fixture.root,
    prototypeDir: fixture.prototypeDir,
    journey,
    oldRecord: recordOf(journey),
    set: realSetOf(fixture.root, recordOf(journey).source.set),
    commit,
    branch: 'main',
    log: () => {},
    seams: { runFit: second.runFit, readTrace: second.readTrace },
    now: () => new Date('2026-12-16T12:00:00Z')
  })
}

describe('#recordedTexts', () => {
  test('gives each merged file as tim wrote it, read by blob id from git even after the file changes on disk', async () => {
    const path = pageFilePathOf({ journey: fixture.journey, pageId: 'origin' })
    const written = readFileSync(join(fixture.prototypeDir, path), 'utf8')
    fixture.editPrototypeFile(path, (text) => `${text}\nDesigner words\n`)

    const texts = await recordedTexts({
      prototypeDir: fixture.prototypeDir,
      journey: fixture.journey,
      record: recordOf(fixture.journey)
    })

    expect(texts[path]).toBe(written)
    expect(Object.keys(texts)).toContain(journeyYamlPathOf(fixture.journey))
  })
})

describe('#oldPicturesOf and #newPicturesOf', () => {
  test('gives the bytes of each picture the record names, by file name', async () => {
    const pictures = oldPicturesOf({
      prototypeDir: fixture.prototypeDir,
      journey: fixture.journey,
      record: recordOf(fixture.journey)
    })

    expect(pictures['origin-page.jpeg'].toString()).toBe('first-origin')
  })

  test('leaves out a picture the prototype no longer holds', async () => {
    rmSync(
      join(
        fixture.prototypeDir,
        `snapshots/${fixture.journey}/pictures/origin-page.jpeg`
      )
    )

    const pictures = oldPicturesOf({
      prototypeDir: fixture.prototypeDir,
      journey: fixture.journey,
      record: recordOf(fixture.journey)
    })

    expect(Object.keys(pictures)).not.toContain('origin-page.jpeg')
  })

  test('gives the bytes of each picture the new snapshot holds', async () => {
    const newSnapshot = await snapshotAtTip(fixture.journey)

    expect(
      newPicturesOf({ journey: fixture.journey, newSnapshot })[
        'origin-page.jpeg'
      ].toString()
    ).toBe('second-origin')
  })
})

describe('#newSnapshotOf', () => {
  test('rewrites the journey file of a copy to the copy name and keeps where it was copied from', async () => {
    await copyJourney({
      workspaceRoot: fixture.root,
      journey: fixture.journey,
      name: 'demo-trial'
    })
    await fixture.commitPrototype()

    const newSnapshot = await snapshotAtTip('demo-trial')

    const yamlText = Object.fromEntries(newSnapshot.files)[
      journeyYamlPathOf('demo-trial')
    ]
    expect(yamlText).toContain('id: demo-trial')
    expect(newSnapshot.record.copiedFrom.journey).toBe(fixture.journey)
  })
})
