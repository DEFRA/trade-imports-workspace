import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Command } from 'commander'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { markWorkspaceRoot } from '../../test-support/workspace-marker.js'
import {
  DESIGN_PROTOTYPE_REPO,
  isLiveDataPage,
  overlayDirOf,
  registrationFor,
  setEntryOf
} from './overlay-set.js'

let workspace

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'tim-overlay-set-'))
  markWorkspaceRoot(workspace)
})
afterEach(() => rmSync(workspace, { recursive: true, force: true }))

const writeRegistry = (frontends) => {
  const configDir = join(
    workspace,
    'repos',
    DESIGN_PROTOTYPE_REPO,
    'app',
    'config'
  )
  mkdirSync(configDir, { recursive: true })
  writeFileSync(
    join(configDir, 'real-frontends.json'),
    JSON.stringify({ frontends })
  )
}

describe('#overlayDirOf', () => {
  test('Should give the overlay folder inside the design prototype', () => {
    expect(overlayDirOf(workspace, 'demo-set')).toBe(
      join(workspace, 'repos', DESIGN_PROTOTYPE_REPO, 'overlays', 'demo-set')
    )
  })
})

describe('#setEntryOf', () => {
  test('Should give the entry of the set the overlay runs', () => {
    writeRegistry({
      plants: { sets: { 'demo-set': { specPrefix: 'demo' } } },
      animals: { sets: { other: { specPrefix: 'other' } } }
    })

    expect(setEntryOf(workspace, 'demo-set')).toEqual({ specPrefix: 'demo' })
  })

  test('Should give an empty entry for an overlay no frontend lists', () => {
    writeRegistry({ plants: { sets: {} } })

    expect(setEntryOf(workspace, 'demo-set')).toEqual({})
  })

  test('Should refuse with NOT_FOUND when the prototype has no real frontends file', () => {
    expect(() => setEntryOf(workspace, 'demo-set')).toThrow(
      expect.objectContaining({ code: 'NOT_FOUND' })
    )
  })
})

describe('#registrationFor', () => {
  const registered = (options) => {
    const parent = new Command()
    registrationFor({
      name: 'sample',
      description: 'A sample command',
      example: 'tim prototype sample demo-set origin',
      work: () => ({}),
      ...options
    })(parent, { timVersion: '0.0.0' })
    return parent.commands[0]
  }
  const optionFlags = (command) => command.options.map(({ flags }) => flags)

  test('Should register a command that takes an overlay and a page, with the prototype URL option', () => {
    const command = registered({})

    expect(command.usage()).toBe('[options] <overlay> <page>')
    expect(optionFlags(command)).toEqual(['--prototype-url <url>'])
  })

  test('Should add the custom option only when custom is set', () => {
    expect(optionFlags(registered({ custom: true }))).toEqual([
      '--prototype-url <url>',
      '--custom'
    ])
  })

  test('Should take no page and no prototype option when the command needs neither', () => {
    const command = registered({ takesPage: false, needsPrototype: false })

    expect(command.usage()).toBe('[options] <overlay>')
    expect(optionFlags(command)).toEqual([])
  })
})

describe('#isLiveDataPage', () => {
  test('Should count a listed page and the hub, which no set lists, and no other page', () => {
    const setEntry = { liveDataPages: ['dashboard'] }

    expect(
      ['dashboard', 'hub', 'arrival-status'].map((pageId) =>
        isLiveDataPage(setEntry, pageId)
      )
    ).toEqual([true, true, false])
  })
})
