import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { realPageStateOf } from './real-page-state.js'

const REPO = 'trade-imports-plants-frontend'
let workspaceRoot

const write = (relative, text) => {
  const file = join(workspaceRoot, relative)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
}

const scenario = (name, signedOff) =>
  [
    `#### Scenario: ${name}`,
    '**ID**: SCN-X-1',
    ...(signedOff ? [`**Signed off**: ${signedOff}`] : []),
    '- **WHEN** a thing',
    '- **THEN** another thing',
    ''
  ].join('\n')

beforeEach(() => {
  workspaceRoot = mkdtempSync(join(tmpdir(), 'tim-real-page-'))
  write(
    `repos/${REPO}/src/server/app/features/origin/page.js`,
    "export const originPage = { id: 'origin', maturity: 'agreed' }\n"
  )
  write(
    'openspec/specs/plants/journey-pages/origin/spec.md',
    [
      '### Requirement: Origin',
      '**ID**: REQ-X-1',
      '',
      scenario('first', '2026-11-03'),
      scenario('second', '2026-11-03'),
      scenario('third', '2026-11-10'),
      scenario('unsigned')
    ].join('\n')
  )
})

afterEach(() => rmSync(workspaceRoot, { recursive: true, force: true }))

describe('realPageStateOf', () => {
  test('gives the declared maturity and each signed-off date once, oldest first', () => {
    expect(
      realPageStateOf({ workspaceRoot, repo: REPO, pageId: 'origin' })
    ).toEqual({ maturity: 'agreed', signedOff: ['2026-11-03', '2026-11-10'] })
  })

  test('gives no maturity and no dates for a page the repo and the specs do not have', () => {
    expect(
      realPageStateOf({ workspaceRoot, repo: REPO, pageId: 'nowhere' })
    ).toEqual({ maturity: null, signedOff: [] })
  })
})
