import { execa } from 'execa'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import * as yaml from 'js-yaml'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, vi } from 'vitest'
import { realSetOf } from '../commands/prototype/real-frontends.js'
import { captureOf } from '../prototype-page/snapshot/capture-of.js'
import { moveJourney } from '../prototype-page/snapshot/move-journey.js'
import { takeSnapshot } from '../prototype-page/snapshot/take-snapshot.js'
import { makeDistilWorkspace } from './distil-workspace.js'
import { FIXTURE_CHECKOUT, FIXTURE_SET } from './export-fixtures.js'
import { configureIdentity } from './git-fixtures.js'
import {
  recordedSuite,
  SUITE_PAGE_PATH,
  walkReaching,
  zipOfWalk
} from './recorded-suite.js'

const here = dirname(fileURLToPath(import.meta.url))
const TIM_CLI = join(here, '..', 'cli.js')
const OPENSPEC_FIXTURE = join(
  here,
  '..',
  'prototype-page',
  '__fixtures__',
  'openspec'
)
export const SNAPSHOT_REAL_REPO = 'trade-imports-plants-frontend'
export const SNAPSHOT_SET_NAME = 'Demo set'
export const SNAPSHOT_FLOW =
  'src/server/app/sets/demo-set/journeys/linear/flow/flow.js'

const git = (cwd, ...args) => execa('git', args, { cwd })

export const engineeringDropsArrivalDate = {
  path: SNAPSHOT_FLOW,
  transform: (text) =>
    text.replace("      { id: 'arrival-date', slug: 'arrival-date' },\n", '')
}

export const engineeringRemovesCrossingFromFlow = {
  path: SNAPSHOT_FLOW,
  transform: (text) =>
    text
      .replace("      { id: 'transport-mode', slug: 'transport-mode' },\n", '')
      .replace("      { id: 'crossing', slug: 'crossing' }\n", '')
      .replace(
        "{ id: 'contact-details', slug: 'contact-details' },",
        "{ id: 'contact-details', slug: 'contact-details' }"
      )
}

const EXTRA_CHECKS_FEATURE =
  'src/server/app/sets/demo-set/journeys/linear/features/extra-checks'

export const engineeringAddsExtraChecksPage = [
  {
    path: `${EXTRA_CHECKS_FEATURE}/page.js`,
    content:
      "export const extraChecksPage = { id: 'extra-checks', slug: 'extra-checks' }\n"
  },
  {
    path: `${EXTRA_CHECKS_FEATURE}/copy/copy.en.js`,
    content: `export const copy = {
  title: 'Which extra checks apply?',
  legend: 'Which extra checks apply?',
  extraChecks: {
    road: 'Road checks',
    rail: 'Rail checks'
  },
  errors: {}
}
`
  },
  {
    path: `${EXTRA_CHECKS_FEATURE}/template.njk`,
    content: `{{ govukRadios({
  name: "extraChecks",
  idPrefix: "extraChecks",
  fieldset: { legend: { text: copy.legend, isPageHeading: true } },
  items: extraChecksOptions
}) }}
`
  },
  {
    path: SNAPSHOT_FLOW,
    transform: (text) =>
      text.replace(
        "      { id: 'crossing', slug: 'crossing' }\n",
        "      { id: 'crossing', slug: 'crossing' },\n      { id: 'extra-checks', slug: 'extra-checks' }\n"
      )
  }
]

export const DESIGNER_CROSSING_HEADING = 'Your words'

export const designerRetitlesCrossing = {
  path: `content/${FIXTURE_SET}/pages/crossing.md`,
  transform: (text) =>
    text.replace(
      '# How did the consignment cross the border?',
      `# ${DESIGNER_CROSSING_HEADING}`
    )
}

export const ADDED_PAGE_TEXT =
  '---\ntype: text\n---\n\n# Extra checks\n\nTheir own words.\n'

