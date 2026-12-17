import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { join, relative } from 'node:path'
import * as yaml from 'js-yaml'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  pageUrlOf,
  recordedSuite,
  walkReaching
} from '../../test-support/recorded-suite.js'
import {
  ADDED_PAGE_TEXT,
  DESIGNER_CROSSING_HEADING,
  designerAddsPageAfterOrigin,
  designerRetitlesCrossing,
  ENGINEERING_CROSSING_HEADING,
  engineeringDropsArrivalDate,
  engineeringRemovesCrossingFromFlow,
  engineeringRetitlesCrossing,
  makeSnapshotFixture,
  designerRetitlesOriginToSharedHeading,
  retitleChange,
  retitlesOriginToSharedHeading,
  SHARED_ORIGIN_HEADING
} from '../../test-support/snapshot-fixture.js'
import { compareJourney } from '../not-built-yet/compare-journey.js'
import { journeyYamlPathOf, pageFilePathOf } from './move-outcomes.js'
import { blobIdOf } from './blob-id.js'
import { copyJourney } from './copy-journey.js'
import { journeyFoldersOf } from './journey-folders.js'
import { moveJourney } from './move-journey.js'
import { takeSnapshot } from './take-snapshot.js'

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

const read = (path) => readFileSync(join(fixture.prototypeDir, path), 'utf8')

const recordOf = (journey = fixture.journey) =>
  JSON.parse(read(`snapshots/${journey}/snapshot.json`))

const designerEdits = (path, transform) =>
  fixture.commitDesignerChanges([{ path, transform }])

const moveOnto = (...engineeringChanges) =>
  fixture.moveAfterChanges({
    engineeringChanges,
    moveTo: (commit) => move({ to: commit })
  })

const linesLoggedByClashingMove = async () => {
  const lines = []
  await fixture.commitDesignerChanges([designerRetitlesCrossing])
  const commit = await fixture.commitToMain({
    changes: [engineeringRetitlesCrossing],
    message: 'engineering changes'
  })
  await move({
    to: commit,
    log: (message, fields) => lines.push({ message, fields })
  })
  return lines
}

