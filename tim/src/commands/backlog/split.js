import { z } from 'zod'
import { existsSync, readFileSync } from 'node:fs'
import { loadBacklogSchema } from '../../backlog/backlog-schema.js'
import { readJsonFile, writeJsonAtomic } from '../../backlog/io.js'
import { checkBacklog } from '../../backlog/shape.js'
import {
  defaultMovedBranch,
  indexWithMovedRows,
  planMoveRows
} from '../../backlog/move-rows.js'
import {
  indexWithRowsMovedBack,
  planMoveRowsBack
} from '../../backlog/move-rows-back.js'
import {
  indexWithRowsMovedInto,
  planMoveRowsInto
} from '../../backlog/move-rows-into.js'
import { planCloseSplitOff } from '../../backlog/close-split-off.js'
import {
  programmeWorkareasOf,
  readIndex,
  themesIndexPathOf
} from '../../backlog/programme-workareas.js'
import { splitOffOf } from '../../backlog/split-off.js'
import {
  defaultBranchPrefix,
  planRelink,
  planSplit,
  planSplitOff,
  themeWorkareaOf
} from '../../backlog/split.js'
import {
  normaliseWorkarea,
  workareaBacklogReader,
  workareaDirFor
} from '../../backlog/workarea.js'
import {
  distilLayout,
  readJsonLenient,
  requirementFingerprintOf
} from '../../distil/files.js'
import { TimError } from '../../errors.js'
import { countOf } from '../../utils/count-of.js'
import { makeBacklogAction, parseOptions } from './shared.js'
import { backlogPathFor } from './rows.js'

const themeIdSchema = z
  .string()
  .trim()
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    '--theme must be a theme id: lower-case words joined by hyphens, such as origin-pages.'
  )

const BRANCH_NAME = /^[A-Za-z0-9][A-Za-z0-9._/-]*[A-Za-z0-9]$/

const rowIdSchema = z
  .string()
  .trim()
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9._-]*$/,
    '--rows must be row ids separated by commas, such as inc-210,inc-212.'
  )

const splitOptsSchema = z.object({
  write: z.boolean().optional().default(false),
  relink: z.boolean().optional().default(false),
  theme: z.array(themeIdSchema).optional().default([]),
  close: z
    .array(
      z
        .string()
        .trim()
        .regex(
          /^[a-z0-9]+(-[a-z0-9]+)*$/,
          '--close must be a theme id: lower-case words joined by hyphens, such as origin-pages.'
        )
    )
    .optional()
    .default([]),
  branchPrefix: z
    .string()
    .trim()
    .regex(
      BRANCH_NAME,
      '--branch-prefix must be a branch name with no spaces, such as feat/EUDPA-123-plants.'
    )
    .optional(),
  rows: z.array(rowIdSchema).optional().default([]),
  to: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9]+(-[a-z0-9]+)*$/,
      '--to must be a theme id: lower-case words joined by hyphens, such as origin-pages-b.'
    )
    .optional(),
  branch: z
    .string()
    .trim()
    .regex(
      BRANCH_NAME,
      '--branch must be a branch name with no spaces, such as feat/EUDPA-123-origin-pages-b.'
    )
    .optional(),
  title: z.string().trim().min(1, '--title needs some text.').optional(),
  backFrom: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9]+(-[a-z0-9]+)*$/,
      '--back-from must be a theme id: lower-case words joined by hyphens, such as origin-pages-b.'
    )
    .optional(),
  into: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9]+(-[a-z0-9]+)*$/,
      '--into must be a theme id: lower-case words joined by hyphens, such as documents.'
    )
    .optional()
})

const refuseMixedInto = (parsed) => {
  if (!parsed.rows.length) {
    throw new TimError(
      'USAGE',
      'Give --rows with --into: the rows to move into that theme.'
    )
  }
  const others = [
    ['--to', parsed.to !== undefined],
    ['--branch', parsed.branch !== undefined],
    ['--title', parsed.title !== undefined],
    ['--back-from', parsed.backFrom !== undefined],
    ['--theme', parsed.theme.length > 0],
    ['--relink', parsed.relink],
    ['--branch-prefix', parsed.branchPrefix !== undefined]
  ]
    .filter(([, given]) => given)
    .map(([flag]) => flag)
  if (others.length) {
    throw new TimError(
      'USAGE',
      `Give --rows and --into without ${others.join(' or ')}. The rows join that theme's backlog, on its own branch.`
    )
  }
}

const refuseMixedBackFrom = (parsed) => {
  if (!parsed.rows.length) {
    throw new TimError(
      'USAGE',
      'Give --rows with --back-from: the rows to move back from that theme.'
    )
  }
  const others = [
    ['--to', parsed.to !== undefined],
    ['--branch', parsed.branch !== undefined],
    ['--title', parsed.title !== undefined],
    ['--theme', parsed.theme.length > 0],
    ['--relink', parsed.relink],
    ['--branch-prefix', parsed.branchPrefix !== undefined]
  ]
    .filter(([, given]) => given)
    .map(([flag]) => flag)
  if (others.length) {
    throw new TimError(
      'USAGE',
      `Give --rows and --back-from without ${others.join(' or ')}. The rows go back to the backlog you name, on its own branch.`
    )
  }
}

const refuseMixedClose = (parsed) => {
  const others = [
    ['--theme', parsed.theme.length > 0],
    ['--relink', parsed.relink],
    ['--branch-prefix', parsed.branchPrefix !== undefined],
    ['--rows', parsed.rows.length > 0],
    ['--to', parsed.to !== undefined],
    ['--branch', parsed.branch !== undefined],
    ['--title', parsed.title !== undefined],
    ['--back-from', parsed.backFrom !== undefined],
    ['--into', parsed.into !== undefined]
  ]
    .filter(([, given]) => given)
    .map(([flag]) => flag)
  if (others.length) {
    throw new TimError(
      'USAGE',
      `Give --close without ${others.join(' or ')}. It only closes themes split off early whose branches have merged.`
    )
  }
}