const withPageAddedAfterOrigin = (text) => {
  const document = yaml.load(text)
  const origin = document.pages.find(({ id }) => id === 'origin')
  document.pages.splice(document.pages.indexOf(origin) + 1, 0, {
    id: 'extra-checks',
    next: origin.next
  })
  origin.next = 'extra-checks'
  return yaml.dump(document)
}

export const designerAddsPageAfterOrigin = [
  {
    path: `content/${FIXTURE_SET}/pages/extra-checks.md`,
    content: ADDED_PAGE_TEXT
  },
  {
    path: `content/${FIXTURE_SET}/journey.yaml`,
    transform: withPageAddedAfterOrigin
  }
]

export const retitleChange = (pageId, title) => ({
  path: `src/server/app/sets/demo-set/journeys/linear/features/${pageId}/copy/copy.en.js`,
  transform: (text) => text.replace(/title: '[^']*'/, `title: '${title}'`)
})

export const ENGINEERING_CROSSING_HEADING = 'How did the load cross the border?'

export const engineeringRetitlesCrossing = retitleChange(
  'crossing',
  ENGINEERING_CROSSING_HEADING
)

export const SHARED_ORIGIN_HEADING = 'Where was the consignment sent from?'

export const retitlesOriginToSharedHeading = retitleChange(
  'origin',
  SHARED_ORIGIN_HEADING
)

export const designerRetitlesOriginToSharedHeading = {
  path: `content/${FIXTURE_SET}/pages/origin.md`,
  transform: (text) =>
    text.replace(
      '# Where did the consignment come from?',
      `# ${SHARED_ORIGIN_HEADING}`
    )
}

const FRONTEND_NAME = 'fixture-frontend'

const SUITE_RUNNER = `import { cpSync } from 'node:fs'
const outputDir = process.argv[process.argv.indexOf('--output') + 1]
cpSync('recorded-traces', outputDir, { recursive: true })
`

const REFERENCE_READER = `const { existsSync, mkdirSync, writeFileSync } = require('node:fs')
const { join } = require('node:path')
const [treeDir, outDir] = process.argv.slice(2)
if (existsSync(join(treeDir, 'refuse-reference-data'))) {
  console.error('The stand-in reader stops.')
  process.exit(1)
}
mkdirSync(join(outDir, 'data'), { recursive: true })
mkdirSync(join(outDir, 'assets', 'images'), { recursive: true })
writeFileSync(
  join(outDir, 'data', 'countries.json'),
  JSON.stringify([{ code: 'FR', name: 'France' }, { code: 'ES', name: 'Spain' }], null, 2) + '\\n'
)
writeFileSync(join(outDir, 'data', 'happy-path.json'), '{}\\n')
writeFileSync(join(outDir, 'assets', 'application.css'), '.app-banner { margin: 0; }\\n')
writeFileSync(join(outDir, 'assets', 'images', 'logo.png'), Buffer.from([137, 80, 78, 71, 255, 0, 1]))
`

export const REFERENCE_DATA_FILES = {
  data: ['countries.json', 'happy-path.json'],
  assets: ['application.css', 'images/logo.png']
}

const REFERENCE_READER_FILES = [
  '/package.json',
  '/scripts/read-snapshot-data.cjs'
]

const writeReferenceReader = (prototypeDir) => {
  mkdirSync(join(prototypeDir, 'scripts'), { recursive: true })
  writeFileSync(
    join(prototypeDir, 'scripts', 'read-snapshot-data.cjs'),
    REFERENCE_READER
  )
  writeFileSync(
    join(prototypeDir, 'package.json'),
    JSON.stringify({
      name: 'fixture-prototype',
      version: '0.0.0',
      scripts: {
        'data:read-snapshot': 'node scripts/read-snapshot-data.cjs'
      }
    })
  )
}

