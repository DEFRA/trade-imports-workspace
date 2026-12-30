import { describe, expect, test } from 'vitest'
import {
  engineeringAddsExtraChecksPage,
  engineeringDropsArrivalDate,
  retitleChange,
  useSnapshotFixture
} from '../../test-support/snapshot-fixture.js'

const fixture = useSnapshotFixture()

const resultOf = (run) => JSON.parse(run.stdout.trim())

describe('tim prototype real-changes --help', () => {
  test('names the journey, what it compares, the report and that it moves nothing, with an example', async () => {
    const { stdout, exitCode } = await fixture.runTim(
      ['real-changes', '--help'],
      { json: false }
    )
    const description = stdout.replace(/\s+/g, ' ')

    expect(exitCode).toBe(0)
    expect(stdout).toContain('real-changes [options] <journey>')
    expect(description).toContain("tip of the set's branch")
    expect(description).toContain('snapshots/<journey>/real-changes/')
    expect(description).toContain('Writes nothing else and commits nothing')
    expect(stdout).toContain('Example:')
  })
})

describe('tim prototype real-changes', () => {
  test('words the commits-behind line, the page count, a changed-string item and the report address', async () => {
    await fixture.takeAndCommitJourney()
    const tip = await fixture.commitToMain({
      changes: [retitleChange('origin', 'Where was it sent from?')],
      message: 'engineering changes'
    })
    await fixture.captureCommit(tip)

    const run = await fixture.runTim(['real-changes', fixture.journey], {
      json: false
    })

    expect(run.exitCode).toBe(0)
    expect(run.stdout).toContain('1 commit behind main.')
    expect(run.stdout).toContain('1 page changed, ')
    expect(run.stdout).toContain(
      '  changed string "heading" on origin (title): "Where did the consignment come from?" to "Where was it sent from?"'
    )
    expect(run.stdout).toContain(
      `Wrote snapshots/${fixture.journey}/real-changes. The prototype shows it at /tools/journeys/${fixture.journey}/real-changes.`
    )
  })

  test('gives the report fields in the json result', async () => {
    await fixture.takeAndCommitJourney()
    const tip = await fixture.commitToMain({
      changes: [retitleChange('origin', 'Where was it sent from?')],
      message: 'engineering changes'
    })

    const run = await fixture.runTim(['real-changes', fixture.journey])

    expect(run.exitCode).toBe(0)
    expect(resultOf(run).result).toMatchObject({
      journey: fixture.journey,
      branch: 'main',
      recordedCommit: fixture.firstSha,
      tipCommit: tip,
      behind: 1,
      flowChanged: false,
      folder: `snapshots/${fixture.journey}/real-changes`
    })
    expect(resultOf(run).result.pages.map(({ pageId }) => pageId)).toEqual([
      'origin'
    ])
  })

  test('says nothing has changed for a journey that is not behind', async () => {
    await fixture.takeAndCommitJourney()

    const run = await fixture.runTim(['real-changes', fixture.journey], {
      json: false
    })

    expect(run.stdout).toContain('Up to date with main.')
    expect(run.stdout).toContain('Nothing has changed.')
  })

  test('words each page engineering added and removed as a new page and a removed page line', async () => {
    await fixture.takeAndCommitJourney()
    await fixture.commitToMain({
      changes: engineeringAddsExtraChecksPage,
      message: 'engineering adds a page'
    })
    await fixture.commitToMain({
      changes: [engineeringDropsArrivalDate],
      message: 'engineering removes a page'
    })

    const run = await fixture.runTim(['real-changes', fixture.journey], {
      json: false
    })

    expect(run.exitCode).toBe(0)
    expect(run.stdout).toContain('  new page extra-checks')
    expect(run.stdout).toContain('  removed page arrival-date')
  })

  test('says the flow changed when engineering changed the order of the pages', async () => {
    await fixture.takeAndCommitJourney()
    await fixture.commitToMain({
      changes: [engineeringDropsArrivalDate],
      message: 'engineering changes the flow'
    })

    const run = await fixture.runTim(['real-changes', fixture.journey], {
      json: false
    })

    expect(run.stdout).toContain("The journey's flow changed.")
  })

  test('says the flow did not change and words the plural count of commits and pages', async () => {
    await fixture.takeAndCommitJourney()
    await fixture.commitToMain({
      changes: [retitleChange('origin', 'Where was it sent from?')],
      message: 'engineering retitles origin'
    })
    await fixture.commitToMain({
      changes: [retitleChange('crossing', 'How did it cross?')],
      message: 'engineering retitles crossing'
    })

    const run = await fixture.runTim(['real-changes', fixture.journey], {
      json: false
    })

    expect(run.stdout).toContain('2 commits behind main.')
    expect(run.stdout).toContain("The journey's flow did not change.")
    expect(run.stdout).toMatch(/2 pages changed, \d+ unchanged:/)
  })

  test('refuses a journey with no record, with the usage exit code', async () => {
    const run = await fixture.runTim(['real-changes', 'no-such-journey'], {
      json: false
    })

    expect(run.exitCode).toBe(2)
    expect(run.stderr).toContain(
      `The design prototype has no record for no-such-journey: snapshots/no-such-journey/snapshot.json does not exist. Only a journey taken with tim prototype snapshot, or copied from one, has a record.`
    )
  })

  test('exits with the usage code for a journey name the schema refuses', async () => {
    const run = await fixture.runTim(['real-changes', 'Not A Journey!'])

    expect(run.exitCode).toBe(2)
  })
})
