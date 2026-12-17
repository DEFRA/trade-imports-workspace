import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join, relative } from 'node:path'
import * as yaml from 'js-yaml'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  pageUrlOf,
  recordedSuite,
  walkReaching
} from '../../test-support/recorded-suite.js'
import { makeSnapshotFixture } from '../../test-support/snapshot-fixture.js'
import { blobIdOf } from './blob-id.js'
import { copyJourney } from './copy-journey.js'
import { journeyFoldersOf } from './journey-folders.js'
import { moveJourney } from './move-journey.js'
import { takeSnapshot } from './take-snapshot.js'

const FEATURES = 'src/server/app/sets/demo-set/journeys/linear/features'
const FLOW = 'src/server/app/sets/demo-set/journeys/linear/flow/flow.js'

const suite = recordedSuite({
  walks: [walkReaching('arrival-status', 'origin')]
})

let fixture

beforeEach(async () => {
  fixture = await makeSnapshotFixture()
  vi.stubEnv('TMPDIR', fixture.scratchRoot)
  await takeSnapshot({
    workspaceRoot: fixture.root,
    journey: fixture.journey,
    runFit: suite.runFit,
    readTrace: suite.readTrace
  })
  await fixture.commitPrototype()
})
afterEach(() => {
  vi.unstubAllEnvs()
  fixture.remove()
})

const move = (extra = {}) =>
  moveJourney({
    workspaceRoot: fixture.root,
    journey: fixture.journey,
    now: () => new Date('2026-12-16T12:00:00Z'),
    runFit: suite.runFit,
    readTrace: suite.readTrace,
    ...extra
  })

const pagePathOf = (pageId) => `content/${fixture.journey}/pages/${pageId}.md`

const read = (path) => readFileSync(join(fixture.prototypeDir, path), 'utf8')

const recordOf = (journey = fixture.journey) =>
  JSON.parse(read(`snapshots/${journey}/snapshot.json`))

const retitle = (pageId, title) => ({
  path: `${FEATURES}/${pageId}/copy/copy.en.js`,
  transform: (text) => text.replace(/title: '[^']*'/, `title: '${title}'`)
})

const designerEdits = async (path, transform) => {
  fixture.editPrototypeFile(path, transform)
  await fixture.commitPrototype()
}

const moveOnto = async (...changes) => {
  const commit = await fixture.commitToMain({
    changes,
    message: 'engineering changes'
  })
  return { commit, moved: await move({ to: commit }) }
}

const journeyFiles = () =>
  Object.fromEntries(
    journeyFoldersOf(fixture.journey)
      .filter((folder) => existsSync(join(fixture.prototypeDir, folder)))
      .flatMap((folder) =>
        readdirSync(join(fixture.prototypeDir, folder), {
          recursive: true,
          withFileTypes: true
        })
          .filter((entry) => entry.isFile())
          .map((entry) =>
            relative(fixture.prototypeDir, join(entry.parentPath, entry.name))
          )
      )
      .sort()
      .map((path) => [path, readFileSync(join(fixture.prototypeDir, path))])
  )

const picturePathOf = (page) =>
  `snapshots/${fixture.journey}/pictures/${page}-page.jpeg`

const designerNotesPath = () => `content/${fixture.journey}/notes.txt`

const walkWithFrames = (frames) => ({
  test: 'walk-pictures',
  loads: [
    {
      path: pageUrlOf('arrival-status'),
      html: '<main><h1>a</h1></main>',
      time: 1
    },
    { path: pageUrlOf('origin'), html: '<main><h1>o</h1></main>', time: 20 }
  ],
  frames,
  actions: [{ time: 19, method: 'click' }]
})

const moveTwiceDroppingAPicture = async () => {
  const withBothPictures = recordedSuite({
    walks: [
      walkWithFrames([
        { time: 2, image: 'old-arrival' },
        { time: 21, image: 'old-origin' }
      ])
    ]
  })
  const withOnePicture = recordedSuite({
    walks: [walkWithFrames([{ time: 2, image: 'new-arrival' }])]
  })
  const moveOntoWith = async (walkSuite, content) =>
    move({
      to: await fixture.commitToMain({
        changes: [{ path: 'CHANGE.md', content }],
        message: 'engineering changes'
      }),
      runFit: walkSuite.runFit,
      readTrace: walkSuite.readTrace
    })
  await moveOntoWith(withBothPictures, 'first newer frontend\n')
  fixture.writePrototypeFile(designerNotesPath(), 'mine')
  await fixture.commitPrototype()
  await moveOntoWith(withOnePicture, 'second newer frontend\n')
}

