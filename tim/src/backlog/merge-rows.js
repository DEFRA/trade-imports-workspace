import { TimError } from '../errors.js'
import { checkBacklog } from './shape.js'

const MERGEABLE_STATUSES = ['todo', 'blocked']
const FIELDS_THAT_MUST_AGREE = ['status', 'theme', 'gatePhases', 'awaitCi']

const asList = (value) =>
  value === undefined || value === null
    ? []
    : Array.isArray(value)
      ? value
      : [value]

const uniqueBy = (values, keyOf) => [
  ...new Map(values.map((value) => [keyOf(value), value])).values()
]
const unique = (values) => [...new Set(values)]
const sameJson = (left, right) =>
  JSON.stringify(left ?? null) === JSON.stringify(right ?? null)

const findRow = (rows, id) => {
  const row = rows.find((candidate) => candidate.id === id)
  if (!row) throw new TimError('NOT_FOUND', `Can't find ${id} in the backlog.`)
  return row
}

const refuseRowsItCannotMerge = ({ host, absorbed }) => {
  const members = [host, ...absorbed]
  const unbuilt = members.filter(
    (row) => !MERGEABLE_STATUSES.includes(row.status)
  )
  if (unbuilt.length) {
    throw new TimError(
      'USAGE',
      `Only rows still to build can merge. ${unbuilt.map((row) => `${row.id} is ${row.status}`).join(', ')}.`
    )
  }
  const disagreeing = FIELDS_THAT_MUST_AGREE.filter((field) =>
    absorbed.some((row) => !sameJson(row[field], host[field]))
  )
  if (disagreeing.length) {
    throw new TimError(
      'USAGE',
      `The rows must have the same ${disagreeing.join(', ')} to merge. Set them alike with tim backlog set first.`
    )
  }
}

const sourceKeyOf = (source) => JSON.stringify(source)
const externalKeyOf = (entry) => `${entry?.workarea}#${entry?.id}`

const mergedHostOf = ({ host, absorbed, title, note }) => {
  const members = [host, ...absorbed]
  const memberIds = new Set(members.map((row) => row.id))
  const across = (field) => members.flatMap((row) => asList(row[field]))
  const gates = members.map((row) => row.gate).filter(Boolean)
  const merge = Object.assign({}, ...members.map((row) => row.merge ?? {}))
  return {
    ...host,
    title,
    detail: members.map((row) => row.detail).join('\n\n'),
    acceptanceCriteria: unique(across('acceptanceCriteria')),
    repos: unique(across('repos')),
    dependsOn: unique(across('dependsOn')).filter((id) => !memberIds.has(id)),
    externalDependsOn: uniqueBy(across('externalDependsOn'), externalKeyOf),
    requirements: unique(across('requirements')),
    sources: uniqueBy(across('sources'), sourceKeyOf),
    touches: unique(across('touches')),
    openQuestions: unique(across('openQuestions')),
    gate: gates.length ? gates.join(' ') : null,
    ...(Object.keys(merge).length ? { merge } : {}),
    notes: [
      ...asList(host.notes),
      note,
      ...absorbed.map(
        (row) =>
          `From ${row.id}, before it merged: ${asList(row.notes).join(' ')}`
      )
    ]
  }
}

const absorbedRowOf = (row, hostId) => ({
  ...row,
  status: 'merged-into',
  notes: [...asList(row.notes), `Merged into ${hostId}.`]
})

const keysOf = (row) =>
  row.externalDependsOn === undefined ? [] : asList(row.externalDependsOn)

const repointedDependsOn = (row, absorbedTo) =>
  unique(asList(row.dependsOn).map((id) => absorbedTo.get(id) ?? id)).filter(
    (id) => id !== row.id
  )

const rowAfterMerge = ({ row, hostId, absorbedTo, mergedHost }) => {
  if (row.id === hostId) return mergedHost
  if (absorbedTo.has(row.id)) return absorbedRowOf(row, hostId)
  if (row.status === 'merged-into') return row
  return { ...row, dependsOn: repointedDependsOn(row, absorbedTo) }
}

const repointedRowsOf = ({ rows, absorbedTo, hostId }) =>
  rows
    .filter((row) => row.id !== hostId && !absorbedTo.has(row.id))
    .filter((row) => row.status !== 'merged-into')
    .flatMap((row) =>
      asList(row.dependsOn)
        .filter((id) => absorbedTo.has(id))
        .map((id) => ({ id: row.id, from: id, to: absorbedTo.get(id) }))
    )

