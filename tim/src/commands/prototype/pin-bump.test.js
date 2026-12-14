import { execa } from 'execa'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { markWorkspaceRoot } from '../../test-support/workspace-marker.js'
import {
  FIXTURE_PIN,
  FIXTURE_PIN_NEWER,
  startPrototypeStandIn
} from '../../test-support/prototype-stand-in.js'

const here = dirname(fileURLToPath(import.meta.url))
const cliPath = join(here, '..', '..', 'cli.js')
const OVERLAY = 'demo-set'

const OVERLAY_NEW_WRITES_NEWER_PIN = `import { writeFileSync } from 'node:fs'
writeFileSync(
  \`overlays/\${process.argv[2]}/overlay.json\`,
  JSON.stringify({ pin: '${FIXTURE_PIN_NEWER}' })
)
`

let workspace
let prototypeDir
let standIn

const overlayFile = (name) => join(prototypeDir, 'overlays', OVERLAY, name)
const readJson = (name) => JSON.parse(readFileSync(overlayFile(name), 'utf8'))

const setUpPrototype = ({ overlayNewScript = 'node write-pin.js' } = {}) => {
  writeFileSync(
    join(prototypeDir, 'package.json'),
    JSON.stringify({
      type: 'module',
      scripts: { 'overlay:new': overlayNewScript }
    })
  )
  writeFileSync(
    join(prototypeDir, 'write-pin.js'),
    OVERLAY_NEW_WRITES_NEWER_PIN
  )
}

const startStandIn = async (options = {}) => {
  standIn = await startPrototypeStandIn({
    manifestFile: overlayFile('overlay.json'),
    ...options
  })
}

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'tim-prototype-pin-bump-'))
  markWorkspaceRoot(workspace)
  prototypeDir = join(workspace, 'repos', 'trade-imports-prototype')
  mkdirSync(join(prototypeDir, 'app', 'config'), { recursive: true })
  mkdirSync(join(prototypeDir, 'overlays', OVERLAY), { recursive: true })
  writeFileSync(
    join(prototypeDir, 'app', 'config', 'real-frontends.json'),
    JSON.stringify({
      frontends: {
        plants: {
          sets: {
            [OVERLAY]: { liveDataPages: ['dashboard'], specPrefix: 'demo' }
          }
        }
      }
    })
  )
  writeFileSync(
    overlayFile('overlay.json'),
    JSON.stringify({ pin: FIXTURE_PIN })
  )
  setUpPrototype()
  const specDir = join(
    workspace,
    'openspec',
    'specs',
    'demo',
    'journey-pages',
    'origin'
  )
  mkdirSync(specDir, { recursive: true })
  writeFileSync(
    join(specDir, 'spec.md'),
    `# Origin Page Specification

## Requirements

### Requirement: The page asks where the consignment came from

**ID**: REQ-DEMO-ORIGIN-001
The system MUST ask where the consignment came from.
`
  )
})

afterEach(async () => {
  await standIn?.stop()
  standIn = undefined
  rmSync(workspace, { recursive: true, force: true })
})

const tim = (...args) =>
  execa('node', [cliPath, 'prototype', ...args, '--workspace', workspace], {
    reject: false
  })

const withUrl = (args, url = standIn.url) => [...args, '--prototype-url', url]

const take = (...extra) =>
  tim(...withUrl(['take', OVERLAY, 'origin', ...extra]))
const bump = (...extra) => tim(...withUrl(['pin-bump', OVERLAY]), ...extra)

const takeSecondPageByHand = (pageId) => {
  const record = readJson('taken/origin.json')
  writeFileSync(
    overlayFile(`taken/${pageId}.json`),
    JSON.stringify({
      ...record,
      page: { id: pageId, slug: pageId },
      export: { ...record.export, page: { id: pageId, slug: pageId } }
    })
  )
  writeFileSync(
    overlayFile(`pages/${pageId}.md`),
    readFileSync(overlayFile('pages/origin.md'), 'utf8')
  )
}

const replaceInFile = (name, from, to) =>
  writeFileSync(
    overlayFile(name),
    readFileSync(overlayFile(name), 'utf8').replace(from, to)
  )