const INSTALLABLE_FILE_BUILDERS = [
  ['recorded-traces/walk-one/trace.zip', (walk) => zipOfWalk(walk)],
  ['run-recorded-suite.js', () => SUITE_RUNNER],
  [
    'package.json',
    () =>
      JSON.stringify({
        name: FRONTEND_NAME,
        version: '0.0.0',
        type: 'module',
        scripts: { 'test:fit:ci': 'node run-recorded-suite.js' }
      })
  ],
  [
    'package-lock.json',
    () =>
      JSON.stringify({
        name: FRONTEND_NAME,
        version: '0.0.0',
        lockfileVersion: 3,
        requires: true,
        packages: { '': { name: FRONTEND_NAME, version: '0.0.0' } }
      })
  ]
]

const INSTALLABLE_FILES = INSTALLABLE_FILE_BUILDERS.map(([path]) => path)

const writeInstallableFiles = ({ repoDir, walk }) => {
  INSTALLABLE_FILE_BUILDERS.forEach(([path, contentOf]) => {
    const file = join(repoDir, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, contentOf(walk))
  })
}

const applyChange = (dir, { path, content, transform, remove }) => {
  const file = join(dir, path)
  if (remove) return rmSync(file)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(
    file,
    transform ? transform(readFileSync(file, 'utf8')) : content
  )
}

const filesUnder = (folder) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).replace(folder, ''))
    .sort()

/**
 * A throwaway workspace for the snapshot command: a design prototype holding
 * only its real frontends file, the fixture frontend committed in the clone
 * the file's clone URL names (with a bare origin to fetch from), and the
 * fixture openspec folder.
 *
 * @param {object} [options]
 * @param {object} [options.walk] - The walk the frontend's recorded suite makes, as `zipOfWalk` takes it
 * @param {boolean} [options.referenceReaderFails] - Makes the prototype's stand-in reference data reader stop
 * @returns {Promise<object>}
 */
