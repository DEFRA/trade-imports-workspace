import { z } from 'zod'
import { existsSync, readFileSync } from 'node:fs'
import { addRepo } from '../../backlog/add-repo.js'
import { addRow } from '../../backlog/add-row.js'
import { loadBacklogSchema } from '../../backlog/backlog-schema.js'
import { readJsonFile, writeJsonAtomic } from '../../backlog/io.js'
import { mergeRows, repointExternalWaits } from '../../backlog/merge-rows.js'
import { moveCriteria } from '../../backlog/move-criteria.js'
import { unmergeRow } from '../../backlog/unmerge-row.js'
import {
  programmeWorkareasOf,
  readIndex,
  themesIndexPathOf
} from '../../backlog/programme-workareas.js'
import { NOTE_FIELDS, editNotes, notesOf } from '../../backlog/row-notes.js'
import { moveRow } from '../../backlog/row-order.js'
import {
  normaliseWorkarea,
  workareaBacklogReader
} from '../../backlog/workarea.js'
import { TimError } from '../../errors.js'
import { makeBacklogAction, parseOptions } from './shared.js'
import { backlogPathFor } from './rows.js'

const ROW_ID_MESSAGE = 'must be a row id, such as inc-004.'
const ROW_ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

const rowIdSchema = (option) =>
  z.string().trim().regex(ROW_ID, `${option} ${ROW_ID_MESSAGE}`)

const placeSchema = {
  before: rowIdSchema('--before').optional(),
  after: rowIdSchema('--after').optional(),
  write: z.boolean().optional().default(false)
}

const notBoth = (opts) => !(opts.before && opts.after)
const NOT_BOTH = { message: 'Give --before or --after, not both.' }

const moveOptsSchema = z
  .object(placeSchema)
  .refine(notBoth, NOT_BOTH)
  .refine((opts) => opts.before || opts.after, {
    message: 'Give --before or --after.'
  })

const GIVE_FROM = 'Give --from: the JSON file holding the row.'

const addOptsSchema = z
  .object({
    ...placeSchema,
    from: z.string({ message: GIVE_FROM }).trim().min(1, GIVE_FROM)
  })
  .refine(notBoth, NOT_BOTH)

const POSITION = /^[1-9]\d*$/
const REPLACE_ENTRY = /^([1-9]\d*)=(.+)$/

const GIVE_ABSORB =
  'Give --absorb: the rows the host takes, separated by commas, such as inc-012,inc-015.'

const mergeOptsSchema = z.object({
  absorb: z.string({ message: GIVE_ABSORB }).trim().min(1, GIVE_ABSORB),
  title: z
    .string({ message: "Give --title: the host row's new title." })
    .trim()
    .min(1, "Give --title: the host row's new title."),
  note: z
    .string({ message: 'Give --note: why the rows merge.' })
    .trim()
    .min(1, 'Give --note: why the rows merge.'),
  write: z.boolean().optional().default(false)
})

const notesOptsSchema = z.object({
  remove: z.string().optional(),
  replace: z.array(z.string()).optional().default([]),
  openQuestions: z.boolean().optional().default(false),
  write: z.boolean().optional().default(false)
})

/**
 * Validate `tim backlog move`'s options before the backlog is read.
 *
 * @param {object} opts
 * @returns {{before?: string, after?: string, write: boolean}}
 * @throws {TimError} USAGE
 */
export const parseMoveOpts = (opts) =>
  parseOptions(moveOptsSchema, {
    before: opts.before,
    after: opts.after,
    write: opts.write
  })

/**
 * Validate `tim backlog add`'s options before the backlog is read.
 *
 * @param {object} opts
 * @returns {{from: string, before?: string, after?: string, write: boolean}}
 * @throws {TimError} USAGE
 */
export const parseAddOpts = (opts) =>
  parseOptions(addOptsSchema, {
    from: opts.from,
    before: opts.before,
    after: opts.after,
    write: opts.write
  })

