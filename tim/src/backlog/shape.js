import { TimError } from '../errors.js'
import { recipeFieldsOf, rowSchemaOf } from './backlog-schema.js'
import { findCycle } from './graph.js'
import { editNotes } from './row-notes.js'
import { followRef } from './schema-ref.js'
import { pickUpAwaiting, splitOffOf } from './split-off.js'
import {
  BUILT_STATUSES,
  externalDependenciesDone,
  externalDependencyProblems,
  themeProblems
} from './themes.js'
import { checkTicketBacklog } from './ticket-backlog.js'
import { validateJson } from './validate-json.js'

/** The statuses the build never picks up. */
export const WITHHELD_STATUSES = new Set([
  'done',
  'deferred',
  'dropped',
  'blocked',
  'rejected',
  'merged-into'
])

const NO_INCREMENTS = 'The backlog needs an "increments" list.'

const MISSING_FIELD_MESSAGES = {
  detail: 'has no "detail" saying what and why.',
  acceptanceCriteria:
    'needs "acceptanceCriteria": a list of at least one observable outcome.',
  dependsOn: 'has no "dependsOn". Give [] when it waits for nothing.'
}

const EMPTY_KEYWORDS = new Set(['pattern', 'minLength', 'minItems'])

const isText = (value) => typeof value === 'string' && value.trim() !== ''

const isTextList = (value) => Array.isArray(value) && value.every(isText)

const nameOf = (row, index) =>
  row && isText(row.id) ? row.id : `increments[${index}]`

const quoted = (names) => names.map((name) => `"${name}"`).join(', ')

const listItemPhrase = (root, items) => {
  const resolved = followRef(root, items)
  if (resolved?.enum) return `items from ${resolved.enum.join(', ')}, each once`
  if (resolved?.type === 'string') return 'text'
  if (resolved?.type === 'object' && resolved.required?.length) {
    return `objects with ${quoted(resolved.required)}`
  }
  return 'items'
}

const expectationOf = (root, fieldSchema) => {
  const resolved = followRef(root, fieldSchema) ?? {}
  if (resolved.enum) return `one of: ${resolved.enum.join(', ')}`
  if (resolved.anyOf) {
    return resolved.anyOf
      .map((branch) => expectationOf(root, branch))
      .join(' or ')
  }
  if (resolved.type === 'array') {
    return resolved.items
      ? `a list of ${listItemPhrase(root, resolved.items)}`
      : 'a list'
  }
  if (resolved.type === 'object' && resolved.additionalProperties) {
    return `an object whose values are ${listItemPhrase(root, resolved.additionalProperties)}`
  }
  if (resolved.type === 'object') return 'an object'
  if (resolved.type === 'string') return 'text'
  if (resolved.type === 'boolean') return 'true or false'
  if (resolved.type === 'null') return 'null'
  return 'what backlog.schema.json says'
}

const fieldOf = (error, depth) =>
  error.keyword === 'required' && error.path.length === depth
    ? error.params.missingProperty
    : error.path[depth]

const groupByField = (errors, depth) => {
  const groups = new Map()
  for (const error of errors) {
    const field = fieldOf(error, depth)
    if (field === undefined) continue
    groups.set(field, [...(groups.get(field) ?? []), error])
  }
  return groups
}

const isAbsentOrEmpty = (errors, depth) =>
  errors.some(
    (error) =>
      (error.path.length === depth && error.keyword === 'required') ||
      (error.path.length === depth + 1 && EMPTY_KEYWORDS.has(error.keyword))
  )

const fieldProblem = ({ root, owner, where, value, field, errors, depth }) => {
  const enumError = errors.find(
    (error) => error.keyword === 'enum' && error.path.length === depth + 1
  )
  if (enumError) {
    return `${where} has ${field} ${JSON.stringify(value[field])}. Use one of: ${enumError.params.allowedValues.join(', ')}.`
  }
  if (isAbsentOrEmpty(errors, depth)) {
    return `${where} ${MISSING_FIELD_MESSAGES[field] ?? `has no "${field}".`}`
  }
  return `${where} "${field}" must be ${expectationOf(root, owner.properties?.[field])}.`
}

const conditionProblem = (rowSchema, where) => {
  const status = rowSchema.if?.properties?.status?.const
  const [field] = rowSchema.then?.required ?? []
  return `${where} is ${status} but has no "${field}" saying what it waits for.`
}

const recipeProblems = (root, row, where) =>
  recipeFieldsOf(root)
    .filter((field) => Object.hasOwn(row, field))
    .map(
      (field) =>
        `${where} carries "${field}". A row says what, why and acceptance; the build plans the how.`
    )

