import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as yaml from 'js-yaml'
import { describe, expect, test } from 'vitest'
import {
  ADDED_PAGE_TEXT,
  designerAddsPageAfterOrigin,
  designerRetitlesCrossing,
  engineeringAddsExtraChecksPage,
  ENGINEERING_CROSSING_HEADING,
  engineeringDropsArrivalDate,
  engineeringRetitlesCrossing,
  retitleChange,
  useSnapshotFixture
} from '../../test-support/snapshot-fixture.js'
import { blobIdOf } from './blob-id.js'
import { journeyYamlPathOf, pageFilePathOf } from './move-outcomes.js'
import { takeTheirs } from './take-theirs.js'

const fixture = useSnapshotFixture()

const read = (path) => readFileSync(join(fixture.prototypeDir, path), 'utf8')

const designerRewordsCrossingBody = {
  path: designerRetitlesCrossing.path,
  transform: (text) => text.replace('By road', 'By lorry')
}

const take = (options) =>
  takeTheirs({
    workspaceRoot: fixture.root,
    journey: fixture.journey,
    ...options
  })

const takenAfterBothRetitledCrossing = () =>
  fixture.takeCommitAndMove({
    designerChanges: [designerRetitlesCrossing, designerRewordsCrossingBody],
    engineeringChanges: [engineeringRetitlesCrossing]
  })

const expectRefusedWithNothingWritten = async ({ options, code, message }) => {
  const before = fixture
    .prototypeFiles()
    .map((file) => [
      file,
      readFileSync(join(fixture.prototypeDir, file), 'utf8')
    ])

  await expect(take(options)).rejects.toMatchObject({ code, message })

  expect(
    fixture
      .prototypeFiles()
      .map((file) => [
        file,
        readFileSync(join(fixture.prototypeDir, file), 'utf8')
      ])
  ).toEqual(before)
}

