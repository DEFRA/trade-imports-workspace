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
