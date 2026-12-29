import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { writeJsonAtomic } from '../../review/store.js'
import { evidenceRepoPath } from './count.js'
import { recordEvidenceRow, recountEvidenceRows } from './record.js'
import {
  evidenceRowIndexOf,
  hitsBeforeKeptFrom,
  rowsWithEvidenceRow
} from './replace.js'
import { evidenceRowsVerdict, loadEvidenceRows } from './row.js'

const rowsIn = (path) => (existsSync(path) ? loadEvidenceRows(path) : [])

/**
 * Records one changelog item's evidence row in a JSON file of rows, with
 * the pattern's hits in the repo now as `hitsBefore`. A missing file, and
 * its folder, are created. A row with the same item and pattern is
 * replaced, keeping its `hitsBefore` when it has a pattern, since counting
 * now would count after the change; any other row is added at the end.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.file - The rows file, relative to the current folder or absolute
 * @param {string} args.repo - A clone under `repos/`, or `tim`
 * @param {string} args.item
 * @param {'applied'|'not-applicable'|'needs-a-person'} args.outcome
 * @param {string} [args.pattern]
 * @param {string} [args.reason]
 * @param {string} [args.acceptedBy]
 * @param {string} [args.acceptedOn] - YYYY-MM-DD; required with `acceptedBy`
 * @param {string} [args.within] - A file or folder in the repo; only lines under it count, now and on every recount
 * @returns {Promise<{file: string, row: object, replaced: object|null, rowCount: number}>}
 * @throws {TimError} NOT_FOUND when the repo has no checkout; USAGE when the file holds rows that are not valid, or the outcome does not fit the pattern's hits, the acceptance or the reason
 */
export const addEvidenceRowToFile = async ({
  workspaceRoot,
  file,
  repo,
  item,
  outcome,
  pattern,
  reason = '',
  acceptedBy,
  acceptedOn,
  within
}) => {
  const path = resolve(file)
  const repoPath = evidenceRepoPath(workspaceRoot, repo)
  const rows = rowsIn(path)
  const replacedIndex = evidenceRowIndexOf(rows, {
    item,
    pattern: pattern ?? null
  })
  const replaced = replacedIndex === -1 ? null : rows[replacedIndex]
  const row = await recordEvidenceRow({
    repoPath,
    item,
    outcome,
    pattern,
    reason,
    acceptedBy,
    acceptedOn,
    within,
    countedBefore: hitsBeforeKeptFrom(replaced, pattern)
  })
  const updated = rowsWithEvidenceRow(rows, row, replacedIndex)
  writeJsonAtomic(path, updated)
  return { file: path, row, replaced, rowCount: updated.length }
}

/**
 * Counts every row's pattern in the repo again as `hitsAfter`, writes the
 * rows back and gives the verdict on them.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.file - The rows file, relative to the current folder or absolute
 * @param {string} args.repo - A clone under `repos/`, or `tim`
 * @returns {Promise<{file: string, allClean: boolean, rowCount: number, notCleanCount: number, rows: object[]}>}
 * @throws {TimError} NOT_FOUND when the file or the checkout is missing; USAGE when the file holds rows that are not valid
 */
export const recountEvidenceFile = async ({ workspaceRoot, file, repo }) => {
  const path = resolve(file)
  const rows = loadEvidenceRows(path)
  const recounted = await recountEvidenceRows(
    evidenceRepoPath(workspaceRoot, repo),
    rows
  )
  writeJsonAtomic(path, recounted)
  return { file: path, ...evidenceRowsVerdict(recounted) }
}
