import { describe, test, expect } from 'vitest'
import { requirementFingerprintOf } from './files.js'
import {
  heldRequirementsOf,
  isRequirementToBuild,
  releasedRequirementsOf,
  splitOffStandingOf
} from './split-off-standing.js'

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
  requirement('req-004', { delta: 'exists', deltaNote: 'Built.' }),
  requirement('req-005')
]

const byId = new Map(REQUIREMENTS.map((entry) => [entry.id, entry]))

const pointer = (fields = {}) => ({
  theme: 'origin',
  branch: 'feat/NO_JIRA-hrp-origin',
  workarea: 'shared/hrp/themes/origin',
  backlog: 'themes/origin/backlog.json',
  requirements: ['req-001', 'req-002', 'req-003', 'req-004'],
  fingerprints: {
    'req-001': requirementFingerprintOf(byId.get('req-001')),
    'req-002': 'a fingerprint from before a ruling'
  },
  pickUp: ['req-005'],
  ...fields
})

describe('isRequirementToBuild', () => {
  test('is true only for an adopted requirement not already in place', () => {
    expect(REQUIREMENTS.map(isRequirementToBuild)).toEqual([
      true,
      true,
      false,
      false,
      true
    ])
  })
})

describe('releasedRequirementsOf', () => {
  test('lets go of what changed since the split, what is no longer to build and what was handed to pick up', () => {
    expect(releasedRequirementsOf(pointer(), byId)).toEqual([
      'req-002',
      'req-003',
      'req-005'
    ])
  })
})

describe('heldRequirementsOf', () => {
  test('keeps every requirement an open theme holds or picks up', () => {
    expect(heldRequirementsOf(pointer(), byId)).toEqual([
      'req-001',
      'req-002',
      'req-003',
      'req-004',
      'req-005'
    ])
  })

  test('keeps only what a closed theme holds unchanged', () => {
    expect(
      heldRequirementsOf(pointer({ closed: '2026-11-30', pickUp: [] }), byId)
    ).toEqual(['req-001', 'req-004'])
  })
})

describe('splitOffStandingOf', () => {
  test('hands an open theme what changed, what is no longer to build and what to pick up', () => {
    expect(splitOffStandingOf(pointer(), byId)).toEqual({
      theme: 'origin',
      branch: 'feat/NO_JIRA-hrp-origin',
      workarea: 'shared/hrp/themes/origin',
      backlog: 'themes/origin/backlog.json',
      closed: null,
      requirements: ['req-001', 'req-002', 'req-003', 'req-004'],
      pickUp: ['req-005'],
      changed: ['req-002'],
      noLongerToBuild: ['req-003'],
      nowInPlace: ['req-004'],
      released: [],
      fingerprintsNow: {
        'req-002': requirementFingerprintOf(byId.get('req-002')),
        'req-005': requirementFingerprintOf(byId.get('req-005'))
      }
    })
  })

  test('hands a closed theme nothing, and lists what it released', () => {
    expect(
      splitOffStandingOf(pointer({ closed: '2026-11-30', pickUp: [] }), byId)
    ).toMatchObject({
      closed: '2026-11-30',
      pickUp: [],
      changed: [],
      noLongerToBuild: [],
      nowInPlace: ['req-004'],
      released: ['req-002', 'req-003'],
      fingerprintsNow: {}
    })
  })
})
