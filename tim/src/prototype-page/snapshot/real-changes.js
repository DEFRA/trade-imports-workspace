import { existsSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { TimError } from '../../errors.js'
import { run as execRun } from '../../exec/exec.js'
import { realSetOf } from '../../commands/prototype/real-frontends.js'
import { prototypeRoot } from '../prototype-root.js'
import { refuseMissingCaptureSettings } from './capture-of.js'
import {
  newPicturesOf,
  newSnapshotOf,
  oldPicturesOf,
  recordedTexts
} from './journey-sides.js'
import { realChangesReportOf } from './real-changes-report.js'
import { readSnapshotRecord } from './record.js'
import { commitsBehindOf, ensureCommitHeld, resolveCommit } from './source.js'
import { writeFiles } from './write-files.js'

const refuseUnreachableRecordedCommit =
  ({ journey, record }) =>
  (detail) =>
    new TimError(
      'NOT_FOUND',
      `Cannot work out the real changes to ${journey}: the recorded commit ${record.source.commit} of ${record.source.frontend} is not available. ${detail}`
    )

const loadRealChangesInputs = async ({
  workspaceRoot,
  prototypeDir,
  journey,
  run,
  log
}) => {
  try {
    const record = readSnapshotRecord({ prototypeDir, journey })
    const set = realSetOf(workspaceRoot, record.source.set)
    refuseMissingCaptureSettings({ journey, set })
    const { commit: tipCommit, branch } = await resolveCommit({
      repoDir: set.repoFolder,
      set,
      journey,
      run
    })
    const recordedCommit = await ensureCommitHeld({
      repoDir: set.repoFolder,
      commit: record.source.commit,
      refusal: refuseUnreachableRecordedCommit({ journey, record }),
      run
    })
    const behind = await commitsBehindOf({
      repoDir: set.repoFolder,
      recordedCommit,
      tipCommit,
      journey,
      run
    })
    return { record, set, recordedCommit, tipCommit, branch, behind }
  } catch (error) {
    log('Refused real changes', { journey, err: error })
    throw error
  }
}

const sidesOf = async ({
  workspaceRoot,
  prototypeDir,
  journey,
  record,
  set,
  tipCommit,
  branch,
  behind,
  log,
  seams,
  now
}) => {
  if (behind === 0) {
    return {
      oldRecord: record,
      baseTexts: {},
      oldPictures: {},
      newTexts: {},
      newPictures: {}
    }
  }
  const newSnapshot = await newSnapshotOf({
    workspaceRoot,
    prototypeDir,
    journey,
    oldRecord: record,
    set,
    commit: tipCommit,
    branch,
    log,
    seams,
    now
  })
  return {
    oldRecord: record,
    newRecord: newSnapshot.record,
    baseTexts: await recordedTexts({ prototypeDir, journey, record }),
    oldPictures: oldPicturesOf({ prototypeDir, journey, record }),
    newTexts: Object.fromEntries(newSnapshot.files),
    newPictures: newPicturesOf({ journey, newSnapshot })
  }
}

const replaceReport = ({ prototypeDir, journey, tipCommit, built, log }) => {
  const folder = join(prototypeDir, built.folder)
  if (existsSync(folder)) {
    log('Replaced an earlier real-changes report', { journey })
  }
  try {
    rmSync(folder, { recursive: true, force: true })
    writeFiles({ prototypeDir, writes: built.files, deletes: [] })
  } catch (error) {
    log('Real-changes report not written', {
      journey,
      tipCommit,
      err: error
    })
    throw new TimError(
      'UNKNOWN',
      `Writing the real changes to ${journey} stopped part-way: ${error.message} ${built.folder} may hold a part-written report. Nothing else was changed.`,
      error
    )
  }
}

/**
 * Works out what engineering changed in a journey's real frontend between the
 * journey's recorded commit and the tip of the set's branch, and keeps it as
 * the journey's real-changes report, replacing an earlier one. The journey, its
 * record and its files are not changed, and nothing is committed. A journey
 * that is not behind the tip takes no snapshot and gets a report with no
 * pages.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.journey - A journey with a record
 * @param {(message: string, fields: object) => void} [args.log]
 * @param {Function} [args.run]
 * @param {Function} [args.runFit] - The FIT-suite seam of the capture
 * @param {Function} [args.readTrace] - The trace-reading seam of the capture
 * @param {() => Date} [args.now]
 * @returns {Promise<{ journey: string, branch: string, recordedCommit: string, tipCommit: string, behind: number, flowChanged: boolean, unchangedPages: number, pages: Array<{ pageId: string, change: 'changed' | 'added' | 'removed', requirements: object[], items: object[], oldPicture: string | null, newPicture: string | null }>, folder: string }>}
 * @throws {TimError} NOT_FOUND when the journey has no record, the tip cannot be fetched or the recorded commit is in neither the clone nor origin; UNKNOWN when writing the report fails
 */
export const workOutRealChanges = async ({
  workspaceRoot,
  journey,
  log = () => {},
  run = execRun,
  runFit,
  readTrace,
  now = () => new Date()
}) => {
  const prototypeDir = prototypeRoot(workspaceRoot)
  const { record, set, recordedCommit, tipCommit, branch, behind } =
    await loadRealChangesInputs({
      workspaceRoot,
      prototypeDir,
      journey,
      run,
      log
    })
  const sides = await sidesOf({
    workspaceRoot,
    prototypeDir,
    journey,
    record,
    set,
    tipCommit,
    branch,
    behind,
    log,
    seams: { run, runFit, readTrace },
    now
  })
  const built = realChangesReportOf({
    journey,
    branch,
    recordedCommit,
    tipCommit,
    behind,
    workedOutAt: now(),
    ...sides
  })
  replaceReport({ prototypeDir, journey, tipCommit, built, log })
  log('Worked out real changes', {
    journey,
    recordedCommit,
    tipCommit,
    branch,
    behind,
    pages: built.report.pages.length
  })
  return { ...built.report, folder: built.folder }
}
