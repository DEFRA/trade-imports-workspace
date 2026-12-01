import { describe, test, expect } from 'vitest'
import {
  isClosedPointer,
  pointerOf,
  pointersAfterSplit,
  requirementsOfPointer,
  splitOffOf,
  splitOffProblems,
  splitOffThemeIds
} from './split-off.js'

const THEME = {
  id: 'origin',
  title: 'Country of origin',
  why: 'req-001 to req-003 change only the origin pages.',
  touches: ['frontend:src/server/origin'],
  dependsOn: []
}

const ROWS = [
  { id: 'inc-001', requirements: ['req-001'] },
  { id: 'inc-002', requirements: ['req-002', 'req-001'] }
]

const pointer = (overrides = {}) => ({
  ...pointerOf({
    theme: THEME,
    branch: 'feat/NO_JIRA-hrp-origin',
    workarea: 'shared/hrp/themes/origin',
    backlogPath: 'themes/origin/backlog.json',
    rows: ROWS,
    fingerprints: null,
    at: '2026-10-09T12:00:00.000Z'
  }),
  ...overrides
})

describe('pointersAfterSplit', () => {
  const added = {
    theme: 'catch-up',
    requirements: ['req-001'],
    fingerprints: { 'req-001': 'new' }
  }

  test('takes a requirement a new theme holds out of a closed theme, fingerprint included', () => {
    const closed = pointer({
      closed: '2026-11-30',
      fingerprints: { 'req-001': 'old', 'req-002': 'two' }
    })

    const [after] = pointersAfterSplit([closed], [added])

    expect([after.requirements, after.fingerprints]).toEqual([
      ['req-002'],
      { 'req-002': 'two' }
    ])
  })

  test('leaves an open theme holding its requirements, so the clash is still refused', () => {
    expect(
      splitOffProblems(
        {
          splitOff: pointersAfterSplit([pointer()], [added]),
          increments: []
        },
        new Set()
      )
    ).toContain(
      'req-001 is held by more than one split-off theme: origin, catch-up. Each requirement sits in one.'
    )
  })
})

describe('pointerOf', () => {
  test('names the theme, its branch and backlog, its rows and each requirement they covered once', () => {
    expect(pointer()).toEqual({
      theme: 'origin',
      title: 'Country of origin',
      why: THEME.why,
      touches: THEME.touches,
      dependsOn: [],
      branch: 'feat/NO_JIRA-hrp-origin',
      workarea: 'shared/hrp/themes/origin',
      backlog: 'themes/origin/backlog.json',
      increments: ['inc-001', 'inc-002'],
      requirements: ['req-001', 'req-002'],
      at: '2026-10-09T12:00:00.000Z'
    })
  })

  test('keeps the fingerprint of each requirement the rows covered, and no other', () => {
    const withFingerprints = pointerOf({
      theme: THEME,
      branch: 'feat/NO_JIRA-hrp-origin',
      workarea: 'shared/hrp/themes/origin',
      backlogPath: 'themes/origin/backlog.json',
      rows: ROWS,
      fingerprints: { 'req-001': 'f1', 'req-009': 'f9' },
      at: '2026-10-09T12:00:00.000Z'
    })

    expect(withFingerprints.fingerprints).toEqual({ 'req-001': 'f1' })
  })
})

describe('reading split-off pointers', () => {
  test('skips an entry that names no theme', () => {
    const backlog = { splitOff: [pointer(), { branch: 'x' }, 'origin'] }

    expect([
      splitOffOf(backlog).map((entry) => entry.theme),
      [...splitOffThemeIds(backlog)]
    ]).toEqual([['origin'], ['origin']])
  })

  test('holds the requirements a theme left with and the ones it picks up', () => {
    const held = pointer({ pickUp: ['req-007', 'req-002'] })

    expect(requirementsOfPointer(held)).toEqual([
      'req-001',
      'req-002',
      'req-007'
    ])
  })

  test('reads a backlog with no splitOff as none', () => {
    expect([splitOffOf({ increments: [] }), splitOffOf(null)]).toEqual([[], []])
  })

  test('reads a pointer with a closed date as closed, and one without as open', () => {
    expect([
      isClosedPointer(pointer({ closed: '2026-11-30' })),
      isClosedPointer(pointer())
    ]).toEqual([true, false])
  })
})

describe('splitOffProblems with a closed theme', () => {
  test('refuses a closed theme that still has requirements to pick up', () => {
    const backlog = {
      increments: [],
      splitOff: [pointer({ closed: '2026-11-30', pickUp: ['req-007'] })]
    }

    expect(splitOffProblems(backlog, new Set())).toEqual([
      'Theme "origin" was closed on 2026-11-30: its branch has merged, so it takes no new work. Take req-007 out of its "pickUp" and cover each in a row in this backlog.'
    ])
  })

  test('lets a closed theme with nothing to pick up pass', () => {
    const backlog = {
      increments: [],
      splitOff: [pointer({ closed: '2026-11-30', pickUp: [] })]
    }

    expect(splitOffProblems(backlog, new Set())).toEqual([])
  })
})
