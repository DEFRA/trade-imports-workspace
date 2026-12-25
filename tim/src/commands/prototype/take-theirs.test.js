import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { pageFilePathOf } from '../../prototype-page/snapshot/move-outcomes.js'
import {
  designerRetitlesCrossing,
  ENGINEERING_CROSSING_HEADING,
  engineeringRetitlesCrossing,
  useSnapshotFixture
} from '../../test-support/snapshot-fixture.js'

const fixture = useSnapshotFixture()

const resultOf = (run) => JSON.parse(run.stdout.trim())

describe('tim prototype take-theirs --help', () => {
  test('shows the description, the journey, the place, the page option and an example', async () => {
    const { stdout, exitCode } = await fixture.runTim(
      ['take-theirs', '--help'],
      {
        json: false
      }
    )

    expect(exitCode).toBe(0)
    expect(stdout).toContain('<journey>')
    expect(stdout).toContain('<place...>')
    expect(stdout).toContain('--page <page>')
    expect(stdout).toContain("Take engineering's version of one place")
    expect(stdout).toContain(
      'Example:\n  tim prototype take-theirs high-risk-plants heading --page crossing'
    )
  })
})

describe('tim prototype take-theirs', () => {
  test('takes engineering heading, says what it did and commits nothing', async () => {
    await fixture.takeCommitAndMove({
      designerChanges: [designerRetitlesCrossing],
      engineeringChanges: [engineeringRetitlesCrossing]
    })
    const head = await fixture.prototypeGit('rev-parse', 'HEAD')

    const run = await fixture.runTim(
      ['take-theirs', fixture.journey, 'heading', '--page', 'crossing'],
      { json: false }
    )

    expect(run.exitCode).toBe(0)
    expect(run.stdout).toBe(
      `Took engineering's version of heading on crossing in ${fixture.journey}. Nothing was committed.`
    )
    expect(
      readFileSync(
        join(
          fixture.prototypeDir,
          pageFilePathOf({ journey: fixture.journey, pageId: 'crossing' })
        ),
        'utf8'
      )
    ).toContain(`# ${ENGINEERING_CROSSING_HEADING}`)
    expect(await fixture.prototypeGit('rev-parse', 'HEAD')).toBe(head)
  })

  test('refuses a journey with no record, exits non-zero and writes nothing', async () => {
    const run = await fixture.runTim([
      'take-theirs',
      'unrecorded',
      'heading',
      '--page',
      'crossing'
    ])

    expect(run.exitCode).not.toBe(0)
    expect(resultOf(run).errors[0].message).toContain(
      'has no record for unrecorded'
    )
  })

  test('is refused with commander error when the place is missing', async () => {
    const run = await fixture.runTim(['take-theirs', fixture.journey], {
      json: false
    })

    expect(run.exitCode).not.toBe(0)
    expect(run.stderr).toContain("missing required argument 'place'")
  })
})
