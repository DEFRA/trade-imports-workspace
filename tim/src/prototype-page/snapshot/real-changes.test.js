import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import {
  picturedSuite,
  recordedSuite,
  walkReaching
} from '../../test-support/recorded-suite.js'
import {
  engineeringAddsExtraChecksPage,
  engineeringRemovesCrossingFromFlow,
  useTakenSnapshotFixture,
  retitleChange
} from '../../test-support/snapshot-fixture.js'
import { copyJourney } from './copy-journey.js'
import { workOutRealChanges } from './real-changes.js'

const NOW = new Date('2026-12-16T12:00:00Z')
const firstSuite = picturedSuite('first')

const fixture = useTakenSnapshotFixture(firstSuite)

const workOut = ({ suite, journey = fixture.journey, ...extra }) =>
  workOutRealChanges({
    workspaceRoot: fixture.root,
    journey,
    now: () => NOW,
    runFit: suite.runFit,
    readTrace: suite.readTrace,
    ...extra
  })

const read = (path) => readFileSync(join(fixture.prototypeDir, path), 'utf8')

const commitToMain = (...changes) =>
  fixture.commitToMain({ changes, message: 'engineering changes' })

describe('#workOutRealChanges', () => {
  test('reports the page engineering changed, with the item and both pictures byte for byte', async () => {
    const recordedPicture = read(
      `snapshots/${fixture.journey}/pictures/origin-page.jpeg`
    )
    const tip = await commitToMain(
      retitleChange('origin', 'Where was the consignment sent from?')
    )

    const result = await workOut({ suite: picturedSuite('second') })

    expect(result.pages).toHaveLength(1)
    expect(result.pages[0]).toMatchObject({
      pageId: 'origin',
      change: 'changed',
      items: [
        {
          kind: 'changed-string',
          where: 'heading',
          page: 'origin',
          to: 'Where was the consignment sent from?'
        }
      ],
      oldPicture: 'old-origin-page.jpeg',
      newPicture: 'new-origin-page.jpeg'
    })
    const folder = `snapshots/${fixture.journey}/real-changes`
    expect(read(`${folder}/old-origin-page.jpeg`)).toBe(recordedPicture)
    expect(read(`${folder}/new-origin-page.jpeg`)).toBe('second-origin')
    expect(fixture.realChangesDataOf().tipCommit).toBe(tip)
  })

  test('reports a page engineering added, with the requirements of the new record', async () => {
    await commitToMain(...engineeringAddsExtraChecksPage)
    const specFolder = join(
      fixture.root,
      'openspec/specs/demo/journey-pages/extra-checks'
    )
    mkdirSync(specFolder, { recursive: true })
    writeFileSync(
      join(specFolder, 'spec.md'),
      '# Extra Checks Page Specification\n\n## Requirements\n\n### Requirement: The page asks which extra checks apply\n\n**ID**: REQ-DEMO-EXTRA-CHECKS-001\nThe system MUST ask which extra checks apply.\n'
    )

    const result = await workOut({ suite: firstSuite })

    expect(
      result.pages.map(({ pageId, change, items, requirements }) => ({
        pageId,
        change,
        items,
        requirements
      }))
    ).toContainEqual({
      pageId: 'extra-checks',
      change: 'added',
      items: [],
      requirements: [
        {
          id: 'REQ-DEMO-EXTRA-CHECKS-001',
          title: 'The page asks which extra checks apply'
        }
      ]
    })
    expect(result.flowChanged).toBe(true)
  })

  test('reports the pages engineering took out of the flow as removed, and that the flow changed', async () => {
    await commitToMain(engineeringRemovesCrossingFromFlow)

    const result = await workOut({ suite: firstSuite })

    expect(
      result.pages.map(({ pageId, change }) => ({ pageId, change }))
    ).toEqual([
      { pageId: 'transport-mode', change: 'removed' },
      { pageId: 'crossing', change: 'removed' }
    ])
    expect(result.flowChanged).toBe(true)
  })

  test('counts how many commits the branch tip is ahead of the recorded commit', async () => {
    await commitToMain({ path: 'CHANGE.md', content: 'one\n' })
    const tip = await commitToMain({ path: 'CHANGE.md', content: 'two\n' })

    const result = await workOut({ suite: firstSuite })

    expect(result).toMatchObject({
      behind: 2,
      branch: 'main',
      recordedCommit: fixture.firstSha,
      tipCommit: tip
    })
  })

  test('takes no snapshot and reports no pages when the journey is not behind', async () => {
    const suite = recordedSuite({ walks: [walkReaching('origin')] })

    const result = await workOut({ suite })

    expect(result).toMatchObject({
      behind: 0,
      tipCommit: fixture.firstSha,
      pages: [],
      flowChanged: false
    })
    expect(suite.runs()).toBe(0)
  })

  test('changes nothing in the prototype but the real-changes folder', async () => {
    await commitToMain(
      retitleChange('origin', 'Where was the consignment sent from?')
    )

    await workOut({ suite: picturedSuite('second') })

    const changed = await fixture.prototypeGit(
      'status',
      '--porcelain',
      '--untracked-files=all'
    )
    const changedPaths = changed
      .split('\n')
      .filter(Boolean)
      .map((line) => line.slice(3))
    expect(changedPaths).not.toEqual([])
    expect(
      changedPaths.every((path) =>
        path.startsWith(`snapshots/${fixture.journey}/real-changes/`)
      )
    ).toBe(true)
  })

  test('replaces an earlier report so the folder holds only the second run', async () => {
    await commitToMain(
      retitleChange('origin', 'Where was the consignment sent from?')
    )
    await workOut({ suite: picturedSuite('second') })
    await commitToMain({ path: 'CHANGE.md', content: 'later\n' })
    const lines = []

    await workOut({
      suite: picturedSuite('third'),
      log: (message, fields) => lines.push({ message, fields })
    })

    expect(
      read(`snapshots/${fixture.journey}/real-changes/new-origin-page.jpeg`)
    ).toBe('third-origin')
    expect(fixture.realChangesFilesOf()).toEqual([
      'new-origin-page.jpeg',
      'old-origin-page.jpeg',
      'report.json',
      'report.md'
    ])
    expect(
      lines.filter(
        ({ message }) => message === 'Replaced an earlier real-changes report'
      )
    ).toEqual([
      {
        message: 'Replaced an earlier real-changes report',
        fields: { journey: fixture.journey }
      }
    ])
  })

  test('compares a copy on its own and does not show its rewritten journey file as a flow change', async () => {
    await copyJourney({
      workspaceRoot: fixture.root,
      journey: fixture.journey,
      name: 'demo-trial',
      now: () => NOW
    })
    await fixture.commitPrototype()
    await commitToMain(
      retitleChange('origin', 'Where was the consignment sent from?')
    )

    const result = await workOut({
      suite: picturedSuite('second'),
      journey: 'demo-trial'
    })

    expect(result.journey).toBe('demo-trial')
    expect(result.flowChanged).toBe(false)
    expect(result.pages.map(({ pageId }) => pageId)).toEqual(['origin'])
  })

  test('logs one line for a finished run with the journey, both commits, the count and the pages reported', async () => {
    const tip = await commitToMain(
      retitleChange('origin', 'Where was the consignment sent from?')
    )
    const lines = []

    await workOut({
      suite: picturedSuite('second'),
      log: (message, fields) => lines.push({ message, fields })
    })

    expect(
      lines.filter(({ message }) => message === 'Worked out real changes')
    ).toEqual([
      {
        message: 'Worked out real changes',
        fields: {
          journey: fixture.journey,
          recordedCommit: fixture.firstSha,
          tipCommit: tip,
          branch: 'main',
          behind: 1,
          pages: 1
        }
      }
    ])
  })
})

