import { cpSync, existsSync, readdirSync, rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import { journeyDifferencesOf } from '../prototype-page/not-built-yet/compare-journey.js'
import { recordedPageOf } from '../prototype-page/not-built-yet/follows.js'
import { recordPathOf } from '../prototype-page/snapshot/record.js'
import { TimError } from '../errors.js'
import { readJsonFile, writeJsonAtomic } from '../backlog/io.js'
import { isReadableTraceZip } from '../distil/trace-zip.js'
import { loadDistilSchemas } from '../distil/files.js'
import { writeSources } from '../distil/sources-write.js'
import {
  readCaptureConfig,
  appNamed,
  workareaRelativePathOf,
  workareaSourcesPathOf,
  captureDirFor
} from '../capture/config.js'
import { readInventory } from '../capture/inventory.js'
import { asBuiltDifferences } from './as-built.js'
import { mapHandedOverPages } from './page-map.js'
import { exactPathPattern } from '../capture/coverage.js'
import { mainSnapshotOf, pageLoadOf, withBrowser } from './page-model.js'
import { realPageStateOf } from './real-page-state.js'

const TAG = /^handoff\/([a-z0-9][a-z0-9-]*)\/(\d{4}-\d{2}-\d{2})$/
const HANDOFF_FILE = 'handoff.json'
const MANIFEST_FILE = 'manifest.json'
const PAGE_MAP_FILE = 'page-map.json'
const REAL_PAGES_FILE = 'real-pages.json'

/**
 * Splits a handoff tag into its journey and date.
 *
 * @param {string} tag - Such as handoff/apply-juggling-licence/2026-10-23
 * @returns {{journeyId: string, date: string}}
 * @throws {TimError} USAGE when the tag is not in that form
 */
export const handoffOfTag = (tag) => {
  const [, journeyId, date] = TAG.exec(tag ?? '') ?? []
  if (!journeyId) {
    throw new TimError(
      'USAGE',
      `"${tag}" is not a handoff tag. Give it as handoff/<journey>/<yyyy-mm-dd>, such as handoff/apply-juggling-licence/2026-10-23.`
    )
  }
  return { journeyId, date }
}

const zipsIn = (folder) =>
  readdirSync(folder)
    .filter((name) => name.endsWith('.zip'))
    .sort()
    .map((name) => join(folder, name))

const refuseMissing = ({ path, what, fix }) => {
  if (!existsSync(path)) {
    throw new TimError('NOT_FOUND', `Can't find ${what} at ${path}. ${fix}`)
  }
}

const refuseUnreadableSet = ({ folder, label, fix }) => {
  const zips = zipsIn(folder)
  if (zips.length === 0) {
    throw new TimError(
      'USAGE',
      `The ${label} trace set in ${folder} has no .zip trace in it. ${fix}`
    )
  }
  const unreadable = zips.find((zip) => !isReadableTraceZip(zip))
  if (unreadable) {
    throw new TimError(
      'USAGE',
      `${unreadable} in the ${label} trace set is not a Playwright trace tim can read. ${fix}`
    )
  }
  return zips
}

const snapshotReaderIn =
  (browser) =>
  async ({ zipPaths, pattern }) => {
    const load = pageLoadOf({ zipPaths, pattern })
    return load
      ? {
          url: new URL(load.url).pathname,
          snapshot: await mainSnapshotOf(browser, load.html)
        }
      : null
  }

const differencesOf = ({ designed, built }) =>
  designed && built
    ? asBuiltDifferences({ built: built.snapshot, designed: designed.snapshot })
    : [
        {
          what: 'page',
          built: built ? 'On the page' : 'Not reached by the capture',
          designed: designed ? 'On the page' : 'Not reached by the walkthrough'
        }
      ]

const recordedJourneyOf = async ({
  workspaceRoot,
  prototypeRoot,
  journeyId
}) => {
  if (!existsSync(join(prototypeRoot, recordPathOf(journeyId)))) {
    return undefined
  }
  const { record, items, journeyPages } = await journeyDifferencesOf({
    workspaceRoot,
    journey: journeyId,
    prototypeDir: prototypeRoot
  })
  return { record, items, journeyPages }
}

const differenceFieldsOf = ({ recorded, pageId }) => {
  if (!recorded) return {}
  const { record, items, journeyPages } = recorded
  const recordedPageId = recordedPageOf({
    pages: journeyPages,
    record,
    pageId
  })
  return {
    requirements: record.pages[recordedPageId]?.requirements ?? [],
    notBuiltYet: items.filter(({ page }) => page === pageId)
  }
}

const stateOfPage = async ({
  mapped,
  page,
  readSnapshot,
  walkthroughZips,
  captureZips,
  realFrontend,
  workspaceRoot,
  recorded
}) => {
  const differenceFields = differenceFieldsOf({ recorded, pageId: page.id })
  if (!mapped.realPageId) return { realPage: null, ...differenceFields }
  const designed = await readSnapshot({
    zipPaths: walkthroughZips,
    pattern: exactPathPattern(page.frozenUrl)
  })
  const built = await readSnapshot({
    zipPaths: captureZips,
    pattern: mapped.realUrlPattern
  })
  return {
    realPage: built?.url ?? mapped.realUrlPattern,
    ...realPageStateOf({
      workspaceRoot,
      repo: realFrontend,
      pageId: mapped.realPageId
    }),
    asBuilt: differencesOf({ designed, built }),
    ...differenceFields
  }
}

const sourcesOf = ({
  journeyId,
  date,
  tag,
  tagCommit,
  commit,
  workareaRelative,
  pages,
  app
}) => {
  const handoffFolder = `${workareaRelative}/sources/handoffs/${journeyId}-${date}`
  const setFolder = `${handoffFolder}/walkthrough`
  const idStem = `handoff-${journeyId}-${date}`
  const frozenUrls = pages.map(({ frozenUrl }) => frozenUrl).join(', ')
  return [
    {
      id: `trace:${idStem}-walkthrough`,
      kind: 'trace',
      locator: setFolder,
      scope: `every trace in the folder (index.json lists them): the journey ${journeyId} walked at tag ${tag} (commit ${tagCommit}), on its frozen pages ${frozenUrls}. ${PAGE_MAP_FILE} in the folder pairs each page with the real page it maps to`,
      role: 'the design as handed over: the copy, components and conditional reveals the designer agreed for this handoff'
    },
    {
      id: `trace:${idStem}-capture`,
      kind: 'trace',
      locator: `${workareaRelative}/traces/${app}/${commit}`,
      scope: `every trace in the folder (manifest.json lists them): the real ${app} at commit ${commit}`,
      role: 'how the real frontend renders the handed over pages today'
    },
    {
      id: `document:${idStem}-real-pages`,
      kind: 'document',
      locator: `${handoffFolder}/${REAL_PAGES_FILE}`,
      scope:
        'the whole file: for each handed over page, what the real page says and how it differs from the design. For a journey with a record, each page also lists what is not built yet, against the real source at the recorded commit, and its requirement ids',
      role: 'what the real pages say today, and where the design and the real service disagree'
    }
  ]
}

const writeHandoffState = ({ prototypeRoot, journeyId, pages }) => {
  const file = join(
    prototypeRoot,
    'app',
    'data',
    'handoff-state',
    `${journeyId}.json`
  )
  const existing = existsSync(file) ? (readJsonFile(file).pages ?? {}) : {}
  writeJsonAtomic(file, {
    journey: journeyId,
    pages: { ...existing, ...pages }
  })
  return file
}

/**
 * Assemble a handoff into a workarea: copy the walkthrough's trace set in,
 * name the walkthrough set, the capture and the real-page state as sources,
 * write the page map, write the real-page state into the workarea, and write
 * the same state into the prototype's handoff state. For a journey with a
 * record, pages pair with real pages through the record, and each page's state
 * also carries its "Not built yet" items and requirement ids.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.workarea - Such as shared/my-programme
 * @param {string} args.tag - Such as handoff/apply-juggling-licence/2026-10-23
 * @param {string} args.app - The app in the workarea's capture.json
 * @param {string} args.commit - The commit the capture ran at
 * @param {string} args.prototypeRoot - The design prototype checkout
 * @param {(work: (readSnapshot: Function) => Promise<any>) => Promise<any>} [args.withSnapshotReader] - Where page snapshots come from; a headless browser by default
 * @returns {Promise<{tag: string, sources: {added: string[], replaced: string[]}, setFolder: string, pageMapFile: string, stateFile: string, pages: object[]}>}
 * @throws {TimError} NOT_FOUND when a walkthrough set, a capture or sources.json is missing; USAGE for a trace set with no readable trace
 */
export const assembleHandoff = async ({
  workspaceRoot,
  workarea,
  tag,
  app,
  commit,
  prototypeRoot,
  withSnapshotReader = (work) =>
    withBrowser((browser) => work(snapshotReaderIn(browser)))
}) => {
  const { journeyId, date } = handoffOfTag(tag)
  const { workareaPath, sourcesPath } = workareaSourcesPathOf(
    workspaceRoot,
    workarea
  )
  const walkthroughDir = join(
    prototypeRoot,
    '.walkthroughs',
    'traces',
    `${journeyId}-handoff-${date}`
  )
  const captureDir = captureDirFor(workareaPath, app, commit)
  refuseMissing({
    path: join(walkthroughDir, HANDOFF_FILE),
    what: `the walkthrough of ${tag}`,
    fix: `Run npm run walkthrough -- --handoff ${tag} in ${prototypeRoot}.`
  })
  refuseMissing({
    path: join(captureDir, MANIFEST_FILE),
    what: `a capture of ${app} at ${commit}`,
    fix: `Run tim capture ${workarea} --app ${app} --commit ${commit}.`
  })
  const walkthroughZips = refuseUnreadableSet({
    folder: walkthroughDir,
    label: 'walkthrough',
    fix: `Run npm run walkthrough -- --handoff ${tag} again.`
  })
  const captureZips = refuseUnreadableSet({
    folder: captureDir,
    label: 'capture',
    fix: `Delete ${captureDir} and run tim capture again.`
  })

  const handoff = readJsonFile(join(walkthroughDir, HANDOFF_FILE))
  const config = appNamed(readCaptureConfig(workspaceRoot, workarea), app)
  const inventory = await readInventory({
    repoPath: join(workspaceRoot, config.repo),
    flow: config.flow
  })
  const recorded = await recordedJourneyOf({
    workspaceRoot,
    prototypeRoot,
    journeyId
  })
  const pageMap = mapHandedOverPages({
    pages: handoff.pages,
    inventory,
    pagePath: config.pagePath,
    record: recorded?.record,
    journeyPages: recorded?.journeyPages
  })

  const states = await withSnapshotReader(async (readSnapshot) => {
    const entries = []
    for (const page of handoff.pages) {
      const mapped = pageMap.find(({ pageId }) => pageId === page.id)
      entries.push([
        page.id,
        await stateOfPage({
          mapped,
          page,
          readSnapshot,
          walkthroughZips,
          captureZips,
          realFrontend: basename(config.repo),
          workspaceRoot,
          recorded
        })
      ])
    }
    return entries
  })

  const handoffDir = join(
    workareaPath,
    'sources',
    'handoffs',
    `${journeyId}-${date}`
  )
  const setDir = join(handoffDir, 'walkthrough')
  rmSync(setDir, { recursive: true, force: true })
  cpSync(walkthroughDir, setDir, { recursive: true })
  const realPageStates = Object.fromEntries(states)
  writeJsonAtomic(join(handoffDir, REAL_PAGES_FILE), {
    journey: journeyId,
    pages: realPageStates
  })
  const pageMapFile = join(setDir, PAGE_MAP_FILE)
  writeJsonAtomic(pageMapFile, pageMap)

  const sources = writeSources({
    sourcesPath,
    schema: loadDistilSchemas(workspaceRoot).sources,
    sources: sourcesOf({
      journeyId,
      date,
      tag,
      tagCommit: handoff.tagCommit,
      commit,
      workareaRelative: workareaRelativePathOf(workarea),
      pages: handoff.pages,
      app
    })
  })
  const stateFile = writeHandoffState({
    prototypeRoot,
    journeyId,
    pages: realPageStates
  })
  return {
    tag,
    sources,
    setFolder: setDir,
    pageMapFile,
    stateFile,
    pages: pageMap
  }
}