const journeyFiles = (journey = fixture.journey) =>
  Object.fromEntries(
    journeyFoldersOf(journey)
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

const picturedSuite = (images) =>
  recordedSuite({
    walks: [
      walkWithFrames([
        { time: 2, image: `${images}-arrival` },
        { time: 21, image: `${images}-origin` }
      ])
    ]
  })

const moveToWith = (walkSuite, commit, extra = {}) =>
  move({
    to: commit,
    runFit: walkSuite.runFit,
    readTrace: walkSuite.readTrace,
    ...extra
  })

const moveOntoWith = async (walkSuite, change) =>
  moveToWith(
    walkSuite,
    await fixture.commitToMain({
      changes: [change],
      message: 'engineering changes'
    })
  )

const moveTwiceDroppingAPicture = async () => {
  const withOnePicture = recordedSuite({
    walks: [walkWithFrames([{ time: 2, image: 'new-arrival' }])]
  })
  await moveOntoWith(picturedSuite('old'), {
    path: 'CHANGE.md',
    content: 'first newer frontend\n'
  })
  fixture.writePrototypeFile(designerNotesPath(), 'mine')
  await fixture.commitPrototype()
  await moveOntoWith(withOnePicture, {
    path: 'CHANGE.md',
    content: 'second newer frontend\n'
  })
}

describe('#moveJourney', () => {
  test('takes the new page for a page only engineering changed, byte for byte what the new snapshot writes', async () => {
    await moveOnto(
      retitleChange('origin', 'Where was the consignment sent from?')
    )

    const page = read(
      pageFilePathOf({ journey: fixture.journey, pageId: 'origin' })
    )
    expect(page).toContain('# Where was the consignment sent from?')
    expect(page).toBe(
      await fixture.prototypeTextAt(
        'HEAD^2',
        pageFilePathOf({ journey: fixture.journey, pageId: 'origin' })
      )
    )
  })

  test('keeps a page only the designer changed exactly as they left it', async () => {
    await designerEdits(
      pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' }),
      (text) => text.replace('By road', 'By lorry')
    )
    const designerPage = read(
      pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' })
    )

    await moveOnto(
      retitleChange('origin', 'Where was the consignment sent from?')
    )

    expect(
      read(pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' }))
    ).toBe(designerPage)
  })

  test('takes engineering string and keeps the designer string when both changed different strings of one page', async () => {
    await designerEdits(
      pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' }),
      (text) => text.replace('By road', 'By lorry')
    )

    const { moved } = await moveOnto(engineeringRetitlesCrossing)

    const page = read(
      pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' })
    )
    expect(page).toContain(`# ${ENGINEERING_CROSSING_HEADING}`)
    expect(page).toContain('By lorry')
    expect(page).not.toContain('By road')
    expect(moved.clashes).toEqual([])
  })

  test('keeps the designer words and lists the one clash with both versions when both changed the same string', async () => {
    await fixture.commitDesignerChanges([designerRetitlesCrossing])

    const { moved } = await moveOnto(engineeringRetitlesCrossing)

    expect(
      read(pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' }))
    ).toContain(`# ${DESIGNER_CROSSING_HEADING}`)
    expect(moved.clashes).toEqual([
      {
        pageId: 'crossing',
        where: 'heading',
        path: ['heading'],
        kind: 'bothChanged',
        mine: DESIGNER_CROSSING_HEADING,
        engineering: ENGINEERING_CROSSING_HEADING
      }
    ])
  })

  test('lists a page the designer deleted that engineering changed, keeping the deletion', async () => {
    await fixture.commitDesignerChanges([
      {
        path: pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' }),
        remove: true
      }
    ])

    const { moved } = await moveOnto(engineeringRetitlesCrossing)

    expect(moved.clashes).toEqual([
      {
        pageId: 'crossing',
        where: 'page',
        path: ['page'],
        kind: 'designerRemoved',
        engineering: await fixture.prototypeTextAt(
          'HEAD^2',
          pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' })
        )
      }
    ])
    expect(
      existsSync(
        join(
          fixture.prototypeDir,
          pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' })
        )
      )
    ).toBe(false)
  })

  test('joins a page the designer added after the page it followed, leading on to the page the new flow gives it', async () => {
    await fixture.commitDesignerChanges(designerAddsPageAfterOrigin)

    const { moved } = await moveOnto(engineeringDropsArrivalDate)

    const pages = yaml.load(read(journeyYamlPathOf(fixture.journey))).pages
    expect(pages.map(({ id }) => id).slice(0, 4)).toEqual([
      'arrival-status',
      'origin',
      'extra-checks',
      'contact-details'
    ])
    expect(pages.find(({ id }) => id === 'origin').next).toBe('extra-checks')
    expect(pages.find(({ id }) => id === 'extra-checks').next).toBe(
      'contact-details'
    )
    expect(
      read(pageFilePathOf({ journey: fixture.journey, pageId: 'extra-checks' }))
    ).toBe(ADDED_PAGE_TEXT)
    expect(moved.clashes).toEqual([])
    expect(moved.joinedPages).toEqual([
      { pageId: 'extra-checks', followedPageId: 'origin' }
    ])
  })

  test('makes one commit with the commit before it and a commit holding the new snapshot as parents, and records the new commit', async () => {
    const before = (await fixture.prototypeGit('rev-parse', 'HEAD')).trim()
    await designerEdits(
      pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' }),
      (text) => text.replace('By road', 'By lorry')
    )
    const beforeMove = (await fixture.prototypeGit('rev-parse', 'HEAD')).trim()
    const { commit } = await moveOnto(engineeringRetitlesCrossing)

    const parents = (
      await fixture.prototypeGit('rev-list', '--parents', '-n1', 'HEAD')
    ).split(' ')
    const theirsPage = await fixture.prototypeTextAt(
      'HEAD^2',
      pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' })
    )
    expect(parents[1]).toBe(beforeMove)
    expect(beforeMove).not.toBe(before)
    expect(theirsPage).toContain('By road')
    expect(theirsPage).toContain(`# ${ENGINEERING_CROSSING_HEADING}`)
    expect(recordOf().source.commit).toBe(commit)
    expect(
      recordOf().files[
        pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' })
      ]
    ).toBe(blobIdOf(theirsPage))
    expect(await fixture.prototypeGit('status', '--porcelain')).toBe('')
  })

  test('puts every file of the journey back byte for byte when git reverts the move', async () => {
    const original = journeyFiles()
    await moveOnto(
      retitleChange('origin', 'Where was the consignment sent from?')
    )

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
      changes: [
        retitleChange('origin', 'Where was the consignment sent from?')
      ],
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

  test('logs each clash once with its journey, page, place and kind, and the summary with counts, and no value of either side', async () => {
    const lines = await linesLoggedByClashingMove()

    expect(
      lines.filter(
        ({ message }) => message === 'Kept the designer words over a clash'
      )
    ).toEqual([
      {
        message: 'Kept the designer words over a clash',
        fields: {
          journey: fixture.journey,
          page: 'crossing',
          place: 'heading',
          kind: 'bothChanged'
        }
      }
    ])
    expect(
      lines.find(({ message }) => message === 'Moved journey').fields
    ).toMatchObject({ clashes: 1, joinedPages: 0 })
    const logged = JSON.stringify(lines)
    expect(logged).not.toContain(DESIGNER_CROSSING_HEADING)
    expect(logged).not.toContain(ENGINEERING_CROSSING_HEADING)
  })

  test('logs one error naming the journey and the commit, and rejects, when a step before writing fails', async () => {
    const lines = []
    await designerEdits(`snapshots/${fixture.journey}/snapshot.json`, (text) =>
      text.replace(
        recordOf().files[
          pageFilePathOf({ journey: fixture.journey, pageId: 'origin' })
        ],
        'f'.repeat(40)
      )
    )
    const commit = await fixture.commitToMain({
      changes: [
        retitleChange('origin', 'Where was the consignment sent from?')
      ],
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
    await designerEdits(
      pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' }),
      (text) => text.replace('By road', 'By lorry')
    )
    const designerPage = read(
      pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' })
    )
    const designerEntry = yaml
      .load(read(`content/${fixture.journey}/journey.yaml`))
      .pages.find(({ id }) => id === 'crossing')

    const { moved } = await moveOnto(engineeringRemovesCrossingFromFlow)

    const pages = yaml.load(
      read(`content/${fixture.journey}/journey.yaml`)
    ).pages
    expect(
      read(pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' }))
    ).toBe(designerPage)
    expect(pages.find(({ id }) => id === 'crossing')).toEqual(designerEntry)
    expect(pages.at(-1).id).toBe('crossing')
    expect(
      existsSync(
        join(
          fixture.prototypeDir,
          pageFilePathOf({ journey: fixture.journey, pageId: 'transport-mode' })
        )
      )
    ).toBe(false)
    expect(pages.map(({ id }) => id)).not.toContain('transport-mode')
    expect(moved.clashes).toEqual([
      {
        pageId: 'crossing',
        where: 'page',
        path: ['page'],
        kind: 'gone',
        mine: designerPage
      }
    ])
  })

  test('moves a copy keeping its own journey file keys and the set capture', async () => {
    await copyJourney({
      workspaceRoot: fixture.root,
      journey: fixture.journey,
      name: 'demo-trial'
    })
    await fixture.commitPrototype()
    const commit = await fixture.commitToMain({
      changes: [
        retitleChange('origin', 'Where was the consignment sent from?')
      ],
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
    fixture.editPrototypeFile(
      pageFilePathOf({ journey: fixture.journey, pageId: 'origin' }),
      (text) => `${text}more\n`
    )

    await expectRefusedWithNothingChanged({
      code: 'USAGE',
      message: `${fixture.journey} has changes that are not committed: ${pageFilePathOf({ journey: fixture.journey, pageId: 'origin' })}`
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

describe('#moveJourney Not built yet list', () => {
  const originRequirements = () => recordOf().pages.origin.requirements

  const moveOntoSharedOriginHeading = () =>
    fixture.moveAfterChanges({
      designerChanges: [designerRetitlesOriginToSharedHeading],
      engineeringChanges: [retitlesOriginToSharedHeading],
      moveTo: (commit) => move({ to: commit })
    })

  test('lists a change engineering made the same way as Built, takes it off Not built yet and commits the list with the move', async () => {
    const { commit } = await moveOntoSharedOriginHeading()

    const list = fixture.notBuiltYetListOf()
    expect(list.commit).toBe(commit)
    expect(list.items).toEqual([])
    expect(list.lastMove.built).toEqual([
      {
        kind: 'changed-string',
        page: 'origin',
        where: 'heading',
        copyKey: 'title',
        from: 'Where did the consignment come from?',
        to: SHARED_ORIGIN_HEADING,
        requirements: originRequirements()
      }
    ])
    expect(list.lastMove.builtDifferently).toEqual([])
    expect(await fixture.prototypeGit('status', '--porcelain')).toBe('')
  })

  test('lists a clash as Built differently and keeps the designer words on Not built yet', async () => {
    await fixture.commitDesignerChanges([designerRetitlesCrossing])

    const { moved } = await moveOnto(engineeringRetitlesCrossing)

    const list = fixture.notBuiltYetListOf()
    expect(moved.list.builtDifferently).toEqual(list.lastMove.builtDifferently)
    expect(list.lastMove.built).toEqual([])
    expect(list.lastMove.builtDifferently).toEqual([
      {
        page: 'crossing',
        where: 'heading',
        kind: 'bothChanged',
        requirements: recordOf().pages.crossing.requirements
      }
    ])
    expect(list.items).toEqual([
      expect.objectContaining({
        kind: 'changed-string',
        page: 'crossing',
        where: 'heading',
        from: ENGINEERING_CROSSING_HEADING,
        to: DESIGNER_CROSSING_HEADING
      })
    ])
  })

  test('puts every file of the journey back, the list included, when git reverts the move', async () => {
    await fixture.commitDesignerChanges([designerRetitlesCrossing])
    await compareJourney({
      workspaceRoot: fixture.root,
      journey: fixture.journey
    })
    await fixture.commitPrototype()
    const original = journeyFiles()

    await moveOnto(engineeringRetitlesCrossing)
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

  test("moves a copy on its own, writes the copy's list at the new commit with its own Built item, and leaves the original as it was", async () => {
    await copyJourney({
      workspaceRoot: fixture.root,
      journey: fixture.journey,
      name: 'demo-trial'
    })
    await designerEdits(
      pageFilePathOf({ journey: 'demo-trial', pageId: 'origin' }),
      (text) =>
        text.replace(
          '# Where did the consignment come from?',
          `# ${SHARED_ORIGIN_HEADING}`
        )
    )
    await compareJourney({ workspaceRoot: fixture.root, journey: 'demo-trial' })
    await fixture.commitPrototype()
    const copyRecordBefore = recordOf('demo-trial')
    const originalBefore = journeyFiles()
    const commit = await fixture.commitToMain({
      changes: [retitlesOriginToSharedHeading],
      message: 'engineering changes'
    })

    await move({ journey: 'demo-trial', to: commit })

    expect(recordOf('demo-trial').source.commit).toBe(commit)
    expect(read('content/demo-trial/pages/origin.md')).toContain(
      `# ${SHARED_ORIGIN_HEADING}`
    )
    const copyList = fixture.notBuiltYetListOf('demo-trial')
    expect(copyList).toMatchObject({
      journey: 'demo-trial',
      commit,
      lastMove: { from: fixture.firstSha, to: commit }
    })
    expect(copyList.lastMove.built).toEqual([
      {
        kind: 'changed-string',
        page: 'origin',
        where: 'heading',
        copyKey: 'title',
        from: 'Where did the consignment come from?',
        to: SHARED_ORIGIN_HEADING,
        requirements: copyRecordBefore.pages.origin.requirements
      }
    ])
    expect(journeyFiles()).toEqual(originalBefore)
    expect(recordOf().source.commit).toBe(fixture.firstSha)
  })

  test('moves the original without changing a copy that was moved on its own', async () => {
    await copyJourney({
      workspaceRoot: fixture.root,
      journey: fixture.journey,
      name: 'demo-trial'
    })
    await fixture.commitPrototype()
    const commit = await fixture.commitToMain({
      changes: [retitlesOriginToSharedHeading],
      message: 'engineering changes'
    })
    await move({ journey: 'demo-trial', to: commit })
    const copyBefore = journeyFiles('demo-trial')

    await move({ to: commit })

    expect(journeyFiles('demo-trial')).toEqual(copyBefore)
  })

  test('lists a page engineering removed and the designer changed as Not built yet and Built differently, with none of its old items Built', async () => {
    await designerEdits(
      pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' }),
      (text) => text.replace('By road', 'By lorry')
    )
    const crossingRequirements = recordOf().pages.crossing.requirements

    await moveOnto(engineeringRemovesCrossingFromFlow)

    const list = fixture.notBuiltYetListOf()
    expect(list.lastMove.built).toEqual([])
    expect(list.lastMove.builtDifferently).toEqual([
      {
        page: 'crossing',
        where: 'page',
        kind: 'gone',
        requirements: crossingRequirements
      }
    ])
    expect(
      list.items
        .filter(({ kind }) => kind === 'new-page')
        .map(({ page }) => page)
    ).toEqual(['crossing'])
  })

  test('refuses a move when the commit the journey is recorded at is in neither the clone nor origin, and writes nothing', async () => {
    await designerEdits(`snapshots/${fixture.journey}/snapshot.json`, (text) =>
      text.replace(recordOf().source.commit, 'e'.repeat(40))
    )
    const commit = await fixture.commitToMain({
      changes: [retitlesOriginToSharedHeading],
      message: 'engineering changes'
    })
    const head = await fixture.prototypeGit('rev-parse', 'HEAD')

    await expect(move({ to: commit })).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: expect.stringContaining('e'.repeat(40))
    })

    expect(await fixture.prototypeGit('rev-parse', 'HEAD')).toBe(head)
    expect(await fixture.prototypeGit('status', '--porcelain')).toBe('')
  })

  test('logs the counts of items, Built and Built differently in the Moved journey line, and no words of the list', async () => {
    const lines = await linesLoggedByClashingMove()

    expect(
      lines.find(({ message }) => message === 'Moved journey').fields
    ).toEqual({
      journey: fixture.journey,
      from: fixture.firstSha,
      to: recordOf().source.commit,
      commit: await fixture.prototypeGit('rev-parse', 'HEAD'),
      report: `2026-12-16-${fixture.firstSha.slice(0, 7)}-${recordOf().source.commit.slice(0, 7)}`,
      pages: {
        unchanged: 5,
        takenNew: 0,
        keptDesigner: 0,
        merged: 1,
        added: 0,
        removed: 0
      },
      clashes: 1,
      joinedPages: 0,
      items: 1,
      built: 0,
      builtDifferently: 1
    })
    const logged = JSON.stringify(lines)
    expect(logged).not.toContain(DESIGNER_CROSSING_HEADING)
    expect(logged).not.toContain(ENGINEERING_CROSSING_HEADING)
    expect(logged).not.toContain('How did the consignment cross the border?')
  })
})

describe('#moveJourney report', () => {
  const retitlesOrigin = (title) => retitleChange('origin', title)

  const firstAndSecondMoveWithPictures = async () => {
    const first = await moveOntoWith(
      picturedSuite('first'),
      retitlesOrigin('Where was it sent from?')
    )
    const second = await moveOntoWith(
      picturedSuite('second'),
      retitlesOrigin('Where did it come from?')
    )
    return { first, second }
  }

  test('keeps a report of the page the move changed, with its old and new picture, in the move commit', async () => {
    const { second } = await firstAndSecondMoveWithPictures()

    const report = fixture.moveReportDataOf(second.report.id)
    expect(report.pageEntries).toEqual([
      {
        pageId: 'origin',
        outcome: 'takenNew',
        outcomeWords: 'Took the new page',
        followedPageId: null,
        clashes: [],
        oldPicture: 'old-origin-page.jpeg',
        newPicture: 'new-origin-page.jpeg'
      }
    ])
    expect(report.movedAt).toBe('2026-12-16T12:00:00.000Z')
    expect(read(`${second.report.folder}/old-origin-page.jpeg`)).toBe(
      'first-origin'
    )
    expect(read(`${second.report.folder}/new-origin-page.jpeg`)).toBe(
      'second-origin'
    )
    expect(await fixture.prototypeGit('status', '--porcelain')).toBe('')
  })

  test('words a clash as the move words it, in the data and in the text', async () => {
    await fixture.commitDesignerChanges([designerRetitlesCrossing])

    const { moved } = await moveOnto(engineeringRetitlesCrossing)

    const words = `You and engineering both changed heading. Yours is kept: "${DESIGNER_CROSSING_HEADING}". Engineering's is "${ENGINEERING_CROSSING_HEADING}".`
    const takeTheirsCommand = `tim prototype take-theirs ${fixture.journey} heading --page crossing`
    const report = fixture.moveReportDataOf(moved.report.id)
    expect(
      report.pageEntries.find(({ pageId }) => pageId === 'crossing').clashes
    ).toEqual([
      { where: 'heading', kind: 'bothChanged', words, takeTheirsCommand }
    ])
    const text = read(`${moved.report.folder}/report.md`)
    expect(text).toContain(`- ${words}`)
    expect(text).toContain(`Take theirs: \`${takeTheirsCommand}\``)
  })

  test('reports a page the designer added, following the page it joined and with no pictures', async () => {
    await fixture.commitDesignerChanges(designerAddsPageAfterOrigin)

    const { moved } = await moveOnto(engineeringDropsArrivalDate)

    const report = fixture.moveReportDataOf(moved.report.id)
    expect(
      report.pageEntries.find(({ pageId }) => pageId === 'extra-checks')
    ).toEqual({
      pageId: 'extra-checks',
      outcome: 'designerAdded',
      outcomeWords: 'Added by you',
      followedPageId: 'origin',
      clashes: [],
      oldPicture: null,
      newPicture: null
    })
  })

  test('leaves a page the move did not change out of the report', async () => {
    const { moved } = await moveOnto(
      retitleChange('origin', 'Where was the consignment sent from?')
    )

    const report = fixture.moveReportDataOf(moved.report.id)
    expect(report.pageEntries.map(({ pageId }) => pageId)).toEqual(['origin'])
    expect(report.pages.unchanged).toBe(5)
  })

  test('keeps each move its own report, with the pictures it was written with', async () => {
    const { first, second } = await firstAndSecondMoveWithPictures()

    expect(fixture.moveReportIdsOf()).toEqual(
      [first.report.id, second.report.id].sort()
    )
    expect(
      fixture.moveReportDataOf(first.report.id).pageEntries[0].newPicture
    ).toBe('new-origin-page.jpeg')
    expect(read(`${first.report.folder}/new-origin-page.jpeg`)).toBe(
      'first-origin'
    )
    expect(read(picturePathOf('origin'))).toBe('second-origin')
  })

  test('replaces the folder of an earlier move with the same id the same day', async () => {
    const commitB = await fixture.commitToMain({
      changes: [retitlesOrigin('Where was it sent from?')],
      message: 'engineering changes'
    })
    const first = await moveToWith(picturedSuite('first'), commitB)
    await moveToWith(picturedSuite('second'), fixture.firstSha)
    fixture.writePrototypeFile(`${first.report.folder}/stale.txt`, 'stale')
    await fixture.commitPrototype()

    const third = await moveToWith(picturedSuite('third'), commitB, {
      now: () => new Date('2026-12-16T18:00:00Z')
    })

    expect(third.report.id).toBe(first.report.id)
    expect(fixture.moveReportIdsOf()).toHaveLength(2)
    expect(fixture.moveReportDataOf(third.report.id).movedAt).toBe(
      '2026-12-16T18:00:00.000Z'
    )
    expect(
      readdirSync(join(fixture.prototypeDir, third.report.folder))
    ).toEqual(['new-origin-page.jpeg', 'report.json', 'report.md'])
    expect(await fixture.prototypeGit('status', '--porcelain')).toBe('')
  })

  test('logs when a move replaces the report folder of an earlier move', async () => {
    const lines = []
    const commitB = await fixture.commitToMain({
      changes: [retitlesOrigin('Where was it sent from?')],
      message: 'engineering changes'
    })
    const first = await moveToWith(picturedSuite('first'), commitB)
    await moveToWith(picturedSuite('second'), fixture.firstSha)

    await moveToWith(picturedSuite('third'), commitB, {
      log: (message, fields) => lines.push({ message, fields })
    })

    expect(
      lines.filter(
        ({ message }) => message === 'Replaced an earlier move report'
      )
    ).toEqual([
      {
        message: 'Replaced an earlier move report',
        fields: { journey: fixture.journey, reportId: first.report.id }
      }
    ])
  })

  test('commits the move report with the move, and a git revert takes it out again', async () => {
    const {
      moved: { report }
    } = await moveOnto(
      retitleChange('origin', 'Where was the consignment sent from?')
    )
    const reportFolder = join(fixture.prototypeDir, report.folder)
    expect(existsSync(join(reportFolder, 'report.json'))).toBe(true)
    expect(existsSync(join(reportFolder, 'report.md'))).toBe(true)
    expect(
      await fixture.prototypeGit('show', '--name-only', '--format=', 'HEAD')
    ).toContain(`${report.folder}/report.json`)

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

    expect(
      existsSync(
        join(fixture.prototypeDir, `snapshots/${fixture.journey}/moves`)
      )
    ).toBe(false)
  })
})
