import { posix } from 'node:path'
import { TimError } from '../errors.js'
import { relinkOf } from './move-rows.js'
import { movedOutOf } from './split-off.js'
import {
  UNBUILT_STATUSES,
  parseTouch,
  themeWorkareaOf,
  touchCovers,
  touchesOverlap
} from './themes.js'

const BACKLOG_FILE = 'backlog.json'

const isText = (value) => typeof value === 'string' && value.trim() !== ''

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

const asList = (value) => {
  if (value === undefined || value === null) return []
  return Array.isArray(value) ? value : [value]
}

const rowsOf = (backlog) =>
  Array.isArray(backlog?.increments) ? backlog.increments : []

const unique = (values) => [...new Set(values)]

const withoutField = (object, field) =>
  Object.fromEntries(Object.entries(object).filter(([key]) => key !== field))

const withExternalDependsOn = (row, entries) =>
  entries.length
    ? { ...row, externalDependsOn: entries }
    : withoutField(row, 'externalDependsOn')

const refuseTarget = ({ backlog, toTheme, target }) => {
  if (toTheme === backlog.theme) {
    throw new TimError(
      'USAGE',
      `--into names this backlog's own theme, "${toTheme}". Give the theme whose backlog the rows join.`
    )
  }
  if (!target.backlog) {
    throw new TimError(
      'USAGE',
      `${target.workarea} has no backlog.json, so nothing was moved. To start a new theme there, give --to.`
    )
  }
  if (target.backlog.theme !== toTheme) {
    throw new TimError(
      'USAGE',
      `${target.workarea} is not theme "${toTheme}"'s split backlog, so nothing was moved.`
    )
  }
}

const refuseRows = ({ backlog, rowIds }) => {
  const rows = new Map(rowsOf(backlog).map((row) => [row.id, row]))
  const missing = rowIds.filter((id) => !rows.has(id))
  if (missing.length) {
    throw new TimError(
      'USAGE',
      `The backlog has no ${missing.join(', ')}, so nothing was moved.`
    )
  }
  const built = rowIds.filter(
    (id) => !UNBUILT_STATUSES.has(rows.get(id).status)
  )
  if (built.length) {
    throw new TimError(
      'USAGE',
      `${built.map((id) => `${id} is ${rows.get(id).status}`).join(', ')}. Only a todo or blocked row moves: a row built or set aside stays where it was built.`
    )
  }
}

const refuseReusedIds = ({ target, rowIds }) => {
  const taken = new Set(rowsOf(target.backlog).map((row) => row.id))
  const reused = rowIds.filter((id) => taken.has(id))
  if (reused.length) {
    throw new TimError(
      'USAGE',
      `${target.workarea} already has ${reused.join(', ')}, so nothing was moved.`
    )
  }
}

const joiningRowOf = ({ row, moving, source, target }) => {
  const external = asList(row.externalDependsOn)
  const fromTarget = external
    .filter((entry) => entry?.workarea === target.workarea)
    .map((entry) => entry.id)
  const dependsOn = asList(row.dependsOn)
  const leftInSource = dependsOn
    .filter((id) => !moving.has(id))
    .map((id) => ({ workarea: source.workarea, id }))
  return withExternalDependsOn(
    {
      ...row,
      ...(row.theme === undefined ? {} : { theme: target.theme }),
      dependsOn: unique([
        ...dependsOn.filter((id) => moving.has(id)),
        ...fromTarget
      ])
    },
    [
      ...external.filter((entry) => entry?.workarea !== target.workarea),
      ...leftInSource
    ]
  )
}

const targetRowOf = ({ row, isJoining }) => {
  const external = asList(row.externalDependsOn)
  const joining = external.filter(isJoining)
  if (!joining.length) return row
  return withExternalDependsOn(
    {
      ...row,
      dependsOn: unique([
        ...asList(row.dependsOn),
        ...joining.map((entry) => entry.id)
      ])
    },
    external.filter((entry) => !isJoining(entry))
  )
}