const parseAbsorb = (raw) => {
  const ids = raw
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
  const invalid = ids.filter((id) => !ROW_ID.test(id))
  if (invalid.length || !ids.length) {
    throw new TimError(
      'USAGE',
      `--absorb must be row ids separated by commas, such as inc-012,inc-015. "${invalid.join('", "')}" is not a row id.`
    )
  }
  return ids
}

const unmergeOptsSchema = z.object({
  title: z
    .string({ message: "Give --title: the host row's new title." })
    .trim()
    .min(1, "Give --title: the host row's new title."),
  note: z
    .string({ message: 'Give --note: why the row comes back out.' })
    .trim()
    .min(1, 'Give --note: why the row comes back out.'),
  write: z.boolean().optional().default(false)
})

/**
 * Validate `tim backlog unmerge`'s options before the backlog is read.
 *
 * @param {object} opts
 * @returns {{title: string, note: string, write: boolean}}
 * @throws {TimError} USAGE
 */
export const parseUnmergeOpts = (opts) =>
  parseOptions(unmergeOptsSchema, {
    title: opts.title,
    note: opts.note,
    write: opts.write
  })

const REPO_KEY = /^[a-z][a-z0-9]*$/
const REPO_PATH = /^repos\/[A-Za-z0-9._-]+$/
const GITHUB_REPO = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/

const repoOptsSchema = z.object({
  key: z
    .string()
    .regex(
      REPO_KEY,
      'The repo key must be lower-case letters and digits, such as referencedata.'
    ),
  path: z
    .string({ message: 'Give --path: the repo under repos/.' })
    .trim()
    .regex(
      REPO_PATH,
      '--path must be a repo under repos/, such as repos/trade-imports-reference-data.'
    ),
  github: z
    .string({ message: 'Give --github: the repo on GitHub.' })
    .trim()
    .regex(
      GITHUB_REPO,
      '--github must be owner/repo, such as DEFRA/trade-imports-reference-data.'
    ),
  write: z.boolean().optional().default(false)
})

/**
 * Validate `tim backlog repo`'s key and options before the backlog is read.
 *
 * @param {string} key
 * @param {object} opts
 * @returns {{key: string, path: string, github: string, write: boolean}}
 * @throws {TimError} USAGE
 */
export const parseRepoOpts = (key, opts) =>
  parseOptions(repoOptsSchema, {
    key,
    path: opts.path,
    github: opts.github,
    write: opts.write
  })

/**
 * Validate `tim backlog merge`'s options before the backlog is read.
 *
 * @param {object} opts
 * @returns {{absorb: string[], title: string, note: string, write: boolean}}
 * @throws {TimError} USAGE
 */
export const parseMergeOpts = (opts) => {
  const parsed = parseOptions(mergeOptsSchema, {
    absorb: opts.absorb,
    title: opts.title,
    note: opts.note,
    write: opts.write
  })
  return { ...parsed, absorb: parseAbsorb(parsed.absorb) }
}

const GIVE_CRITERIA =
  'Give --criteria: the criteria to move, by number, separated by commas, such as 2,3.'
const GIVE_MOVE_NOTE = 'Give --note: why the criteria move.'

const moveCriteriaOptsSchema = z
  .object({
    to: rowIdSchema('--to').optional(),
    toNew: z.string().trim().min(1).optional(),
    criteria: z.string({ message: GIVE_CRITERIA }).trim().min(1, GIVE_CRITERIA),
    note: z.string({ message: GIVE_MOVE_NOTE }).trim().min(1, GIVE_MOVE_NOTE),
    unbuilt: z.boolean().optional().default(false),
    write: z.boolean().optional().default(false)
  })
  .refine((opts) => Boolean(opts.to) !== Boolean(opts.toNew), {
    message:
      'Give --to, the row that takes the criteria, or --to-new, the JSON file holding a new row. Not both.'
  })

const parseCriteriaNumbers = (raw) => {
  const numbers = raw
    .split(',')
    .map((number) => number.trim())
    .filter(Boolean)
  if (!numbers.length || numbers.some((number) => !POSITION.test(number))) {
    throw new TimError(
      'USAGE',
      '--criteria must be criterion numbers separated by commas, counting from 1, such as 2,3.'
    )
  }
  return [...new Set(numbers.map(Number))]
}