describe('#takeTheirs', () => {
  test('writes engineering heading and keeps every other string of the designer', async () => {
    await takenAfterBothRetitledCrossing()

    const taken = await take({ page: 'crossing', path: ['heading'] })

    expect(taken).toEqual({
      journey: fixture.journey,
      page: 'crossing',
      path: ['heading'],
      wrote: true
    })
    expect(
      read(pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' }))
    ).toContain(`# ${ENGINEERING_CROSSING_HEADING}`)
    expect(
      read(pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' }))
    ).toContain('By lorry')
  })

  test('changes only the one page file and commits nothing', async () => {
    await takenAfterBothRetitledCrossing()
    const head = await fixture.prototypeGit('rev-parse', 'HEAD')

    await take({ page: 'crossing', path: ['heading'] })

    expect(await fixture.prototypeGit('status', '--porcelain')).toBe(
      ` M ${pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' })}`
    )
    expect(await fixture.prototypeGit('rev-parse', 'HEAD')).toBe(head)
  })

  test('writes nothing and says so when the designer value is already engineering value', async () => {
    await takenAfterBothRetitledCrossing()
    await take({ page: 'crossing', path: ['heading'] })
    const afterFirst = read(
      pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' })
    )

    const taken = await take({ page: 'crossing', path: ['heading'] })

    expect(taken.wrote).toBe(false)
    expect(
      read(pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' }))
    ).toBe(afterFirst)
  })

  test('takes a value in journey.yaml when no page is given and changes only that value', async () => {
    await fixture.takeCommitAndMove({
      designerChanges: [
        {
          path: journeyYamlPathOf(fixture.journey),
          transform: (text) => {
            const document = yaml.load(text)
            document.pages.find(({ id }) => id === 'origin').next = 'crossing'
            return yaml.dump(document)
          }
        }
      ],
      engineeringChanges: [engineeringDropsArrivalDate]
    })
    const before = yaml.load(read(journeyYamlPathOf(fixture.journey)))

    await take({ path: ['pages', 'origin', 'next'] })

    const after = yaml.load(read(journeyYamlPathOf(fixture.journey)))
    expect(after.pages.find(({ id }) => id === 'origin').next).toBe(
      'contact-details'
    )
    expect({
      ...after,
      pages: after.pages.filter(({ id }) => id !== 'origin')
    }).toEqual({
      ...before,
      pages: before.pages.filter(({ id }) => id !== 'origin')
    })
  })

  test('writes engineering whole page file over the designer page file at place page and commits nothing', async () => {
    const extraChecksFile = pageFilePathOf({
      journey: fixture.journey,
      pageId: 'extra-checks'
    })
    await fixture.takeAndCommitJourney()
    await fixture.commitDesignerChanges(designerAddsPageAfterOrigin)
    await fixture.moveAfterChanges({
      engineeringChanges: engineeringAddsExtraChecksPage
    })
    const engineeringText = await fixture.prototypeTextAt(
      'HEAD^2',
      extraChecksFile
    )
    const head = await fixture.prototypeGit('rev-parse', 'HEAD')

    const taken = await take({ page: 'extra-checks', path: ['page'] })

    expect(read(extraChecksFile)).not.toBe(ADDED_PAGE_TEXT)
    expect(read(extraChecksFile)).toBe(engineeringText)
    expect(taken.wrote).toBe(true)
    expect(await fixture.prototypeGit('status', '--porcelain')).toBe(
      ` M ${extraChecksFile}`
    )
    expect(await fixture.prototypeGit('rev-parse', 'HEAD')).toBe(head)
  })

  test('writes engineering whole view over the designer view at place view', async () => {
    const viewPath = `app/views/${fixture.journey}/crossing.html`
    const engineeringView = '<p>Engineering</p>\n'
    const recordPath = `snapshots/${fixture.journey}/snapshot.json`
    await fixture.takeCommitAndMove({
      engineeringChanges: [retitleChange('origin', 'Where was it sent from?')]
    })
    await fixture.commitDesignerChanges([
      { path: viewPath, content: engineeringView },
      {
        path: recordPath,
        transform: (text) => {
          const record = JSON.parse(text)
          record.files[viewPath] = blobIdOf(engineeringView)
          return JSON.stringify(record, null, 2)
        }
      }
    ])
    fixture.writePrototypeFile(viewPath, '<p>Mine</p>\n')

    await take({ page: 'crossing', path: ['view'] })

    expect(read(viewPath)).toBe(engineeringView)
  })

  test('logs the journey, page, place and whether it wrote, and never the value', async () => {
    await takenAfterBothRetitledCrossing()
    const lines = []

    await take({
      page: 'crossing',
      path: ['heading'],
      log: (message, fields) => lines.push({ message, fields })
    })

    expect(lines).toEqual([
      {
        message: 'Took the engineering version of a place',
        fields: {
          journey: fixture.journey,
          page: 'crossing',
          place: 'heading',
          wrote: true
        }
      }
    ])
    expect(JSON.stringify(lines)).not.toContain(ENGINEERING_CROSSING_HEADING)
  })
})

describe('#takeTheirs refusals', () => {
  test('refuses a journey with no record', async () => {
    await expectRefusedWithNothingWritten({
      options: { journey: 'unrecorded', page: 'crossing', path: ['heading'] },
      code: 'NOT_FOUND',
      message: expect.stringContaining('has no record for unrecorded')
    })
  })

  test('refuses a page the record has no page file for', async () => {
    await takenAfterBothRetitledCrossing()

    await expectRefusedWithNothingWritten({
      options: { page: 'no-such-page', path: ['heading'] },
      code: 'NOT_FOUND',
      message: `The record of ${fixture.journey} has no page file for no-such-page, so there is nothing of engineering's to take. Nothing was written.`
    })
  })

  test('refuses a place where engineering has no value, and says engineering removed it', async () => {
    await takenAfterBothRetitledCrossing()

    await expectRefusedWithNothingWritten({
      options: { page: 'crossing', path: ['no-such-key'] },
      code: 'USAGE',
      message:
        'Engineering removed no-such-key on crossing in the journey, so there is nothing to take. Nothing was written.'
    })
  })

  test('refuses a view engineering has none of', async () => {
    await takenAfterBothRetitledCrossing()

    await expectRefusedWithNothingWritten({
      options: { page: 'crossing', path: ['view'] },
      code: 'USAGE',
      message: `Engineering has no view for crossing in ${fixture.journey}, so there is nothing to take. Nothing was written.`
    })
  })

  test('refuses place page where the designer deleted the page file, and leaves it deleted', async () => {
    await fixture.takeCommitAndMove({
      designerChanges: [
        {
          path: pageFilePathOf({
            journey: fixture.journey,
            pageId: 'crossing'
          }),
          remove: true
        }
      ],
      engineeringChanges: [engineeringRetitlesCrossing]
    })

    await expectRefusedWithNothingWritten({
      options: { page: 'crossing', path: ['page'] },
      code: 'USAGE',
      message: `You deleted the page file for crossing in ${fixture.journey}. Taking engineering's version cannot put it back in the flow. Nothing was written.`
    })
    expect(fixture.prototypeFiles()).not.toContain(
      `/${pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' })}`
    )
  })

  test('logs a failure with the error, not a refusal, when the take itself breaks', async () => {
    await takenAfterBothRetitledCrossing()
    fixture.writePrototypeFile(
      journeyYamlPathOf(fixture.journey),
      'pages: [unclosed'
    )
    const lines = []

    await expect(
      take({
        path: ['pages', 'origin', 'next'],
        log: (message, fields) => lines.push({ message, fields })
      })
    ).rejects.toMatchObject({ name: 'YAMLException' })

    expect(lines).toHaveLength(1)
    expect(lines[0].message).toBe(
      'Failed to take the engineering version of a place'
    )
    expect(lines[0].fields).toMatchObject({
      journey: fixture.journey,
      place: 'pages origin next',
      err: expect.objectContaining({ name: 'YAMLException' })
    })
  })

  test('logs one refusal with the error and the place', async () => {
    await takenAfterBothRetitledCrossing()
    const lines = []

    await expect(
      take({
        page: 'crossing',
        path: ['no-such-key'],
        log: (message, fields) => lines.push({ message, fields })
      })
    ).rejects.toMatchObject({ code: 'USAGE' })

    expect(lines).toHaveLength(1)
    expect(lines[0].message).toBe(
      'Refused to take the engineering version of a place'
    )
    expect(lines[0].fields).toMatchObject({
      journey: fixture.journey,
      page: 'crossing',
      place: 'no-such-key',
      err: expect.objectContaining({ code: 'USAGE' })
    })
  })
})
