import { describe, test, expect } from 'vitest'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadBacklogSchema } from './backlog-schema.js'
import { moveCriteria } from './move-criteria.js'
import { backlogOf, row } from './__fixtures__/backlog-rows.js'

const here = dirname(fileURLToPath(import.meta.url))

const schema = loadBacklogSchema(join(here, '..', '..', '..'))

const rowNamed = (backlog, id) =>
  backlog.increments.find((candidate) => candidate.id === id)

const twoRows = ({ toStatus = 'todo' } = {}) =>
  backlogOf(
    row({
      id: 'inc-001',
      acceptanceCriteria: [
        'The page asks the quantity.',
        'The payload carries the type code.',
        'The page asks the weight.',
        'The heading names the commodity.'
      ],
      notes: ['First note.']
    }),
    row({
      id: 'inc-002',
      acceptanceCriteria: ['The search lists the species.'],
      status: toStatus
    })
  )

const move = (backlog, overrides = {}) =>
  moveCriteria({
    backlog,
    from: 'inc-001',
    to: 'inc-002',
    positions: [2, 4],
    note: 'They wait on reference data.',
    schema,
    ...overrides
  })

describe('#moveCriteria', () => {
  test('moves the numbered criteria to the end of the other row, in their order', () => {
    const { backlog } = move(twoRows())

    expect([
      rowNamed(backlog, 'inc-001').acceptanceCriteria,
      rowNamed(backlog, 'inc-002').acceptanceCriteria
    ]).toEqual([
      ['The page asks the quantity.', 'The page asks the weight.'],
      [
        'The search lists the species.',
        'The payload carries the type code.',
        'The heading names the commodity.'
      ]
    ])
  })

  test('adds the note to both rows', () => {
    const { backlog } = move(twoRows())

    expect([
      rowNamed(backlog, 'inc-001').notes.at(-1),
      rowNamed(backlog, 'inc-002').notes.at(-1)
    ]).toEqual(['They wait on reference data.', 'They wait on reference data.'])
  })

  test('reports what moved and how many criteria each row holds', () => {
    const { moved, fromCriteria, toCriteria } = move(twoRows())

    expect({ moved, fromCriteria, toCriteria }).toEqual({
      moved: [
        'The payload carries the type code.',
        'The heading names the commodity.'
      ],
      fromCriteria: 2,
      toCriteria: 3
    })
  })

  test('refuses a row that is not still to build', () => {
    expect(() => move(twoRows({ toStatus: 'done' }))).toThrow(
      'inc-002 is done. Criteria move only between rows still to build.'
    )
  })

  test('refuses a number past the last criterion', () => {
    expect(() => move(twoRows(), { positions: [2, 9] })).toThrow(
      'inc-001 has 4 criteria, so it has no criterion 9.'
    )
  })

  test('refuses to leave the source row with no criteria', () => {
    expect(() => move(twoRows(), { positions: [1, 2, 3, 4] })).toThrow(
      'inc-001 would have no criteria left. Drop it, or merge it into inc-002, instead.'
    )
  })

  test('refuses the same row as source and target', () => {
    expect(() => move(twoRows(), { to: 'inc-001' })).toThrow(
      'Give two different rows.'
    )
  })
})

describe('#moveCriteria into a new row', () => {
  const newRow = (overrides = {}) =>
    row({ id: 'inc-003', acceptanceCriteria: [], ...overrides })

  const moveToNew = (backlog, overrides = {}) =>
    move(backlog, { to: undefined, newRow: newRow(), ...overrides })

  test('adds the new row straight after the source, holding the moved criteria', () => {
    const { backlog } = moveToNew(twoRows())

    expect(
      backlog.increments.map(({ id, acceptanceCriteria }) => ({
        id,
        acceptanceCriteria
      }))
    ).toEqual([
      {
        id: 'inc-001',
        acceptanceCriteria: [
          'The page asks the quantity.',
          'The page asks the weight.'
        ]
      },
      {
        id: 'inc-003',
        acceptanceCriteria: [
          'The payload carries the type code.',
          'The heading names the commodity.'
        ]
      },
      { id: 'inc-002', acceptanceCriteria: ['The search lists the species.'] }
    ])
  })

  test('reports the new row as the one that took the criteria', () => {
    const { to, toCriteria } = moveToNew(twoRows())

    expect({ to, toCriteria }).toEqual({ to: 'inc-003', toCriteria: 2 })
  })

  test('refuses a new row whose id is already in the backlog', () => {
    expect(() =>
      moveToNew(twoRows(), { newRow: newRow({ id: 'inc-002' }) })
    ).toThrow('inc-002 is already in the backlog. Give it with --to instead.')
  })

  test('refuses a new row that is not still to build', () => {
    expect(() =>
      moveToNew(twoRows(), { newRow: newRow({ status: 'done' }) })
    ).toThrow(
      'inc-003 is done. Criteria move only between rows still to build.'
    )
  })

  test('refuses both an existing row and a new row', () => {
    expect(() => moveToNew(twoRows(), { to: 'inc-002' })).toThrow(
      'Give --to or --to-new, not both.'
    )
  })
})

describe('#moveCriteria from a landed row', () => {
  const landedSource = () =>
    backlogOf(
      row({
        id: 'inc-001',
        status: 'done',
        acceptanceCriteria: [
          'The page asks the quantity.',
          'The confirmation names the uploaded ITAHC.'
        ]
      }),
      row({ id: 'inc-002', acceptanceCriteria: ['The page lists documents.'] })
    )

  test('moves criteria a landed row did not build when told they are unbuilt', () => {
    const { backlog } = move(landedSource(), { positions: [2], unbuilt: true })

    expect(rowNamed(backlog, 'inc-002').acceptanceCriteria).toEqual([
      'The page lists documents.',
      'The confirmation names the uploaded ITAHC.'
    ])
  })

  test('refuses a landed row without being told the criteria are unbuilt', () => {
    expect(() => move(landedSource(), { positions: [2] })).toThrow(
      'inc-001 is done. Criteria move only between rows still to build.'
    )
  })

  test('refuses a landed target even when told the criteria are unbuilt', () => {
    expect(() =>
      move(twoRows({ toStatus: 'done' }), { unbuilt: true })
    ).toThrow(
      'inc-002 is done. Criteria move only between rows still to build.'
    )
  })
})