export const makeSnapshotFixture = async ({
  walk = walkReaching('arrival-status', 'origin'),
  referenceReaderFails = false
} = {}) => {
  const distil = makeDistilWorkspace()
  const { root } = distil
  const prototypeDir = join(root, 'repos', 'trade-imports-prototype')
  const repoDir = join(root, 'repos', SNAPSHOT_REAL_REPO)
  const originDir = join(root, 'origin.git')
  const scratchRoot = mkdtempSync(join(tmpdir(), 'tim-snapshot-scratch-'))
  cpSync(OPENSPEC_FIXTURE, join(root, 'openspec'), { recursive: true })
  cpSync(FIXTURE_CHECKOUT, repoDir, { recursive: true })
  writeInstallableFiles({ repoDir, walk })
  writeReferenceReader(prototypeDir)
  if (referenceReaderFails) {
    writeFileSync(join(repoDir, 'refuse-reference-data'), '')
  }
  await git(root, 'init', '--quiet', '--bare', '-b', 'main', originDir)
  await git(repoDir, 'init', '--quiet', '-b', 'main')
  await configureIdentity(repoDir)
  await git(repoDir, 'remote', 'add', 'origin', originDir)
  await git(repoDir, 'add', '-A')
  await git(repoDir, 'commit', '--quiet', '-m', 'the real frontend')
  await git(repoDir, 'push', '--quiet', 'origin', 'main')
  const shaOf = async (ref) =>
    (await git(repoDir, 'rev-parse', ref)).stdout.trim()
  const firstSha = await shaOf('HEAD')

  const writeRegistry = ({
    branch,
    withoutCaptureSettings,
    withoutName,
    pageAddresses,
    projects = ['journeys']
  } = {}) => {
    mkdirSync(join(prototypeDir, 'app', 'config'), { recursive: true })
    writeFileSync(
      join(prototypeDir, 'app', 'config', 'real-frontends.json'),
      JSON.stringify({
        frontends: {
          plants: {
            cloneUrl: `https://github.com/DEFRA/${SNAPSHOT_REAL_REPO}.git`,
            sets: {
              [FIXTURE_SET]: {
                ...(!withoutName && { name: SNAPSHOT_SET_NAME }),
                flow: SNAPSHOT_FLOW,
                specPrefix: 'demo',
                ...(!withoutCaptureSettings && {
                  fitScript: 'test:fit:ci',
                  projects,
                  pagePath: SUITE_PAGE_PATH
                }),
                ...(pageAddresses && { pageAddresses }),
                ...(branch && { branch })
              }
            }
          }
        }
      })
    )
  }
  writeRegistry()

  const runTim = (args, { json = true, reject = false } = {}) =>
    execa(
      'node',
      [
        TIM_CLI,
        'prototype',
        ...args,
        ...(json ? ['--json'] : []),
        '--workspace',
        root
      ],
      { reject, env: { TIM_NO_AUTO_PULL: '1', TMPDIR: scratchRoot } }
    )

  const { readTrace: readTraceInProcess } = recordedSuite()

  const inScratchTmpdir = async (work) => {
    const tmpdirBefore = process.env.TMPDIR
    process.env.TMPDIR = scratchRoot
    try {
      return await work()
    } finally {
      if (tmpdirBefore === undefined) delete process.env.TMPDIR
      else process.env.TMPDIR = tmpdirBefore
    }
  }

  const moveOnto = (commit) =>
    inScratchTmpdir(() =>
      moveJourney({
        workspaceRoot: root,
        journey: FIXTURE_SET,
        to: commit,
        readTrace: readTraceInProcess
      })
    )

  const captureCommit = (commit) =>
    inScratchTmpdir(() =>
      captureOf({
        workspaceRoot: root,
        journey: FIXTURE_SET,
        set: realSetOf(root, FIXTURE_SET),
        commit,
        log: () => {},
        seams: { readTrace: readTraceInProcess }
      })
    )

  const commitPrototype = async () => {
    await git(prototypeDir, 'init', '--quiet', '-b', 'main')
    await configureIdentity(prototypeDir)
    await git(prototypeDir, 'add', '-A')
    await git(prototypeDir, 'commit', '--quiet', '-m', 'the taken journey')
  }

  const commitToMain = async ({ message, changes }) => {
    changes.forEach((change) => {
      if (INSTALLABLE_FILES.includes(change.path)) {
        throw new Error(
          `${change.path} must stay in every commit, so the capture runs`
        )
      }
      applyChange(repoDir, change)
    })
    await git(repoDir, 'add', '-A')
    await git(repoDir, 'commit', '--quiet', '-m', message)
    await git(repoDir, 'push', '--quiet', 'origin', 'main')
    return shaOf('HEAD')
  }

  const commitDesignerChanges = async (changes) => {
    changes.forEach((change) => applyChange(prototypeDir, change))
    await commitPrototype()
  }

  const takeAndCommitJourney = async () => {
    await inScratchTmpdir(() =>
      takeSnapshot({
        workspaceRoot: root,
        journey: FIXTURE_SET,
        readTrace: readTraceInProcess
      })
    )
    await commitPrototype()
  }

  const moveAfterChanges = async ({
    designerChanges = [],
    engineeringChanges,
    json = true,
    moveTo = (commit) => runTim(['move', FIXTURE_SET, '--to', commit], { json })
  }) => {
    if (designerChanges.length > 0) {
      await commitDesignerChanges(designerChanges)
    }
    const commit = await commitToMain({
      changes: engineeringChanges,
      message: 'engineering changes'
    })
    return { commit, moved: await moveTo(commit) }
  }

  return {
    root,
    prototypeDir,
    repoDir,
    scratchRoot,
    captureDirOf: (sha) =>
      join(
        root,
        'workareas',
        'prototype-snapshots',
        'traces',
        FIXTURE_SET,
        sha
      ),
    journey: FIXTURE_SET,
    runTim,
    takeAndCommitJourney,
    moveOnto,
    captureCommit,
    firstSha,
    writeRegistry,
    shaOfBranch: shaOf,
    commitToBranch: async (branch, message) => {
      await git(repoDir, 'checkout', '--quiet', '-B', branch, 'main')
      writeFileSync(join(repoDir, 'CHANGE.md'), `${message}\n`)
      await git(repoDir, 'add', '-A')
      await git(repoDir, 'commit', '--quiet', '-m', message)
      await git(repoDir, 'push', '--quiet', 'origin', branch)
      const sha = await shaOf('HEAD')
      await git(repoDir, 'checkout', '--quiet', 'main')
      return sha
    },
    commitToMain,
    commitDesignerChanges,
    takeCommitAndMove: async (options) => {
      await takeAndCommitJourney()
      return moveAfterChanges(options)
    },
    moveAfterChanges,
    notBuiltYetListOf: (journey = FIXTURE_SET) =>
      JSON.parse(
        readFileSync(
          join(prototypeDir, 'snapshots', journey, 'not-built-yet.json'),
          'utf8'
        )
      ),
    moveReportIdsOf: (journey = FIXTURE_SET) =>
      readdirSync(join(prototypeDir, 'snapshots', journey, 'moves')).sort(),
    moveReportDataOf: (reportId, journey = FIXTURE_SET) =>
      JSON.parse(
        readFileSync(
          join(
            prototypeDir,
            'snapshots',
            journey,
            'moves',
            reportId,
            'report.json'
          ),
          'utf8'
        )
      ),
    realChangesDataOf: (journey = FIXTURE_SET) =>
      JSON.parse(
        readFileSync(
          join(
            prototypeDir,
            'snapshots',
            journey,
            'real-changes',
            'report.json'
          ),
          'utf8'
        )
      ),
    realChangesFilesOf: (journey = FIXTURE_SET) =>
      readdirSync(
        join(prototypeDir, 'snapshots', journey, 'real-changes')
      ).sort(),
    prototypeGit: async (...args) => (await git(prototypeDir, ...args)).stdout,
    prototypeTextAt: async (ref, path) =>
      (
        await execa('git', ['show', `${ref}:${path}`], {
          cwd: prototypeDir,
          stripFinalNewline: false
        })
      ).stdout,
    workarea: 'shared/demo',
    workareaDir: distil.workareaDir,
    sourcesFile: distil.layout.sources,
    readJson: distil.readJson,
    commitPrototype,
    writePrototypeFile: (path, content) => {
      const file = join(prototypeDir, path)
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, content)
    },
    editPrototypeFile: (path, transform) => {
      const file = join(prototypeDir, path)
      writeFileSync(file, transform(readFileSync(file, 'utf8')))
    },
    prototypeFiles: () =>
      filesUnder(prototypeDir).filter(
        (file) => !REFERENCE_READER_FILES.includes(file)
      ),
    scratchEntries: () =>
      readdirSync(scratchRoot).filter(
        (entry) => entry !== 'node-compile-cache'
      ),
    remove: () => {
      distil.remove()
      rmSync(scratchRoot, { recursive: true, force: true })
    }
  }
}

/**
 * Makes a snapshot fixture before each test and removes it after, and answers
 * the object the fixture is filled into.
 */
export const useSnapshotFixture = () => {
  const fixture = {}
  beforeEach(async () => {
    Object.assign(fixture, await makeSnapshotFixture())
  })
  afterEach(() => fixture.remove())
  return fixture
}

/**
 * Makes a snapshot fixture before each test, takes the snapshot of its journey
 * with `suite` and commits it to the prototype, then removes the fixture and
 * the scratch folder setting after each test. Answers the object the fixture
 * is filled into.
 */
export const useTakenSnapshotFixture = (suite) => {
  const fixture = {}
  beforeEach(async () => {
    Object.assign(fixture, await makeSnapshotFixture())
    vi.stubEnv('TMPDIR', fixture.scratchRoot)
    await takeSnapshot({
      workspaceRoot: fixture.root,
      journey: fixture.journey,
      runFit: suite.runFit,
      readTrace: suite.readTrace
    })
    await fixture.commitPrototype()
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    fixture.remove()
  })
  return fixture
}