const ROW_DEPTH = 2

const rowSchemaProblems = ({ root, row, where, errors }) => {
  const rowSchema = rowSchemaOf(root)
  const own = errors.filter((error) => error.path.length === ROW_DEPTH)
  if (own.some((error) => error.keyword === 'type')) {
    return [`${where} is not an object.`]
  }
  const fieldProblems = [...groupByField(errors, ROW_DEPTH)].map(
    ([field, fieldErrors]) =>
      fieldProblem({
        root,
        owner: rowSchema,
        where,
        value: row,
        field,
        errors: fieldErrors,
        depth: ROW_DEPTH
      })
  )
  return [
    ...fieldProblems,
    ...(own.some((error) => error.keyword === 'not')
      ? recipeProblems(root, row, where)
      : []),
    ...(own.some((error) => error.keyword === 'if')
      ? [conditionProblem(rowSchema, where)]
      : [])
  ]
}

const dependencyProblem = (row, where, ids, target) => {
  if (target === row.id) return [`${where} depends on itself.`]
  if (ids.has(target)) return []
  return [`${where} depends on "${target}", which is not in the backlog.`]
}

const dependencyProblems = (row, where, ids) =>
  isTextList(row?.dependsOn)
    ? row.dependsOn.flatMap((target) =>
        dependencyProblem(row, where, ids, target)
      )
    : []

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const mergeKeyProblem = (row, where, repoKeys, key) => {
  if (isTextList(row.repos) && !row.repos.includes(key)) {
    return [`${where} merges into "${key}", which is not in its "repos".`]
  }
  if (repoKeys && !repoKeys.includes(key)) {
    return [
      `${where} merges into "${key}", which the backlog's "repos" does not name.`
    ]
  }
  return []
}

const mergeProblems = (row, where, repoKeys) =>
  isPlainObject(row?.merge)
    ? Object.keys(row.merge).flatMap((key) =>
        mergeKeyProblem(row, where, repoKeys, key)
      )
    : []

const duplicateIds = (rows) => {
  const seen = new Set()
  const duplicates = new Set()
  for (const row of rows) {
    if (!isText(row?.id)) continue
    if (seen.has(row.id)) duplicates.add(row.id)
    seen.add(row.id)
  }
  return [...duplicates]
}

const dependenciesOf = (row) =>
  isTextList(row.dependsOn)
    ? row.dependsOn.filter((target) => target !== row.id)
    : []

const dependencyEdges = (rows) =>
  new Map(
    rows
      .filter((row) => isText(row?.id))
      .map((row) => [row.id, dependenciesOf(row)])
  )

const countByStatus = (rows) => {
  const counts = {}
  for (const row of rows) {
    const status = String(row?.status)
    counts[status] = (counts[status] ?? 0) + 1
  }
  return counts
}

const lacksIncrementsList = (errors) =>
  errors.some(
    (error) =>
      (error.path.length === 0 &&
        (error.keyword === 'type' ||
          (error.keyword === 'required' &&
            error.params.missingProperty === 'increments'))) ||
      (error.path.length === 1 &&
        error.path[0] === 'increments' &&
        error.keyword === 'type')
  )

const isRowError = (error) =>
  error.path[0] === 'increments' && error.path.length >= ROW_DEPTH

const envelopeProblems = (root, backlog, errors) =>
  [
    ...groupByField(
      errors.filter((error) => !isRowError(error)),
      0
    )
  ].map(([field, fieldErrors]) =>
    fieldProblem({
      root,
      owner: root,
      where: 'The backlog',
      value: backlog,
      field,
      errors: fieldErrors,
      depth: 0
    })
  )

/**
 * Every way a backlog departs from backlog.schema.json, plus the rules a
 * schema cannot hold: ids are unique, every dependency names another row in
 * the backlog without a cycle, every repo a row merges into is one of its own
 * repos and one the envelope names, the theme rules in `themes.js` and the
 * ticket-backlog rules in `ticket-backlog.js`. Given a way to read another
 * workarea's backlog, every `externalDependsOn` must name a row that backlog
 * has.
 *
 * @param {unknown} backlog - The parsed backlog.json
 * @param {object} schema - The parsed backlog.schema.json
 * @param {object} [options]
 * @param {(workarea: string) => object|null} [options.readWorkareaBacklog] -
 *   Another workarea's parsed backlog, or null when it has none. Left out,
 *   `externalDependsOn` is not followed
 * @param {{record: object|null, schema: object}} [options.intakeRecord] - The parsed
 *   intake.json (null when the workarea has none) and its schema. Left out, a
 *   ticket backlog is not held to its record
 * @returns {{problems: string[], counts: Record<string, number>, total: number, intake?: object}}
 *   `intake` summarises the record of a ticket backlog that has one
 * @throws {TimError} PARSE when the schema uses a keyword tim cannot check
 */
