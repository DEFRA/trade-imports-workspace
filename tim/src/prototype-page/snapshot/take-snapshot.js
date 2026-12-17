import { relative } from 'node:path'
import { TimError } from '../../errors.js'
import { prototypeRoot } from '../../commands/prototype/design-prototype.js'
import {
  realFrontendsOf,
  realSetIdsOf,
  realSetOf
} from '../../commands/prototype/real-frontends.js'
import { exportPage } from '../export/index.js'
import { requirementsOf } from '../requirements.js'
import { traceOf } from '../../capture/trace-loads.js'
import { blobIdOf } from './blob-id.js'
import {
  captureOf,
  refuseMissingCaptureSettings,
  traceFilesOf
} from './capture-of.js'
import { stepsBeforeEachLoadOf, stepsOf } from './trace-steps.js'
import { walkAnswersOf } from './walk-answers.js'
import { flowOf } from './flow-pages.js'
import { exportedPagesLaidOutFromTraces } from './trace-pages.js'
import {
  exportPagesOutsideFlow,
  pagesOutsideFlowOf
} from './pages-outside-flow.js'
import { exportedPagesWithErrorStates } from './error-states.js'
import { exportedPagesWithPictures } from './page-pictures.js'
import { pageIdsRenderedBy, pagePatternsOf } from './page-patterns.js'
import { snapshotFilesOf, writeSnapshotFiles } from './journey-files.js'
import { refuseHeldJourneyFolders } from './journey-folders.js'
import { isModuleNotFound } from './module-not-found.js'
import { readReferenceData } from './reference-data.js'
import {
  recordPathOf,
  snapshotRecordOf,
  writeSnapshotRecord
} from './record.js'
import { resolveCommit, withScratchCheckout } from './source.js'

const refuseUnknownJourney = ({ frontends, workspaceRoot, journey }) => {
  const known = realSetIdsOf(workspaceRoot, frontends)
  if (!known.includes(journey)) {
    throw new TimError(
      'USAGE',
      `${journey} is not a real journey the design prototype can take a snapshot of. Use one of: ${known.join(', ')}.`
    )
  }
}

const refuseUnnamedSet = ({ set, journey, log }) => {
  if (set.name) return
  log('Refused a set with no name', { journey, key: 'name' })
  throw new TimError(
    'USAGE',
    `The set ${journey} has no name in the design prototype's real frontends file. Add a "name" to it. Nothing was written.`
  )
}

const unreadablePageRefusalOf = ({ journey, commit, pageId, error }) => {
  const cannotRead = `Can't take ${journey} at ${commit}: page ${pageId} cannot be read`
  const reason = isModuleNotFound(error)
    ? ' without installing the frontend.'
    : '.'
  return new TimError('USAGE', `${cannotRead}${reason} ${error.message}`, error)
}

const logWithSourceOf =
  ({ journey, commit, log }) =>
  (message, details) =>
    log(message, { journey, commit, ...details })

const logExportErrorAndRefuse = ({ journey, commit, pageId, error, log }) => {
  log('Could not read page', { journey, commit, page: pageId, err: error })
  if (error instanceof TimError) return error
  return unreadablePageRefusalOf({ journey, commit, pageId, error })
}

const exportOrRefuse = async ({ journey, realPage, commit, log }) => {
  try {
    return await exportPage({ journey, realPage })
  } catch (error) {
    throw logExportErrorAndRefuse({
      journey,
      commit,
      pageId: realPage.page.id,
      error,
      log
    })
  }
}

const exportPagesOf = async ({ journey, set, commit, checkoutDir, log }) => {
  const { pages, sectionPageIds } = await flowOf({
    checkoutDir,
    flow: set.flow,
    log: logWithSourceOf({ journey, commit, log })
  })
  const exportedPages = []
  for (const page of pages) {
    exportedPages.push(
      await exportOrRefuse({
        journey,
        commit,
        log,
        realPage: { set: set.setId, pin: commit, checkoutDir, page }
      })
    )
    log('Exported page', { journey, commit, page: page.id })
  }
  return { exportedPages, sectionPageIds }
}

