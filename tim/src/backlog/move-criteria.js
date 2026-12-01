import { TimError } from '../errors.js'
import { checkBacklog } from './shape.js'
import { UNBUILT_STATUSES } from './themes.js'

const asList = (value) =>
  value === undefined || value === null
    ? []
    : Array.isArray(value)
      ? value
      : [value]

const findRow = (rows, id) => {
  const row = rows.find((candidate) => candidate.id === id)
  if (!row) throw new TimError('NOT_FOUND', `Can't find ${id} in the backlog.`)
  return row
}

const refuseRowNotToBuild = (row) => {
  if (!UNBUILT_STATUSES.has(row.status)) {
    throw new TimError(
      'USAGE',
      `${row.id} is ${row.status}. Criteria move only between rows still to build.`
    )
  }
}

const refusePositionsOutside = (row, positions) => {
  const count = asList(row.acceptanceCriteria).length
  const outside = positions.filter((position) => position > count)
  if (outside.length) {
    throw new TimError(
      'USAGE',
      `${row.id} has ${count} criteria, so it has no criterion ${outside.join(', ')}.`
    )
  }
}

const problemsIntroduced = ({ before, after, schema, readWorkareaBacklog }) => {
  const problemsOf = (candidate) =>
    checkBacklog(candidate, schema, { readWorkareaBacklog }).problems
  const existing = new Set(problemsOf(before))
  return problemsOf(after).filter((problem) => !existing.has(problem))
}

/**
 * Move criteria, by their number in the source row, to the end of another
 * row's criteria. Both rows must be still to build, and the source must keep
 * at least one criterion. The note is added to both rows' notes.
 *
 * @param {object} args
 * @param {{increments: object[]}} args.backlog
 * @param {string} args.from - The row the criteria leave
 * @param {string} args.to - The row that takes them
 * @param {number[]} args.positions - Criterion numbers in the source row, counting from 1
 * @param {string} args.note - Why they move
 * @param {object} args.schema - The parsed backlog.schema.json
 * @param {(workarea: string) => object|null} [args.readWorkareaBacklog]
 * @returns {{backlog: object, moved: string[], fromCriteria: number, toCriteria: number}}
 * @throws {TimError} NOT_FOUND when a row is not in the backlog; USAGE when a row is not still to build, both are the same row, a number names no criterion, or the source would have none left; LINT when the backlog would go out of shape
 */
export const moveCriteria = ({
  backlog,
  from,
  to,
  positions,
  note,
  schema,
  readWorkareaBacklog
}) => {
  if (from === to) {
    throw new TimError('USAGE', 'Give two different rows.')
  }
  const rows = asList(backlog.increments)
  const source = findRow(rows, from)
  const target = findRow(rows, to)
  refuseRowNotToBuild(source)
  refuseRowNotToBuild(target)
  refusePositionsOutside(source, positions)

  const chosen = new Set(positions.map((position) => position - 1))
  const criteria = asList(source.acceptanceCriteria)
  const moved = criteria.filter((_, at) => chosen.has(at))
  const kept = criteria.filter((_, at) => !chosen.has(at))
  if (!kept.length) {
    throw new TimError(
      'USAGE',
      `${from} would have no criteria left. Drop it, or merge it into ${to}, instead.`
    )
  }
  const sourceAfter = {
    ...source,
    acceptanceCriteria: kept,
    notes: [...asList(source.notes), note]
  }
  const targetAfter = {
    ...target,
    acceptanceCriteria: [...asList(target.acceptanceCriteria), ...moved],
    notes: [...asList(target.notes), note]
  }
  const after = {
    ...backlog,
    increments: rows.map((candidate) =>
      candidate.id === from
        ? sourceAfter
        : candidate.id === to
          ? targetAfter
          : candidate
    )
  }
  const introduced = problemsIntroduced({
    before: backlog,
    after,
    schema,
    readWorkareaBacklog
  })
  if (introduced.length) {
    throw new TimError(
      'LINT',
      `Moving those criteria from ${from} to ${to} would put the backlog out of shape:\n${introduced.join('\n')}`
    )
  }
  return {
    backlog: after,
    moved,
    fromCriteria: kept.length,
    toCriteria: targetAfter.acceptanceCriteria.length
  }
}
