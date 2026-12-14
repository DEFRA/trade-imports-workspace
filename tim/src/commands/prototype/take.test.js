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
import * as yaml from 'js-yaml'
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test
} from 'vitest'
import { markWorkspaceRoot } from '../../test-support/workspace-marker.js'
import {
  REFUSED_EXPORT_PAGE_ID,
  startPrototypeStandIn
} from '../../test-support/prototype-stand-in.js'

const here = dirname(fileURLToPath(import.meta.url))
const cliPath = join(here, '..', '..', 'cli.js')
const OVERLAY = 'demo-set'

let workspace
let prototypeDir
let standIn

beforeAll(async () => {
  standIn = await startPrototypeStandIn()
})
afterAll(() => standIn.stop())

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), 'tim-prototype-take-'))
  markWorkspaceRoot(workspace)
  prototypeDir = join(workspace, 'repos', 'trade-imports-prototype')
  mkdirSync(join(prototypeDir, 'app', 'config'), { recursive: true })
  mkdirSync(join(prototypeDir, 'overlays', OVERLAY), { recursive: true })
  writeFileSync(
    join(prototypeDir, 'app', 'config', 'real-frontends.json'),
    JSON.stringify({
      frontends: {
        plants: { sets: { [OVERLAY]: { liveDataPages: ['dashboard'] } } }
      }
    })
  )
  writeFileSync(
    join(prototypeDir, 'overlays', OVERLAY, 'overlay.json'),
    JSON.stringify({ pin: 'b'.repeat(40) })
  )
})
afterEach(() => rmSync(workspace, { recursive: true, force: true }))

const tim = (...args) =>
  execa('node', [cliPath, 'prototype', ...args, '--workspace', workspace], {
    reject: false
  })

const takeArgs = (page, url = standIn.url) => [
  'take',
  OVERLAY,
  page,
  '--prototype-url',
  url
]

const overlayFile = (name) => join(prototypeDir, 'overlays', OVERLAY, name)

