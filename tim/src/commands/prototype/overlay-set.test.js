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
  realRepoFolderOf,
  registrationFor,
  setEntryOf,
  validateOverlayName,
  verboseLogOf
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

describe('#validateOverlayName', () => {
  test('Should accept an overlay name and refuse anything else with USAGE', () => {
    expect(() => validateOverlayName('high-risk-plants')).not.toThrow()
    expect(() => validateOverlayName('../Bad')).toThrow(
      expect.objectContaining({ code: 'USAGE' })
    )
  })
})

describe('#realRepoFolderOf', () => {
  const writeOverlay = (overlayJson) => {
    const dir = overlayDirOf(workspace, 'demo-set')
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, 'overlay.json'), JSON.stringify(overlayJson))
  }

  test('Should give the workspace folder named by the clone URL of the overlay’s frontend', () => {
    writeRegistry({
      plants: {
        cloneUrl: 'https://github.com/DEFRA/trade-imports-plants-frontend.git',
        sets: {}
      }
    })
    writeOverlay({ frontend: 'plants' })

    expect(realRepoFolderOf(workspace, 'demo-set')).toBe(
      join(workspace, 'repos', 'trade-imports-plants-frontend')
    )
  })

  test('Should refuse with NOT_FOUND for an overlay with no overlay.json', () => {
    writeRegistry({})

    expect(() => realRepoFolderOf(workspace, 'demo-set')).toThrow(
      expect.objectContaining({ code: 'NOT_FOUND' })
    )
  })

  test('Should refuse with NOT_FOUND when the registry lists no clone URL for the frontend', () => {
    writeRegistry({ plants: { sets: {} } })
    writeOverlay({ frontend: 'plants' })

    expect(() => realRepoFolderOf(workspace, 'demo-set')).toThrow(
      expect.objectContaining({ code: 'NOT_FOUND' })
    )
  })
})

describe('#verboseLogOf', () => {
  test('Should write one JSON line to stderr per call with --verbose and nothing without it', () => {
    const lines = []
    const write = process.stderr.write.bind(process.stderr)
    process.stderr.write = (line) => lines.push(line)
    try {
      verboseLogOf({ verbose: true })('Listed one', { overlayId: 'demo-set' })
      verboseLogOf({ verbose: false })('Listed two', { overlayId: 'demo-set' })
    } finally {
      process.stderr.write = write
    }

    expect(lines).toEqual(['{"message":"Listed one","overlayId":"demo-set"}\n'])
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

  test('Should name the second argument and add the extra options the command asks for', () => {
    const command = registered({
      secondName: 'journey',
      extraOptions: [{ flags: '--confirm <list-id>', description: 'Confirm' }]
    })

    expect(command.usage()).toBe('[options] <overlay> <journey>')
    expect(optionFlags(command)).toEqual([
      '--prototype-url <url>',
      '--confirm <list-id>'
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