/**
 * Validate `tim backlog move-criteria`'s options before the backlog is read.
 *
 * @param {object} opts
 * @returns {{to?: string, toNew?: string, criteria: number[], note: string, unbuilt: boolean, write: boolean}}
 * @throws {TimError} USAGE
 */
export const parseMoveCriteriaOpts = (opts) => {
  const parsed = parseOptions(moveCriteriaOptsSchema, {
    to: opts.to,
    toNew: opts.toNew,
    criteria: opts.criteria,
    note: opts.note,
    unbuilt: opts.unbuilt,
    write: opts.write
  })
  return { ...parsed, criteria: parseCriteriaNumbers(parsed.criteria) }
}

const parseRemove = (raw) => {
  if (raw === undefined) return []
  const positions = raw
    .split(',')
    .map((position) => position.trim())
    .filter(Boolean)
  const invalid = positions.filter((position) => !POSITION.test(position))
  if (invalid.length || !positions.length) {
    throw new TimError(
      'USAGE',
      '--remove must be note numbers separated by commas, counting from 1, such as 2,5.'
    )
  }
  return positions.map(Number)
}

const readNoteText = (path) => {
  if (!existsSync(path)) throw new TimError('NOT_FOUND', `Can't find ${path}.`)
  const text = readFileSync(path, 'utf8').trim()
  if (!text) throw new TimError('USAGE', `${path} is empty. A note needs text.`)
  return text
}

const parseReplaceEntry = (entry) => {
  const match = REPLACE_ENTRY.exec(entry.trim())
  if (!match) {
    throw new TimError(
      'USAGE',
      `--replace "${entry}" must be <note number>=<file>, such as 5=note.txt.`
    )
  }
  return [Number(match[1]), readNoteText(match[2])]
}

/**
 * Validate `tim backlog notes`'s options and read each replacement note's
 * text, before the backlog is read.
 *
 * @param {object} opts
 * @returns {{remove: number[], replace: Record<number, string>, field: 'notes'|'openQuestions', write: boolean}}
 * @throws {TimError} USAGE, or NOT_FOUND when a replacement file is missing
 */
export const parseNotesOpts = (opts) => {
  const parsed = parseOptions(notesOptsSchema, {
    remove: opts.remove,
    replace: opts.replace,
    openQuestions: opts.openQuestions,
    write: opts.write
  })
  return {
    remove: parseRemove(parsed.remove),
    replace: Object.fromEntries(parsed.replace.map(parseReplaceEntry)),
    field: parsed.openQuestions ? 'openQuestions' : 'notes',
    write: parsed.write
  }
}

const writeLine = ({ written, path }) =>
  written ? `Written to ${path}` : 'Nothing written. Add --write to write it.'

const placeOf = ({ before, after }) =>
  before ? `before ${before}` : `after ${after}`

const renderMove = (result) =>
  result.from === result.to
    ? `${result.id} is already ${placeOf(result)}. Nothing written.`
    : [
        `${result.id} moves from row ${result.from} to row ${result.to}, ${placeOf(result)}.`,
        writeLine(result)
      ].join('\n')

const renderAdd = (result) =>
  [
    `${result.id} goes in as row ${result.position} of ${result.total}${result.before || result.after ? `, ${placeOf(result)}` : ''}.`,
    writeLine(result)
  ].join('\n')

const capitalised = (text) => `${text[0].toUpperCase()}${text.slice(1)}`

const renderNoteList = (notes, words) =>
  notes.length
    ? notes.map((note, at) => `${at + 1}. ${note}`).join('\n\n')
    : `No ${words.many}.`

const renderChange = (change, words) => {
  const label = `${capitalised(words.one)} ${change.position}`
  return change.after === null
    ? `${label} removed:\n- ${change.before}`
    : `${label} replaced:\n- ${change.before}\n+ ${change.after}`
}