const refuseMixedModes = (parsed) => {
  if (parsed.close.length) {
    refuseMixedClose(parsed)
    return
  }
  if (parsed.into !== undefined) {
    refuseMixedInto(parsed)
    return
  }
  if (parsed.backFrom !== undefined) {
    refuseMixedBackFrom(parsed)
    return
  }
  const moving = parsed.rows.length > 0 || parsed.to !== undefined
  if (parsed.relink && parsed.theme.length) {
    throw new TimError(
      'USAGE',
      'Give --relink on its own. Splitting a theme off with --theme already relinks the themes split off before it.'
    )
  }
  if (!moving && (parsed.branch !== undefined || parsed.title !== undefined)) {
    throw new TimError(
      'USAGE',
      '--branch and --title go with --rows and --to. To name theme branches, give --branch-prefix.'
    )
  }
  if (!moving) return
  if (!parsed.rows.length || parsed.to === undefined) {
    throw new TimError(
      'USAGE',
      'Give --rows and --to together: the rows to move, and the theme id of the backlog they move to. To move rows back, give --rows and --back-from. To move them into a theme that already has a backlog, give --rows and --into.'
    )
  }
  if (parsed.relink || parsed.theme.length || parsed.branchPrefix) {
    throw new TimError(
      'USAGE',
      'Give --rows and --to without --theme, --relink or --branch-prefix. Name the new branch with --branch.'
    )
  }
}

const splitRowIds = (values) =>
  (values ?? []).flatMap((value) =>
    String(value)
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean)
  )

/**
 * Validate `tim backlog split`'s options before the backlog is read.
 *
 * @param {object} opts
 * @returns {{write: boolean, relink: boolean, theme: string[], close: string[], branchPrefix: string|undefined, rows: string[], to: string|undefined, branch: string|undefined, title: string|undefined, backFrom: string|undefined, into: string|undefined}}
 * @throws {TimError} USAGE
 */
export const parseSplitOpts = (opts) => {
  const parsed = parseOptions(splitOptsSchema, {
    write: opts.write,
    relink: opts.relink,
    theme: opts.theme,
    close: opts.close,
    branchPrefix: opts.branchPrefix,
    rows: splitRowIds(opts.rows),
    to: opts.to,
    branch: opts.branch,
    title: opts.title,
    backFrom: opts.backFrom,
    into: opts.into
  })
  refuseMixedModes(parsed)
  return {
    ...parsed,
    theme: [...new Set(parsed.theme)],
    close: [...new Set(parsed.close)],
    rows: [...new Set(parsed.rows)]
  }
}

const bodyOf = (value) => `${JSON.stringify(value, null, 2)}\n`

const differsOnDisk = (path, value) =>
  !existsSync(path) || readFileSync(path, 'utf8') !== bodyOf(value)

const refuse = (problems, what) =>
  new TimError(
    'LINT',
    `${problems.length} problems ${what}, so nothing was split:\n${problems.join('\n')}`
  )

const requireThemedParent = (backlog, workarea) => {
  if (typeof backlog.theme === 'string') {
    throw new TimError(
      'USAGE',
      `${workarea} is theme "${backlog.theme}"'s split. Split its parent, ${backlog.parent?.workarea ?? 'the workarea it came from'}, instead.`
    )
  }
  if (!Array.isArray(backlog.themes)) {
    throw new TimError(
      'USAGE',
      `The backlog in ${workarea} has no "themes", so there is nothing to split. Give its sources.json a "themes" rule and distil again.`
    )
  }
}

const splitProblems = ({ splits, schema, readWorkareaBacklog }) =>
  splits.flatMap((split) =>
    checkBacklog(split.backlog, schema, { readWorkareaBacklog }).problems.map(
      (problem) => `${split.workarea}: ${problem}`
    )
  )

const overlayReader = ({ splits, workarea, backlog, readFromDisk }) => {
  const planned = new Map(
    splits.map((split) => [split.workarea, split.backlog])
  )
  planned.set(workarea, backlog)
  return (other) => planned.get(other) ?? readFromDisk(other)
}

const requirementsIn = (workspaceRoot, workarea) => {
  const read = readJsonLenient(
    distilLayout(workareaDirFor(workspaceRoot, workarea)).requirements
  )
  if (!read.exists || read.error) return null
  return (
    Array.isArray(read.value?.requirements) ? read.value.requirements : []
  ).filter((requirement) => typeof requirement?.id === 'string')
}

const fingerprintsIn = (workspaceRoot, workarea) => {
  const requirements = requirementsIn(workspaceRoot, workarea)
  if (!requirements) return null
  return Object.fromEntries(
    requirements.map((requirement) => [
      requirement.id,
      requirementFingerprintOf(requirement)
    ])
  )
}

const requirementsByIdIn = (workspaceRoot, workarea) => {
  const requirements = requirementsIn(workspaceRoot, workarea)
  if (!requirements) {
    throw new TimError(
      'USAGE',
      `Can't read distil/requirements.json in ${workarea}, so nothing shows which requirements changed since the split. Distil the workarea first.`
    )
  }
  return new Map(
    requirements.map((requirement) => [requirement.id, requirement])
  )
}

const runClose = ({
  workspaceRoot,
  workarea,
  path,
  schema,
  backlog,
  readFromDisk,
  options,
  now
}) => {
  const plan = planCloseSplitOff({
    backlog,
    themeIds: options.close,
    readWorkareaBacklog: readFromDisk,
    requirementsById: requirementsByIdIn(workspaceRoot, workarea),
    closedOn: now().toISOString().slice(0, 10)
  })
  const problems = checkBacklog(plan.backlog, schema, {
    readWorkareaBacklog: (other) =>
      other === workarea ? plan.backlog : readFromDisk(other)
  }).problems
  if (problems.length) {
    throw refuse(problems, `in the backlog ${path} would keep`)
  }
  const changedPaths = plannedFiles(
    [{ path, value: plan.backlog }],
    options.write
  )
  return {
    path,
    written: options.write,
    changed: changedPaths.has(path),
    closed: plan.closed
  }
}

