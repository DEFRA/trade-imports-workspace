import semver from 'semver'
import { TimError } from '../errors.js'
import { holdEcosystemOf } from './dependency-sets.js'
import {
  compareExactVersions,
  exactVersionOf,
  jumpBetweenExactVersions
} from './exact-version.js'
import { mavenRangeIncludes } from './maven-range.js'

const CHANGELOG_DRIVEN = 'changelog-driven'
const CI_IS_ENOUGH = 'ci-is-enough'
const HELD = 'held'

const memberMatcher = (member) => {
  const escaped = member.replace(/[.+?^${}()|[\]\\/]/g, '\\$&')
  return new RegExp(`^${escaped.replaceAll('*', '.*')}$`)
}

/**
 * The first set with a member matching the package name, where `*` in a
 * member matches any run of characters, slashes included.
 *
 * @param {object[]} sets - `sets` from `loadDependencySets`
 * @param {string} packageName
 * @returns {object|undefined}
 */
export const setOfPackage = (sets, packageName) =>
  sets.find(({ members }) =>
    members.some((member) => memberMatcher(member).test(packageName))
  )

const exactVersion = (label, version) => {
  const read = exactVersionOf(version)
  if (!read) {
    throw new TimError(
      'USAGE',
      `${label} must be an exact version, such as 4.2.0, 5.9.0.7382 or an action's v4. You gave "${version}".`
    )
  }
  return read
}

const SPRING_CLOUD_GROUP = 'org.springframework.cloud:'
const FIRST_CALENDAR_YEAR = 2020

const isReleaseTrainStep = (packageName, from, to, jump) =>
  packageName.startsWith(SPRING_CLOUD_GROUP) &&
  semver.major(from.core) >= FIRST_CALENDAR_YEAR &&
  (jump === 'major' || jump === 'minor')

const trainOf = ({ core }) => `${semver.major(core)}.${semver.minor(core)}`

/**
 * Whether an entry's `versions` range covers a version: a Maven range for a
 * `groupId:artifactId`, an npm range for anything else.
 *
 * @param {{package: string, versions: string}} entry - A hold or an approved change
 * @param {{text: string, core: string}} version - From `exactVersionOf`
 * @returns {boolean}
 */
export const rangeCoversVersion = (entry, version) =>
  holdEcosystemOf(entry.package) === 'maven'
    ? mavenRangeIncludes(entry.versions, version.text)
    : semver.satisfies(version.core, entry.versions)

const holdOn = ({ holds, packageName, version, repo }) =>
  holds.find(
    (hold) =>
      hold.package === packageName &&
      (repo === undefined || hold.repos.includes(repo)) &&
      rangeCoversVersion(hold, version)
  )

const heldPolicy = ({ package: packageName, versions, since, reason }, to) => ({
  policy: HELD,
  reason: `${packageName} ${to} is in the range ${versions} held since ${since}. ${reason} Run tim deps holds to see the hold.`
})

const isZeroMinor = (from, jump) =>
  jump === 'minor' && semver.major(from.core) === 0

const policyOfJump = ({ packageName, from, to, jump, set, majorPolicy }) => {
  if (jump === 'prerelease') {
    return {
      policy: CHANGELOG_DRIVEN,
      reason: `${to.text} is a prerelease, so read its changelog before you merge it.`
    }
  }
  if (isReleaseTrainStep(packageName, from, to, jump)) {
    return {
      policy: CHANGELOG_DRIVEN,
      reason: `${from.text} to ${to.text} moves Spring Cloud from the ${trainOf(from)} release train to ${trainOf(to)}. Each train is a new set of Spring Cloud projects, so read its release notes before you merge it.`
    }
  }
  if (jump === 'major') {
    return {
      policy: majorPolicy,
      reason: `${from.text} to ${to.text} is a major upgrade, which takes the policy for majors in config/dependency-sets.json.`
    }
  }
  if (isZeroMinor(from, jump)) {
    return {
      policy: CHANGELOG_DRIVEN,
      reason: `${from.text} to ${to.text} moves the minor version of a 0.x package, which can break things like a major.`
    }
  }
  if (set) {
    return {
      policy: set.policy,
      reason: `${packageName} is in the ${set.name} set. ${set.reason}`
    }
  }
  return {
    policy: CI_IS_ENOUGH,
    reason: `${packageName} is in no set, and a ${jump} upgrade needs only green CI.`
  }
}

/**
 * The merge policy for moving one package from one version to another.
 * A target in a hold's `versions` range is `held`. Otherwise a prerelease
 * target, a step to another Spring Cloud release train (such as 2025.0 to
 * 2025.1) and a 0.x minor are `changelog-driven`, a major takes
 * `defaults.majorPolicy`, anything else takes its set's policy, and a
 * package in no set is `ci-is-enough`.
 *
 * @param {object} args
 * @param {{defaults: {majorPolicy: string}, sets: object[], holds: object[]}} args.dependencySets - From `loadDependencySets`
 * @param {string} args.packageName
 * @param {string} args.from - An exact version, with or without a leading v: semver, a four-part Maven version such as 5.9.0.7382, or an action's major such as v4
 * @param {string} args.to - An exact version later than `from`
 * @param {string} [args.repo] - Only the holds covering this repo count; every hold counts when it is left out
 * @returns {{package: string, from: string, to: string, jump: 'major'|'minor'|'patch'|'prerelease', set: string|null, scope: string|null, hold: object|null, policy: 'ci-is-enough'|'changelog-driven'|'held', reason: string}}
 * @throws {TimError} USAGE when a version is not exact, or `to` is not later than `from`
 */
export const mergePolicyFor = ({
  dependencySets,
  packageName,
  from,
  to,
  repo
}) => {
  const fromVersion = exactVersion('--from', from)
  const toVersion = exactVersion('--to', to)
  if (compareExactVersions(toVersion, fromVersion) <= 0) {
    throw new TimError(
      'USAGE',
      `--to must be a later version than --from. You gave ${fromVersion.text} to ${toVersion.text}.`
    )
  }
  const jump = jumpBetweenExactVersions(fromVersion, toVersion)
  const set = setOfPackage(dependencySets.sets, packageName)
  const hold = holdOn({
    holds: dependencySets.holds,
    packageName,
    version: toVersion,
    repo
  })
  const { policy, reason } = hold
    ? heldPolicy(hold, toVersion.text)
    : policyOfJump({
        packageName,
        from: fromVersion,
        to: toVersion,
        jump,
        set,
        majorPolicy: dependencySets.defaults.majorPolicy
      })
  return {
    package: packageName,
    from: fromVersion.text,
    to: toVersion.text,
    jump,
    set: set?.name ?? null,
    scope: set?.scope ?? null,
    hold: hold ?? null,
    policy,
    reason
  }
}
