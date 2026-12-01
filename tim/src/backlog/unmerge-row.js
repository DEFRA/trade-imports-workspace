import { TimError } from '../errors.js'
import { checkBacklog } from './shape.js'

const HOST_STATUSES = ['todo', 'blocked']
const MERGED_INTO_NOTE = /^Merged into (\S+)\.$/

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

const hostIdOf = (row) => {
  const hostId = asList(row.notes)
    .map((note) => note.match(MERGED_INTO_NOTE)?.[1])
    .findLast(Boolean)
  if (row.status !== 'merged-into' || !hostId) {
    throw new TimError(
      'USAGE',
      `${row.id} is ${row.status}, not merged into another row, so there is nothing to take back.`
    )
  }
  return hostId
}

const refuseHostItCannotGiveBack = (host) => {
  if (!HOST_STATUSES.includes(host.status)) {
    throw new TimError(
      'USAGE',
      `${host.id} is ${host.status}. Only a host still to build can give a row back.`
    )
  }
}

const detailWithout = (hostDetail, rowDetail) => {
  const paragraphs = String(hostDetail ?? '').split('\n\n')
  const rowParagraph = paragraphs.findLastIndex(
    (paragraph, at) => at > 0 && paragraph === rowDetail
  )
  return rowParagraph === -1
    ? hostDetail
    : paragraphs.filter((_, at) => at !== rowParagraph).join('\n\n')
}

const hostAfterGivingBack = ({ host, row, title, note }) => {
  const rowCriteria = new Set(asList(row.acceptanceCriteria))
  const rowRequirements = new Set(asList(row.requirements))
  const carriedNote = `From ${row.id}, before it merged:`
  const acceptanceCriteria = asList(host.acceptanceCriteria).filter(
    (criterion) => !rowCriteria.has(criterion)
  )
  if (!acceptanceCriteria.length) {
    throw new TimError(
      'USAGE',
      `Every criterion of ${host.id} came from ${row.id}, so it would have none left. Drop ${host.id} instead.`
    )
  }
  return {
    ...host,
    title,
    detail: detailWithout(host.detail, row.detail),
    acceptanceCriteria,
    requirements: asList(host.requirements).filter(
      (id) => !rowRequirements.has(id)
    ),
    notes: [
      ...asList(host.notes).filter((entry) => !entry.startsWith(carriedNote)),
      note
    ]
  }
}

const rowAfterTakingBack = ({ row, hostId, note }) => ({
  ...row,
  status: 'todo',
  notes: [
    ...asList(row.notes).filter((entry) => entry !== `Merged into ${hostId}.`),
    note
  ]
})

const problemsIntroduced = ({ before, after, schema, readWorkareaBacklog }) => {
  const problemsOf = (candidate) =>
    checkBacklog(candidate, schema, { readWorkareaBacklog }).problems
  const existing = new Set(problemsOf(before))
  return problemsOf(after).filter((problem) => !existing.has(problem))
}

/**
 * Take one merged-into row back out of the host that absorbed it. The row
 * turns todo again with its own criteria, requirements and notes, which it
 * kept while merged. The host loses those criteria and requirements, the
 * row's paragraph of its detail and the note that carried the row's notes,
 * and takes the given title. The host keeps the repos, dependencies, sources
 * and code areas it took: a wider row only waits longer. Rows that were
 * pointed at the host when the row merged still wait on the host.
 *
 * @param {object} args
 * @param {{increments: object[]}} args.backlog
 * @param {string} args.id - The merged-into row to take back
 * @param {string} args.title - The host's new title
 * @param {string} args.note - Why the row comes back, added to both rows' notes
 * @param {object} args.schema - The parsed backlog.schema.json
 * @param {(workarea: string) => object|null} [args.readWorkareaBacklog]
 * @returns {{backlog: object, host: string, hostCriteria: number, rowCriteria: number}}
 * @throws {TimError} NOT_FOUND when the row or its host is not in the backlog; USAGE when the row is not merged into another, the host is not todo or blocked, or the host would have no criteria left; LINT when the backlog would go out of shape
 */
export const unmergeRow = ({
  backlog,
  id,
  title,
  note,
  schema,
  readWorkareaBacklog
}) => {
  const rows = asList(backlog.increments)
  const row = findRow(rows, id)
  const hostId = hostIdOf(row)
  const host = findRow(rows, hostId)
  refuseHostItCannotGiveBack(host)

  const hostAfter = hostAfterGivingBack({ host, row, title, note })
  const rowAfter = rowAfterTakingBack({ row, hostId, note })
  const unmerged = {
    ...backlog,
    increments: rows.map((candidate) =>
      candidate.id === hostId
        ? hostAfter
        : candidate.id === id
          ? rowAfter
          : candidate
    )
  }
  const introduced = problemsIntroduced({
    before: backlog,
    after: unmerged,
    schema,
    readWorkareaBacklog
  })
  if (introduced.length) {
    throw new TimError(
      'LINT',
      `Taking ${id} back out of ${hostId} would put the backlog out of shape:\n${introduced.join('\n')}`
    )
  }
  return {
    backlog: unmerged,
    host: hostId,
    hostCriteria: hostAfter.acceptanceCriteria.length,
    rowCriteria: asList(rowAfter.acceptanceCriteria).length
  }
}