const plannedFiles = (files, write) => {
  const checked = files.map((file) => ({
    ...file,
    changed: differsOnDisk(file.path, file.value)
  }))
  if (write) {
    checked
      .filter((file) => file.changed)
      .forEach((file) => writeJsonAtomic(file.path, file.value))
  }
  return new Set(
    checked.filter((file) => file.changed).map((file) => file.path)
  )
}

const runSplitOff = ({
  workspaceRoot,
  workarea,
  path,
  indexPath,
  schema,
  backlog,
  readFromDisk,
  options,
  now
}) => {
  const plan = planSplitOff({
    backlog,
    workarea,
    themeIds: options.theme,
    branchPrefix:
      options.branchPrefix ?? defaultBranchPrefix(backlog, workarea),
    readWorkareaBacklog: readFromDisk,
    previousIndex: readIndex(indexPath),
    fingerprints: fingerprintsIn(workspaceRoot, workarea),
    at: now().toISOString()
  })
  if (plan.problems.length) {
    throw refuse(plan.problems, 'with the split already on disk')
  }
  const everySplit = [...plan.splits, ...plan.relinkedSplits]
  const reader = overlayReader({
    splits: everySplit,
    workarea,
    backlog: plan.backlog,
    readFromDisk
  })
  const leftProblems = checkBacklog(plan.backlog, schema, {
    readWorkareaBacklog: reader
  }).problems
  if (leftProblems.length) {
    throw refuse(leftProblems, `in the backlog ${path} would keep`)
  }
  const problems = splitProblems({
    splits: everySplit,
    schema,
    readWorkareaBacklog: reader
  })
  if (problems.length) throw refuse(problems, 'in the split backlogs')

  const splitPathOf = (split) => backlogPathFor(workspaceRoot, split.workarea)
  const changedPaths = plannedFiles(
    [
      { path, value: plan.backlog },
      ...everySplit.map((split) => ({
        path: splitPathOf(split),
        value: split.backlog
      })),
      { path: indexPath, value: plan.index }
    ],
    options.write
  )
  return {
    path,
    written: options.write,
    changed: changedPaths.has(path),
    index: { path: indexPath, changed: changedPaths.has(indexPath) },
    splitOff: plan.splits.map((split, position) => ({
      ...plan.pointers[position],
      path: splitPathOf(split),
      wave: split.backlog.parent.wave,
      kept: split.kept,
      removed: split.removed,
      changed: changedPaths.has(splitPathOf(split))
    })),
    relinked: relinkedFilesOf(plan.relinkedSplits, splitPathOf, changedPaths),
    rewired: plan.rewired,
    landingOrder: plan.index.landingOrder
  }
}

const relinkedFilesOf = (relinks, pathOf, changedPaths) =>
  relinks.map((relink) => ({
    workarea: relink.workarea,
    path: pathOf(relink),
    rows: relink.relinked,
    changed: changedPaths.has(pathOf(relink))
  }))

const runRelink = ({
  workspaceRoot,
  workarea,
  path,
  schema,
  backlog,
  readFromDisk,
  options
}) => {
  const relinks = planRelink({
    backlog,
    workarea,
    readWorkareaBacklog: readFromDisk
  })
  const reader = overlayReader({
    splits: relinks,
    workarea,
    backlog,
    readFromDisk
  })
  const problems = [
    ...checkBacklog(backlog, schema, { readWorkareaBacklog: reader }).problems,
    ...splitProblems({ splits: relinks, schema, readWorkareaBacklog: reader })
  ]
  if (problems.length) throw refuse(problems, 'after relinking')
  const pathOf = (relink) => backlogPathFor(workspaceRoot, relink.workarea)
  const changedPaths = plannedFiles(
    relinks.map((relink) => ({ path: pathOf(relink), value: relink.backlog })),
    options.write
  )
  return {
    path,
    written: options.write,
    relinked: relinkedFilesOf(relinks, pathOf, changedPaths)
  }
}

const requireSplitBacklog = (backlog, workarea) => {
  if (typeof backlog.theme === 'string') return
  throw new TimError(
    'USAGE',
    `--rows moves rows out of a theme's split backlog, and ${workarea} is not one. To split a whole theme off a themed backlog, give --theme.`
  )
}

const defaultMovedTitle = (backlog, branch) =>
  `Rows moved out of theme "${backlog.theme}" to build on ${branch}`