const renderNotes = (result) => {
  const words = NOTE_FIELDS[result.field]
  const entries = result[result.field]
  if (!result.changes) return renderNoteList(entries, words)
  if (!result.changes.length) {
    return `${result.id} already has those ${words.many}. Nothing written.`
  }
  return [
    ...result.changes.map((change) => renderChange(change, words)),
    writeLine(result)
  ].join('\n\n')
}

const renderMerge = (result) =>
  [
    `${result.id} absorbs ${result.absorbed.join(', ')} and now holds ${result.criteria} criteria.`,
    ...result.repointed.map(
      ({ workarea, id, from, to }) =>
        `${workarea ? `${workarea} ` : ''}${id} waits on ${to}, not ${from}.`
    ),
    writeLine(result)
  ].join('\n')

const writeIf = (shouldWrite, path, backlog) => {
  if (shouldWrite) writeJsonAtomic(path, backlog)
  return shouldWrite
}

const otherProgrammeWorkareas = ({
  workspaceRoot,
  workarea,
  backlog,
  read
}) => {
  const parentWorkarea = backlog.parent?.workarea ?? workarea
  const index = readIndex(themesIndexPathOf(workspaceRoot, parentWorkarea))
  return [
    ...new Set(
      programmeWorkareasOf(parentWorkarea, read(parentWorkarea), index)
    )
  ].filter((other) => other !== workarea)
}

const runMerge = ({ workspaceRoot, args }, opts) => {
  const workarea = normaliseWorkarea(args[0])
  const path = backlogPathFor(workspaceRoot, workarea)
  const host = args[1]
  const options = parseMergeOpts(opts)
  const read = workareaBacklogReader(workspaceRoot)
  const backlog = readJsonFile(path)
  const merged = mergeRows({
    backlog,
    host,
    absorb: options.absorb,
    title: options.title,
    note: options.note,
    schema: loadBacklogSchema(workspaceRoot),
    readWorkareaBacklog: read
  })
  const absorbedTo = new Map(options.absorb.map((id) => [id, host]))
  const others = otherProgrammeWorkareas({
    workspaceRoot,
    workarea,
    backlog,
    read
  }).flatMap((otherWorkarea) => {
    const otherBacklog = read(otherWorkarea)
    return otherBacklog
      ? repointExternalWaits({
          otherWorkarea,
          otherBacklog,
          workarea,
          absorbedTo
        })
      : []
  })
  const written = writeIf(options.write, path, merged.backlog)
  others.forEach((other) =>
    writeIf(
      options.write,
      backlogPathFor(workspaceRoot, other.workarea),
      other.backlog
    )
  )
  return {
    path,
    id: host,
    absorbed: options.absorb,
    criteria: merged.criteria,
    repointed: [
      ...merged.repointed,
      ...others.flatMap((other) =>
        other.repointed.map((entry) => ({ workarea: other.workarea, ...entry }))
      )
    ],
    written
  }
}

const renderUnmerge = (result) =>
  [
    `${result.id} is back to build on its own with ${result.rowCriteria} criteria. ${result.host} keeps ${result.hostCriteria}.`,
    writeLine(result)
  ].join('\n')

const runUnmerge = ({ workspaceRoot, args }, opts) => {
  const workarea = normaliseWorkarea(args[0])
  const path = backlogPathFor(workspaceRoot, workarea)
  const id = args[1]
  const options = parseUnmergeOpts(opts)
  const unmerged = unmergeRow({
    backlog: readJsonFile(path),
    id,
    title: options.title,
    note: options.note,
    schema: loadBacklogSchema(workspaceRoot),
    readWorkareaBacklog: workareaBacklogReader(workspaceRoot)
  })
  return {
    path,
    id,
    host: unmerged.host,
    hostCriteria: unmerged.hostCriteria,
    rowCriteria: unmerged.rowCriteria,
    written: writeIf(options.write, path, unmerged.backlog)
  }
}

