import { describe, test, expect } from 'vitest'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadBacklogSchema } from './backlog-schema.js'
import { mergeRows, repointExternalWaits } from './merge-rows.js'
import { backlogOf, row } from './__fixtures__/backlog-rows.js'

const here = dirname(fileURLToPath(import.meta.url))

const schema = loadBacklogSchema(join(here, '..', '..', '..'))

const rowNamed = (backlog, id) =>
  backlog.increments.find((candidate) => candidate.id === id)

const hostRow = () =>
  row({
    id: 'inc-001',
    detail: 'The origin page.',
    acceptanceCriteria: ['The origin page asks the country.'],
    repos: ['frontend', 'tests'],
    requirements: ['req-001'],
    sources: [{ source: 'ruling:a', ref: '1' }],
    touches: ['frontend:origin'],
    notes: ['Host note.']
  })

const absorbedRow = () =>
  row({
    id: 'inc-002',
    detail: 'The Back link.',
    acceptanceCriteria: ['Back returns to the list.'],
    repos: ['frontend', 'backend', 'tests'],
    dependsOn: ['inc-001', 'inc-000'],
    externalDependsOn: [{ workarea: 'shared/other', id: 'inc-090' }],
    requirements: ['req-002', 'req-001'],
    sources: [
      { source: 'ruling:a', ref: '1' },
      { source: 'ruling:b', ref: '2' }
    ],
    touches: ['frontend:origin', 'backend:list'],
    openQuestions: ['Which list?'],
    gate: 'Look at Back.',
    notes: ['Absorbed note.']
  })

const backlogToMerge = () =>
  backlogOf(
    row({ id: 'inc-000' }),
    hostRow(),
    absorbedRow(),
    row({ id: 'inc-003', dependsOn: ['inc-002', 'inc-001'] })
  )

const otherWorkareas = () => ({
  'shared/other': backlogOf(row({ id: 'inc-090' }))
})

const merge = (overrides = {}) =>
  mergeRows({
    backlog: backlogToMerge(),
    host: 'inc-001',
    absorb: ['inc-002'],
    title: 'The origin page and its Back link',
    note: 'Both change the origin page.',
    schema,
    readWorkareaBacklog: (workarea) => otherWorkareas()[workarea] ?? null,
    ...overrides
  })

describe('#mergeRows', () => {
  test('Should carry every criterion, requirement, source, repo and code area onto the host once', () => {
    const { backlog, criteria } = merge()

    expect(rowNamed(backlog, 'inc-001')).toMatchObject({
      title: 'The origin page and its Back link',
      detail: 'The origin page.\n\nThe Back link.',
      acceptanceCriteria: [
        'The origin page asks the country.',
        'Back returns to the list.'
      ],
      repos: ['frontend', 'tests', 'backend'],
      requirements: ['req-001', 'req-002'],
      sources: [
        { source: 'ruling:a', ref: '1' },
        { source: 'ruling:b', ref: '2' }
      ],
      touches: ['frontend:origin', 'backend:list'],
      openQuestions: ['Which list?'],
      gate: 'Look at Back.',
      status: 'todo'
    })
    expect(criteria).toBe(2)
  })

  test("Should give the host the absorbed rows' dependencies, without the merged rows themselves", () => {
    const { backlog } = merge()

    expect(rowNamed(backlog, 'inc-001')).toMatchObject({
      dependsOn: ['inc-000'],
      externalDependsOn: [{ workarea: 'shared/other', id: 'inc-090' }]
    })
  })

  test("Should add the reason and the absorbed rows' notes to the host's notes", () => {
    const { backlog } = merge()

    expect(rowNamed(backlog, 'inc-001').notes).toEqual([
      'Host note.',
      'Both change the origin page.',
      'From inc-002, before it merged: Absorbed note.'
    ])
  })

  test('Should keep each absorbed row, as merged-into with a note naming the host', () => {
    const { backlog } = merge()

    expect(rowNamed(backlog, 'inc-002')).toMatchObject({
      status: 'merged-into',
      acceptanceCriteria: ['Back returns to the list.'],
      notes: ['Absorbed note.', 'Merged into inc-001.']
    })
  })

  test('Should make a row that waited on an absorbed row wait on the host, once', () => {
    const { backlog, repointed } = merge()

    expect(rowNamed(backlog, 'inc-003').dependsOn).toEqual(['inc-001'])
    expect(repointed).toEqual([
      { id: 'inc-003', from: 'inc-002', to: 'inc-001' }
    ])
  })

  test('Should refuse a row that is already built', () => {
    const backlog = backlogToMerge()
    rowNamed(backlog, 'inc-002').status = 'done'

    expect(() => merge({ backlog })).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message: 'Only rows still to build can merge. inc-002 is done.'
      })
    )
  })

  test('Should refuse rows in different themes', () => {
    const backlog = backlogToMerge()
    rowNamed(backlog, 'inc-002').theme = 'documents'

    expect(() => merge({ backlog })).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message:
          'The rows must have the same theme to merge. Set them alike with tim backlog set first.'
      })
    )
  })

  test('Should refuse a row the backlog does not have', () => {
    expect(() => merge({ absorb: ['inc-404'] })).toThrow(
      expect.objectContaining({
        code: 'NOT_FOUND',
        message: "Can't find inc-404 in the backlog."
      })
    )
  })

  test('Should refuse a host that absorbs itself', () => {
    expect(() => merge({ absorb: ['inc-001'] })).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message: "inc-001 can't absorb itself."
      })
    )
  })

  test('Should refuse a merge that makes a dependency cycle', () => {
    const backlog = backlogOf(
      row({ id: 'inc-001' }),
      row({ id: 'inc-002', dependsOn: ['inc-001'] }),
      row({ id: 'inc-003', dependsOn: ['inc-002'] })
    )

    expect(() =>
      merge({ backlog, host: 'inc-001', absorb: ['inc-003'] })
    ).toThrow(
      expect.objectContaining({
        code: 'LINT',
        message: expect.stringMatching(
          /^Merging into inc-001 would put the backlog out of shape:\n.*cycle/
        )
      })
    )
  })
})

describe('#repointExternalWaits', () => {
  const absorbedTo = new Map([['inc-002', 'inc-001']])

  test('Should point a wait on an absorbed row at its host', () => {
    const otherBacklog = backlogOf(
      row({
        id: 'inc-050',
        externalDependsOn: [
          { workarea: 'shared/demo', id: 'inc-002' },
          { workarea: 'shared/demo', id: 'inc-001' }
        ]
      })
    )

    const [result] = repointExternalWaits({
      otherWorkarea: 'shared/parent',
      otherBacklog,
      workarea: 'shared/demo',
      absorbedTo
    })

    expect(result.backlog.increments[0].externalDependsOn).toEqual([
      { workarea: 'shared/demo', id: 'inc-001' }
    ])
    expect(result.repointed).toEqual([
      { id: 'inc-050', from: 'inc-002', to: 'inc-001' }
    ])
  })

  test('Should leave a backlog alone when none of its waits name an absorbed row', () => {
    const otherBacklog = backlogOf(
      row({
        id: 'inc-050',
        externalDependsOn: [{ workarea: 'shared/elsewhere', id: 'inc-002' }]
      })
    )

    expect(
      repointExternalWaits({
        otherWorkarea: 'shared/parent',
        otherBacklog,
        workarea: 'shared/demo',
        absorbedTo
      })
    ).toEqual([])
  })
})