describe('#moveJourney', () => {
  test('takes the new page for a page only engineering changed, byte for byte what the new snapshot writes', async () => {
    await moveOnto(retitle('origin', 'Where was the consignment sent from?'))

    const page = read(pagePathOf('origin'))
    expect(page).toContain('# Where was the consignment sent from?')
    expect(page).toBe(
      await fixture.prototypeTextAt('HEAD^2', pagePathOf('origin'))
    )
  })

  test('keeps a page only the designer changed exactly as they left it', async () => {
    await designerEdits(pagePathOf('crossing'), (text) =>
      text.replace('By road', 'By lorry')
    )
    const designerPage = read(pagePathOf('crossing'))

    await moveOnto(retitle('origin', 'Where was the consignment sent from?'))

    expect(read(pagePathOf('crossing'))).toBe(designerPage)
  })

  test('takes engineering string and keeps the designer string when both changed different strings of one page', async () => {
    await designerEdits(pagePathOf('crossing'), (text) =>
      text.replace('By road', 'By lorry')
    )

    const { moved } = await moveOnto(
      retitle('crossing', 'How did the load cross the border?')
    )

    const page = read(pagePathOf('crossing'))
    expect(page).toContain('# How did the load cross the border?')
    expect(page).toContain('By lorry')
    expect(page).not.toContain('By road')
    expect(moved.clashes).toBe(0)
  })

  test('keeps the designer words and counts one clash when both changed the same string', async () => {
    await designerEdits(pagePathOf('crossing'), (text) =>
      text.replace(
        '# How did the consignment cross the border?',
        '# Your words'
      )
    )

    const { moved } = await moveOnto(
      retitle('crossing', 'How did the load cross the border?')
    )

    expect(read(pagePathOf('crossing'))).toContain('# Your words')
    expect(moved.clashes).toBe(1)
  })

  test('makes one commit with the commit before it and a commit holding the new snapshot as parents, and records the new commit', async () => {
    const before = (await fixture.prototypeGit('rev-parse', 'HEAD')).trim()
    await designerEdits(pagePathOf('crossing'), (text) =>
      text.replace('By road', 'By lorry')
    )
    const beforeMove = (await fixture.prototypeGit('rev-parse', 'HEAD')).trim()
    const { commit } = await moveOnto(
      retitle('crossing', 'How did the load cross the border?')
    )

    const parents = (
      await fixture.prototypeGit('rev-list', '--parents', '-n1', 'HEAD')
    ).split(' ')
    const theirsPage = await fixture.prototypeTextAt(
      'HEAD^2',
      pagePathOf('crossing')
    )
    expect(parents[1]).toBe(beforeMove)
    expect(beforeMove).not.toBe(before)
    expect(theirsPage).toContain('By road')
    expect(theirsPage).toContain('# How did the load cross the border?')
    expect(recordOf().source.commit).toBe(commit)
    expect(recordOf().files[pagePathOf('crossing')]).toBe(blobIdOf(theirsPage))
    expect(await fixture.prototypeGit('status', '--porcelain')).toBe('')
  })

  test('puts every file of the journey back byte for byte when git reverts the move', async () => {
    const original = journeyFiles()
    await moveOnto(retitle('origin', 'Where was the consignment sent from?'))

    await fixture.prototypeGit(
      '-c',
      'user.name=tim-test',
      '-c',
      'user.email=tim-test@example.invalid',
      'revert',
      '-m',
      '1',
      'HEAD',
      '--no-edit'
    )

    expect(journeyFiles()).toEqual(original)
  })

  test('writes the new snapshot picture and deletes the picture it no longer has', async () => {
    await moveTwiceDroppingAPicture()

    expect(read(picturePathOf('arrival-status'))).toBe('new-arrival')
    expect(
      existsSync(join(fixture.prototypeDir, picturePathOf('origin')))
    ).toBe(false)
  })

  test('writes the app data files from the new snapshot', async () => {
    await moveTwiceDroppingAPicture()
    const dataPath = `app/data/${fixture.journey}/countries.json`

    expect(read(dataPath)).toBe(
      await fixture.prototypeTextAt('HEAD^2', dataPath)
    )
  })

  test('leaves a file of the designer in the journey folders alone', async () => {
    await moveTwiceDroppingAPicture()

    expect(read(designerNotesPath())).toBe('mine')
  })

  test('logs the page counts of the move in the Moved journey line', async () => {
    const lines = []
    const commit = await fixture.commitToMain({
      changes: [retitle('origin', 'Where was the consignment sent from?')],
      message: 'engineering changes'
    })

    await move({
      to: commit,
      log: (message, fields) => lines.push({ message, fields })
    })

    const movedLines = lines.filter(
      ({ message }) => message === 'Moved journey'
    )
    expect(movedLines).toHaveLength(1)
    expect(movedLines[0].fields.pages).toEqual({
      unchanged: 5,
      takenNew: 1,
      keptDesigner: 0,
      merged: 0,
      added: 0,
      removed: 0
    })
  })

  test('logs one error naming the journey and the commit, and rejects, when a step before writing fails', async () => {
    const lines = []
    await designerEdits(`snapshots/${fixture.journey}/snapshot.json`, (text) =>
      text.replace(recordOf().files[pagePathOf('origin')], 'f'.repeat(40))
    )
    const commit = await fixture.commitToMain({
      changes: [retitle('origin', 'Where was the consignment sent from?')],
      message: 'engineering changes'
    })

    await expect(
      move({
        to: commit,
        log: (message, fields) => lines.push({ message, fields })
      })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })

    const errorLines = lines.filter(({ fields }) => fields.err)
    expect(errorLines).toHaveLength(1)
    expect(errorLines[0].fields).toMatchObject({
      journey: fixture.journey,
      to: commit
    })
  })

  test('keeps a page engineering removed and the designer changed whole: its file and its entry in journey.yaml, with one clash', async () => {
    await designerEdits(pagePathOf('crossing'), (text) =>
      text.replace('By road', 'By lorry')
    )
    const designerPage = read(pagePathOf('crossing'))
    const designerEntry = yaml
      .load(read(`content/${fixture.journey}/journey.yaml`))
      .pages.find(({ id }) => id === 'crossing')

    const { moved } = await moveOnto({
      path: FLOW,
      transform: (text) =>
        text
          .replace(
            "      { id: 'transport-mode', slug: 'transport-mode' },\n",
            ''
          )
          .replace("      { id: 'crossing', slug: 'crossing' }\n", '')
          .replace(
            "{ id: 'contact-details', slug: 'contact-details' },",
            "{ id: 'contact-details', slug: 'contact-details' }"
          )
    })

    const pages = yaml.load(
      read(`content/${fixture.journey}/journey.yaml`)
    ).pages
    expect(read(pagePathOf('crossing'))).toBe(designerPage)
    expect(pages.find(({ id }) => id === 'crossing')).toEqual(designerEntry)
    expect(pages.at(-1).id).toBe('crossing')
    expect(
      existsSync(join(fixture.prototypeDir, pagePathOf('transport-mode')))
    ).toBe(false)
    expect(pages.map(({ id }) => id)).not.toContain('transport-mode')
    expect(moved.clashes).toBe(1)
  })

  test('moves a copy keeping its own journey file keys and the set capture', async () => {
    await copyJourney({
      workspaceRoot: fixture.root,
      journey: fixture.journey,
      name: 'demo-trial'
    })
    await fixture.commitPrototype()
    const commit = await fixture.commitToMain({
      changes: [retitle('origin', 'Where was the consignment sent from?')],
      message: 'engineering changes'
    })

    await move({ journey: 'demo-trial', to: commit })

    const moved = yaml.load(read('content/demo-trial/journey.yaml'))
    expect(moved.id).toBe('demo-trial')
    expect(moved.homepage.variant).toBe('demo-trial')
    expect(recordOf('demo-trial').copiedFrom.journey).toBe(fixture.journey)
    expect(recordOf('demo-trial').source.commit).toBe(commit)
    expect(read('content/demo-trial/pages/origin.md')).toContain(
      '# Where was the consignment sent from?'
    )
    expect(
      readdirSync(
        join(fixture.root, 'workareas', 'prototype-snapshots', 'traces')
      )
    ).toEqual([fixture.journey])
  })
})