const runMoveRows = ({
  workspaceRoot,
  workarea,
  path,
  schema,
  backlog,
  readFromDisk,
  options,
  now
}) => {
  requireSplitBacklog(backlog, workarea)
  const sourceProblems = checkBacklog(backlog, schema, {
    readWorkareaBacklog: readFromDisk
  }).problems
  if (sourceProblems.length) throw refuse(sourceProblems, `in ${path}`)

  const parentWorkarea = backlog.parent.workarea
  const indexPath = themesIndexPathOf(workspaceRoot, parentWorkarea)
  const index = readIndex(indexPath)
  const branch =
    options.branch ??
    readFromDisk(themeWorkareaOf(parentWorkarea, options.to))?.branch ??
    defaultMovedBranch(backlog, options.to)
  const plan = planMoveRows({
    backlog,
    workarea,
    rowIds: options.rows,
    toTheme: options.to,
    branch,
    readWorkareaBacklog: readFromDisk,
    otherWorkareas: programmeWorkareasOf(
      parentWorkarea,
      readFromDisk(parentWorkarea),
      index
    ),
    at: now().toISOString()
  })
  const planned = new Map([
    [workarea, plan.backlog],
    [plan.workarea, plan.newBacklog],
    ...plan.relinks.map((relink) => [relink.workarea, relink.backlog])
  ])
  const reader = (other) => planned.get(other) ?? readFromDisk(other)
  const problems = [...planned].flatMap(([plannedWorkarea, plannedBacklog]) =>
    checkBacklog(plannedBacklog, schema, {
      readWorkareaBacklog: reader
    }).problems.map((problem) => `${plannedWorkarea}: ${problem}`)
  )
  if (problems.length) throw refuse(problems, 'after the move')

  const newPath = backlogPathFor(workspaceRoot, plan.workarea)
  const relinkPathOf = (relink) =>
    backlogPathFor(workspaceRoot, relink.workarea)
  const newIndex = index
    ? indexWithMovedRows({
        index,
        fromTheme: backlog.theme,
        fromWorkarea: workarea,
        rowsLeft: plan.backlog.increments.length,
        newBacklog: plan.newBacklog,
        movedIds: plan.pointer.increments,
        title:
          options.title ??
          (plan.reopened ? undefined : defaultMovedTitle(backlog, branch))
      })
    : null
  const changedPaths = plannedFiles(
    [
      { path, value: plan.backlog },
      { path: newPath, value: plan.newBacklog },
      ...plan.relinks.map((relink) => ({
        path: relinkPathOf(relink),
        value: relink.backlog
      })),
      ...(newIndex ? [{ path: indexPath, value: newIndex }] : [])
    ],
    options.write
  )
  return {
    path,
    written: options.write,
    changed: changedPaths.has(path),
    movedTo: {
      theme: options.to,
      workarea: plan.workarea,
      path: newPath,
      branch,
      rows: plan.pointer.increments,
      reopened: plan.reopened,
      changed: changedPaths.has(newPath)
    },
    index: newIndex
      ? { path: indexPath, changed: changedPaths.has(indexPath) }
      : null,
    moveRewired: plan.rewired,
    relinked: relinkedFilesOf(plan.relinks, relinkPathOf, changedPaths)
  }
}

const runMoveRowsInto = ({
  workspaceRoot,
  workarea,
  path,
  schema,
  backlog,
  readFromDisk,
  options,
  now
}) => {
  requireSplitBacklog(backlog, workarea)
  const sourceProblems = checkBacklog(backlog, schema, {
    readWorkareaBacklog: readFromDisk
  }).problems
  if (sourceProblems.length) throw refuse(sourceProblems, `in ${path}`)

  const parentWorkarea = backlog.parent.workarea
  const indexPath = themesIndexPathOf(workspaceRoot, parentWorkarea)
  const index = readIndex(indexPath)
  const plan = planMoveRowsInto({
    backlog,
    workarea,
    rowIds: options.rows,
    toTheme: options.into,
    readWorkareaBacklog: readFromDisk,
    otherWorkareas: programmeWorkareasOf(
      parentWorkarea,
      readFromDisk(parentWorkarea),
      index
    ),
    at: now().toISOString()
  })
  const planned = new Map([
    [workarea, plan.backlog],
    [plan.workarea, plan.targetBacklog],
    ...plan.relinks.map((relink) => [relink.workarea, relink.backlog])
  ])
  const reader = (other) => planned.get(other) ?? readFromDisk(other)
  const problems = [...planned].flatMap(([plannedWorkarea, plannedBacklog]) =>
    checkBacklog(plannedBacklog, schema, {
      readWorkareaBacklog: reader
    }).problems.map((problem) => `${plannedWorkarea}: ${problem}`)
  )
  if (problems.length) throw refuse(problems, 'after the move')

  const targetPath = backlogPathFor(workspaceRoot, plan.workarea)
  const relinkPathOf = (relink) =>
    backlogPathFor(workspaceRoot, relink.workarea)
  const newIndex = index
    ? indexWithRowsMovedInto({
        index,
        source: { theme: backlog.theme, workarea, backlog: plan.backlog },
        target: {
          theme: options.into,
          workarea: plan.workarea,
          backlog: plan.targetBacklog
        },
        rowIds: plan.pointer.increments
      })
    : null
  const changedPaths = plannedFiles(
    [
      { path, value: plan.backlog },
      { path: targetPath, value: plan.targetBacklog },
      ...plan.relinks.map((relink) => ({
        path: relinkPathOf(relink),
        value: relink.backlog
      })),
      ...(newIndex ? [{ path: indexPath, value: newIndex }] : [])
    ],
    options.write
  )
  return {
    path,
    written: options.write,
    changed: changedPaths.has(path),
    movedInto: {
      theme: options.into,
      workarea: plan.workarea,
      path: targetPath,
      branch: plan.targetBacklog.branch,
      rows: plan.pointer.increments,
      touchesGained: plan.touches.gained,
      touchesGivenUp: plan.touches.givenUp,
      changed: changedPaths.has(targetPath)
    },
    index: newIndex
      ? { path: indexPath, changed: changedPaths.has(indexPath) }
      : null,
    intoRewired: plan.rewired,
    relinked: relinkedFilesOf(plan.relinks, relinkPathOf, changedPaths)
  }
}

