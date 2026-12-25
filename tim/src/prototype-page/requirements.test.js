import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { requirementsOf } from './requirements.js'

const fixtureRoot = join(
  dirname(fileURLToPath(import.meta.url)),
  '__fixtures__'
)
const pages = [{ id: 'arrival-status' }, { id: 'origin' }]

describe('#requirementsOf', () => {
  test('Should give a page with a spec its requirement ids and titles', () => {
    expect(
      requirementsOf({
        workspaceRoot: fixtureRoot,
        specPrefix: 'demo',
        pages
      })
    ).toEqual({
      'arrival-status': [
        {
          id: 'REQ-DEMO-ARRIVAL-STATUS-001',
          title: 'The page asks whether the consignment has arrived'
        },
        {
          id: 'REQ-DEMO-ARRIVAL-STATUS-002',
          title: 'The heading names Great Britain'
        }
      ]
    })
  })

  test('Should give an empty map for a set with no spec prefix folder', () => {
    expect(
      requirementsOf({
        workspaceRoot: fixtureRoot,
        specPrefix: 'no-such-prefix',
        pages
      })
    ).toEqual({})
  })

  test('Should give an empty map for a set with no spec prefix', () => {
    expect(requirementsOf({ workspaceRoot: fixtureRoot, pages })).toEqual({})
  })
})