describe('#moveJourney refusals', () => {
  const expectRefusedWithNothingChanged = async ({ message, code, extra }) => {
    const head = await fixture.prototypeGit('rev-parse', 'HEAD')
    const record = read(`snapshots/${fixture.journey}/snapshot.json`)

    await expect(move(extra)).rejects.toMatchObject({
      code,
      message: expect.stringContaining(message)
    })

    expect(await fixture.prototypeGit('rev-parse', 'HEAD')).toBe(head)
    expect(read(`snapshots/${fixture.journey}/snapshot.json`)).toBe(record)
  }

  test('refuses a journey with no record', async () => {
    await expect(move({ journey: 'unrecorded' })).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: expect.stringContaining('has no record for unrecorded')
    })
  })

  test('refuses staged changes in the prototype', async () => {
    fixture.writePrototypeFile('README.md', 'staged')
    await fixture.prototypeGit('add', 'README.md')

    await expectRefusedWithNothingChanged({
      code: 'USAGE',
      message: 'The design prototype has staged changes'
    })
  })

  test('refuses changes not committed in the journey folders and names the path', async () => {
    fixture.editPrototypeFile(pagePathOf('origin'), (text) => `${text}more\n`)

    await expectRefusedWithNothingChanged({
      code: 'USAGE',
      message: `${fixture.journey} has changes that are not committed: ${pagePathOf('origin')}`
    })
  })

  test('refuses the commit the journey is already at', async () => {
    await expectRefusedWithNothingChanged({
      code: 'USAGE',
      message: `${fixture.journey} is already at ${fixture.firstSha}`,
      extra: { to: fixture.firstSha }
    })
  })

  test('refuses a commit neither the clone nor origin has', async () => {
    await expectRefusedWithNothingChanged({
      code: 'NOT_FOUND',
      message: 'the clone has no such commit, and origin has none.',
      extra: { to: 'f'.repeat(40) }
    })
  })

  test('refuses a prototype that is not a git checkout', async () => {
    rmSync(join(fixture.prototypeDir, '.git'), { recursive: true })

    await expect(move()).rejects.toMatchObject({
      code: 'USAGE',
      message: expect.stringContaining('is not a git checkout')
    })
  })
})
