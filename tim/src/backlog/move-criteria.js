import { TimError } from '../errors.js'
import { indexOfRow, insertRow } from './row-order.js'
import { problemsIntroduced } from './shape.js'

const STILL_TO_BUILD = ['todo', 'blocked']
const FIELDS_A_NEW_ROW_TAKES = ['kind', 'theme', 'repos', 'sources', 'touches']

const asList = (value) =>
  value === undefined || value === null
    ? []
    : Array.isArray(value)
      ? value
      : [value]

const unique = (values) => [...new Set(values)]

const uniqueSources = (sources) => [
  ...new Map(sources.map((source) => [JSON.stringify(source), source])).values()
]

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const refuseSourceItCannotGiveFrom = (source, { unbuilt }) => {
  if (STILL_TO_BUILD.includes(source.status)) return
  if (unbuilt && source.status === 'done') return
  throw new TimError(
    'USAGE',
    unbuilt
      ? `${source.id} is ${source.status}. Only a row still to build, or a landed row, can give criteria.`
      : `${source.id} is ${source.status}. Only a row still to build can give criteria. Add --unbuilt to move criteria a landed row left unbuilt.`
  )
}

const refuseTargetItCannotGiveTo = (target, sourceId) => {
  if (target.id === sourceId) {
    throw new TimError('USAGE', `${sourceId} can't give criteria to itself.`)
  }
  if (!STILL_TO_BUILD.includes(target.status)) {
    throw new TimError(
      'USAGE',
      `${target.id} is ${target.status}. Only a row still to build can take criteria.`
    )
  }
}

const checkNumbers = (source, numbers) => {
  const count = asList(source.acceptanceCriteria).length
  const outside = numbers.filter(
    (number) => !Number.isInteger(number) || number < 1 || number > count
  )
  if (outside.length) {
    throw new TimError(
      'USAGE',
      `${source.id} has ${count} criteria, so it has no criterion ${outside.join(', ')}. Criteria count from 1.`
    )
  }
  if (unique(numbers).length === count) {
    throw new TimError(
      'USAGE',
      `${source.id} would have no criteria left. Keep at least one, or use tim backlog set to drop the row.`
    )
  }
}

const fieldsFromSource = (source) =>
  Object.fromEntries(
    FIELDS_A_NEW_ROW_TAKES.filter((field) => source[field] !== undefined).map(
      (field) => [field, source[field]]
    )
  )

const inRowFieldOrder = (row) => {
  const leadingFields = [
    'id',
    'title',
    'detail',
    'acceptanceCriteria',
    'dependsOn',
    'status'
  ].filter((field) => field in row)
  return Object.fromEntries(
    [...leadingFields, ...Object.keys(row)].map((field) => [field, row[field]])
  )
}

const newRowTaking = ({ newRow, source, moved, note }) => {
  if (!isPlainObject(newRow) || typeof newRow.id !== 'string') {
    throw new TimError(
      'USAGE',
      'The new row file must hold one JSON object with an id: the row that takes the criteria.'
    )
  }
  return inRowFieldOrder({
    ...fieldsFromSource(source),
    status: 'todo',
    ...newRow,
    acceptanceCriteria: [...asList(newRow.acceptanceCriteria), ...moved],
    dependsOn: unique([
      ...asList(newRow.dependsOn ?? source.dependsOn),
      source.id
    ]),
    notes: [...asList(newRow.notes), note]
  })
}

const targetTaking = ({ target, source, moved, note }) => ({
  ...target,
  acceptanceCriteria: [...asList(target.acceptanceCriteria), ...moved],
  repos: unique([...asList(target.repos), ...asList(source.repos)]),
  sources: uniqueSources([
    ...asList(target.sources),
    ...asList(source.sources)
  ]),
  dependsOn: unique([...asList(target.dependsOn), source.id]),
  notes: [...asList(target.notes), note]
})

const existingRowTaking = ({ rows, to, source, moved, note }) => {
  const target = rows[indexOfRow(rows, to)]
  refuseTargetItCannotGiveTo(target, source.id)
  return targetTaking({ target, source, moved, note })
}