const runMoveRowsBack = ({
  workspaceRoot,
  workarea,
  path,
  schema,
  backlog,
  readFromDisk,
  options,
  now
}) => {
  requireSplitBacklog(backlog, workarea)
  const parentWorkarea = backlog.parent.workarea
  const indexPath = themesIndexPathOf(workspaceRoot, parentWorkarea)
  const index = readIndex(indexPath)
  const plan = planMoveRowsBack({
    backlog,
    workarea,
    rowIds: options.rows,
    fromTheme: options.backFrom,
    readWorkareaBacklog: readFromDisk,
    otherWorkareas: programmeWorkareasOf(
      parentWorkarea,
      readFromDisk(parentWorkarea),
      index
    ),
    at: now().toISOString()
  })
  const planned = new Map([
    [workarea, plan.backlog],
    [plan.workarea, plan.sourceBacklog],
    ...plan.relinks.map((relink) => [relink.workarea, relink.backlog])
  ])
  const reader = (other) => planned.get(other) ?? readFromDisk(other)
  const problems = [...planned].flatMap(([plannedWorkarea, plannedBacklog]) =>
    checkBacklog(plannedBacklog, schema, {
      readWorkareaBacklog: reader
    }).problems.map((problem) => `${plannedWorkarea}: ${problem}`)
  )
  if (problems.length) throw refuse(problems, 'after moving the rows back')

  const sourcePath = backlogPathFor(workspaceRoot, plan.workarea)
  const relinkPathOf = (relink) =>
    backlogPathFor(workspaceRoot, relink.workarea)
  const newIndex = index
    ? indexWithRowsMovedBack({
        index,
        home: {
          theme: backlog.theme,
          workarea,
          rows: plan.backlog.increments.length
        },
        source: {
          theme: options.backFrom,
          workarea: plan.workarea,
          rows: plan.sourceBacklog.increments.length
        },
        rowIds: plan.pointer.increments
      })
    : null
  const changedPaths = plannedFiles(
    [
      { path, value: plan.backlog },
      { path: sourcePath, value: plan.sourceBacklog },
      ...plan.relinks.map((relink) => ({
        path: relinkPathOf(relink),
        value: relink.backlog
      })),
      ...(newIndex ? [{ path: indexPath, value: newIndex }] : [])
    ],
    options.write
  )
  return {
    path,
    written: options.write,
    changed: changedPaths.has(path),
    movedBackFrom: {
      theme: options.backFrom,
      workarea: plan.workarea,
      path: sourcePath,
      rows: plan.pointer.increments,
      rowsLeft: plan.sourceBacklog.increments.length,
      changed: changedPaths.has(sourcePath)
    },
    index: newIndex
      ? { path: indexPath, changed: changedPaths.has(indexPath) }
      : null,
    backRewired: plan.rewired,
    relinked: relinkedFilesOf(plan.relinks, relinkPathOf, changedPaths)
  }
}

/**
 * Split a themed backlog into one backlog per theme, and index them. Checks
 * the parent first and every split backlog before writing any, and writes
 * only the files that change, and only with `write`.
 *
 * With `theme`, splits only those themes off, early: each one's backlog is
 * written as the full split would, its theme and rows leave the parent, and
 * the parent keeps a pointer to it in `splitOff`. The rest of the parent
 * stays as it is, to be ruled on and distilled again.
 *
 * With `relink`, splits nothing: it points every theme split off early that
 * waits on a row a later early split moved out of the parent at that row's
 * new workarea.
 *
 * With `rows` and `to`, given a theme's split backlog, moves those rows into
 * a new split backlog for theme `to`, on its own branch, and leaves a pointer
 * to them in `movedOut` ({@link planMoveRows}). The themes index gains the
 * new theme in the old one's wave.
 *
 * With `rows` and `into`, given a theme's split backlog, moves those rows into
 * the split backlog theme `into` already has, on that theme's branch
 * ({@link planMoveRowsInto}). The themes index updates both row counts and
 * code areas; each theme keeps its wave.
 *
 * With `rows` and `backFrom`, given the split backlog that moved rows out,
 * moves those rows back from theme `backFrom` ({@link planMoveRowsBack}). The
 * themes index updates both row counts, and a theme left with no rows leaves
 * the landing order.
 *
 * With `close`, given a themed backlog, closes those themes split off early,
 * whose branches have merged ({@link planCloseSplitOff}): each pointer gets
 * `closed`, loses `pickUp`, and lets go of every requirement changed since
 * the split or no longer to build.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.workarea
 * @param {{write: boolean, relink: boolean, theme: string[], close?: string[], branchPrefix: string|undefined, rows?: string[], to?: string, branch?: string, title?: string, backFrom?: string, into?: string}} args.options
 * @param {() => Date} [args.now] - The clock a split-off, moved-out or closed pointer's time is read from
 * @returns {object} What was, or would be, written
 * @throws {TimError} USAGE when the backlog has no themes or is itself a split, a theme cannot be split off or closed, or rows cannot be moved; LINT when it, or a split, is out of shape
 */
export const runSplit = ({
  workspaceRoot,
  workarea: rawWorkarea,
  options,
  now = () => new Date()
}) => {
  const workarea = normaliseWorkarea(rawWorkarea)
  const path = backlogPathFor(workspaceRoot, workarea)
  const schema = loadBacklogSchema(workspaceRoot)
  const backlog = readJsonFile(path)
  const readFromDisk = workareaBacklogReader(workspaceRoot)
  if (options.into !== undefined) {
    return runMoveRowsInto({
      workspaceRoot,
      workarea,
      path,
      schema,
      backlog,
      readFromDisk,
      options,
      now
    })
  }
  if (options.backFrom !== undefined) {
    return runMoveRowsBack({
      workspaceRoot,
      workarea,
      path,
      schema,
      backlog,
      readFromDisk,
      options,
      now
    })
  }
  if (options.rows?.length) {
    return runMoveRows({
      workspaceRoot,
      workarea,
      path,
      schema,
      backlog,
      readFromDisk,
      options,
      now
    })
  }
  requireThemedParent(backlog, workarea)
  if (options.close?.length) {
    return runClose({
      workspaceRoot,
      workarea,
      path,
      schema,
      backlog,
      readFromDisk,
      options,
      now
    })
  }
  if (options.relink) {
    return runRelink({
      workspaceRoot,
      workarea,
      path,
      schema,
      backlog,
      readFromDisk,
      options
    })
  }

  const parentProblems = checkBacklog(backlog, schema, {
    readWorkareaBacklog: readFromDisk
  }).problems
  if (parentProblems.length) throw refuse(parentProblems, `in ${path}`)

  const indexPath = themesIndexPathOf(workspaceRoot, workarea)
  if (options.theme.length) {
    return runSplitOff({
      workspaceRoot,
      workarea,
      path,
      indexPath,
      schema,
      backlog,
      readFromDisk,
      options,
      now
    })
  }
  const plan = planSplit({
    backlog,
    workarea,
    branchPrefix:
      options.branchPrefix ?? defaultBranchPrefix(backlog, workarea),
    readWorkareaBacklog: readFromDisk,
    previousIndex: readIndex(indexPath)
  })
  if (plan.problems.length) {
    throw refuse(plan.problems, 'with the split already on disk')
  }
  const problems = splitProblems({
    splits: plan.splits,
    schema,
    readWorkareaBacklog: overlayReader({
      splits: plan.splits,
      workarea,
      backlog,
      readFromDisk
    })
  })
  if (problems.length) throw refuse(problems, 'in the split backlogs')

  const changedPaths = plannedFiles(
    [
      ...plan.splits.map((split) => ({
        path: backlogPathFor(workspaceRoot, split.workarea),
        value: split.backlog
      })),
      { path: indexPath, value: plan.index }
    ],
    options.write
  )

  return {
    path,
    written: options.write,
    index: { path: indexPath, changed: changedPaths.has(indexPath) },
    themes: plan.splits.map((split) => {
      const splitPath = backlogPathFor(workspaceRoot, split.workarea)
      return {
        id: split.theme,
        workarea: split.workarea,
        path: splitPath,
        branch: split.backlog.branch,
        wave: split.backlog.parent.wave,
        rows: split.backlog.increments.length,
        kept: split.kept,
        removed: split.removed,
        changed: changedPaths.has(splitPath)
      }
    }),
    landingOrder: plan.index.landingOrder,
    crossThemeDependencies: plan.index.crossThemeDependencies,
    unthemed: plan.index.unthemed,
    splitOff: splitOffOf(backlog).map((pointer) => ({
      id: pointer.theme,
      workarea: pointer.workarea,
      branch: pointer.branch
    }))
  }
}

