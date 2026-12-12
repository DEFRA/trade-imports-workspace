import { execa } from 'execa'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test
} from 'vitest'
import { startPrototypeStandIn } from '../../test-support/prototype-stand-in.js'
import { markWorkspaceRoot } from '../../test-support/workspace-marker.js'

const cliPath = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'cli.js'
)

let workspace
let standIn
beforeAll(async () => {
  standIn = await startPrototypeStandIn()
})
afterAll(() => standIn.stop())
beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'tim-prototype-export-'))
  markWorkspaceRoot(workspace)
  mkdirSync(join(workspace, 'repos'))
})
afterEach(() => rmSync(workspace, { recursive: true, force: true }))

const tim = (...args) =>
  execa(
    'node',
    [cliPath, 'prototype', 'export-page', ...args, '--workspace', workspace],
    {
      reject: false
    }
  )

describe('tim prototype export-page', () => {
  test('Should print the description and an example in its help', async () => {
    const { stdout } = await tim('--help')

    expect(stdout).toContain(
      "Print one real page's words, fields and form as JSON"
    )
    expect(stdout).toContain(
      'tim prototype export-page high-risk-plants arrival-status --json'
    )
  })

  test('Should print the export in the envelope with the page, its kind and its fields', async () => {
    const { exitCode, stdout } = await tim(
      'demo-set',
      'origin',
      '--prototype-url',
      standIn.url,
      '--json'
    )

    expect(exitCode).toBe(0)
    expect(JSON.parse(stdout).result).toMatchObject({
      overlay: 'demo-set',
      page: { id: 'origin', slug: 'origin' },
      kind: 'select',
      fields: [{ name: 'originCountry', mandatory: false, gateRead: false }]
    })
  })

  test('Should exit 2 for a bad overlay name', async () => {
    const { exitCode, stderr } = await tim('Bad Name', 'origin')

    expect(exitCode).toBe(2)
    expect(stderr).toContain('"Bad Name" is not a valid overlay name')
  })
})