const exportJourneyPagesOf = async ({
  journey,
  set,
  commit,
  checkoutDir,
  loadsOfEachTrace,
  log
}) => {
  const { exportedPages: flowExports, sectionPageIds } = await exportPagesOf({
    journey,
    set,
    commit,
    checkoutDir,
    log
  })
  const logWithSource = logWithSourceOf({ journey, commit, log })
  const pages = pagesOutsideFlowOf({
    loads: loadsOfEachTrace.flat(),
    flowPages: flowExports.map(({ page }) => page),
    pagePath: set.pagePath,
    pageAddresses: set.pageAddresses,
    log: logWithSource
  })
  const exportsOutsideFlow = await exportPagesOutsideFlow({
    journey,
    set,
    commit,
    checkoutDir,
    pages,
    log: logWithSource,
    logExportErrorAndRefuse: ({ pageId, error }) =>
      logExportErrorAndRefuse({ journey, commit, pageId, error, log })
  })
  return {
    pagesFromSource: [...flowExports, ...exportsOutsideFlow],
    sectionPageIds
  }
}

const walkAnswersFromTraces = ({
  journey,
  commit,
  set,
  loadsOfEachTrace,
  exportedPages,
  log
}) => {
  const steps = stepsOf({
    loadsOfEachTrace,
    pages: exportedPages.map(({ page }) => page),
    pagePath: set.pagePath,
    pageAddresses: set.pageAddresses
  })
  const walkAnswers = walkAnswersOf({ exportedPages, steps })
  walkAnswers.undecidedPages.forEach(({ pageId, between }) =>
    log('No single answer decides the next page, keeping flow order', {
      journey,
      commit,
      page: pageId,
      between
    })
  )
  return walkAnswers
}

const statusInputsOf = ({
  flowPages,
  sectionPageIds,
  walkAnswers,
  loadsOfEachTrace,
  set
}) => {
  const stepsBeforeLoads = stepsBeforeEachLoadOf({
    loadsOfEachTrace,
    pages: flowPages.map(({ page }) => page),
    pagePath: set.pagePath,
    pageAddresses: set.pageAddresses
  })
  return {
    flowPages,
    sectionPageIds,
    nextRulesByPageId: walkAnswers.nextRulesByPageId,
    stepsBeforeLoads
  }
}

const gapsOf = (capture) => capture.gaps.map(({ id, slug }) => ({ id, slug }))

const summaryOf = ({
  journey,
  source,
  capture,
  captureFolder,
  exportedPages,
  blobIdByPath,
  referenceData,
  listsKeptAsSample,
  recordPath
}) => ({
  journey,
  frontend: source.frontend,
  set: source.set,
  commit: source.commit,
  branch: source.branch,
  capture: {
    folder: captureFolder,
    suitePassed: capture.suite.passed,
    reused: capture.reused
  },
  gaps: gapsOf(capture),
  pages: exportedPages.map(({ page, kind }) => ({ id: page.id, kind })),
  files: [...Object.keys(blobIdByPath), recordPath],
  referenceLists: Object.keys(referenceData.referenceLists),
  listLoops: exportedPages.flatMap(({ page, laidOutFromTrace }) =>
    (laidOutFromTrace?.listLoops ?? []).map((list) => ({ page: page.id, list }))
  ),
  listsKeptAsSample,
  pagesLaidOutFromTrace: exportedPages
    .filter(({ laidOutFromTrace }) => laidOutFromTrace)
    .map(({ page }) => page.id),
  pagesOutsideFlow: exportedPages
    .filter(({ outsideFlow }) => outsideFlow)
    .map(({ page }) => page.id),
  statusCellsNotWorkedOut: exportedPages.flatMap(({ page, laidOutFromTrace }) =>
    (laidOutFromTrace?.statusCells ?? [])
      .filter(({ statesNotWorkedOut }) => statesNotWorkedOut.length > 0)
      .map(({ name, statesNotWorkedOut }) => ({
        page: page.id,
        cell: name,
        states: statesNotWorkedOut
      }))
  ),
  pagesWithPicture: exportedPages
    .filter(({ picture }) => picture)
    .map(({ page }) => page.id),
  pagesNotReadFromSource: exportedPages
    .filter(({ fieldsNotRead }) => fieldsNotRead.length > 0)
    .map(({ page, fieldsNotRead }) => ({
      page: page.id,
      fields: fieldsNotRead
    })),
  rulesNotModelled: exportedPages
    .filter(({ rulesNotModelled }) => rulesNotModelled.length > 0)
    .map(({ page, rulesNotModelled }) => ({
      page: page.id,
      count: rulesNotModelled.length
    })),
  errorStates: exportedPages
    .filter(({ errorStates }) => errorStates.length > 0)
    .map(({ page, errorStates }) => ({
      page: page.id,
      count: errorStates.length,
      withPicture: errorStates.filter(({ picture }) => picture).length
    }))
})

