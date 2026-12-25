import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { makeSnapshotFixture } from '../../test-support/snapshot-fixture.js'
import {
  compareJourney,
  journeyDifferencesOf,
  requirementsOf,
  writeNotBuiltYetList
} from './compare-journey.js'

const JOURNEY_YAML = 'content/demo-set/journey.yaml'
const ORIGIN_PAGE = 'content/demo-set/pages/origin.md'

let fixture

beforeEach(async () => {
  fixture = await makeSnapshotFixture()
  await fixture.takeAndCommitJourney()
})
afterEach(() => fixture.remove())

const differences = () =>
  journeyDifferencesOf({
    workspaceRoot: fixture.root,
    journey: fixture.journey
  })

const recordOf = () =>
  JSON.parse(
    readFileSync(
      join(fixture.prototypeDir, `snapshots/${fixture.journey}/snapshot.json`),
      'utf8'
    )
  )

describe('#journeyDifferencesOf', () => {
  test('finds nothing in a journey nobody changed, and names the recorded commit', async () => {
    const { items, commit } = await differences()

    expect(items).toEqual([])
    expect(commit).toBe(fixture.firstSha)
  })

  test('lists a new page with the requirements of the page it follows', async () => {
    fixture.editPrototypeFile(JOURNEY_YAML, (text) =>
      text
        .replace('    next: arrival-date', '    next: extra-check')
        .replace(
          '  - id: arrival-date',
          '  - id: extra-check\n    type: radios\n    field: extraCheck\n    next: arrival-date\n  - id: arrival-date'
        )
    )

    const { items } = await differences()

    expect(items).toEqual([
      {
        kind: 'new-page',
        page: 'extra-check',
        follows: 'origin',
        requirements: recordOf().pages.origin.requirements
      }
    ])
  })

  test('lists a removed page with its own requirements', async () => {
    fixture.editPrototypeFile(JOURNEY_YAML, (text) =>
      text.replace(/ {2}- id: crossing\n.*\n.*\n/, '')
    )

    const { items } = await differences()

    expect(items).toEqual([
      {
        kind: 'removed-page',
        page: 'crossing',
        requirements: recordOf().pages.crossing.requirements
      }
    ])
  })

  test('reads the text tim wrote from git when the file has since changed', async () => {
    fixture.editPrototypeFile(ORIGIN_PAGE, (text) =>
      text.replace('# Where did', '# From where did')
    )

    const { items } = await differences()

    expect(items.map(({ kind, where, to }) => ({ kind, where, to }))).toEqual([
      {
        kind: 'changed-string',
        where: 'heading',
        to: 'From where did the consignment come from?'
      }
    ])
  })

  test('refuses a recorded commit neither the clone nor origin holds', async () => {
    fixture.editPrototypeFile(
      `snapshots/${fixture.journey}/snapshot.json`,
      (text) => text.replace(fixture.firstSha, 'f'.repeat(40))
    )

    await expect(differences()).rejects.toThrow(`at ${'f'.repeat(40)}`)
  })

  test('lists nothing for a page variant file written beside a page', async () => {
    fixture.writePrototypeFile(
      'content/demo-set/pages/origin~b.md',
      readFileSync(join(fixture.prototypeDir, ORIGIN_PAGE), 'utf8').replace(
        '# Where did',
        '# From where did'
      )
    )

    const { items } = await differences()

    expect(items).toEqual([])
  })
})

describe('#compareJourney', () => {
  test('writes the list beside the record with the time it was worked out', async () => {
    const answer = await compareJourney({
      workspaceRoot: fixture.root,
      journey: fixture.journey,
      now: () => new Date('2026-12-16T12:00:00Z')
    })

    const written = JSON.parse(
      readFileSync(join(fixture.prototypeDir, answer.file), 'utf8')
    )
    expect(answer.file).toBe(`snapshots/${fixture.journey}/not-built-yet.json`)
    expect(written).toMatchObject({
      journey: fixture.journey,
      commit: fixture.firstSha,
      workedOutAt: '2026-12-16T12:00:00.000Z',
      items: []
    })
  })
})

describe('#writeNotBuiltYetList', () => {
  const written = ({ lastMove } = {}) =>
    writeNotBuiltYetList({
      prototypeDir: fixture.prototypeDir,
      journey: fixture.journey,
      frontend: 'plants',
      commit: fixture.firstSha,
      items: [],
      lastMove,
      now: () => new Date('2026-12-16T12:00:00Z')
    })

  test('writes the last move when given', async () => {
    const lastMove = {
      from: 'a'.repeat(40),
      to: fixture.firstSha,
      built: [],
      builtDifferently: []
    }

    await written({ lastMove })

    expect(fixture.notBuiltYetListOf().lastMove).toEqual(lastMove)
  })

  test('writes no last move when none is given', async () => {
    await written()

    expect(fixture.notBuiltYetListOf()).not.toHaveProperty('lastMove')
  })
})

describe('#compareJourney the last move', () => {
  const workOutAgain = () =>
    compareJourney({ workspaceRoot: fixture.root, journey: fixture.journey })

  const writeListWithLastMove = (to) =>
    writeNotBuiltYetList({
      prototypeDir: fixture.prototypeDir,
      journey: fixture.journey,
      frontend: 'plants',
      commit: to,
      items: [],
      lastMove: {
        from: 'a'.repeat(40),
        to,
        built: [],
        builtDifferently: []
      }
    })

  test('keeps the last move when the record names the commit that move went to', async () => {
    await writeListWithLastMove(fixture.firstSha)

    const answer = await workOutAgain()

    expect(answer.lastMove.to).toBe(fixture.firstSha)
    expect(fixture.notBuiltYetListOf().lastMove.to).toBe(fixture.firstSha)
  })

  test('drops the last move when the record names another commit', async () => {
    await writeListWithLastMove('b'.repeat(40))

    const answer = await workOutAgain()

    expect(answer.lastMove).toBeUndefined()
    expect(fixture.notBuiltYetListOf()).not.toHaveProperty('lastMove')
  })
})

describe('#requirementsOf', () => {
  const record = {
    pages: {
      origin: {
        requirements: [{ id: 'REQ-1', title: 'Origin', extra: 'dropped' }]
      }
    }
  }

  test('gives the id and title of each requirement the record holds for the page', () => {
    expect(requirementsOf(record, 'origin')).toEqual([
      { id: 'REQ-1', title: 'Origin' }
    ])
  })

  test('gives none for a page the record has no entry for', () => {
    expect(requirementsOf(record, 'crossing')).toEqual([])
  })
})