const leftRowOf = ({ row, moving, target }) => {
  const dependsOn = asList(row.dependsOn)
  const crossing = dependsOn.filter((id) => moving.has(id))
  if (!crossing.length) return row
  return {
    ...row,
    dependsOn: dependsOn.filter((id) => !moving.has(id)),
    externalDependsOn: [
      ...asList(row.externalDependsOn),
      ...crossing.map((id) => ({ workarea: target.workarea, id }))
    ]
  }
}

const withJoiningRows = (targetRows, joiningRows, moving) => {
  const firstWaiting = targetRows.findIndex((row) =>
    asList(row.dependsOn).some((id) => moving.has(id))
  )
  const at = firstWaiting === -1 ? targetRows.length : firstWaiting
  return [...targetRows.slice(0, at), ...joiningRows, ...targetRows.slice(at)]
}

const touchesOfRows = (rows) =>
  unique(rows.flatMap((row) => asList(row.touches).filter(isText)))

const parsedTouches = (touches) =>
  touches.map((touch) => parseTouch(touch)).filter(Boolean)

/**
 * The code areas the moving rows name that the target theme does not already
 * hold, inside one of its own areas or as one of them.
 *
 * @param {string[]} targetTouches
 * @param {object[]} movingRows
 * @returns {string[]}
 */
export const touchesGained = (targetTouches, movingRows) => {
  const held = parsedTouches(targetTouches)
  return touchesOfRows(movingRows).filter((touch) => {
    const parsed = parseTouch(touch)
    return parsed && !held.some((outer) => touchCovers(outer, parsed))
  })
}

/**
 * The source theme's code areas that only the moving rows named: each one a
 * moving row names, that no row left in the source overlaps.
 *
 * @param {string[]} sourceTouches
 * @param {object[]} movingRows
 * @param {object[]} leftRows
 * @returns {string[]}
 */
export const touchesGivenUp = (sourceTouches, movingRows, leftRows) => {
  const named = new Set(touchesOfRows(movingRows))
  const stillNamed = parsedTouches(touchesOfRows(leftRows))
  return sourceTouches.filter((touch) => {
    const parsed = parseTouch(touch)
    return (
      named.has(touch) &&
      parsed &&
      !stillNamed.some((other) => touchesOverlap(other, parsed))
    )
  })
}

const reposJoined = (targetRepos, sourceRepos, rows) => {
  if (!isPlainObject(sourceRepos)) return targetRepos
  const used = new Set(rows.flatMap((row) => asList(row.repos)))
  const gained = Object.keys(sourceRepos).filter(
    (key) => used.has(key) && !(key in (targetRepos ?? {}))
  )
  return {
    ...targetRepos,
    ...Object.fromEntries(gained.map((key) => [key, sourceRepos[key]]))
  }
}

const withTouches = (backlog, touches) =>
  Array.isArray(backlog.touches) ? { ...backlog, touches } : backlog

const pointerOf = ({ source, target, rows, at }) => ({
  theme: target.theme,
  branch: target.backlog.branch,
  workarea: target.workarea,
  backlog: posix.join(
    posix.relative(source.workarea, target.workarea),
    BACKLOG_FILE
  ),
  increments: rows.map((row) => row.id),
  requirements: unique(
    rows.flatMap((row) => asList(row.requirements).filter(isText))
  ),
  at
})

const withPointer = (backlog, pointer) => {
  const pointers = movedOutOf(backlog)
  const earlier = pointers.find(
    (candidate) => candidate.theme === pointer.theme
  )
  if (!earlier) return [...pointers, pointer]
  return pointers.map((candidate) =>
    candidate === earlier
      ? {
          ...earlier,
          increments: unique([
            ...asList(earlier.increments),
            ...pointer.increments
          ]),
          requirements: unique([
            ...asList(earlier.requirements),
            ...pointer.requirements
          ]),
          at: pointer.at
        }
      : candidate
  )
}

