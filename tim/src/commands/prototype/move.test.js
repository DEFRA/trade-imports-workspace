import { describe, expect, test } from 'vitest'
import { pageFilePathOf } from '../../prototype-page/snapshot/move-outcomes.js'
import {
  designerAddsPageAfterOrigin,
  designerRetitlesCrossing,
  ENGINEERING_CROSSING_HEADING,
  engineeringDropsArrivalDate,
  engineeringRemovesCrossingFromFlow,
  engineeringRetitlesCrossing,
  retitleChange,
  useSnapshotFixture
} from '../../test-support/snapshot-fixture.js'

const fixture = useSnapshotFixture()

const resultOf = (run) => JSON.parse(run.stdout.trim())

const takeAndMoveOnto = async ({
  json,
  designerChanges,
  engineeringChanges = [retitleChange('origin', 'Where was it sent from?')]
}) => {
  const { commit, moved } = await fixture.takeCommitAndMove({
    designerChanges,
    engineeringChanges,
    json
  })
  return { commit, run: moved }
}

describe('tim prototype move --help', () => {
  test('shows the description, the journey, --to and an example', async () => {
    const { stdout, exitCode } = await fixture.runTim(['move', '--help'], {
      json: false
    })

    expect(exitCode).toBe(0)
    expect(stdout).toContain('<journey>')
    expect(stdout).toContain('--to <commit>')
    expect(stdout).toContain('Move a journey onto a newer commit')
    expect(stdout).toContain('Example:')
  })

  test('lists every refusal the move makes before it writes', async () => {
    const { stdout } = await fixture.runTim(['move', '--help'], {
      json: false
    })
    const description = stdout.replace(/\s+/g, ' ')

    expect(description).toContain('a journey with no record')
    expect(description).toContain('not a git checkout')
    expect(description).toContain('a set with no capture settings')
    expect(description).toContain('a commit it cannot find')
    expect(description).toContain(
      'a recorded commit that neither the clone nor origin has'
    )
  })

  test('says it works the Not built yet list out again with Built and Built differently', async () => {
    const { stdout } = await fixture.runTim(['move', '--help'], {
      json: false
    })

    expect(stdout.replace(/\s+/g, ' ')).toContain(
      'Works the Not built yet list out again: an item the new snapshot now has is Built and leaves Not built yet, and each clash is listed as Built differently.'
    )
  })

  test('says it lists clashes with keep mine and take theirs and joins added pages', async () => {
    const { stdout } = await fixture.runTim(['move', '--help'], {
      json: false
    })
    const description = stdout.replace(/\s+/g, ' ')

    expect(description).toContain('keep mine and take theirs')
    expect(description).toContain(
      'A page you added joins the new flow after the page it followed.'
    )
  })
})

