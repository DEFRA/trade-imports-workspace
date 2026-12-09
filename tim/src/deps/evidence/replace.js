import { TimError } from '../../errors.js'

/**
 * Where the row for one changelog item sits in a list of evidence rows.
 *
 * @param {object[]} rows
 * @param {object} args
 * @param {string} args.item - Matched exactly
 * @param {string|null} [args.pattern] - When given, the row must have this pattern too
 * @returns {number} -1 when no row matches
 */
export const evidenceRowIndexOf = (rows, { item, pattern }) =>
  rows.findIndex(
    (row) =>
      row.item === item &&
      (pattern === undefined || (row.pattern ?? null) === (pattern ?? null))
  )

/**
 * Where the row a `--replace` names sits.
 *
 * @param {object[]} rows
 * @param {string} item
 * @param {string} where - Names the rows in the error, such as `govuk-frontend 6.6.0 in trade-imports-animals-frontend`
 * @returns {number}
 * @throws {TimError} NOT_FOUND when no row covers the item
 */
export const replacedRowIndexOf = (rows, item, where) => {
  const index = evidenceRowIndexOf(rows, { item })
  if (index === -1) {
    throw new TimError(
      'NOT_FOUND',
      `Can't find an evidence row for "${item}" in ${where}. Give the item exactly as its row has it, or leave out --replace to add a row.`
    )
  }
  return index
}

/**
 * The hits counted before the change on the row being replaced, kept when
 * the new row has the same pattern, since counting now would count after
 * the change.
 *
 * @param {object|null} replaced
 * @param {string|undefined} pattern
 * @returns {number|undefined}
 */
export const hitsBeforeKeptFrom = (replaced, pattern) =>
  replaced && pattern && replaced.pattern === pattern
    ? replaced.hitsBefore
    : undefined

/**
 * The rows with `row` added at the end, or put in place of the row at
 * `replacedIndex`.
 *
 * @param {object[]} rows
 * @param {object} row
 * @param {number|null} replacedIndex - null or -1 adds the row
 * @returns {object[]}
 */
export const rowsWithEvidenceRow = (rows, row, replacedIndex) =>
  replacedIndex === null || replacedIndex === -1
    ? [...rows, row]
    : rows.with(replacedIndex, row)
