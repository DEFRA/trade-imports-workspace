import { TimError } from '../errors.js'
import {
  isRequirementToBuild,
  releasedRequirementsOf
} from '../distil/split-off-standing.js'
import { isClosedPointer, splitOffOf } from './split-off.js'

const isText = (value) => typeof value === 'string' && value.trim() !== ''
const textsIn = (list) => (Array.isArray(list) ? list.filter(isText) : [])

const todoRowIdsOf = (backlog) =>
  (Array.isArray(backlog?.increments) ? backlog.increments : [])
    .filter((row) => (row?.status ?? 'todo') === 'todo')
    .map((row) => row.id)

const refusalOf = (themeId, pointer, splitBacklog) => {
  if (!pointer) return `The backlog has no theme "${themeId}" split off.`
  if (isClosedPointer(pointer)) {
    return `Theme "${themeId}" is already closed, on ${pointer.closed}.`
  }
  if (!splitBacklog) {
    return `Can't find theme "${themeId}"'s backlog in ${pointer.workarea}, so nothing shows its rows are built.`
  }
  const todo = todoRowIdsOf(splitBacklog)
  return todo.length
    ? `Theme "${themeId}" still has rows to build in ${pointer.workarea}: ${todo.join(', ')}. Build, defer or drop them, then close it.`
    : null
}

const keepOnly = (fingerprints, kept) => {
  const entries = Object.entries(fingerprints ?? {}).filter(([id]) =>
    kept.includes(id)
  )
  return entries.length ? { fingerprints: Object.fromEntries(entries) } : {}
}

const closedPointerOf = (pointer, released, closedOn) => {
  const { pickUp, fingerprints, ...fixed } = pointer
  const requirements = textsIn(pointer.requirements).filter(
    (id) => !released.includes(id)
  )
  return {
    ...fixed,
    requirements,
    ...keepOnly(fingerprints, requirements),
    closed: closedOn
  }
}

/**
 * Close themes split off early whose branches have merged. A closed theme
 * takes no new work: its pointer loses `pickUp`, and every requirement it
 * held that has changed since the split or is no longer to build, so a
 * main-backlog row covers what is still to build.
 *
 * @param {object} args
 * @param {object} args.backlog - The main backlog, with `splitOff`
 * @param {string[]} args.themeIds - The themes to close
 * @param {(workarea: string) => object|null} args.readWorkareaBacklog
 * @param {Map<string, object>} args.requirementsById - distil/requirements.json by id
 * @param {string} args.closedOn - Today, as YYYY-MM-DD
 * @returns {{backlog: object, closed: {theme: string, branch: string, workarea: string, closed: string, released: string[], toBuild: string[], kept: string[]}[]}}
 * @throws {TimError} USAGE when a theme is not split off, is already closed, has no backlog, or still has a todo row
 */
export const planCloseSplitOff = ({
  backlog,
  themeIds,
  readWorkareaBacklog,
  requirementsById,
  closedOn
}) => {
  const pointers = splitOffOf(backlog)
  const pointerOf = (themeId) =>
    pointers.find((pointer) => pointer.theme === themeId)
  const refusals = themeIds
    .map((themeId) => {
      const pointer = pointerOf(themeId)
      return refusalOf(
        themeId,
        pointer,
        pointer ? readWorkareaBacklog(pointer.workarea) : null
      )
    })
    .filter(Boolean)
  if (refusals.length) throw new TimError('USAGE', refusals.join('\n'))

  const closing = new Map(
    themeIds.map((themeId) => {
      const pointer = pointerOf(themeId)
      const released = releasedRequirementsOf(pointer, requirementsById)
      return [
        themeId,
        {
          released,
          pointer: closedPointerOf(pointer, released, closedOn)
        }
      ]
    })
  )
  const isStillToBuild = (id) =>
    requirementsById.has(id) && isRequirementToBuild(requirementsById.get(id))
  return {
    backlog: {
      ...backlog,
      splitOff: backlog.splitOff.map(
        (pointer) => closing.get(pointer?.theme)?.pointer ?? pointer
      )
    },
    closed: [...closing].map(([themeId, { released, pointer }]) => ({
      theme: themeId,
      branch: pointer.branch,
      workarea: pointer.workarea,
      closed: closedOn,
      released,
      toBuild: released.filter(isStillToBuild),
      kept: pointer.requirements
    }))
  }
}
