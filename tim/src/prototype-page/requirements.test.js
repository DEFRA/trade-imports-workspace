import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, test } from 'vitest'
import { requirementsOf, writeRequirements } from './requirements.js'

const fixtureRoot = join(
  dirname(fileURLToPath(import.meta.url)),
  '__fixtures__'
)
const inventoryRows = [{ id: 'arrival-status' }, { id: 'origin' }]
const folders = []

afterEach(() =>
  folders.splice(0).forEach((dir) => rmSync(dir, { recursive: true }))
)

describe('#requirementsOf', () => {
  test('Should give a page with a spec its requirement ids and titles', () => {
    expect(
      requirementsOf({
        workspaceRoot: fixtureRoot,
        specPrefix: 'demo',
        inventoryRows
      })
    ).toEqual({
      pages: {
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
      }
    })
  })

  test('Should give an empty map for a set with no spec prefix folder', () => {
    expect(
      requirementsOf({
        workspaceRoot: fixtureRoot,
        specPrefix: 'no-such-prefix',
        inventoryRows
      })
    ).toEqual({ pages: {} })
  })

  test('Should give an empty map for a set with no spec prefix', () => {
    expect(
      requirementsOf({ workspaceRoot: fixtureRoot, inventoryRows })
    ).toEqual({ pages: {} })
  })
})

describe('#writeRequirements', () => {
  test('Should write requirements.json into the overlay folder', () => {
    const overlayDir = mkdtempSync(join(tmpdir(), 'tim-requirements-'))
    folders.push(overlayDir)

    const file = writeRequirements({
      workspaceRoot: fixtureRoot,
      overlayDir,
      specPrefix: 'demo',
      inventoryRows
    })

    expect(file).toBe('requirements.json')
    expect(JSON.parse(readFileSync(join(overlayDir, file), 'utf8'))).toEqual({
      pages: {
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
      }
    })
  })
})