const renderMoveCriteria = (result) =>
  [
    `${result.id} gives criteria ${result.criteria.join(', ')} to ${result.to}${result.isNew ? ', a new row straight after it' : ''}. ${result.id} keeps ${result.sourceCriteria}; ${result.to} holds ${result.receiverCriteria}.`,
    ...result.dependents.map((id) => `${id} waits on ${result.to} too.`),
    writeLine(result)
  ].join('\n')

const runMoveCriteria = ({ workspaceRoot, args }, opts) => {
  const workarea = normaliseWorkarea(args[0])
  const path = backlogPathFor(workspaceRoot, workarea)
  const id = args[1]
  const options = parseMoveCriteriaOpts(opts)
  const moved = moveCriteria({
    backlog: readJsonFile(path),
    from: id,
    to: options.to,
    newRow:
      options.toNew === undefined ? undefined : readJsonFile(options.toNew),
    criteria: options.criteria,
    note: options.note,
    unbuilt: options.unbuilt,
    schema: loadBacklogSchema(workspaceRoot),
    readWorkareaBacklog: workareaBacklogReader(workspaceRoot)
  })
  return {
    path,
    id,
    to: moved.receiver,
    isNew: options.toNew !== undefined,
    criteria: options.criteria,
    moved: moved.moved,
    sourceCriteria: moved.sourceCriteria,
    receiverCriteria: moved.receiverCriteria,
    dependents: moved.dependents,
    written: writeIf(options.write, path, moved.backlog)
  }
}

const renderRepo = (result) =>
  result.added
    ? [
        `${result.key} is declared as ${result.repo.path} (${result.repo.github}).`,
        writeLine(result)
      ].join('\n')
    : `${result.key} is already declared as ${result.repo.path}. Nothing written.`

const runRepo = ({ workspaceRoot, args }, opts) => {
  const path = backlogPathFor(workspaceRoot, args[0])
  const { key, write, ...repo } = parseRepoOpts(args[1], opts)
  const declared = addRepo({ backlog: readJsonFile(path), key, repo })
  return {
    path,
    key,
    repo,
    added: declared.added,
    written: writeIf(write && declared.added, path, declared.backlog)
  }
}

const DRY_RUN = 'A dry run unless given --write'