describe('tim prototype pin-bump', () => {
  test('Should print the description and an example in its help', async () => {
    const { stdout } = await tim('pin-bump', '--help')

    expect(stdout).toContain(
      'Move a design prototype overlay to the newest real commit'
    )
    expect(stdout).toContain('tim prototype pin-bump high-risk-plants')
  })

  test('Should say to run npm run dev and leave the manifest as it was when nothing answers', async () => {
    const { exitCode, stderr } = await tim(
      ...withUrl(['pin-bump', OVERLAY], 'http://127.0.0.1:1')
    )

    expect(exitCode).toBe(1)
    expect(stderr).toContain('npm run dev')
    expect(readJson('overlay.json')).toEqual({ pin: FIXTURE_PIN })
  })

  test('Should say the overlay is at the newest commit and write no report when the pin does not move', async () => {
    setUpPrototype({ overlayNewScript: 'node --version' })
    await startStandIn()

    const { exitCode, stdout } = await bump()

    expect(exitCode).toBe(0)
    expect(stdout).toContain('is already at the newest commit')
    expect(existsSync(overlayFile('pin-bump.json'))).toBe(false)
  })

  test('Should re-export a taken live-data page with its mark and leave its unchanged starter template as it was', async () => {
    await startStandIn()
    await tim(...withUrl(['take', OVERLAY, 'dashboard']))
    const starter = readFileSync(overlayFile('views/dashboard.html'), 'utf8')

    const { exitCode } = await bump()

    expect(exitCode).toBe(0)
    expect(readJson('taken/dashboard.json')).toMatchObject({
      pin: FIXTURE_PIN_NEWER,
      export: { pin: FIXTURE_PIN_NEWER, liveData: true }
    })
    expect(readFileSync(overlayFile('views/dashboard.html'), 'utf8')).toBe(
      starter
    )
  })

  describe('after a move that merges the page you took', () => {
    const bumpAfterEditingHeading = async () => {
      await startStandIn()
      await take()
      replaceInFile('pages/origin.md', /# .*/, '# My own heading')
      return bump()
    }

    test('Should keep your heading and take the new option in the merged page file', async () => {
      const { exitCode } = await bumpAfterEditingHeading()

      expect(exitCode).toBe(0)
      const pageFile = readFileSync(overlayFile('pages/origin.md'), 'utf8')
      expect(pageFile).toContain('# My own heading')
      expect(pageFile).toContain('value: IT')
    })

    test('Should rewrite the base record at the new pin', async () => {
      await bumpAfterEditingHeading()

      expect(readJson('taken/origin.json')).toMatchObject({
        pin: FIXTURE_PIN_NEWER,
        export: { pin: FIXTURE_PIN_NEWER }
      })
    })

    test('Should write the requirement ids and titles of the page spec', async () => {
      await bumpAfterEditingHeading()

      expect(readJson('requirements.json')).toEqual({
        pages: {
          origin: [
            {
              id: 'REQ-DEMO-ORIGIN-001',
              title: 'The page asks where the consignment came from'
            }
          ]
        }
      })
    })

    test('Should write the report files and print them', async () => {
      const { stdout } = await bumpAfterEditingHeading()

      expect(readJson('pin-bump.json')).toMatchObject({
        from: FIXTURE_PIN,
        to: FIXTURE_PIN_NEWER,
        gainedPages: ['declaration'],
        pages: [
          {
            page: 'origin',
            templateChanged: true,
            clashes: [{ where: 'heading', mine: 'My own heading' }]
          }
        ]
      })
      expect(readFileSync(overlayFile('pin-bump.md'), 'utf8')).toContain(
        'origin changed since you took it:'
      )
      expect(stdout).toContain('Wrote pin-bump.md')
      expect(stdout).toContain('origin changed since you took it:')
    })
  })

  test('Should leave every page file as it was and write a stopped report when a page fails to export', async () => {
    await startStandIn()
    await take()
    takeSecondPageByHand('arrival-status')
    standIn.failPage('origin')
    const pagesBefore = ['origin', 'arrival-status'].map((id) =>
      readFileSync(overlayFile(`pages/${id}.md`), 'utf8')
    )
    const recordsBefore = ['origin', 'arrival-status'].map((id) =>
      readJson(`taken/${id}.json`)
    )

    const { exitCode, stderr } = await bump()

    expect(exitCode).toBe(1)
    expect(stderr).toContain('Stopped at page origin')
    expect(stderr).toContain(`demo-set now runs ${FIXTURE_PIN_NEWER}`)
    expect(
      ['origin', 'arrival-status'].map((id) =>
        readFileSync(overlayFile(`pages/${id}.md`), 'utf8')
      )
    ).toEqual(pagesBefore)
    expect(
      ['origin', 'arrival-status'].map((id) => readJson(`taken/${id}.json`))
    ).toEqual(recordsBefore)
    expect(readJson('pin-bump.json')).toMatchObject({
      from: FIXTURE_PIN,
      to: FIXTURE_PIN_NEWER,
      stopped: { page: 'origin' }
    })
    expect(readFileSync(overlayFile('pin-bump.md'), 'utf8')).toContain(
      'stopped at origin'
    )
  })

  test('Should finish a stopped bump on the next run and merge both pages', async () => {
    await startStandIn()
    await take()
    takeSecondPageByHand('arrival-status')
    standIn.failPage('origin')
    await bump()
    standIn.recoverPage('origin')

    const { exitCode } = await bump()

    expect(exitCode).toBe(0)
    expect(readJson('taken/origin.json').pin).toBe(FIXTURE_PIN_NEWER)
    expect(readJson('taken/arrival-status.json').pin).toBe(FIXTURE_PIN_NEWER)
    expect(readJson('pin-bump.json')).toMatchObject({
      from: FIXTURE_PIN,
      to: FIXTURE_PIN_NEWER,
      gainedPages: ['declaration']
    })
    expect(readJson('pin-bump.json').stopped).toBeUndefined()
  })

  test('Should list a taken page as built differently when the prototype reports a Kit-only answer and the real page gained an option', async () => {
    await startStandIn({ kitOnlyFields: { origin: ['note'] } })
    await take('--custom')

    await bump()

    expect(readJson('pin-bump.json').builtDifferently).toEqual([
      expect.objectContaining({ page: 'origin', fields: ['note'] })
    ])
  })

  test('Should log each taken page it skips and each base record it backfills with --verbose', async () => {
    await startStandIn()
    await take()
    takeSecondPageByHand('gone-page')
    const { export: _export, ...recordWithNoBase } =
      readJson('taken/origin.json')
    writeFileSync(
      overlayFile('taken/origin.json'),
      JSON.stringify(recordWithNoBase)
    )

    const { stderr } = await bump('--verbose')

    expect(stderr).toContain(
      '{"message":"Backfilled the base record of a taken page","overlayId":"demo-set","pageId":"origin"}'
    )
    expect(stderr).toContain(
      '{"message":"Skipped a taken page with no base or no place in the new inventory","overlayId":"demo-set","pageId":"gone-page"}'
    )
  })

  test('Should exit 1 with the prototype reason and say it still runs the old pin when the move fails', async () => {
    await startStandIn({ failedMove: 'npm ci failed' })

    const { exitCode, stderr } = await bump()

    expect(exitCode).toBe(1)
    expect(stderr).toContain('npm ci failed')
    expect(stderr).toContain(`It still runs ${FIXTURE_PIN}`)
  })

  test('Should give a record with no base one before the move when its pin is the running pin', async () => {
    await startStandIn()
    await take()
    const { export: _export, ...recordWithNoBase } =
      readJson('taken/origin.json')
    writeFileSync(
      overlayFile('taken/origin.json'),
      JSON.stringify(recordWithNoBase)
    )

    await bump()

    expect(readJson('pin-bump.json').needsRetake).toEqual([])
    expect(readJson('taken/origin.json').export.pin).toBe(FIXTURE_PIN_NEWER)
  })

  test('Should list a record with no base and another pin as needing a re-take and leave it unchanged', async () => {
    await startStandIn()
    await take()
    const { export: _export, ...recordWithNoBase } =
      readJson('taken/origin.json')
    const staleRecord = { ...recordWithNoBase, pin: 'd'.repeat(40) }
    writeFileSync(overlayFile('taken/origin.json'), JSON.stringify(staleRecord))
    const pageBefore = readFileSync(overlayFile('pages/origin.md'), 'utf8')

    await bump()

    expect(readJson('pin-bump.json').needsRetake).toEqual(['origin'])
    expect(readJson('taken/origin.json')).toEqual(staleRecord)
    expect(readFileSync(overlayFile('pages/origin.md'), 'utf8')).toBe(
      pageBefore
    )
  })

  test('Should carry the error in the json envelope when nothing answers', async () => {
    const { stdout } = await tim(
      ...withUrl(['pin-bump', OVERLAY], 'http://127.0.0.1:1'),
      '--json'
    )

    expect(JSON.parse(stdout)).toMatchObject({
      ok: false,
      errors: [{ code: 'NETWORK' }]
    })
  })
})