describe('tim prototype move', () => {
  test('gives the journey, both commits, the new commit, the page counts, the clashes and the joined pages in the result', async () => {
    const { commit, run } = await takeAndMoveOnto({ json: true })

    const head = (await fixture.prototypeGit('rev-parse', 'HEAD')).trim()
    expect(run.exitCode).toBe(0)
    expect(resultOf(run).result).toEqual({
      journey: fixture.journey,
      from: fixture.firstSha,
      to: commit,
      commit: head,
      pages: expect.objectContaining({ takenNew: 1, merged: 0 }),
      clashes: [],
      joinedPages: [],
      list: {
        file: `snapshots/${fixture.journey}/not-built-yet.json`,
        items: [],
        built: [],
        builtDifferently: []
      },
      report: {
        id: expect.stringMatching(
          new RegExp(
            `^\\d{4}-\\d{2}-\\d{2}-${fixture.firstSha.slice(0, 7)}-${commit.slice(0, 7)}$`
          )
        ),
        folder: expect.stringMatching(
          new RegExp(`^snapshots/${fixture.journey}/moves/\\d{4}-`)
        )
      },
      files: expect.any(Number)
    })
  })

  test('names the report folder and the address of the move page in the text', async () => {
    const { run } = await takeAndMoveOnto({ json: false })

    expect(run.stdout).toMatch(
      new RegExp(
        `Report kept in snapshots/${fixture.journey}/moves/\\S+\\. The prototype shows it at /tools/journeys/${fixture.journey}/move/\\S+\\.`
      )
    )
  })

  test('says in plain text what moved, that there are no clashes, how to undo it and the counts of the Not built yet list', async () => {
    const { commit, run } = await takeAndMoveOnto({ json: false })

    const head = (await fixture.prototypeGit('rev-parse', 'HEAD')).trim()
    expect(run.exitCode).toBe(0)
    expect(run.stdout).toContain(
      `Moved ${fixture.journey} from ${fixture.firstSha.slice(0, 7)} to ${commit.slice(0, 7)} in one commit, ${head.slice(0, 7)}.`
    )
    expect(run.stdout).toContain('No clashes.')
    expect(run.stdout).toContain(
      'To undo it, run git revert -m 1 HEAD in the design prototype.'
    )
    expect(run.stdout).toContain(
      `Not built yet: 0 not built yet, 0 built, 0 built differently. Written to snapshots/${fixture.journey}/not-built-yet.json.`
    )
  })

  test('lists a clash where both changed one string with both versions, keep mine and the exact take theirs command', async () => {
    const { run } = await takeAndMoveOnto({
      json: false,
      designerChanges: [designerRetitlesCrossing],
      engineeringChanges: [engineeringRetitlesCrossing]
    })

    expect(run.stdout.split('\n')).toEqual(
      expect.arrayContaining([
        'Clashes, your version kept:',
        'crossing:',
        `  - You and engineering both changed heading. Yours is kept: "Your words". Engineering's is "${ENGINEERING_CROSSING_HEADING}".`,
        '    Keep mine: nothing to run, your version is already in place.',
        `    Take theirs: tim prototype take-theirs ${fixture.journey} heading --page crossing`
      ])
    )
  })

  test('gives each clash in the result with its kind, page, place and both versions', async () => {
    const { run } = await takeAndMoveOnto({
      json: true,
      designerChanges: [designerRetitlesCrossing],
      engineeringChanges: [engineeringRetitlesCrossing]
    })

    expect(resultOf(run).result.clashes).toEqual([
      {
        pageId: 'crossing',
        where: 'heading',
        path: ['heading'],
        kind: 'bothChanged',
        mine: 'Your words',
        engineering: ENGINEERING_CROSSING_HEADING
      }
    ])
  })

  test('lists a page engineering removed that the designer changed as gone from the real journey, with no take theirs', async () => {
    const { run } = await takeAndMoveOnto({
      json: false,
      designerChanges: [designerRetitlesCrossing],
      engineeringChanges: [engineeringRemovesCrossingFromFlow]
    })

    const lines = run.stdout.split('\n')
    const goneLine = lines.findIndex((line) =>
      line.startsWith('  - Engineering removed page, which you changed.')
    )
    expect(lines[goneLine]).toContain('It is gone from the real journey.')
    expect(lines[goneLine + 1]).toBe('')
    expect(run.stdout).not.toContain('take-theirs')
  })

  test('lists a page the designer deleted that engineering changed as the designer deletion kept, with no take theirs', async () => {
    const { run } = await takeAndMoveOnto({
      json: false,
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

    const lines = run.stdout.split('\n')
    const deletedLine = lines.findIndex((line) =>
      line.startsWith('  - You removed page, which engineering changed.')
    )
    expect(lines[deletedLine]).toContain('Your removal is kept.')
    expect(lines[deletedLine + 1]).toBe('')
    expect(run.stdout).not.toContain('take-theirs')
  })

  test('says which page an added page now follows', async () => {
    const { run } = await takeAndMoveOnto({
      json: false,
      designerChanges: designerAddsPageAfterOrigin,
      engineeringChanges: [engineeringDropsArrivalDate]
    })

    expect(run.stdout).toContain(
      'extra-checks, which you added, now follows origin.'
    )
  })

  test('is refused with commander error when the journey is missing', async () => {
    const run = await fixture.runTim(['move'], { json: false })

    expect(run.exitCode).not.toBe(0)
    expect(run.stderr).toContain("missing required argument 'journey'")
  })

  test('refuses an empty --to and asks for a commit', async () => {
    await fixture.takeAndCommitJourney()
    const head = await fixture.prototypeGit('rev-parse', 'HEAD')

    const run = await fixture.runTim(['move', fixture.journey, '--to', ''])

    expect(run.exitCode).not.toBe(0)
    expect(resultOf(run).errors[0].message).toContain(
      'Name the commit to move onto.'
    )
    expect(await fixture.prototypeGit('rev-parse', 'HEAD')).toBe(head)
  })

  test('refuses the commit the journey is already at, writes nothing and exits non-zero', async () => {
    await fixture.takeAndCommitJourney()
    const head = await fixture.prototypeGit('rev-parse', 'HEAD')
    const filesBefore = fixture.prototypeFiles()

    const run = await fixture.runTim([
      'move',
      fixture.journey,
      '--to',
      fixture.firstSha
    ])

    expect(run.exitCode).not.toBe(0)
    expect(resultOf(run).errors[0].message).toContain(
      `${fixture.journey} is already at ${fixture.firstSha}`
    )
    expect(await fixture.prototypeGit('rev-parse', 'HEAD')).toBe(head)
    expect(fixture.prototypeFiles()).toEqual(filesBefore)
  })
})
