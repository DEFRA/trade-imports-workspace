import { describe, test, expect } from 'vitest'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadBacklogSchema } from './backlog-schema.js'
import { mergeRows } from './merge-rows.js'
import { unmergeRow } from './unmerge-row.js'
import { backlogOf, row } from './__fixtures__/backlog-rows.js'

const here = dirname(fileURLToPath(import.meta.url))

const schema = loadBacklogSchema(join(here, '..', '..', '..'))

const rowNamed = (backlog, id) =>
  backlog.increments.find((candidate) => candidate.id === id)

const hostRow = () =>
  row({
    id: 'inc-001',
    title: 'The origin page',
    detail: 'The origin page.',
    acceptanceCriteria: ['The origin page asks the country.'],
    requirements: ['req-001'],
    notes: ['Host note.']
  })

const absorbedRow = () =>
  row({
    id: 'inc-002',
    title: 'The transporter list',
    detail: 'The transporter list.',
    acceptanceCriteria: [
      'The list pages at eight.',
      'The list names the chosen one.'
    ],
    requirements: ['req-002'],
    notes: ['Absorbed note.']
  })

const mergedBacklog = () =>
  mergeRows({
    backlog: backlogOf(hostRow(), absorbedRow()),
    host: 'inc-001',
    absorb: ['inc-002'],
    title: 'The origin page and the transporter list',
    note: 'Both start the journey.',
    schema
  }).backlog

const unmerge = (overrides = {}) =>
  unmergeRow({
    backlog: mergedBacklog(),
    id: 'inc-002',
    title: 'The origin page',
    note: 'The list waits on rows the origin page does not.',
    schema,
    ...overrides
  })

describe('unmergeRow', () => {
  test('gives the host back its own criteria, requirements, detail and notes, with the new title', () => {
    const host = rowNamed(unmerge().backlog, 'inc-001')

    expect({
      title: host.title,
      detail: host.detail,
      acceptanceCriteria: host.acceptanceCriteria,
      requirements: host.requirements,
      notes: host.notes
    }).toEqual({
      title: 'The origin page',
      detail: 'The origin page.',
      acceptanceCriteria: ['The origin page asks the country.'],
      requirements: ['req-001'],
      notes: [
        'Host note.',
        'Both start the journey.',
        'The list waits on rows the origin page does not.'
      ]
    })
  })

  test('turns the row back to todo with its own criteria and requirements', () => {
    const taken = rowNamed(unmerge().backlog, 'inc-002')

    expect({
      status: taken.status,
      acceptanceCriteria: taken.acceptanceCriteria,
      requirements: taken.requirements,
      notes: taken.notes
    }).toEqual({
      status: 'todo',
      acceptanceCriteria: [
        'The list pages at eight.',
        'The list names the chosen one.'
      ],
      requirements: ['req-002'],
      notes: [
        'Absorbed note.',
        'The list waits on rows the origin page does not.'
      ]
    })
  })

  test('counts the criteria each row now holds', () => {
    const { host, hostCriteria, rowCriteria } = unmerge()

    expect({ host, hostCriteria, rowCriteria }).toEqual({
      host: 'inc-001',
      hostCriteria: 1,
      rowCriteria: 2
    })
  })

  test('refuses a row that is not merged into another', () => {
    expect(() =>
      unmerge({ backlog: backlogOf(hostRow(), absorbedRow()) })
    ).toThrow(
      'inc-002 is todo, not merged into another row, so there is nothing to take back.'
    )
  })

  test('refuses a host that has landed', () => {
    const backlog = mergedBacklog()
    const landed = {
      ...backlog,
      increments: backlog.increments.map((candidate) =>
        candidate.id === 'inc-001'
          ? { ...candidate, status: 'done' }
          : candidate
      )
    }

    expect(() => unmerge({ backlog: landed })).toThrow(
      'inc-001 is done. Only a host still to build can give a row back.'
    )
  })

  test('refuses when the host would have no criteria left', () => {
    const backlog = mergeRows({
      backlog: backlogOf(
        hostRow(),
        row({
          ...absorbedRow(),
          acceptanceCriteria: ['The origin page asks the country.']
        })
      ),
      host: 'inc-001',
      absorb: ['inc-002'],
      title: 'The origin page',
      note: 'Same criterion.',
      schema
    }).backlog

    expect(() => unmerge({ backlog })).toThrow(
      'Every criterion of inc-001 came from inc-002, so it would have none left. Drop inc-001 instead.'
    )
  })

  test('refuses a row it cannot find', () => {
    expect(() => unmerge({ id: 'inc-009' })).toThrow(
      "Can't find inc-009 in the backlog."
    )
  })
})