describe('tim prototype take', () => {
  test('Should print the description and an example in its help', async () => {
    const { stdout } = await tim('take', '--help')

    expect(stdout).toContain('Take a real page into a design prototype overlay')
    expect(stdout).toContain(
      'tim prototype take high-risk-plants arrival-status'
    )
  })

  test('Should write the page file, the base record and the journey entry', async () => {
    const { exitCode, stdout } = await tim(...takeArgs('origin'), '--json')

    expect(exitCode).toBe(0)
    expect(JSON.parse(stdout)).toMatchObject({
      ok: true,
      errors: [],
      result: {
        overlayId: OVERLAY,
        pageId: 'origin',
        files: [
          'pages/origin.md',
          'taken/origin.json',
          'journey.yaml',
          'requirements.json'
        ]
      }
    })
    expect(readFileSync(overlayFile('pages/origin.md'), 'utf8')).toContain(
      '# Where did the consignment come from?'
    )
    expect(
      JSON.parse(readFileSync(overlayFile('taken/origin.json'), 'utf8'))
    ).toMatchObject({
      page: { id: 'origin', slug: 'origin' },
      pin: 'b'.repeat(40),
      fields: [{ name: 'originCountry', mandatory: false, gateRead: false }]
    })
    expect(
      yaml.load(readFileSync(overlayFile('journey.yaml'), 'utf8'))
    ).toEqual({
      id: OVERLAY,
      name: OVERLAY,
      start: 'origin',
      pages: [{ id: 'origin', type: 'select', field: 'originCountry' }]
    })
  })

  test('Should exit 2 and say the page is already taken when it is taken twice', async () => {
    await tim(...takeArgs('origin'))

    const { exitCode, stderr } = await tim(...takeArgs('origin'))

    expect(exitCode).toBe(2)
    expect(stderr).toContain(
      `Page origin is already taken in ${OVERLAY}. Run tim prototype let-go ${OVERLAY} origin first.`
    )
  })

  test('Should take a live-data page as a custom page with the live-data starter and mark its base record', async () => {
    const { exitCode } = await tim(...takeArgs('dashboard'))

    expect(exitCode).toBe(0)
    expect(readFileSync(overlayFile('views/dashboard.html'), 'utf8')).toContain(
      '{{ govukSummaryList({ rows: list.rows }) }}'
    )
    expect(
      JSON.parse(readFileSync(overlayFile('taken/dashboard.json'), 'utf8'))
        .export
    ).toMatchObject({ kind: 'custom', liveData: true, fields: [] })
    expect(
      yaml.load(readFileSync(overlayFile('journey.yaml'), 'utf8')).pages
    ).toContainEqual(
      expect.objectContaining({
        id: 'dashboard',
        template: `${OVERLAY}/views/dashboard`
      })
    )
  })

  test('Should exit 1 and write no files when an applyTo gate reads a field the page drops', async () => {
    const { exitCode, stderr } = await tim(...takeArgs('arrival-status'))

    expect(exitCode).toBe(1)
    expect(stderr).toContain(
      'needs a person: commodityType is read by an applyTo gate'
    )
    expect(existsSync(overlayFile('taken'))).toBe(false)
  })

  test('Should exit 2 for a page the prototype does not know', async () => {
    const { exitCode, stderr } = await tim(...takeArgs('unknown'))

    expect(exitCode).toBe(2)
    expect(stderr).toContain('the prototype has no such overlay or page')
  })

  test('Should exit 1 when the real page does not render', async () => {
    const { exitCode, stderr } = await tim(...takeArgs(REFUSED_EXPORT_PAGE_ID))

    expect(exitCode).toBe(1)
    expect(stderr).toContain('the real page does not render')
  })

  test('Should exit 1 and write no files when the inventory cannot be read', async () => {
    const failing = await startPrototypeStandIn()
    failing.failInventory()

    const { exitCode, stderr } = await tim(...takeArgs('origin', failing.url))
    await failing.stop()

    expect(exitCode).toBe(1)
    expect(stderr).toContain(
      'Reading the pages of demo-set: the prototype returned 500'
    )
    expect(existsSync(overlayFile('taken'))).toBe(false)
    expect(existsSync(overlayFile('pages'))).toBe(false)
    expect(existsSync(overlayFile('journey.yaml'))).toBe(false)
  })

  test('Should exit 1 and say to run npm run dev when nothing answers', async () => {
    const { exitCode, stderr } = await tim(
      ...takeArgs('origin', 'http://127.0.0.1:1')
    )

    expect(exitCode).toBe(1)
    expect(stderr).toContain('npm run dev')
  })

  test('Should exit 2 naming a bad page name', async () => {
    const { exitCode, stderr } = await tim(...takeArgs('Not_A_Page'))

    expect(exitCode).toBe(2)
    expect(stderr).toContain('"Not_A_Page" is not a valid page name')
  })
})

describe('tim prototype let-go', () => {
  test('Should print the description and an example in its help', async () => {
    const { stdout } = await tim('let-go', '--help')

    expect(stdout).toContain('Give a taken page back to the real frontend')
    expect(stdout).toContain(
      'tim prototype let-go high-risk-plants arrival-status'
    )
  })

  test('Should remove the files a take wrote and list them in the envelope', async () => {
    await tim(...takeArgs('origin'))

    const { exitCode, stdout } = await tim(
      'let-go',
      OVERLAY,
      'origin',
      '--json'
    )

    expect(exitCode).toBe(0)
    expect(JSON.parse(stdout).result).toEqual({
      overlayId: OVERLAY,
      pageId: 'origin',
      removed: ['taken/origin.json', 'pages/origin.md']
    })
    expect(existsSync(overlayFile('journey.yaml'))).toBe(false)
  })

  test('Should exit 2 for a path-like page name and remove nothing', async () => {
    await tim(...takeArgs('origin'))

    const { exitCode, stderr } = await tim('let-go', 'plants', '../../../x')

    expect(exitCode).toBe(2)
    expect(stderr).toContain('"../../../x" is not a valid page name')
    expect(existsSync(overlayFile('taken/origin.json'))).toBe(true)
  })
})