export const register = (backlog, { timVersion }) => {
  backlog
    .command('move <workarea> <id>')
    .description(
      `Move one row straight before or after another row, keeping every other row in its order. The build takes the first buildable row in file order, so this changes what builds next. ${DRY_RUN}`
    )
    .addHelpText(
      'after',
      '\nExamples:\n' +
        '  tim backlog move shared/my-programme inc-009 --before inc-004 --json\n' +
        '  tim backlog move shared/my-programme inc-009 --after inc-004 --write --json'
    )
    .option('--before <id>', 'The row to move it straight before')
    .option('--after <id>', 'The row to move it straight after')
    .option('--write', 'Write the new order to backlog.json')
    .action(
      makeBacklogAction({
        run: ({ workspaceRoot, args }, opts) => {
          const path = backlogPathFor(workspaceRoot, args[0])
          const id = args[1]
          const options = parseMoveOpts(opts)
          const moved = moveRow({ backlog: readJsonFile(path), id, ...options })
          const changed = moved.from !== moved.to
          return {
            path,
            id,
            before: options.before,
            after: options.after,
            from: moved.from,
            to: moved.to,
            written: writeIf(options.write && changed, path, moved.backlog)
          }
        },
        renderText: renderMove,
        timVersion
      })
    )

  backlog
    .command('add <workarea>')
    .description(
      `Add one row, read from a JSON file, straight before or after another row, or at the end. Refused when the row would put the backlog out of the shape tim backlog check holds it to. ${DRY_RUN}`
    )
    .addHelpText(
      'after',
      '\nExamples:\n' +
        '  tim backlog add shared/my-programme --from inc-012.json --json\n' +
        '  tim backlog add shared/my-programme --from inc-012.json --after inc-004 --write --json'
    )
    .option('--from <file>', 'The JSON file holding the row to add')
    .option('--before <id>', 'The row to add it straight before')
    .option('--after <id>', 'The row to add it straight after')
    .option('--write', 'Write the row to backlog.json')
    .action(
      makeBacklogAction({
        run: ({ workspaceRoot, args }, opts) => {
          const path = backlogPathFor(workspaceRoot, args[0])
          const options = parseAddOpts(opts)
          const row = readJsonFile(options.from)
          const added = addRow({
            backlog: readJsonFile(path),
            row,
            before: options.before,
            after: options.after,
            schema: loadBacklogSchema(workspaceRoot),
            readWorkareaBacklog: workareaBacklogReader(workspaceRoot)
          })
          return {
            path,
            id: row.id,
            before: options.before,
            after: options.after,
            position: added.position,
            total: added.backlog.increments.length,
            written: writeIf(options.write, path, added.backlog)
          }
        },
        renderText: renderAdd,
        timVersion
      })
    )

  backlog
    .command('merge <workarea> <host>')
    .description(
      `Combine rows still to build into one host row. The host keeps its id and takes the new title; every criterion, repo, dependency, requirement, source, code area, open question, gate and note of the rows it absorbs is carried onto it. Each absorbed row keeps its id as merged-into. Every row that waited on an absorbed row, in this backlog or another backlog of the programme, waits on the host. Refused when the backlog would go out of shape. ${DRY_RUN}`
    )
    .addHelpText(
      'after',
      '\nExamples:\n' +
        '  tim backlog merge shared/my-programme inc-004 --absorb inc-009,inc-012 --title "The origin page and its Back link" --note "Both change the origin page" --json\n' +
        '  tim backlog merge shared/my-programme inc-004 --absorb inc-009 --title "The origin page" --note "Same page" --write --json'
    )
    .option('--absorb <ids>', 'The rows the host takes, separated by commas')
    .option('--title <text>', "The host row's new title")
    .option('--note <text>', "Why the rows merge, added to the host's notes")
    .option(
      '--write',
      'Write the merged backlog, and any other backlog of the programme it repoints'
    )
    .action(
      makeBacklogAction({ run: runMerge, renderText: renderMerge, timVersion })
    )

  backlog
    .command('unmerge <workarea> <id>')
    .description(
      `Take one merged-into row back out of the host that absorbed it, so it builds on its own again. The row turns todo with its own criteria, requirements and notes. The host loses those, and takes the new title. The host keeps the repos, dependencies, sources and code areas it took, and rows that waited on the row still wait on the host. Refused when the host has landed or the backlog would go out of shape. ${DRY_RUN}`
    )
    .addHelpText(
      'after',
      '\nExamples:\n' +
        '  tim backlog unmerge shared/my-programme inc-009 --title "The origin page" --note "The Back link waits on another theme" --json\n' +
        '  tim backlog unmerge shared/my-programme inc-009 --title "The origin page" --note "The Back link waits on another theme" --write --json'
    )
    .option('--title <text>', "The host row's new title")
    .option(
      '--note <text>',
      "Why the row comes back out, added to both rows' notes"
    )
    .option('--write', 'Write the backlog')
    .action(
      makeBacklogAction({
        run: runUnmerge,
        renderText: renderUnmerge,
        timVersion
      })
    )

  backlog
    .command('move-criteria <workarea> <id>')
    .description(
      `Move acceptance criteria, by number counting from 1, from one row to another row still to build (--to), or to a new row read from a JSON file and added straight after it (--to-new). The row that takes them waits on the row that gives them and gains its repos and sources; a new row also takes its kind, theme, code areas and dependencies unless the file gives its own. Both rows take the note. Every row that waited on the giving row waits on the taking row too. Refused when a number is out of range, the giving row would keep no criteria, a row is not todo or blocked, or the backlog would go out of shape. With --unbuilt, a landed (done) row can give the criteria its build left unbuilt. ${DRY_RUN}`
    )
    .addHelpText(
      'after',
      '\nExamples:\n' +
        '  tim backlog move-criteria shared/my-programme inc-004 --to inc-009 --criteria 2,3 --note "The Back link is its own change" --json\n' +
        '  tim backlog move-criteria shared/my-programme inc-004 --to-new inc-044.json --criteria 2,3 --note "Too big for one build" --write --json\n' +
        '  tim backlog move-criteria shared/my-programme inc-004 --to-new inc-044.json --criteria 5 --note "Its build left this unbuilt" --unbuilt --write --json\n' +
        'The new row file needs at least an id, a title and a detail.'
    )
    .option('--to <id>', 'The row still to build that takes the criteria')
    .option(
      '--to-new <file>',
      'The JSON file holding a new row that takes the criteria'
    )
    .option(
      '--criteria <numbers>',
      'The criteria to move, by number, separated by commas'
    )
    .option('--note <text>', "Why the criteria move, added to both rows' notes")
    .option(
      '--unbuilt',
      'Let a landed (done) row give criteria its build left unbuilt'
    )
    .option('--write', 'Write the backlog')
    .action(
      makeBacklogAction({
        run: runMoveCriteria,
        renderText: renderMoveCriteria,
        timVersion
      })
    )

  backlog
    .command('repo <workarea> <key>')
    .description(
      `Declare one repo in the backlog's envelope under a key, so a row can build it with tim backlog set --repos. A key already declared the same way is left alone; one declared as another repo is refused. ${DRY_RUN}`
    )
    .addHelpText(
      'after',
      '\nExamples:\n' +
        '  tim backlog repo shared/my-programme referencedata --path repos/trade-imports-reference-data --github DEFRA/trade-imports-reference-data --json\n' +
        '  tim backlog repo shared/my-programme referencedata --path repos/trade-imports-reference-data --github DEFRA/trade-imports-reference-data --write --json'
    )
    .option('--path <path>', 'The repo under repos/')
    .option('--github <repo>', 'The repo on GitHub, as owner/repo')
    .option('--write', 'Write the envelope to backlog.json')
    .action(
      makeBacklogAction({ run: runRepo, renderText: renderRepo, timVersion })
    )

  backlog
    .command('notes <workarea> <id>')
    .description(
      `List one row's notes, or with --open-questions its open questions, numbered from 1, or remove and replace them by number. Numbers refer to the list before the edit. Listing writes nothing; an edit is ${DRY_RUN.toLowerCase()}`
    )
    .addHelpText(
      'after',
      '\nExamples:\n' +
        '  tim backlog notes shared/my-programme inc-004 --json\n' +
        '  tim backlog notes shared/my-programme inc-004 --remove 2,5 --json\n' +
        '  tim backlog notes shared/my-programme inc-004 --replace 3=note.txt --remove 6 --write --json\n' +
        '  tim backlog notes shared/my-programme inc-004 --open-questions --json\n' +
        '  tim backlog notes shared/my-programme inc-004 --open-questions --remove 1 --write --json\n' +
        'To add a note or an open question, use tim backlog set --note or --open-question.'
    )
    .option(
      '--open-questions',
      "Work on the row's open questions instead of its notes"
    )
    .option(
      '--remove <numbers>',
      'The notes to remove, by number, separated by commas'
    )
    .option(
      '--replace <number=file>',
      'Replace a note with the text in a file. Repeat for more than one note',
      (value, previous = []) => [...previous, value]
    )
    .option('--write', 'Write the edited notes to backlog.json')
    .action(
      makeBacklogAction({
        run: ({ workspaceRoot, args }, opts) => {
          const path = backlogPathFor(workspaceRoot, args[0])
          const id = args[1]
          const options = parseNotesOpts(opts)
          const current = readJsonFile(path)
          const isEdit =
            options.remove.length > 0 || Object.keys(options.replace).length > 0
          const { field } = options
          if (!isEdit) {
            return { path, id, field, [field]: notesOf(current, id, field) }
          }
          const edited = editNotes({
            backlog: current,
            id,
            remove: options.remove,
            replace: options.replace,
            field
          })
          return {
            path,
            id,
            field,
            [field]: edited.notes,
            changes: edited.changes,
            written: writeIf(
              options.write && edited.changes.length > 0,
              path,
              edited.backlog
            )
          }
        },
        renderText: renderNotes,
        timVersion
      })
    )
}