const describeTheme = (result, id) => {
  const theme = result.themes.find((candidate) => candidate.id === id)
  if (theme) return `${theme.id} (${theme.rows} rows, ${theme.workarea})`
  const splitOff = result.splitOff.find((candidate) => candidate.id === id)
  return `${id} (split off early, on ${splitOff?.branch ?? 'its own branch'})`
}

const describeWave = (result, wave) =>
  `  wave ${wave.wave}: ${wave.themes
    .map((id) => describeTheme(result, id))
    .join(', ')}`

const writeLine = (files, written) => {
  const changed = files.filter((file) => file.changed)
  if (!changed.length) {
    return 'Nothing changed: the split on disk is already up to date.'
  }
  if (written) return `Wrote ${changed.length} files.`
  return `${changed.length} files would change. Add --write to write them.`
}

const splitOffLine = (result) =>
  result.splitOff.length
    ? [
        `Left out ${countOf(result.splitOff.length, 'theme')} already split off, which build on their own branches: ${result.splitOff.map((theme) => `${theme.id} (${theme.branch})`).join(', ')}.`
      ]
    : []

const renderFullSplit = (result) =>
  [
    `${result.themes.length} themes, landing in ${result.landingOrder.length} waves. Themes in one wave build in parallel.`,
    ...result.landingOrder.map((wave) => describeWave(result, wave)),
    ...splitOffLine(result),
    `${result.crossThemeDependencies.length} rows depend on a row in another theme or in none.`,
    writeLine([result.index, ...result.themes], result.written)
  ].join('\n')

const describeSplitOff = (theme) =>
  `Theme "${theme.theme}" (${countOf(theme.increments.length, 'row')}, ${countOf(theme.requirements.length, 'requirement')}) moves to ${theme.workarea}, to build on ${theme.branch}.`

const describeWaits = (entries, heading, none) =>
  entries.length
    ? [
        heading,
        ...entries.map(
          (entry) =>
            `  ${entry.id} waits for ${entry.dependsOn} in ${entry.workarea}`
        )
      ]
    : [none]

const renderSplitOff = (result) =>
  [
    ...result.splitOff.map(describeSplitOff),
    `The main backlog no longer has ${result.splitOff.length === 1 ? 'this theme or its rows' : 'these themes or their rows'}. It keeps a pointer to each in "splitOff", so a re-distil does not draft them again.`,
    ...describeWaits(
      result.rewired.left,
      'Rows left in the main backlog that now wait for a row in a split backlog:',
      'No row left in the main backlog waits for a row that moved.'
    ),
    ...describeWaits(
      result.rewired.moved,
      'Rows that moved that wait for a row in another backlog:',
      'No row that moved waits for a row in another backlog.'
    ),
    ...describeRelinks(result.rewired.relinked),
    writeLine(
      [
        { changed: result.changed },
        result.index,
        ...result.splitOff,
        ...result.relinked
      ],
      result.written
    )
  ].join('\n')

const describeRelinks = (
  relinked,
  heading = 'Rows that now wait for a row where an early split moved it:'
) =>
  relinked.length
    ? [
        heading,
        ...relinked.map(
          (entry) =>
            `  ${entry.id} waits for ${entry.dependsOn} in ${entry.workarea}`
        )
      ]
    : []

const renderRelink = (result) => {
  const rows = result.relinked.flatMap((file) => file.rows)
  if (!rows.length) {
    return 'No theme split off early waits on a row another split has moved.'
  }
  return [
    ...describeRelinks(rows),
    writeLine(result.relinked, result.written)
  ].join('\n')
}

const describeDropped = (dropped) =>
  dropped.length
    ? [
        'Dependencies dropped because the row is already done, so the new branch has it:',
        ...dropped.map(
          (entry) => `  ${entry.id} no longer waits for ${entry.dependsOn}`
        )
      ]
    : []