/**
 * Works out the snapshot of a set at a commit, as the journey `journey`, and
 * writes nothing. The capture is keyed by the set, so journeys of one set share
 * it.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.prototypeDir
 * @param {object} args.set - The set's registry entry
 * @param {string} args.journey - The journey id the files and record are for
 * @param {string} args.commit
 * @param {string} args.branch
 * @param {Function} args.log
 * @param {object} [args.seams] - `run`, `runFit` and `readTrace`
 * @param {() => Date} [args.now]
 * @returns {Promise<{ files: Array<[string, string | Buffer]>, record: object, summary: object }>}
 * @throws {TimError} USAGE, NOT_FOUND or PARSE
 */
export const snapshotAt = async ({
  workspaceRoot,
  prototypeDir,
  set,
  journey,
  commit,
  branch,
  log,
  seams = {},
  now = () => new Date()
}) => {
  const { run } = seams
  const capture = await captureOf({
    workspaceRoot,
    journey: set.setId,
    set,
    commit,
    log,
    seams
  })
  const captureFolder = relative(workspaceRoot, capture.captureDir)
  const traces = traceFilesOf(capture).map((file) => ({
    file,
    ...traceOf(file)
  }))
  const loadsOfEachTrace = traces.map(({ loads }) => loads)
  const { pagesFromSource, sectionPageIds, referenceData } =
    await withScratchCheckout(
      { repoDir: set.repoFolder, commit, journey, run },
      async (checkoutDir) => ({
        ...(await exportJourneyPagesOf({
          journey,
          set,
          commit,
          checkoutDir,
          loadsOfEachTrace,
          log
        })),
        referenceData: await readReferenceData({
          prototypeDir,
          checkoutDir,
          journey,
          set,
          commit,
          log,
          run
        })
      })
    )
  const logWithSource = logWithSourceOf({ journey, commit, log })
  const flowPages = pagesFromSource.filter(({ outsideFlow }) => !outsideFlow)
  const walkAnswers = walkAnswersFromTraces({
    journey,
    commit,
    set,
    loadsOfEachTrace,
    exportedPages: flowPages,
    log
  })
  const {
    exportedPages: pagesLaidOut,
    statusPlan,
    listBackedSampleAnswers,
    listsKeptAsSample
  } = exportedPagesLaidOutFromTraces({
    exportedPages: pagesFromSource,
    loadsOfEachTrace,
    pagePath: set.pagePath,
    pageAddresses: set.pageAddresses,
    statusInputs: statusInputsOf({
      flowPages,
      sectionPageIds,
      walkAnswers,
      loadsOfEachTrace,
      set
    }),
    lists: referenceData.lists,
    log: logWithSource
  })
  const patterns = pagePatternsOf({
    pages: pagesLaidOut.map(({ page }) => page),
    pagePath: set.pagePath,
    pageAddresses: set.pageAddresses
  })
  const traceContext = { traces, patterns, log: logWithSource }
  const pagesWithErrorStates = exportedPagesWithErrorStates({
    exportedPages: pagesLaidOut,
    ...traceContext
  })
  const exportedPages = exportedPagesWithPictures({
    exportedPages: pagesWithErrorStates,
    ...traceContext
  })
  const pageIdsRendered = pageIdsRenderedBy({
    loads: loadsOfEachTrace.flat(),
    patterns
  })
  const source = {
    frontend: set.frontend,
    cloneUrl: set.cloneUrl,
    set: set.setId,
    commit,
    branch,
    takenAt: now().toISOString()
  }
  const files = snapshotFilesOf({
    journey,
    set,
    source,
    exportedPages,
    walkAnswers,
    listBackedSampleAnswers,
    referenceFiles: referenceData.files,
    plan: statusPlan
  })
  const blobIdByPath = Object.fromEntries(
    files.map(([path, content]) => [path, blobIdOf(content)])
  )
  const record = snapshotRecordOf({
    source,
    capture: {
      commit: capture.sha,
      folder: captureFolder,
      suitePassed: capture.suite.passed,
      gaps: gapsOf(capture),
      reachedPageIds: [
        ...new Set([
          ...capture.pages.filter(({ reached }) => reached).map(({ id }) => id),
          ...pageIdsRendered
        ])
      ]
    },
    exportedPages,
    requirementsByPage: requirementsOf({
      workspaceRoot,
      specPrefix: set.specPrefix,
      pages: exportedPages.map(({ page }) => page)
    }),
    referenceData,
    blobIdByPath
  })
  const summary = summaryOf({
    journey,
    source,
    capture,
    captureFolder,
    exportedPages,
    blobIdByPath,
    referenceData,
    listsKeptAsSample,
    recordPath: recordPathOf(journey)
  })
  return { files, record, summary }
}