const waitsOn = ({ rows, isCrossing, workarea }) =>
  rows.flatMap((row) =>
    asList(row.dependsOn)
      .filter(isCrossing)
      .map((id) => ({ id: row.id, dependsOn: id, workarea }))
  )

const joinedWaits = ({ targetRows, movingRows, isJoining, target }) => [
  ...targetRows.flatMap((row) =>
    asList(row.externalDependsOn)
      .filter(isJoining)
      .map((entry) => ({ id: row.id, dependsOn: entry.id }))
  ),
  ...movingRows.flatMap((row) =>
    asList(row.externalDependsOn)
      .filter((entry) => entry?.workarea === target.workarea)
      .map((entry) => ({ id: row.id, dependsOn: entry.id }))
  )
]

/**
 * Plan moving some rows of a split backlog into another theme's split backlog
 * that is already there, so that theme's machine builds them on its own
 * branch. Writes nothing.
 *
 * Each row keeps every field and its status, takes the target's theme, and
 * goes before the first target row that waits for it. A dependency between
 * the two backlogs that was an `externalDependsOn` becomes a `dependsOn`, both
 * ways. A moved row's dependency on a row left behind becomes an
 * `externalDependsOn` on the old workarea, done or not, because the target's
 * branch is not cut from the old one; a row left behind that waited for a
 * moved row gets one on the target. The target's envelope gains the repos the
 * moved rows use and the code areas they name that it does not already hold;
 * the old envelope gives up each code area only the moved rows named. The old
 * backlog keeps a pointer to the rows in `movedOut`, joined to any earlier
 * pointer to the same theme. Every other backlog given that waits for a moved
 * row is pointed at the target.
 *
 * @param {object} args
 * @param {object} args.backlog - The split backlog the rows leave, already checked, with `theme`
 * @param {string} args.workarea - Its workarea, normalised
 * @param {string[]} args.rowIds - The rows to move, each todo or blocked
 * @param {string} args.toTheme - The theme whose split backlog they join
 * @param {(workarea: string) => object|null} args.readWorkareaBacklog - Reads any backlog on disk
 * @param {string[]} args.otherWorkareas - The programme's other backlogs, to point at the rows' new home
 * @param {string} args.at - When the rows moved, as an ISO 8601 time
 * @returns {{workarea: string, backlog: object, targetBacklog: object, pointer: object, relinks: object[], touches: {gained: string[], givenUp: string[]}, rewired: {left: object[], moved: object[], joined: object[], relinked: object[]}}}
 * @throws {TimError} USAGE when the theme is the backlog's own or has no split backlog, a row is not there, is not todo or blocked, or its id is taken in the target
 */