const renderMoveRows = (result) =>
  [
    `${countOf(result.movedTo.rows.length, 'row')} (${result.movedTo.rows.join(', ')}) move to ${result.movedTo.workarea}, theme "${result.movedTo.theme}", to build on ${result.movedTo.branch}.`,
    ...(result.movedTo.reopened
      ? [
          'That backlog moved rows back here before. The rows go in after its own rows, and its "movedBack" pointer no longer names them.'
        ]
      : []),
    'The backlog they leave keeps a pointer to them in "movedOut", so nothing drafts them again.',
    ...describeWaits(
      result.moveRewired.left,
      'Rows left behind that now wait for a moved row:',
      'No row left behind waits for a moved row.'
    ),
    ...describeWaits(
      result.moveRewired.moved,
      'Moved rows that wait for a row left behind:',
      'No moved row waits for a row left behind.'
    ),
    ...describeDropped(result.moveRewired.dropped),
    ...describeRelinks(
      result.moveRewired.relinked,
      'Rows in other backlogs that now wait for a moved row in its new workarea:'
    ),
    writeLine(
      [
        { changed: result.changed },
        result.movedTo,
        ...(result.index ? [result.index] : []),
        ...result.relinked
      ],
      result.written
    )
  ].join('\n')

const describeTouches = (touches, heading) =>
  touches.length ? [heading, ...touches.map((touch) => `  ${touch}`)] : []

const describeJoined = (joined) =>
  joined.length
    ? [
        'Waits between the two backlogs that are now in one backlog:',
        ...joined.map(
          (entry) =>
            `  ${entry.id} waits for ${entry.dependsOn} in this backlog`
        )
      ]
    : []

const renderMoveRowsInto = (result) =>
  [
    `${countOf(result.movedInto.rows.length, 'row')} (${result.movedInto.rows.join(', ')}) move into ${result.movedInto.workarea}, theme "${result.movedInto.theme}", to build on ${result.movedInto.branch}.`,
    'The backlog they leave keeps a pointer to them in "movedOut", so nothing drafts them again.',
    ...describeTouches(
      result.movedInto.touchesGained,
      `Code areas theme "${result.movedInto.theme}" takes on:`
    ),
    ...describeTouches(
      result.movedInto.touchesGivenUp,
      'Code areas the backlog they leave gives up:'
    ),
    ...describeJoined(result.intoRewired.joined),
    ...describeWaits(
      result.intoRewired.left,
      'Rows left behind that now wait for a moved row:',
      'No row left behind waits for a moved row.'
    ),
    ...describeWaits(
      result.intoRewired.moved,
      'Moved rows that wait for a row left behind:',
      'No moved row waits for a row left behind.'
    ),
    ...describeRelinks(
      result.intoRewired.relinked,
      'Rows in other backlogs that now wait for a moved row in its new workarea:'
    ),
    writeLine(
      [
        { changed: result.changed },
        result.movedInto,
        ...(result.index ? [result.index] : []),
        ...result.relinked
      ],
      result.written
    )
  ].join('\n')

const describeLeftAway = (movedBackFrom) =>
  movedBackFrom.rowsLeft
    ? `${movedBackFrom.workarea} keeps ${countOf(movedBackFrom.rowsLeft, 'row')} to build on its own branch.`
    : `${movedBackFrom.workarea} has no rows left, so nothing builds there. Theme "${movedBackFrom.theme}" leaves the landing order.`

const renderMoveRowsBack = (result) =>
  [
    `${countOf(result.movedBackFrom.rows.length, 'row')} (${result.movedBackFrom.rows.join(', ')}) move back from theme "${result.movedBackFrom.theme}" to this backlog, with every field they had.`,
    describeLeftAway(result.movedBackFrom),
    'The backlog they leave keeps a pointer to them in "movedBack", so neither machine builds them twice.',
    ...describeWaits(
      result.backRewired.home,
      'Rows here that now wait for a returning row in this backlog:',
      'No row here waited for a returning row.'
    ),
    ...describeWaits(
      result.backRewired.away,
      'Rows left away that now wait for a returning row here:',
      'No row left away waits for a returning row.'
    ),
    ...describeRelinks(
      result.backRewired.relinked,
      'Rows in other backlogs that now wait for a returning row here:'
    ),
    writeLine(
      [
        { changed: result.changed },
        result.movedBackFrom,
        ...(result.index ? [result.index] : []),
        ...result.relinked
      ],
      result.written
    )
  ].join('\n')

const describeClosed = (theme) =>
  [
    `Theme "${theme.theme}" (${theme.branch}) is closed on ${theme.closed}: it takes no new work.`,
    theme.released.length
      ? `  It lets go of ${theme.released.join(', ')}.`
      : '  It lets go of nothing: every requirement it holds is as it was split off.',
    ...(theme.toBuild.length
      ? [
          `  Still to build, so the next re-distil gives each a row in the main backlog: ${theme.toBuild.join(', ')}.`
        ]
      : [])
  ].join('\n')

const renderClose = (result) =>
  [
    ...result.closed.map(describeClosed),
    writeLine([{ changed: result.changed }], result.written)
  ].join('\n')

const renderSplit = (result) => {
  if (result.closed) return renderClose(result)
  if (result.movedInto) return renderMoveRowsInto(result)
  if (result.movedBackFrom) return renderMoveRowsBack(result)
  if (result.movedTo) return renderMoveRows(result)
  if (result.rewired) return renderSplitOff(result)
  if (result.relinked) return renderRelink(result)
  return renderFullSplit(result)
}

const collect = (value, previous) => previous.concat([value])

