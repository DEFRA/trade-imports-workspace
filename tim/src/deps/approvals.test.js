import { describe, test, expect, afterEach } from 'vitest'
import { rmSync } from 'node:fs'
import { listApprovedChanges } from './approvals.js'
import {
  MOJ_SASS_IMPORTER_APPROVAL,
  SPRINGDOC_APPROVAL,
  createDepsWorkspace,
  fixtureDependencySetsApproving
} from '../test-support/deps-workspace.js'

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const approvingBoth = () =>
  createDepsWorkspace({
    dependencySets: fixtureDependencySetsApproving([
      MOJ_SASS_IMPORTER_APPROVAL,
      SPRINGDOC_APPROVAL
    ])
  })

describe('#listApprovedChanges', () => {
  test('Should list every approved change when given no filter', () => {
    root = approvingBoth()

    const result = listApprovedChanges({ workspaceRoot: root })

    expect(result).toEqual({
      approvedChanges: [MOJ_SASS_IMPORTER_APPROVAL, SPRINGDOC_APPROVAL]
    })
  })

  test('Should list only the approved changes for the package given', () => {
    root = approvingBoth()

    const result = listApprovedChanges({
      workspaceRoot: root,
      packageName: '@ministryofjustice/frontend'
    })

    expect(result.approvedChanges).toEqual([MOJ_SASS_IMPORTER_APPROVAL])
  })

  test.each([
    ['13.0.0', [MOJ_SASS_IMPORTER_APPROVAL]],
    ['13.4.1', [MOJ_SASS_IMPORTER_APPROVAL]],
    ['14.0.0', []],
    ['12.9.0', []]
  ])(
    'Should list for an npm version %s the approved changes whose range covers it',
    (version, expected) => {
      root = approvingBoth()

      const result = listApprovedChanges({
        workspaceRoot: root,
        packageName: '@ministryofjustice/frontend',
        to: version
      })

      expect(result.approvedChanges).toEqual(expected)
    }
  )

  test.each([
    ['3.2.1', [SPRINGDOC_APPROVAL]],
    ['4.0.0', []]
  ])(
    'Should read a Maven approved change at a Maven range, listing it for %s only when covered',
    (version, expected) => {
      root = approvingBoth()

      const result = listApprovedChanges({
        workspaceRoot: root,
        packageName: SPRINGDOC_APPROVAL.package,
        to: version
      })

      expect(result.approvedChanges).toEqual(expected)
    }
  )

  test('Should list only the approved changes that cover the repo given', () => {
    root = approvingBoth()

    const result = listApprovedChanges({
      workspaceRoot: root,
      repo: 'trade-imports-animals-backend'
    })

    expect(result.approvedChanges).toEqual([SPRINGDOC_APPROVAL])
  })

  test('Should refuse a version that is not exact', () => {
    root = approvingBoth()

    expect(() =>
      listApprovedChanges({ workspaceRoot: root, to: '13.x' })
    ).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message:
          '--to must be an exact version, such as 13.0.0. You gave "13.x".'
      })
    )
  })

  test('Should refuse an approved change that covers a repo out of scope, naming it', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsApproving([
        {
          ...MOJ_SASS_IMPORTER_APPROVAL,
          repos: ['trade-imports-plants-prototype']
        }
      ])
    })

    expect(() => listApprovedChanges({ workspaceRoot: root })).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message:
          'config/dependency-sets.json: the approved change for @ministryofjustice/frontend covers a repo out of scope. trade-imports-plants-prototype is not in scope for the dependency sets. Repos in scope: tim, trade-imports-animals-frontend.'
      })
    )
  })
})
