import { isClosedPointer, requirementsOfPointer } from '../backlog/split-off.js'
import { requirementFingerprintOf } from './files.js'

const isText = (value) => typeof value === 'string' && value.trim() !== ''
const textsIn = (list) => (Array.isArray(list) ? list.filter(isText) : [])

/**
 * Whether a requirement in distil/requirements.json still needs building:
 * adopted, and not already in place.
 *
 * @param {object} requirement
 * @returns {boolean}
 */
export const isRequirementToBuild = (requirement) =>
  requirement.status === 'adopted' && requirement.delta !== 'exists'

const isInPlace = (requirement) =>
  requirement?.status === 'adopted' && requirement.delta === 'exists'

const fingerprintChanged = (pointer, requirementsById) => (requirementId) => {
  const kept = pointer.fingerprints?.[requirementId]
  const requirement = requirementsById.get(requirementId)
  return (
    isText(kept) &&
    Boolean(requirement) &&
    requirementFingerprintOf(requirement) !== kept
  )
}

const heldListsOf = (pointer, requirementsById) => {
  const requirements = textsIn(pointer.requirements)
  const isStillToBuild = (requirementId) => {
    const requirement = requirementsById.get(requirementId)
    return Boolean(requirement) && isRequirementToBuild(requirement)
  }
  const nowInPlace = requirements.filter((requirementId) =>
    isInPlace(requirementsById.get(requirementId))
  )
  const noLongerToBuild = requirements.filter(
    (requirementId) =>
      !isStillToBuild(requirementId) && !nowInPlace.includes(requirementId)
  )
  const changed = requirements
    .filter(isStillToBuild)
    .filter(fingerprintChanged(pointer, requirementsById))
  return { requirements, nowInPlace, noLongerToBuild, changed }
}

/**
 * The requirements a split-off theme lets go of when its branch has merged:
 * each one it holds that has changed since the split or is no longer to
 * build, and each one handed to it to pick up. A closed theme takes no new
 * work, so the ones still to build need a row in the main backlog.
 *
 * @param {object} pointer - A `splitOff` pointer
 * @param {Map<string, object>} requirementsById - distil/requirements.json by id
 * @returns {string[]}
 */
export const releasedRequirementsOf = (pointer, requirementsById) => {
  const { changed, noLongerToBuild } = heldListsOf(pointer, requirementsById)
  return [
    ...new Set([...changed, ...noLongerToBuild, ...textsIn(pointer.pickUp)])
  ]
}

/**
 * The requirements a split-off theme still covers. An open theme covers
 * every one it holds. A closed theme covers only the ones it holds that have
 * not changed since the split: a main-backlog row covers the rest.
 *
 * @param {object} pointer - A `splitOff` pointer
 * @param {Map<string, object>} requirementsById - distil/requirements.json by id
 * @returns {string[]}
 */
export const heldRequirementsOf = (pointer, requirementsById) => {
  const held = requirementsOfPointer(pointer)
  if (!isClosedPointer(pointer)) return held
  const released = new Set(releasedRequirementsOf(pointer, requirementsById))
  return held.filter((requirementId) => !released.has(requirementId))
}

const openStandingOf = (pointer, lists, requirementsById) => {
  const pickUp = textsIn(pointer.pickUp)
  return {
    closed: null,
    pickUp,
    changed: lists.changed,
    noLongerToBuild: lists.noLongerToBuild,
    released: [],
    fingerprintsNow: Object.fromEntries(
      [...lists.changed, ...pickUp]
        .filter((requirementId) => requirementsById.has(requirementId))
        .map((requirementId) => [
          requirementId,
          requirementFingerprintOf(requirementsById.get(requirementId))
        ])
    )
  }
}

const closedStandingOf = (pointer, requirementsById) => ({
  closed: pointer.closed,
  pickUp: [],
  changed: [],
  noLongerToBuild: [],
  released: releasedRequirementsOf(pointer, requirementsById),
  fingerprintsNow: {}
})

/**
 * What each theme split off early holds, and what has happened to it since.
 * Each requirement it held lands in at most one list: `nowInPlace` when it
 * is now adopted as already in place, which is what a branch that built and
 * merged its rows leads to; `noLongerToBuild` when it is gone, a question or
 * out of scope; `changed` when it is still to build and its fingerprint
 * changed. `pickUp` lists the ones a re-distil handed it. The report hands
 * `pickUp`, `changed` and `noLongerToBuild` to the split branch; the main
 * report already lists what is in place. `fingerprintsNow` gives the current
 * fingerprint of each changed or picked-up requirement, which the pointer
 * takes once the branch has its rows, so the report stops listing it.
 *
 * A closed theme (its branch has merged) takes no new work: `pickUp`,
 * `changed` and `noLongerToBuild` are empty, and `released` lists what it
 * no longer covers, for a main-backlog row to build.
 *
 * @param {object} pointer - A `splitOff` pointer
 * @param {Map<string, object>} requirementsById - distil/requirements.json by id
 * @returns {{theme: string, branch: string, workarea: string, backlog: string, closed: string|null, requirements: string[], pickUp: string[], changed: string[], noLongerToBuild: string[], nowInPlace: string[], released: string[], fingerprintsNow: Record<string, string>}}
 */
export const splitOffStandingOf = (pointer, requirementsById) => {
  const lists = heldListsOf(pointer, requirementsById)
  const standing = isClosedPointer(pointer)
    ? closedStandingOf(pointer, requirementsById)
    : openStandingOf(pointer, lists, requirementsById)
  return {
    theme: pointer.theme,
    branch: pointer.branch,
    workarea: pointer.workarea,
    backlog: pointer.backlog,
    closed: standing.closed,
    requirements: lists.requirements,
    pickUp: standing.pickUp,
    changed: standing.changed,
    noLongerToBuild: standing.noLongerToBuild,
    nowInPlace: lists.nowInPlace,
    released: standing.released,
    fingerprintsNow: standing.fingerprintsNow
  }
}
