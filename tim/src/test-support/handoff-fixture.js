import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeDistilWorkspace } from './distil-workspace.js'

const here = dirname(fileURLToPath(import.meta.url))
const FIXTURE_TRACE = join(
  here,
  '..',
  'capture',
  '__fixtures__',
  'journey-trace.zip'
)

export const FIXTURE_TAG = 'handoff/a-journey/2026-10-23'
export const FIXTURE_APP = 'plants-frontend'
export const FIXTURE_COMMIT = 'abcdef0123456789abcdef0123456789abcdef01'
export const FIXTURE_FRONTEND = 'trade-imports-plants-frontend'

const writeText = (file, text) => {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
}

const writeJsonFile = (file, value) =>
  writeText(file, `${JSON.stringify(value, null, 2)}\n`)

const frontendFlow = `export const sections = [
  {
    id: 'start',
    pages: [
      { id: 'originCountry', slug: 'origin' },
      { id: 'commodities', slug: 'commodities' }
    ]
  }
]
`

const pageSpec = `### Requirement: Origin
**ID**: REQ-X-1

#### Scenario: Origin is asked
**ID**: SCN-X-1
**Signed off**: 2026-11-03
- **WHEN** a person opens the page
- **THEN** it asks for the origin
`

/**
 * A throwaway workspace holding the DISTIL schemas, a workarea with a
 * sources.json and capture.json, a real frontend checkout, a capture of it,
 * and a design prototype checkout holding a walkthrough set of a handoff.
 * Every trace zip is a copy of the capture fixture's journey trace.
 *
 * @returns {{root: string, workarea: string, workareaDir: string, prototypeRoot: string, tag: string, app: string, commit: string, sourcesFile: string, stateFile: string, readJson: (path: string) => any, remove: () => void}}
 */
export const makeHandoffFixture = () => {
  const distil = makeDistilWorkspace()
  const { root } = distil
  const workarea = 'shared/demo'
  const prototypeRoot = mkdtempSync(join(tmpdir(), 'tim-handoff-prototype-'))
  const walkthrough = join(
    prototypeRoot,
    '.walkthroughs',
    'traces',
    'a-journey-handoff-2026-10-23'
  )
  mkdirSync(walkthrough, { recursive: true })
  copyFileSync(FIXTURE_TRACE, join(walkthrough, 'standard-walk-through.zip'))
  writeJsonFile(join(walkthrough, 'handoff.json'), {
    tag: FIXTURE_TAG,
    tagCommit: '1234567',
    journeyId: 'a-journey',
    date: '2026-10-23',
    set: 'a-set',
    pages: [
      {
        id: 'origin',
        frozenUrl: '/handoffs/a-journey/2026-10-23/origin',
        changed: false
      },
      {
        id: 'years-juggling',
        frozenUrl: '/handoffs/a-journey/2026-10-23/years-juggling',
        changed: false
      }
    ]
  })
  writeJsonFile(join(walkthrough, 'index.json'), [])
  writeJsonFile(join(walkthrough, 'ledger.json'), [])
  writeJsonFile(join(walkthrough, 'prototype-only.json'), {
    notBuiltYet: [],
    builtDifferently: []
  })

  writeJsonFile(join(distil.workareaDir, 'capture.json'), {
    apps: {
      [FIXTURE_APP]: {
        repo: `repos/${FIXTURE_FRONTEND}`,
        fitScript: 'test:fit',
        projects: ['journeys'],
        flow: 'src/flow.js',
        pagePath: '/notifications/{journeyId}/{slug}'
      }
    }
  })
  const frontend = join(root, 'repos', FIXTURE_FRONTEND)
  writeText(join(frontend, 'src', 'flow.js'), frontendFlow)
  writeText(
    join(frontend, 'src', 'server', 'app', 'features', 'origin', 'page.js'),
    "export const originPage = { id: 'originCountry', maturity: 'agreed' }\n"
  )
  writeText(
    join(
      root,
      'openspec',
      'specs',
      'plants',
      'journey-pages',
      'originCountry',
      'spec.md'
    ),
    pageSpec
  )

  const captureDir = join(
    distil.workareaDir,
    'traces',
    FIXTURE_APP,
    FIXTURE_COMMIT
  )
  mkdirSync(captureDir, { recursive: true })
  copyFileSync(FIXTURE_TRACE, join(captureDir, 'journey-walks.zip'))
  writeJsonFile(join(captureDir, 'manifest.json'), {
    app: FIXTURE_APP,
    sha: FIXTURE_COMMIT,
    baseUrl: 'http://localhost:3059',
    traces: [{ file: 'journey-walks.zip', test: 'journey-walks' }]
  })

  return {
    root,
    workarea,
    workareaDir: distil.workareaDir,
    prototypeRoot,
    tag: FIXTURE_TAG,
    app: FIXTURE_APP,
    commit: FIXTURE_COMMIT,
    sourcesFile: distil.layout.sources,
    stateFile: join(
      prototypeRoot,
      'app',
      'data',
      'handoff-state',
      'a-journey.json'
    ),
    readJson: distil.readJson,
    remove: () => {
      distil.remove()
      rmSync(prototypeRoot, { recursive: true, force: true })
    }
  }
}