/**
 * Takes a snapshot of a real journey's set and writes what `snapshotAt` works
 * out: the journey's files and its record.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.journey
 * @param {string} [args.at]
 * @param {Function} [args.log]
 * @param {Function} [args.run]
 * @param {Function} [args.runFit] - The FIT-suite seam of the capture
 * @param {Function} [args.readTrace] - The trace-reading seam of the capture
 * @param {() => Date} [args.now]
 * @returns {Promise<object>}
 * @throws {TimError} USAGE, NOT_FOUND or PARSE
 */
export const takeSnapshot = async ({
  workspaceRoot,
  journey,
  at,
  log = () => {},
  run,
  runFit,
  readTrace,
  now = () => new Date()
}) => {
  const frontends = realFrontendsOf(workspaceRoot)
  refuseUnknownJourney({ frontends, workspaceRoot, journey })
  const prototypeDir = prototypeRoot(workspaceRoot)
  refuseHeldJourneyFolders({ prototypeDir, journey })
  const set = realSetOf(workspaceRoot, journey, frontends)
  refuseUnnamedSet({ set, journey, log })
  refuseMissingCaptureSettings({ journey, set })
  const { commit, branch } = await resolveCommit({
    repoDir: set.repoFolder,
    set,
    journey,
    at,
    run
  })
  log('Resolved commit', { journey, commit, branch })
  const { files, record, summary } = await snapshotAt({
    workspaceRoot,
    prototypeDir,
    set,
    journey,
    commit,
    branch,
    log,
    seams: { runFit, readTrace, run },
    now
  })
  writeSnapshotFiles(prototypeDir, files)
  writeSnapshotRecord({ prototypeDir, journey, record })
  log('Wrote journey', { journey, commit, files: files.length })
  return summary
}
