import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { TimError } from '../../errors.js'
import { prototypeRoot } from '../../commands/prototype/design-prototype.js'
import {
  realFrontendsOf,
  realSetIdsOf,
  realSetOf
} from '../../commands/prototype/real-frontends.js'
import { exportPage } from '../export/index.js'
import { requirementsOf } from '../requirements.js'
import { flowPagesOf } from './flow-pages.js'
import { snapshotFilesOf, writeSnapshotFiles } from './journey-files.js'
import { isModuleNotFound } from './module-not-found.js'
import {
  recordPathOf,
  snapshotRecordOf,
  writeSnapshotRecord
} from './record.js'
import { resolveCommit, withScratchCheckout } from './source.js'

const ISO_DATE_LENGTH = 10

const refuseUnknownJourney = ({ frontends, workspaceRoot, journey }) => {
  const known = realSetIdsOf(workspaceRoot, frontends)
  if (!known.includes(journey)) {
    throw new TimError(
      'USAGE',
      `${journey} is not a real journey the design prototype can take a snapshot of. Use one of: ${known.join(', ')}.`
    )
  }
}

const refuseExistingJourney = ({ prototypeDir, journey }) => {
  const held = [`content/${journey}`, `snapshots/${journey}`].filter((path) =>
    existsSync(join(prototypeDir, path))
  )
  if (held.length > 0) {
    throw new TimError(
      'USAGE',
      `The design prototype already holds ${journey}: ${held.join(' and ')} exists. Nothing was written.`
    )
  }
}

const unreadablePageRefusalOf = ({ journey, commit, pageId, error }) => {
  const cannotRead = `Can't take ${journey} at ${commit}: page ${pageId} cannot be read`
  const reason = isModuleNotFound(error)
    ? ' without installing the frontend.'
    : '.'
  return new TimError('USAGE', `${cannotRead}${reason} ${error.message}`, error)
}

const exportOrRefuse = async ({ journey, realPage, commit, log }) => {
  try {
    return await exportPage({ journey, realPage })
  } catch (error) {
    log('Could not read page', {
      journey,
      commit,
      page: realPage.page.id,
      err: error
    })
    if (error instanceof TimError) throw error
    throw unreadablePageRefusalOf({
      journey,
      commit,
      pageId: realPage.page.id,
      error
    })
  }
}

const exportPagesOf = async ({ journey, set, commit, checkoutDir, log }) => {
  const pages = await flowPagesOf({
    checkoutDir,
    flow: set.flow,
    log: (message, details) => log(message, { journey, commit, ...details })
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
  return exportedPages
}

const summaryOf = ({
  journey,
  source,
  exportedPages,
  blobIdByPath,
  recordPath
}) => ({
  journey,
  frontend: source.frontend,
  set: source.set,
  commit: source.commit,
  branch: source.branch,
  pages: exportedPages.map(({ page, kind }) => ({ id: page.id, kind })),
  files: [...Object.keys(blobIdByPath), recordPath],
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
    }))
})

/**
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.journey
 * @param {string} [args.at]
 * @param {Function} [args.log]
 * @param {Function} [args.run]
 * @param {() => Date} [args.now]
 * @returns {Promise<object>}
 * @throws {TimError} USAGE or NOT_FOUND
 */
export const takeSnapshot = async ({
  workspaceRoot,
  journey,
  at,
  log = () => {},
  run,
  now = () => new Date()
}) => {
  const frontends = realFrontendsOf(workspaceRoot)
  refuseUnknownJourney({ frontends, workspaceRoot, journey })
  const prototypeDir = prototypeRoot(workspaceRoot)
  refuseExistingJourney({ prototypeDir, journey })
  const set = realSetOf(workspaceRoot, journey, frontends)
  const { commit, branch } = await resolveCommit({
    repoDir: set.repoFolder,
    set,
    journey,
    at,
    run
  })
  log('Resolved commit', { journey, commit, branch })
  const exportedPages = await withScratchCheckout(
    { repoDir: set.repoFolder, commit, journey, run },
    (checkoutDir) => exportPagesOf({ journey, set, commit, checkoutDir, log })
  )
  const source = {
    frontend: set.frontend,
    cloneUrl: set.cloneUrl,
    set: set.setId,
    commit,
    branch,
    takenOn: now().toISOString().slice(0, ISO_DATE_LENGTH)
  }
  const writtenFiles = snapshotFilesOf({
    journey,
    set,
    source,
    exportedPages
  })
  const blobIdByPath = writeSnapshotFiles(prototypeDir, writtenFiles)
  writeSnapshotRecord({
    prototypeDir,
    journey,
    record: snapshotRecordOf({
      source,
      exportedPages,
      requirementsByPage: requirementsOf({
        workspaceRoot,
        specPrefix: set.specPrefix,
        pages: exportedPages.map(({ page }) => page)
      }),
      blobIdByPath
    })
  })
  log('Wrote journey', {
    journey,
    commit,
    files: Object.keys(blobIdByPath).length
  })
  return summaryOf({
    journey,
    source,
    exportedPages,
    blobIdByPath,
    recordPath: recordPathOf(journey)
  })
}
