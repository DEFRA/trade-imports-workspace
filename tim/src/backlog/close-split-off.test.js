import { describe, test, expect } from 'vitest'
import { requirementFingerprintOf } from '../distil/files.js'
import { planCloseSplitOff } from './close-split-off.js'

const requirement = (id, fields = {}) => ({
  id,
  statement: `${id} holds.`,
  status: 'adopted',
  delta: 'new',
  ...fields
})

const REQUIREMENTS = [
  requirement('req-001'),
  requirement('req-002'),
  requirement('req-003', { status: 'out-of-scope' }),
  requirement('req-005')
]

const byId = new Map(REQUIREMENTS.map((entry) => [entry.id, entry]))

const POINTER = {
  theme: 'origin',
  title: 'Country of origin',
  touches: ['frontend:src/server/origin'],
  dependsOn: [],
  branch: 'feat/NO_JIRA-hrp-origin',
  workarea: 'shared/hrp/themes/origin',
  backlog: 'themes/origin/backlog.json',
  increments: ['inc-001', 'inc-002'],
  requirements: ['req-001', 'req-002', 'req-003'],
  fingerprints: {
    'req-001': requirementFingerprintOf(byId.get('req-001')),
    'req-002': 'a fingerprint from before a ruling',
    'req-003': requirementFingerprintOf(byId.get('req-003'))
  },
  pickUp: ['req-005'],
  at: '2026-10-09T12:00:00.000Z'
}

const OTHER = {
  ...POINTER,
  theme: 'documents',
  workarea: 'shared/hrp/themes/documents',
  increments: ['inc-009'],
  requirements: [],
  fingerprints: {},
  pickUp: []
}

const splitBacklogWith = (statuses) => ({
  theme: 'origin',
  increments: statuses.map((status, at) => ({ id: `inc-00${at + 1}`, status }))
})

const plan = ({ themeIds = ['origin'], split = ['done', 'deferred'] } = {}) =>
  planCloseSplitOff({
    backlog: { increments: [], splitOff: [POINTER, OTHER] },
    themeIds,
    readWorkareaBacklog: (workarea) =>
      workarea === POINTER.workarea ? splitBacklogWith(split) : null,
    requirementsById: byId,
    closedOn: '2026-11-30'
  })

describe('planCloseSplitOff', () => {
  test('dates the pointer, drops pickUp and lets go of what changed or is no longer to build', () => {
    const { pickUp, ...kept } = POINTER

    expect(plan().backlog.splitOff).toEqual([
      {
        ...kept,
        requirements: ['req-001'],
        fingerprints: { 'req-001': POINTER.fingerprints['req-001'] },
        closed: '2026-11-30'
      },
      OTHER
    ])
  })

  test('reports each requirement released, and which of them are still to build', () => {
    expect(plan().closed).toEqual([
      {
        theme: 'origin',
        branch: POINTER.branch,
        workarea: POINTER.workarea,
        closed: '2026-11-30',
        released: ['req-002', 'req-003', 'req-005'],
        toBuild: ['req-002', 'req-005'],
        kept: ['req-001']
      }
    ])
  })

  test('closes a theme whose rows are blocked, deferred or dropped', () => {
    expect(
      plan({ split: ['blocked', 'deferred', 'dropped', 'done'] }).closed.map(
        (theme) => theme.theme
      )
    ).toEqual(['origin'])
  })

  test('refuses a theme whose backlog still has a todo row', () => {
    expect(() => plan({ split: ['done', 'todo'] })).toThrow(
      'Theme "origin" still has rows to build in shared/hrp/themes/origin: inc-002. Build, defer or drop them, then close it.'
    )
  })

  test('takes a row with no status as todo', () => {
    expect(() => plan({ split: [undefined] })).toThrow(
      'Theme "origin" still has rows to build in shared/hrp/themes/origin: inc-001.'
    )
  })

  test('refuses a theme not split off, and one whose backlog it cannot read', () => {
    expect(() => plan({ themeIds: ['payments', 'documents'] })).toThrow(
      'The backlog has no theme "payments" split off.\nCan\'t find theme "documents"\'s backlog in shared/hrp/themes/documents, so nothing shows its rows are built.'
    )
  })

  test('refuses a theme already closed', () => {
    const closed = plan().backlog

    expect(() =>
      planCloseSplitOff({
        backlog: closed,
        themeIds: ['origin'],
        readWorkareaBacklog: () => splitBacklogWith(['done']),
        requirementsById: byId,
        closedOn: '2026-12-01'
      })
    ).toThrow('Theme "origin" is already closed, on 2026-11-30.')
  })
})