const problemsIntroduced = ({ before, after, schema, readWorkareaBacklog }) => {
  const problemsOf = (candidate) =>
    checkBacklog(candidate, schema, { readWorkareaBacklog }).problems
  const existing = new Set(problemsOf(before))
  return problemsOf(after).filter((problem) => !existing.has(problem))
}

/**
 * Combine rows still to build into one host row. The host keeps its id and
 * takes the given title. Its detail joins every row's detail, and every
 * criterion, repo, dependency, requirement, source, code area, open question,
 * gate, merge ref and note of the rows it absorbs is carried onto it. Each
 * absorbed row keeps its id with status `merged-into` and a note naming the
 * host. Every other row that waited on an absorbed row waits on the host.
 * Refused when the merged backlog would gain a problem `checkBacklog` finds.
 *
 * @param {object} args
 * @param {{increments: object[]}} args.backlog
 * @param {string} args.host - The row that takes the others' work
 * @param {string[]} args.absorb - The rows it takes, each todo or blocked
 * @param {string} args.title - The host's new title
 * @param {string} args.note - Why the rows merge, added to the host's notes
 * @param {object} args.schema - The parsed backlog.schema.json
 * @param {(workarea: string) => object|null} [args.readWorkareaBacklog]
 * @returns {{backlog: object, criteria: number, repointed: {id: string, from: string, to: string}[]}}
 * @throws {TimError} NOT_FOUND when a row is not in the backlog; USAGE when the host is among the absorbed, a row is not todo or blocked, or the rows' status, theme, gate phases or CI wait differ; LINT when the merge would put the backlog out of shape
 */
export const mergeRows = ({
  backlog,
  host: hostId,
  absorb,
  title,
  note,
  schema,
  readWorkareaBacklog
}) => {
  if (absorb.includes(hostId)) {
    throw new TimError('USAGE', `${hostId} can't absorb itself.`)
  }
  const rows = asList(backlog.increments)
  const host = findRow(rows, hostId)
  const absorbed = unique(absorb).map((id) => findRow(rows, id))
  refuseRowsItCannotMerge({ host, absorbed })

  const absorbedTo = new Map(absorbed.map((row) => [row.id, hostId]))
  const mergedHost = mergedHostOf({ host, absorbed, title, note })
  const merged = {
    ...backlog,
    increments: rows.map((row) =>
      rowAfterMerge({ row, hostId, absorbedTo, mergedHost })
    )
  }
  const introduced = problemsIntroduced({
    before: backlog,
    after: merged,
    schema,
    readWorkareaBacklog
  })
  if (introduced.length) {
    throw new TimError(
      'LINT',
      `Merging into ${hostId} would put the backlog out of shape:\n${introduced.join('\n')}`
    )
  }
  return {
    backlog: merged,
    criteria: mergedHost.acceptanceCriteria.length,
    repointed: repointedRowsOf({ rows, absorbedTo, hostId })
  }
}

/**
 * Another backlog of the programme with every `externalDependsOn` entry that
 * names an absorbed row of `workarea` pointed at its host instead.
 *
 * @param {object} args
 * @param {string} args.otherWorkarea - The other backlog's workarea
 * @param {object} args.otherBacklog
 * @param {string} args.workarea - The workarea the rows merged in
 * @param {Map<string, string>} args.absorbedTo - Each absorbed row's host
 * @returns {{workarea: string, backlog: object, repointed: {id: string, from: string, to: string}[]}[]} One entry when anything changed, none otherwise
 */
export const repointExternalWaits = ({
  otherWorkarea,
  otherBacklog,
  workarea,
  absorbedTo
}) => {
  const isStale = (entry) =>
    entry?.workarea === workarea && absorbedTo.has(entry.id)
  const rows = asList(otherBacklog.increments)
  const repointed = rows.flatMap((row) =>
    keysOf(row)
      .filter(isStale)
      .map((entry) => ({
        id: row.id,
        from: entry.id,
        to: absorbedTo.get(entry.id)
      }))
  )
  if (!repointed.length) return []
  const repointEntry = (entry) =>
    isStale(entry) ? { ...entry, id: absorbedTo.get(entry.id) } : entry
  const repointRow = (row) =>
    row.externalDependsOn === undefined
      ? row
      : {
          ...row,
          externalDependsOn: uniqueBy(
            keysOf(row).map(repointEntry),
            externalKeyOf
          )
        }
  return [
    {
      workarea: otherWorkarea,
      backlog: { ...otherBacklog, increments: rows.map(repointRow) },
      repointed
    }
  ]
}
