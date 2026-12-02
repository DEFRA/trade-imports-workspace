import { describe, test, expect, afterEach } from 'vitest'
import { rmSync } from 'node:fs'
import { join } from 'node:path'
import { snapshotBacklog } from './backlog-snapshot.js'
import { row } from '../backlog/__fixtures__/backlog-rows.js'
import { makeDistilWorkspace } from '../test-support/distil-workspace.js'

let workspace

afterEach(() => {
  workspace?.remove()
  workspace = undefined
})

const snapshot = (options = {}) =>
  snapshotBacklog({ layout: workspace.layout, ...options })

const editIncrement = (id, edit) =>
  workspace.editJson(workspace.layout.backlog, (backlog) => ({
    ...backlog,
    increments: backlog.increments.map((increment) =>
      increment.id === id ? edit(increment) : increment
    )
  }))

/** The demo backlog with inc-001 built, as a re-distil would find it. */
const withDoneRow = () => {
  workspace = makeDistilWorkspace()
  editIncrement('inc-001', (increment) => ({ ...increment, status: 'done' }))
}

describe('snapshotBacklog', () => {
  test('lists every row id and the rows that are not todo', () => {
    withDoneRow()

    expect(snapshot()).toMatchObject({
      path: workspace.layout.backlog,
      rows: 2,
      rowIds: ['inc-001', 'inc-002'],
      frozen: ['inc-001'],
      frozenHash: expect.stringMatching(/^[0-9a-f]{64}$/),
      saved: null,
      compared: null
    })
  })

  test('keeps a snapshot under a tag', () => {
    withDoneRow()

    expect(snapshot({ save: 'before' }).saved).toBe(
      join(workspace.workareaDir, 'distil', 'backlog-snapshot.before.json')
    )
  })

  test('finds nothing changed when the consolidator only edits todo rows and adds new ones', () => {
    withDoneRow()
    snapshot({ save: 'before' })
    editIncrement('inc-002', (increment) => ({
      ...increment,
      title: 'A new title'
    }))
    workspace.editJson(workspace.layout.backlog, (backlog) => ({
      ...backlog,
      increments: [...backlog.increments, row({ id: 'inc-003' })]
    }))

    expect(snapshot({ compareTo: 'before' }).compared).toEqual({
      tag: 'before',
      removed: [],
      changed: [],
      splitOffChanged: [],
      added: ['inc-003'],
      mergedAway: []
    })
  })

  test('lets a later ruling rewrite a blocked row, which has no code behind it', () => {
    workspace = makeDistilWorkspace()
    editIncrement('inc-002', (increment) => ({
      ...increment,
      status: 'blocked',
      openQuestions: ['c-002']
    }))
    snapshot({ save: 'before' })
    editIncrement('inc-002', (increment) => ({
      ...increment,
      status: 'todo',
      detail: 'Rewritten to the later ruling.'
    }))

    expect(snapshot({ compareTo: 'before' })).toMatchObject({
      frozen: [],
      compared: { removed: [], changed: [] }
    })
  })

  test('names a row that is not todo and changed, and a row removed', () => {
    withDoneRow()
    snapshot({ save: 'before' })
    editIncrement('inc-001', (increment) => ({
      ...increment,
      title: 'Reworded'
    }))
    workspace.editJson(workspace.layout.backlog, (backlog) => ({
      ...backlog,
      increments: backlog.increments.filter(
        (increment) => increment.id !== 'inc-002'
      )
    }))

    expect(snapshot({ compareTo: 'before' }).compared).toEqual({
      tag: 'before',
      removed: ['inc-002'],
      changed: ['inc-001'],
      splitOffChanged: [],
      added: [],
      mergedAway: []
    })
  })

  describe('with rows merged away', () => {
    const withThreeRowsToBuild = () => {
      workspace = makeDistilWorkspace()
      workspace.editJson(workspace.layout.backlog, (backlog) => ({
        ...backlog,
        increments: [...backlog.increments, row({ id: 'inc-003' })]
      }))
      snapshot({ save: 'before' })
    }

    const mergeAway = (id, notes) =>
      editIncrement(id, (increment) => ({
        ...increment,
        status: 'merged-into',
        notes
      }))

    test('names the row a merged-away row went into, from its notes', () => {
      withThreeRowsToBuild()
      mergeAway('inc-003', ['Went into inc-001: they share the same page.'])

      expect(snapshot({ compareTo: 'before' }).compared.mergedAway).toEqual([
        { id: 'inc-003', into: 'inc-001' }
      ])
    })

    test('reports a merged-away row whose notes name no row', () => {
      withThreeRowsToBuild()
      mergeAway('inc-003', 'Combined with the other one.')

      expect(snapshot({ compareTo: 'before' }).compared.mergedAway).toEqual([
        { id: 'inc-003', into: null }
      ])
    })

    test('reports a merged-away row whose notes name two rows', () => {
      withThreeRowsToBuild()
      mergeAway('inc-003', 'Went into inc-001, after inc-002.')

      expect(snapshot({ compareTo: 'before' }).compared.mergedAway).toEqual([
        { id: 'inc-003', into: null }
      ])
    })

    test('reports a merged-away row whose notes name a row that is not still to build', () => {
      withThreeRowsToBuild()
      editIncrement('inc-001', (increment) => ({
        ...increment,
        status: 'done'
      }))
      mergeAway('inc-003', 'Went into inc-001.')

      expect(snapshot({ compareTo: 'before' }).compared.mergedAway).toEqual([
        { id: 'inc-003', into: null }
      ])
    })

    test('does not take inc-0011 in a note for inc-001', () => {
      withThreeRowsToBuild()
      mergeAway('inc-003', 'Went into inc-0011.')

      expect(snapshot({ compareTo: 'before' }).compared.mergedAway).toEqual([
        { id: 'inc-003', into: null }
      ])
    })

    test('reports no merged-away rows against a snapshot saved without the rows-to-build ids', () => {
      withThreeRowsToBuild()
      const snapshotPath = snapshot({ save: 'old' }).saved
      workspace.editJson(snapshotPath, ({ rowsToBuild, ...saved }) => saved)
      mergeAway('inc-003', ['Went into inc-001.'])

      expect(snapshot({ compareTo: 'old' }).compared.mergedAway).toEqual([])
    })
  })

  describe('with a theme split off early', () => {
    const POINTER = {
      theme: 'smoke-gate',
      title: 'The smoke run gates pull requests',
      touches: ['tests:k6/smoke'],
      dependsOn: [],
      branch: 'feat/NO_JIRA-ins-performance-testing-smoke-gate',
      workarea: 'shared/demo/themes/smoke-gate',
      backlog: 'themes/smoke-gate/backlog.json',
      increments: ['inc-002'],
      requirements: ['req-002'],
      at: '2026-10-09T12:00:00.000Z'
    }

    const editPointer = (edit) =>
      workspace.editJson(workspace.layout.backlog, (backlog) => ({
        ...backlog,
        splitOff: backlog.splitOff.map(edit)
      }))

    const withSplitOff = () => {
      workspace = makeDistilWorkspace()
      workspace.editJson(workspace.layout.backlog, (backlog) => ({
        ...backlog,
        splitOff: [POINTER],
        increments: backlog.increments.slice(0, 1)
      }))
    }

    test('lists each theme split off, with the requirements it holds', () => {
      withSplitOff()

      expect(snapshot().splitOff).toEqual([
        {
          theme: 'smoke-gate',
          branch: POINTER.branch,
          workarea: POINTER.workarea,
          closed: null,
          touches: POINTER.touches,
          requirements: ['req-002'],
          pickUp: []
        }
      ])
    })

    test('says when a theme split off was closed', () => {
      withSplitOff()
      editPointer((pointer) => ({ ...pointer, closed: '2026-11-30' }))

      expect(snapshot().splitOff[0].closed).toBe('2026-11-30')
    })

    test('names a closed pointer the consolidator added a requirement to pick up to', () => {
      withSplitOff()
      editPointer((pointer) => ({ ...pointer, closed: '2026-11-30' }))
      snapshot({ save: 'before' })
      editPointer((pointer) => ({ ...pointer, pickUp: ['req-006'] }))

      expect(
        snapshot({ compareTo: 'before' }).compared.splitOffChanged
      ).toEqual(['smoke-gate'])
    })

    test('sees an empty pickUp on a closed pointer as no change', () => {
      withSplitOff()
      editPointer((pointer) => ({ ...pointer, closed: '2026-11-30' }))
      snapshot({ save: 'before' })
      editPointer((pointer) => ({ ...pointer, pickUp: [] }))

      expect(
        snapshot({ compareTo: 'before' }).compared.splitOffChanged
      ).toEqual([])
    })

    test('lets the consolidator add a requirement for the split branch to pick up', () => {
      withSplitOff()
      snapshot({ save: 'before' })
      editPointer((pointer) => ({ ...pointer, pickUp: ['req-006'] }))

      expect(
        snapshot({ compareTo: 'before' }).compared.splitOffChanged
      ).toEqual([])
    })

    test('names a pointer the consolidator changed or dropped', () => {
      withSplitOff()
      snapshot({ save: 'before' })
      editPointer((pointer) => ({ ...pointer, requirements: [] }))
      const changed = snapshot({ compareTo: 'before' }).compared
      workspace.editJson(
        workspace.layout.backlog,
        ({ splitOff, ...rest }) => rest
      )
      const dropped = snapshot({ compareTo: 'before' }).compared

      expect([changed.splitOffChanged, dropped.splitOffChanged]).toEqual([
        ['smoke-gate'],
        ['smoke-gate']
      ])
    })

    test('does not count a row that moved with a theme split off since as removed', () => {
      workspace = makeDistilWorkspace()
      snapshot({ save: 'before' })
      workspace.editJson(workspace.layout.backlog, (backlog) => ({
        ...backlog,
        splitOff: [POINTER],
        increments: backlog.increments.slice(0, 1)
      }))

      expect(snapshot({ compareTo: 'before' }).compared.removed).toEqual([])
    })
  })

  test('sees a key order change as no change', () => {
    withDoneRow()
    snapshot({ save: 'before' })
    editIncrement('inc-001', ({ id, ...rest }) => ({ ...rest, id }))

    expect(snapshot({ compareTo: 'before' }).compared.changed).toEqual([])
  })

  test('asks for a snapshot to be taken before one is compared with', () => {
    withDoneRow()

    expect(() => snapshot({ compareTo: 'before' })).toThrow(
      'No backlog snapshot tagged before. Take one first with --save before.'
    )
  })

  test('names a workarea with no backlog.json', () => {
    workspace = makeDistilWorkspace()
    rmSync(workspace.layout.backlog)

    expect(() => snapshot()).toThrow(`Can't find ${workspace.layout.backlog}.`)
  })
})