const waitsAlsoOn = ({ row, sourceId, receiverId }) =>
  row.id !== receiverId &&
  row.status !== 'merged-into' &&
  asList(row.dependsOn).includes(sourceId) &&
  !asList(row.dependsOn).includes(receiverId)

const rowsWithReceiverPlaced = ({ rows, source, receiver, isNew }) =>
  isNew
    ? insertRow(rows, receiver, { after: source.id })
    : rows.map((row) => (row.id === receiver.id ? receiver : row))

/**
 * Move acceptance criteria, by their number counting from 1, from one row to
 * another row still to build or to a new row placed straight after it. The
 * row that takes them gains the source's repos and sources (a new row also
 * its kind, theme, code areas and dependencies, unless it gives its own) and
 * waits on the source. Both rows take the note. Every other row that waited
 * on the source waits on the row that took the criteria too.
 *
 * @param {object} args
 * @param {{increments: object[]}} args.backlog
 * @param {string} args.from - The row that gives the criteria
 * @param {string} [args.to] - An existing row that takes them
 * @param {object} [args.newRow] - A new row that takes them, used when `to` is not given
 * @param {number[]} args.criteria - The criteria to move, counting from 1
 * @param {string} args.note - Why they move, added to both rows' notes
 * @param {boolean} [args.unbuilt=false] - Let a landed (done) row give criteria its build left unbuilt
 * @param {object} args.schema - The parsed backlog.schema.json
 * @param {(workarea: string) => object|null} [args.readWorkareaBacklog]
 * @returns {{backlog: object, receiver: string, moved: string[], sourceCriteria: number, receiverCriteria: number, dependents: string[]}}
 * @throws {TimError} NOT_FOUND when a row is not in the backlog; USAGE when a row's status does not allow the move, a number is out of range, the source would keep no criteria or the new row is not an object with an id; LINT when the backlog would go out of shape
 */
export const moveCriteria = ({
  backlog,
  from,
  to,
  newRow,
  criteria,
  note,
  unbuilt = false,
  schema,
  readWorkareaBacklog
}) => {
  const rows = asList(backlog.increments)
  const source = rows[indexOfRow(rows, from)]
  refuseSourceItCannotGiveFrom(source, { unbuilt })
  checkNumbers(source, criteria)

  const numbers = new Set(criteria)
  const sourceCriteria = asList(source.acceptanceCriteria)
  const moved = sourceCriteria.filter((_, at) => numbers.has(at + 1))
  const kept = sourceCriteria.filter((_, at) => !numbers.has(at + 1))
  const isNew = to === undefined
  const receiver = isNew
    ? newRowTaking({ newRow, source, moved, note })
    : existingRowTaking({ rows, to, source, moved, note })

  const dependents = rows
    .filter((row) =>
      waitsAlsoOn({ row, sourceId: from, receiverId: receiver.id })
    )
    .map((row) => row.id)
  const sourceAfter = {
    ...source,
    acceptanceCriteria: kept,
    notes: [...asList(source.notes), note]
  }
  const rowAfterMove = (row) => {
    if (row.id === from) return sourceAfter
    if (!dependents.includes(row.id)) return row
    return { ...row, dependsOn: [...asList(row.dependsOn), receiver.id] }
  }
  const withDependents = rows.map(rowAfterMove)
  const moveResult = {
    ...backlog,
    increments: rowsWithReceiverPlaced({
      rows: withDependents,
      source,
      receiver,
      isNew
    })
  }
  const introduced = problemsIntroduced({
    before: backlog,
    after: moveResult,
    schema,
    readWorkareaBacklog
  })
  if (introduced.length) {
    throw new TimError(
      'LINT',
      `Moving criteria from ${from} to ${receiver.id} would put the backlog out of shape:\n${introduced.join('\n')}`
    )
  }
  return {
    backlog: moveResult,
    receiver: receiver.id,
    moved,
    sourceCriteria: kept.length,
    receiverCriteria: receiver.acceptanceCriteria.length,
    dependents
  }
}