describe('#workOutRealChanges refusals', () => {
  test('refuses a journey with no record, logs it once and writes nothing', async () => {
    const lines = []

    await expect(
      workOut({
        suite: firstSuite,
        journey: 'no-such-journey',
        log: (message, fields) => lines.push({ message, fields })
      })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })

    expect(lines.map(({ message }) => message)).toEqual([
      'Refused real changes'
    ])
    expect(await fixture.prototypeGit('status', '--porcelain')).toBe('')
  })

  test('stops with UNKNOWN naming the real-changes folder, and logs once, when the folder cannot be replaced', async () => {
    const folder = `snapshots/${fixture.journey}/real-changes`
    fixture.writePrototypeFile(`${folder}/report.json`, '{}')
    const folderPath = join(fixture.prototypeDir, folder)
    chmodSync(folderPath, 0o555)
    const lines = []

    try {
      await expect(
        workOut({
          suite: firstSuite,
          log: (message, fields) => lines.push({ message, fields })
        })
      ).rejects.toMatchObject({
        code: 'UNKNOWN',
        message: expect.stringContaining(`${folder} may hold a part-written`)
      })
    } finally {
      chmodSync(folderPath, 0o755)
    }

    expect(
      lines.filter(
        ({ message }) => message === 'Real-changes report not written'
      )
    ).toMatchObject([
      {
        fields: { journey: fixture.journey, tipCommit: fixture.firstSha }
      }
    ])
  })

  test('refuses a recorded commit neither the clone nor origin has, and writes nothing', async () => {
    fixture.editPrototypeFile(
      `snapshots/${fixture.journey}/snapshot.json`,
      (text) => text.replace(fixture.firstSha, 'f'.repeat(40))
    )
    await fixture.commitPrototype()

    await expect(workOut({ suite: firstSuite })).rejects.toMatchObject({
      code: 'NOT_FOUND'
    })

    expect(
      existsSync(
        join(fixture.prototypeDir, `snapshots/${fixture.journey}/real-changes`)
      )
    ).toBe(false)
  })
})