export const checkBacklog = (
  backlog,
  schema,
  { readWorkareaBacklog, intakeRecord } = {}
) => {
  const errors = validateJson(schema, backlog)
  if (lacksIncrementsList(errors)) {
    return { problems: [NO_INCREMENTS], counts: {}, total: 0 }
  }
  const rows = backlog.increments
  const ids = new Set(
    rows.filter((row) => isText(row?.id)).map((row) => row.id)
  )
  const repoKeys = isPlainObject(backlog.repos)
    ? Object.keys(backlog.repos)
    : null
  const rowProblems = (row, index) => {
    const where = nameOf(row, index)
    const rowErrors = errors.filter(
      (error) => isRowError(error) && error.path[1] === index
    )
    return [
      ...rowSchemaProblems({ root: schema, row, where, errors: rowErrors }),
      ...dependencyProblems(row, where, ids),
      ...mergeProblems(row, where, repoKeys)
    ]
  }
  const ticketBacklog = checkTicketBacklog(backlog, intakeRecord)
  const problems = [
    ...envelopeProblems(schema, backlog, errors),
    ...duplicateIds(rows).map((id) => `${id} appears more than once.`),
    ...rows.flatMap(rowProblems)
  ]
  const cycle = findCycle(dependencyEdges(rows))
  if (cycle) problems.push(`A dependsOn cycle: ${cycle.join(' → ')}.`)
  problems.push(...themeProblems(backlog), ...ticketBacklog.problems)
  if (readWorkareaBacklog) {
    problems.push(
      ...externalDependencyProblems(backlog, readWorkareaBacklog),
      ...splitOffDependencyProblems(backlog, readWorkareaBacklog),
      ...pickUpProblems(backlog, readWorkareaBacklog)
    )
  }
  return {
    problems,
    counts: countByStatus(rows),
    total: rows.length,
    ...(ticketBacklog.summary ? { intake: ticketBacklog.summary } : {})
  }
}

const splitOffDependencyProblems = (backlog, readWorkareaBacklog) =>
  splitOffOf(backlog).flatMap((pointer) => {
    const splitBacklog = readWorkareaBacklog(pointer.workarea)
    if (!splitBacklog) return []
    return externalDependencyProblems(splitBacklog, readWorkareaBacklog).map(
      (problem) =>
        `In ${pointer.workarea}, split off early: ${problem} If another early split moved that row, run tim backlog split --relink to point at its new workarea.`
    )
  })

const pickUpProblems = (backlog, readWorkareaBacklog) => {
  const parentWorkarea = backlog?.parent?.workarea
  if (!isText(parentWorkarea)) return []
  const waiting = pickUpAwaiting(backlog, readWorkareaBacklog(parentWorkarea))
  if (waiting.length === 0) return []
  const count = `${waiting.length} requirement${waiting.length === 1 ? '' : 's'}`
  return [
    `${parentWorkarea} hands this theme ${count} it has not placed in a row yet: ${waiting.join(', ')}. Read the "For the split branches" section of ${parentWorkarea}/report.md, add or rewrite this backlog's rows for them, then move each id from the parent pointer's "pickUp" to its "requirements".`
  ]
}

/**
 * The problems `checkBacklog` finds in a backlog after an edit that it did
 * not find before, so an edit is refused only for what it breaks.
 *
 * @param {object} args
 * @param {object} args.before - The backlog before the edit
 * @param {object} args.after - The backlog after the edit
 * @param {object} args.schema - The parsed backlog.schema.json
 * @param {(workarea: string) => object|null} [args.readWorkareaBacklog]
 * @param {{record: object|null, schema: object}} [args.intakeRecord] - A
 *   ticket backlog's intake.json and its schema, as `checkBacklog` takes them
 * @returns {string[]}
 */
export const problemsIntroduced = ({
  before,
  after,
  schema,
  readWorkareaBacklog,
  intakeRecord
}) => {
  const problemsOf = (candidate) =>
    checkBacklog(candidate, schema, { readWorkareaBacklog, intakeRecord })
      .problems
  const existing = new Set(problemsOf(before))
  return problemsOf(after).filter((problem) => !existing.has(problem))
}

const NO_OTHER_BACKLOGS = () => null

