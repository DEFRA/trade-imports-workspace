import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { execaSync } from 'execa'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { blobIdOf } from '../prototype-page/snapshot/blob-id.js'
import { makeDistilWorkspace } from './distil-workspace.js'
import { JOURNEY_TRACE_ZIP } from './zip-file.js'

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

const RECORDED_ORIGIN_PAGE_FILE = `---
type: select
button: Continue
field: originCountry
options:
  - label: Spain
    value: ES
---

# Where from
`

const RECORDED_JOURNEY_YAML = `id: a-journey
pages:
  - id: origin
    next: years-juggling
`

const NOW_JOURNEY_YAML = `id: a-journey
pages:
  - id: origin
    next: years-juggling
  - id: years-juggling
`

const gitIn = (cwd, ...args) =>
  execaSync(
    'git',
    [
      '-c',
      'user.name=tim-test',
      '-c',
      'user.email=tim-test@example.invalid',
      ...args
    ],
    { cwd }
  ).stdout.trim()

const writeRecordedJourney = ({ root, prototypeRoot, frontend }) => {
  gitIn(frontend, 'init', '--quiet', '-b', 'main')
  gitIn(frontend, 'add', '-A')
  gitIn(frontend, 'commit', '--quiet', '-m', 'the real frontend')
  const commit = gitIn(frontend, 'rev-parse', 'HEAD')
  writeJsonFile(
    join(
      root,
      'repos',
      'trade-imports-prototype',
      'app',
      'config',
      'real-frontends.json'
    ),
    {
      frontends: {
        plants: {
          cloneUrl: `https://github.com/DEFRA/${FIXTURE_FRONTEND}.git`,
          sets: { 'a-set': {} }
        }
      }
    }
  )
  const originPath = 'content/a-journey/pages/origin.md'
  const journeyPath = 'content/a-journey/journey.yaml'
  writeText(join(prototypeRoot, originPath), RECORDED_ORIGIN_PAGE_FILE)
  writeText(join(prototypeRoot, journeyPath), RECORDED_JOURNEY_YAML)
  gitIn(prototypeRoot, 'init', '--quiet', '-b', 'main')
  gitIn(prototypeRoot, 'add', 'content')
  gitIn(prototypeRoot, 'commit', '--quiet', '-m', 'the taken journey')
  writeText(join(prototypeRoot, journeyPath), NOW_JOURNEY_YAML)
  writeJsonFile(
    join(prototypeRoot, 'snapshots', 'a-journey', 'snapshot.json'),
    {
      source: { set: 'a-set', frontend: FIXTURE_FRONTEND, commit },
      pages: {
        origin: {
          realPageId: 'originCountry',
          strings: [],
          requirements: [{ id: 'REQ-X-1', title: 'Origin' }]
        }
      },
      files: {
        [journeyPath]: blobIdOf(RECORDED_JOURNEY_YAML),
        [originPath]: blobIdOf(RECORDED_ORIGIN_PAGE_FILE)
      }
    }
  )
}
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
 * Every trace zip is a copy of the capture fixture's journey trace. With
 * `recorded`, the journey also has a record and a journey file that adds a
 * page after the recorded one, and the real frontend is a git repository at
 * the recorded commit.
 *
 * @param {{ recorded?: boolean }} [options]
 * @returns {{root: string, workarea: string, workareaDir: string, prototypeRoot: string, tag: string, app: string, commit: string, sourcesFile: string, stateFile: string, readJson: (path: string) => any, remove: () => void}}
 */
export const makeHandoffFixture = ({ recorded = false } = {}) => {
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
  copyFileSync(
    JOURNEY_TRACE_ZIP,
    join(walkthrough, 'standard-walk-through.zip')
  )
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

  if (recorded) writeRecordedJourney({ root, prototypeRoot, frontend })

  const captureDir = join(
    distil.workareaDir,
    'traces',
    FIXTURE_APP,
    FIXTURE_COMMIT
  )
  mkdirSync(captureDir, { recursive: true })
  copyFileSync(JOURNEY_TRACE_ZIP, join(captureDir, 'journey-walks.zip'))
  writeJsonFile(join(captureDir, 'manifest.json'), {
    app: FIXTURE_APP,
    sha: FIXTURE_COMMIT,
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