export const planMoveRowsInto = ({
  backlog,
  workarea,
  rowIds,
  toTheme,
  readWorkareaBacklog,
  otherWorkareas,
  at
}) => {
  const targetWorkarea = themeWorkareaOf(backlog.parent.workarea, toTheme)
  const target = {
    theme: toTheme,
    workarea: targetWorkarea,
    backlog: readWorkareaBacklog(targetWorkarea)
  }
  refuseTarget({ backlog, toTheme, target })
  refuseRows({ backlog, rowIds })
  refuseReusedIds({ target, rowIds })

  const source = { workarea, backlog }
  const moving = new Set(rowIds)
  const rows = rowsOf(backlog)
  const movingRows = rows.filter((row) => moving.has(row.id))
  const leftRows = rows.filter((row) => !moving.has(row.id))
  const isJoining = (entry) =>
    entry?.workarea === workarea && moving.has(entry.id)
  const targetRows = rowsOf(target.backlog)
  const gained = touchesGained(asList(target.backlog.touches), movingRows)
  const givenUp = touchesGivenUp(asList(backlog.touches), movingRows, leftRows)
  const pointer = pointerOf({ source, target, rows: movingRows, at })
  const relinks = unique(otherWorkareas)
    .filter((other) => other !== workarea && other !== targetWorkarea)
    .flatMap((other) => {
      const otherBacklog = readWorkareaBacklog(other)
      return otherBacklog
        ? relinkOf({
            workarea: other,
            backlog: otherBacklog,
            isStale: isJoining,
            target: targetWorkarea
          })
        : []
    })
  const targetEnvelope = withoutField(target.backlog, 'increments')
  const sourceEnvelope = withoutField(
    withoutField(backlog, 'increments'),
    'movedOut'
  )
  return {
    workarea: targetWorkarea,
    backlog: {
      ...withTouches(
        sourceEnvelope,
        asList(backlog.touches).filter((touch) => !givenUp.includes(touch))
      ),
      movedOut: withPointer(backlog, pointer),
      increments: leftRows.map((row) => leftRowOf({ row, moving, target }))
    },
    targetBacklog: {
      ...withTouches(targetEnvelope, [
        ...asList(target.backlog.touches),
        ...gained
      ]),
      ...(target.backlog.repos === undefined
        ? {}
        : {
            repos: reposJoined(target.backlog.repos, backlog.repos, movingRows)
          }),
      increments: withJoiningRows(
        targetRows.map((row) => targetRowOf({ row, isJoining })),
        movingRows.map((row) => joiningRowOf({ row, moving, source, target })),
        moving
      )
    },
    pointer,
    relinks,
    touches: { gained, givenUp },
    rewired: {
      left: waitsOn({
        rows: leftRows,
        isCrossing: (id) => moving.has(id),
        workarea: targetWorkarea
      }),
      moved: waitsOn({
        rows: movingRows,
        isCrossing: (id) => !moving.has(id),
        workarea
      }),
      joined: joinedWaits({ targetRows, movingRows, isJoining, target }),
      relinked: relinks.flatMap((relink) => relink.relinked)
    }
  }
}

const touchesFor = (entry, touches) =>
  touches.has(entry?.id) && Array.isArray(entry.touches)
    ? { ...entry, touches: touches.get(entry.id) }
    : entry

const relinkIndexEnd = ({ end, moving, from, toTheme, target }) =>
  isPlainObject(end) && end.workarea === from && moving.has(end.id)
    ? { ...end, theme: toTheme, workarea: target }
    : end

/**
 * The themes index after rows moved from one split theme into another that
 * was already there: both entries' row counts and code areas, and every
 * cross-theme dependency on a moved row pointed at its new workarea. Each
 * theme keeps its wave and the themes it lands after.
 *
 * @param {object} args
 * @param {object} args.index - The themes.json on disk
 * @param {{theme: string, workarea: string, backlog: object}} args.source - The backlog the rows left, as planned
 * @param {{theme: string, workarea: string, backlog: object}} args.target - The backlog the rows joined, as planned
 * @param {string[]} args.rowIds - The rows that moved
 * @returns {object}
 */
export const indexWithRowsMovedInto = ({ index, source, target, rowIds }) => {
  const moving = new Set(rowIds)
  const counts = new Map([
    [source.theme, rowsOf(source.backlog).length],
    [target.theme, rowsOf(target.backlog).length]
  ])
  const touches = new Map(
    [source, target]
      .filter((side) => Array.isArray(side.backlog.touches))
      .map((side) => [side.theme, side.backlog.touches])
  )
  const relinkEnd = (end) =>
    relinkIndexEnd({
      end,
      moving,
      from: source.workarea,
      toTheme: target.theme,
      target: target.workarea
    })
  return {
    ...index,
    themes: asList(index.themes).map((entry) =>
      touchesFor(
        counts.has(entry?.id)
          ? { ...entry, rows: counts.get(entry.id) }
          : entry,
        touches
      )
    ),
    crossThemeDependencies: asList(index.crossThemeDependencies).map(
      (dependency) =>
        isPlainObject(dependency)
          ? {
              ...dependency,
              from: relinkEnd(dependency.from),
              to: relinkEnd(dependency.to)
            }
          : dependency
    )
  }
}