/**
 * The first row, in file order, that is not withheld, whose every
 * dependency is `done`, and whose every `externalDependsOn` row is `done` in
 * its own workarea's backlog.
 *
 * @param {{increments: object[]}} backlog
 * @param {object} [options]
 * @param {(workarea: string) => object|null} [options.readWorkareaBacklog] -
 *   Another workarea's parsed backlog, or null when it has none. Left out, a
 *   row with an `externalDependsOn` is never buildable
 * @returns {string|null}
 */
export const nextBuildable = (
  backlog,
  { readWorkareaBacklog = NO_OTHER_BACKLOGS } = {}
) => {
  const rows = backlog.increments ?? []
  const built = new Set(
    rows.filter((row) => BUILT_STATUSES.has(row.status)).map((row) => row.id)
  )
  const next = rows.find(
    (row) =>
      !WITHHELD_STATUSES.has(row.status) &&
      (row.dependsOn ?? []).every((id) => built.has(id)) &&
      externalDependenciesDone(row, readWorkareaBacklog)
  )
  return next ? next.id : null
}

const appendTo = (current, entry) => {
  if (current === undefined || current === null) return [entry]
  if (Array.isArray(current)) return [...current, entry]
  return [current, entry]
}

const upsertPr = (prs, pr) => {
  const list = Array.isArray(prs) ? prs : []
  const index = list.findIndex((entry) => entry.url === pr.url)
  if (index === -1) return [...list, pr]
  return list.map((entry, at) => (at === index ? { ...entry, ...pr } : entry))
}

const mergeRefsFor = (row, refs) => {
  const repos = row.repos ?? []
  const outside = Object.keys(refs).filter(
    (repoKey) => !repos.includes(repoKey)
  )
  if (outside.length) {
    throw new TimError(
      'USAGE',
      `${row.id} does not build ${outside.join(', ')}, so it can't merge into it. Its repos are: ${repos.join(', ') || 'none'}.`
    )
  }
  return { ...(row.merge ?? {}), ...refs }
}

/**
 * The repos a row builds, replaced. Every key must be one the envelope
 * declares, and a repo the row merges a ref into cannot be taken away, or the
 * merge would name a repo the row no longer builds.
 *
 * @param {object} row - The increment before the change
 * @param {string[]} keys - The repo keys to set
 * @param {object} backlog - The backlog, read for its envelope `repos`
 * @returns {string[]} The repo keys to write
 * @throws {TimError} USAGE
 */
const reposFor = (row, keys, backlog) => {
  const declared = Object.keys(backlog.repos ?? {})
  const unknown = keys.filter((key) => !declared.includes(key))
  if (unknown.length) {
    throw new TimError(
      'USAGE',
      `The backlog declares no ${unknown.join(', ')}, so ${row.id} can't build it. Its repos are: ${declared.join(', ') || 'none'}.`
    )
  }
  const dropped = Object.keys(row.merge ?? {}).filter(
    (repoKey) => !keys.includes(repoKey)
  )
  if (dropped.length) {
    throw new TimError(
      'USAGE',
      `${row.id} merges a ref into ${dropped.join(', ')}, so that repo can't be taken off its repos. Clear the merge ref first.`
    )
  }
  return keys
}

const dependenciesFor = (row, ids, backlog) => {
  const known = new Set(backlog.increments.map((candidate) => candidate.id))
  const unknown = ids.filter((id) => !known.has(id))
  if (unknown.length) {
    throw new TimError(
      'USAGE',
      `The backlog has no ${unknown.join(', ')}, so ${row.id} can't depend on it.`
    )
  }
  if (ids.includes(row.id)) {
    throw new TimError('USAGE', `${row.id} can't depend on itself.`)
  }
  return [...new Set(ids)]
}

const ROW_TEXT_FIELDS = ['title', 'detail', 'criteria', 'addCriteria']
const STILL_TO_BUILD = ['todo', 'blocked']

const refuseChangingRowNotStillToBuild = (row, changes) => {
  const textChanged = ROW_TEXT_FIELDS.some(
    (field) => changes[field] !== undefined
  )
  if (!textChanged || STILL_TO_BUILD.includes(row.status)) return
  throw new TimError(
    'USAGE',
    `${row.id} is ${row.status}. Only a row still to build (todo or blocked) can have its title, detail or criteria changed.`
  )
}

const criteriaReworded = (row, replacements) => {
  const criteria = Array.isArray(row.acceptanceCriteria)
    ? row.acceptanceCriteria
    : []
  const outside = Object.keys(replacements)
    .map(Number)
    .filter((number) => number > criteria.length)
  if (outside.length) {
    throw new TimError(
      'USAGE',
      `${row.id} has ${criteria.length} criteria, so it has no criterion ${outside.join(', ')}. Criteria count from 1.`
    )
  }
  return criteria.map((criterion, at) => replacements[at + 1] ?? criterion)
}

