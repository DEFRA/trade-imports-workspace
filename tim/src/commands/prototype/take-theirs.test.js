import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { execa } from 'execa'
import { describe, expect, test } from 'vitest'
import { pageFilePathOf } from '../../prototype-page/snapshot/move-outcomes.js'
import {
  designerRetitlesCrossing,
  ENGINEERING_CROSSING_HEADING,
  engineeringRetitlesCrossing,
  useSnapshotFixture
} from '../../test-support/snapshot-fixture.js'
import { takeTheirsCommandOf } from './take-theirs.js'

const fixture = useSnapshotFixture()

const resultOf = (run) => JSON.parse(run.stdout.trim())

const argumentsOfShellLine = async (line) => {
  const { stdout } = await execa('/bin/sh', [
    '-c',
    `tim() { printf '%s\\0' "$@"; }; ${line}`
  ])
  return stdout.split('\0').slice(0, -1)
}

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

describe('#takeTheirsCommandOf', () => {
  const clash = (overrides) => ({
    pageId: 'crossing',
    where: 'heading',
    path: ['heading'],
    kind: 'bothChanged',
    ...overrides
  })

  test('gives the journey, each place key and the page option, with plain words bare', () => {
    expect(
      takeTheirsCommandOf({
        journey: 'high-risk-plants',
        clash: clash({ path: ['fields', 'arrivalDate', 'label'] })
      })
    ).toBe(
      'tim prototype take-theirs high-risk-plants fields arrivalDate label --page crossing'
    )
  })

  test('leaves the page option out for a place in journey.yaml', () => {
    expect(
      takeTheirsCommandOf({
        journey: 'high-risk-plants',
        clash: clash({ pageId: undefined, path: ['pages', 'origin', 'next'] })
      })
    ).toBe('tim prototype take-theirs high-risk-plants pages origin next')
  })

  test('gives a command for a value or a view the designer removed', () => {
    expect(
      takeTheirsCommandOf({
        journey: 'j',
        clash: clash({ kind: 'designerRemoved', path: ['hint'] })
      })
    ).toBe('tim prototype take-theirs j hint --page crossing')
    expect(
      takeTheirsCommandOf({
        journey: 'j',
        clash: clash({ kind: 'designerRemoved', path: ['view'] })
      })
    ).toBe('tim prototype take-theirs j view --page crossing')
  })

  test('gives no command for a gone clash', () => {
    expect(
      takeTheirsCommandOf({
        journey: 'j',
        clash: clash({ kind: 'gone', path: ['page'] })
      })
    ).toBeUndefined()
  })

  test('gives no command for a whole page file the designer deleted', () => {
    expect(
      takeTheirsCommandOf({
        journey: 'j',
        clash: clash({ kind: 'designerRemoved', path: ['page'] })
      })
    ).toBeUndefined()
  })

  test('gives a command for a whole page both sides added', () => {
    expect(
      takeTheirsCommandOf({ journey: 'j', clash: clash({ path: ['page'] }) })
    ).toBe('tim prototype take-theirs j page --page crossing')
  })

  test('gives a line a shell splits back into the journey, the keys and the page, for keys with a space and a quote', async () => {
    const path = ['fields', "it's here", 'with space', 'label']

    const line = takeTheirsCommandOf({
      journey: 'high-risk-plants',
      clash: clash({ pageId: "page's name", path })
    })

    expect(await argumentsOfShellLine(line)).toEqual([
      'prototype',
      'take-theirs',
      'high-risk-plants',
      ...path,
      '--page',
      "page's name"
    ])
  })
})
