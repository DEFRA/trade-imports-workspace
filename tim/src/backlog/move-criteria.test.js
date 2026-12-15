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

const givingRow = (overrides = {}) =>
  row({
    id: 'inc-002',
    acceptanceCriteria: ['First.', 'Second.', 'Third.', 'Fourth.'],
    dependsOn: ['inc-001'],
    kind: 'feat',
    repos: ['frontend', 'tests'],
    sources: [{ source: 'ruling:a', ref: '1' }],
    notes: ['Giving note.'],
    ...overrides
  })

const backlogToSplit = (overrides = {}) =>
  backlogOf(
    row({ id: 'inc-001' }),
    givingRow(overrides),
    row({ id: 'inc-003', dependsOn: ['inc-002'] }),
    row({ id: 'inc-004', acceptanceCriteria: ['Own criterion.'] })
  )

const NOTE = 'Too big for one build.'

const newRow = {
  id: 'inc-005',
  title: 'The second half',
  detail: 'What the first half left.'
}

const move = (overrides = {}) =>
  moveCriteria({
    backlog: backlogToSplit(),
    from: 'inc-002',
    newRow,
    criteria: [2, 4],
    note: NOTE,
    schema,
    ...overrides
  })

describe('#moveCriteria to a new row', () => {
  test('Should place the new row straight after the giving row with the moved criteria, its repos, sources and dependencies, and a wait on it', () => {
    const { backlog } = move()

    expect(backlog.increments.map((entry) => entry.id)).toEqual([
      'inc-001',
      'inc-002',
      'inc-005',
      'inc-003',
      'inc-004'
    ])
    expect(rowNamed(backlog, 'inc-005')).toEqual({
      id: 'inc-005',
      title: 'The second half',
      detail: 'What the first half left.',
      kind: 'feat',
      repos: ['frontend', 'tests'],
      sources: [{ source: 'ruling:a', ref: '1' }],
      status: 'todo',
      acceptanceCriteria: ['Second.', 'Fourth.'],
      dependsOn: ['inc-001', 'inc-002'],
      notes: [NOTE]
    })
  })

  test('Should write the new row with its id, title, detail, criteria, dependencies and status first', () => {
    const { backlog } = move()

    expect(Object.keys(rowNamed(backlog, 'inc-005'))).toEqual([
      'id',
      'title',
      'detail',
      'acceptanceCriteria',
      'dependsOn',
      'status',
      'kind',
      'repos',
      'sources',
      'notes'
    ])
  })

  test('Should leave the giving row the other criteria, with the note added and its other fields as they were', () => {
    const { backlog } = move()

    expect(rowNamed(backlog, 'inc-002')).toEqual({
      ...givingRow(),
      acceptanceCriteria: ['First.', 'Third.'],
      notes: ['Giving note.', NOTE]
    })
  })

  test('Should make every row that waited on the giving row wait on the new row too', () => {
    const result = move()

    expect([
      result.dependents,
      rowNamed(result.backlog, 'inc-003').dependsOn
    ]).toEqual([['inc-003'], ['inc-002', 'inc-005']])
  })

  test('Should keep the repos and dependencies the new row file gives', () => {
    const { backlog } = move({
      newRow: { ...newRow, repos: ['frontend'], dependsOn: ['inc-004'] }
    })

    expect(rowNamed(backlog, 'inc-005')).toMatchObject({
      repos: ['frontend'],
      dependsOn: ['inc-004', 'inc-002']
    })
  })

  test('Should report the moved criteria and how many each row holds', () => {
    const result = move()

    expect({
      receiver: result.receiver,
      moved: result.moved,
      sourceCriteria: result.sourceCriteria,
      receiverCriteria: result.receiverCriteria
    }).toEqual({
      receiver: 'inc-005',
      moved: ['Second.', 'Fourth.'],
      sourceCriteria: 2,
      receiverCriteria: 2
    })
  })
})

describe('#moveCriteria to an existing row', () => {
  test('Should add the criteria to the row, which takes the repos and sources and waits on the giving row', () => {
    const { backlog } = move({ newRow: undefined, to: 'inc-004' })

    expect(rowNamed(backlog, 'inc-004')).toMatchObject({
      acceptanceCriteria: ['Own criterion.', 'Second.', 'Fourth.'],
      repos: ['frontend', 'tests'],
      sources: [{ source: 'ruling:a', ref: '1' }],
      dependsOn: ['inc-002'],
      notes: [NOTE]
    })
  })

  test('Should not add a wait on the row that takes the criteria to itself', () => {
    const { backlog, dependents } = move({ newRow: undefined, to: 'inc-003' })

    expect([dependents, rowNamed(backlog, 'inc-003').dependsOn]).toEqual([
      [],
      ['inc-002']
    ])
  })
})

describe('#moveCriteria refusals', () => {
  test('Should refuse a number outside the giving row criteria', () => {
    expect(() => move({ criteria: [2, 5] })).toThrow(
      'inc-002 has 4 criteria, so it has no criterion 5. Criteria count from 1.'
    )
  })

  test('Should refuse to move every criterion', () => {
    expect(() => move({ criteria: [1, 2, 3, 4] })).toThrow(
      'inc-002 would have no criteria left.'
    )
  })

  test('Should refuse a landed giving row without --unbuilt', () => {
    expect(() =>
      move({ backlog: backlogToSplit({ status: 'done', commit: 'abc1234' }) })
    ).toThrow(
      'inc-002 is done. Only a row still to build can give criteria. Add --unbuilt to move criteria a landed row left unbuilt.'
    )
  })

  test('Should move criteria a landed row left unbuilt with --unbuilt', () => {
    const { backlog } = move({
      backlog: backlogToSplit({ status: 'done', commit: 'abc1234' }),
      unbuilt: true
    })

    expect(rowNamed(backlog, 'inc-005').acceptanceCriteria).toEqual([
      'Second.',
      'Fourth.'
    ])
  })

  test('Should refuse a target row that is not still to build', () => {
    const backlog = backlogToSplit()
    backlog.increments[3] = row({ id: 'inc-004', status: 'deferred' })

    expect(() => move({ backlog, newRow: undefined, to: 'inc-004' })).toThrow(
      'inc-004 is deferred. Only a row still to build can take criteria.'
    )
  })

  test('Should refuse giving criteria to the giving row itself', () => {
    expect(() => move({ newRow: undefined, to: 'inc-002' })).toThrow(
      "inc-002 can't give criteria to itself."
    )
  })

  test('Should refuse a new row whose id is already in the backlog, as out of shape', () => {
    expect(() => move({ newRow: { ...newRow, id: 'inc-004' } })).toThrow(
      'inc-004 appears more than once.'
    )
  })

  test('Should refuse a target the giving row waits on, which would make a cycle', () => {
    expect(() => move({ newRow: undefined, to: 'inc-001' })).toThrow(
      /would put the backlog out of shape/
    )
  })

  test('Should refuse a new row file that is not an object with an id', () => {
    expect(() => move({ newRow: ['not a row'] })).toThrow(
      'The new row file must hold one JSON object with an id: the row that takes the criteria.'
    )
  })
})