/**
 * Apply one set of build-state changes to one row, returning the new backlog
 * and what changed. `title` and `detail` replace the row's own; `criteria`
 * replaces acceptance criteria by number, counting from 1; `addCriteria`
 * appends acceptance criteria in order, after any replacement. Only a row
 * still to build (todo or blocked) can take any of these four. Scalar
 * fields are replaced; `note` and `openQuestion`
 * append; `removeOpenQuestion` removes the open question at that position,
 * counting from 1, before any `openQuestion` is added; `pr` adds a pull request or merges into the one with the same url;
 * `merge` sets a ref per repo key, keeping the row's other merge refs;
 * `dependsOn` replaces the row's dependencies with other rows of this backlog;
 * `attempt` replaces how far the last failed attempt got, or clears it when
 * given `'none'`. `rigour` replaces the row's preset the same way, and
 * `'none'` clears it. A `commit` clears `attempt`, whatever else the same
 * call asks for: a landed row has no attempt in flight.
 *
 * @param {object} args
 * @param {{increments: object[]}} args.backlog
 * @param {string} args.id
 * @param {{title?: string, detail?: string, criteria?: Record<number, string>, addCriteria?: string[], status?: string, commit?: string, ticket?: string, branch?: string, note?: string, openQuestion?: string, removeOpenQuestion?: number, pr?: {url: string}, merge?: Record<string, string>, dependsOn?: string[], attempt?: object|'none', rigour?: string|'none'}} args.changes
 * @returns {{backlog: object, changed: Record<string, {before: unknown, after: unknown}>}}
 * @throws {TimError} NOT_FOUND when the id is not in the backlog; USAGE when the title, detail or criteria change, or criteria are added, on a row not still to build, a criterion number is past the row's last, a merge names a repo the row does not build, a dependency is the row itself or not in the backlog, or the row has no open question at `removeOpenQuestion`
 */
export const setRowFields = ({ backlog, id, changes }) => {
  const index = backlog.increments.findIndex((row) => row.id === id)
  if (index === -1) {
    throw new TimError('NOT_FOUND', `Can't find ${id} in the backlog.`)
  }
  const before = backlog.increments[index]
  refuseChangingRowNotStillToBuild(before, changes)
  const after = { ...before }
  if (changes.criteria !== undefined) {
    after.acceptanceCriteria = criteriaReworded(before, changes.criteria)
  }
  if (changes.addCriteria !== undefined) {
    after.acceptanceCriteria = [
      ...(after.acceptanceCriteria ?? []),
      ...changes.addCriteria
    ]
  }
  for (const field of [
    'title',
    'detail',
    'status',
    'commit',
    'ticket',
    'branch'
  ]) {
    if (changes[field] !== undefined) after[field] = changes[field]
  }
  if (changes.note !== undefined) {
    after.notes = appendTo(before.notes, changes.note)
  }
  if (changes.removeOpenQuestion !== undefined) {
    after.openQuestions = editNotes({
      backlog,
      id,
      remove: [changes.removeOpenQuestion],
      field: 'openQuestions'
    }).notes
  }
  if (changes.openQuestion !== undefined) {
    after.openQuestions = appendTo(after.openQuestions, changes.openQuestion)
  }
  if (changes.pr !== undefined) after.prs = upsertPr(before.prs, changes.pr)
  if (changes.merge !== undefined) {
    after.merge = mergeRefsFor(before, changes.merge)
  }
  if (changes.repos !== undefined) {
    after.repos = reposFor(before, changes.repos, backlog)
  }
  if (changes.dependsOn !== undefined) {
    after.dependsOn = dependenciesFor(before, changes.dependsOn, backlog)
  }
  if (changes.externalDependsOn !== undefined) {
    after.externalDependsOn = changes.externalDependsOn
  }
  if (changes.attempt !== undefined) {
    if (changes.attempt === 'none') delete after.attempt
    else after.attempt = changes.attempt
  }
  if (changes.rigour !== undefined) {
    if (changes.rigour === 'none') delete after.rigour
    else after.rigour = changes.rigour
  }
  if (changes.commit !== undefined) delete after.attempt

  const changed = Object.fromEntries(
    [...new Set([...Object.keys(before), ...Object.keys(after)])]
      .filter(
        (key) => JSON.stringify(before[key]) !== JSON.stringify(after[key])
      )
      .map((key) => [key, { before: before[key], after: after[key] }])
  )
  const increments = backlog.increments.map((row, at) =>
    at === index ? after : row
  )
  return { backlog: { ...backlog, increments }, changed }
}