export const register = (backlog, { timVersion }) => {
  backlog
    .command('split <workarea>')
    .description(
      "Split a themed backlog into one backlog per theme, under <workarea>/themes/<theme id>/, and write themes.json with the landing order. A dependsOn on another theme's row becomes an externalDependsOn. Checks every split backlog first. With --theme, splits only that theme off, early: its rows leave the main backlog, which keeps a pointer to them in splitOff. With --rows and --to, given a theme's split backlog, moves those rows into a new theme's backlog beside it, or into a theme's backlog that moved rows back, to build on a second machine: the old backlog keeps a pointer to them in movedOut. With --rows and --into, given a theme's split backlog, moves those rows into another theme's split backlog that is already there, to build on that theme's branch: the old backlog keeps a pointer to them in movedOut, and the code areas the rows name move with them. With --rows and --back-from, given the backlog that moved rows out, moves them back from that theme so this machine builds them: the theme they leave keeps a pointer to them in movedBack. With --close, given the main backlog, closes a theme split off early once its branch has merged: its pointer takes the date, loses pickUp, and lets go of every requirement changed since the split or no longer to build, so a re-distil gives the ones still to build a row in the main backlog. A dry run unless given --write"
    )
    .addHelpText(
      'after',
      '\nExamples:\n' +
        '  tim backlog split shared/my-programme --json\n' +
        '  tim backlog split shared/my-programme --write --json\n' +
        '  tim backlog split shared/my-programme --branch-prefix feat/EUDPA-123-plants --write\n' +
        '  tim backlog split shared/my-programme --theme origin-pages --json\n' +
        '  tim backlog split shared/my-programme --theme origin-pages --write --json\n' +
        '  tim backlog split shared/my-programme --relink --write --json\n' +
        '  tim backlog split shared/my-programme/themes/origin-pages --rows inc-004,inc-007 --to origin-pages-b --json\n' +
        '  tim backlog split shared/my-programme/themes/origin-pages --rows inc-004,inc-007 --to origin-pages-b --branch feat/EUDPA-123-origin-pages-b --write --json\n' +
        '  tim backlog split shared/my-programme/themes/origin-pages --rows inc-004,inc-007 --back-from origin-pages-b --json\n' +
        '  tim backlog split shared/my-programme/themes/origin-pages --rows inc-004,inc-007 --back-from origin-pages-b --write --json\n' +
        '  tim backlog split shared/my-programme/themes/origin-pages --rows inc-004,inc-007 --into documents --json\n' +
        '  tim backlog split shared/my-programme/themes/origin-pages --rows inc-004,inc-007 --into documents --write --json\n' +
        '  tim backlog split shared/my-programme --close origin-pages --json\n' +
        '  tim backlog split shared/my-programme --close origin-pages --close documents --write --json\n' +
        'With --close, a closed theme takes no new work: a new or changed requirement in its code gets a row in the main backlog.\n' +
        'A theme left in "themes" may then touch its code. Run it once the theme\'s branch has merged.\n' +
        'With --back-from, each row keeps every field and its status, and goes back before the first row here that waits for it.\n' +
        'The movedOut pointer loses the rows and is dropped once empty. A theme left with no rows leaves the landing order in themes.json.\n' +
        'With --rows, a moved row stops waiting for a row left behind that is done, because the new branch is cut from the old one.\n' +
        'With --to naming a theme that moved rows back here with --back-from, the rows go into its backlog again, after its own rows,\n' +
        'on its branch, and its movedBack pointer stops naming them. The pointer is dropped once it names no row.\n' +
        'Any other dependency between the two backlogs becomes an externalDependsOn, and every other backlog in the programme\n' +
        'that waits for a moved row is pointed at its new workarea.\n' +
        'With --into, the rows join a theme that already has a backlog, on its branch, before its first row that waits for them.\n' +
        'A wait between the two backlogs becomes a dependsOn, and a moved row keeps waiting, through externalDependsOn, for every\n' +
        'row left behind it waited for, done or not, because that branch is not cut from this one. That backlog takes on the repos\n' +
        'and the code areas the rows name that it does not hold yet; this one gives up each code area only the moved rows named.\n' +
        'Each theme keeps its wave and the themes it lands after in themes.json.\n' +
        'Exits 1, writing nothing, when the backlog or any split backlog is out of shape.\n' +
        'Exits 2 when --theme names a theme the backlog does not have, or one already split off,\n' +
        'or when --rows names a row the backlog does not have, or one that is not todo or blocked,\n' +
        "or when --to names a theme with a backlog that moved no rows back here, or --branch is not that backlog's branch,\n" +
        "or when --into names this backlog's own theme, a theme with no split backlog, or one that already has a row id of --rows,\n" +
        'or when --back-from names a theme this backlog moved no rows to, or one of --rows did not move there,\n' +
        'or when --close names a theme not split off, one already closed, one whose backlog still has a todo row,\n' +
        'or the workarea has no distil/requirements.json to compare against.'
    )
    .option('--write', 'Write the split backlogs and themes.json')
    .option(
      '--relink',
      'Split nothing. Point each theme split off early at the new workarea of any row it waits on that a later early split moved'
    )
    .option(
      '--theme <id>',
      'Split only this theme off, early, and take it and its rows out of the main backlog. Give it more than once for more than one theme',
      collect,
      []
    )
    .option(
      '--close <theme id>',
      'Close this theme split off early, once its branch has merged, so it takes no new work. Give it more than once for more than one theme',
      collect,
      []
    )
    .option(
      '--branch-prefix <prefix>',
      'The part of each theme branch before its theme id. Default feat/NO_JIRA-<programme>'
    )
    .option(
      '--rows <ids>',
      "Move these rows, separated by commas, out of a theme's split backlog with --to or --into, or back into it with --back-from",
      collect,
      []
    )
    .option(
      '--to <theme id>',
      'The theme the --rows move to: a new one, written to <parent>/themes/<theme id>/, or one that moved rows back here'
    )
    .option(
      '--branch <name>',
      "The branch the new theme builds on. Default the split backlog's branch with its theme id swapped for --to"
    )
    .option('--title <text>', "The new theme's title in themes.json")
    .option(
      '--back-from <theme id>',
      'Move the --rows back from this theme, which this backlog moved them to with --to'
    )
    .option(
      '--into <theme id>',
      "Move the --rows into this theme's split backlog, which is already there, to build on its branch"
    )
    .action(
      makeBacklogAction({
        run: ({ workspaceRoot, args }, opts) =>
          runSplit({
            workspaceRoot,
            workarea: args[0],
            options: parseSplitOpts(opts)
          }),
        renderText: renderSplit,
        timVersion
      })
    )
}
