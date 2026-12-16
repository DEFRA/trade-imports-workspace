import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import semver from 'semver'
import { TimError } from '../errors.js'
import { exactVersionOf, isStableVersion } from './exact-version.js'
import { localDateOf } from './holds.js'
import { mergePolicyFor, rangeCoversVersion } from './policy.js'

const ONE_DAY_MS = 24 * 60 * 60 * 1000

export const PARKED_STATE_FILE = join(
  'workareas',
  'nightly',
  'changelog-driven',
  'state.json'
)

/**
 * The upgrades the changelog-driven job has parked, from its state file.
 * None when the file does not exist.
 *
 * @param {string} workspaceRoot
 * @returns {{package: string, to: string, repos: string[], reason: string, date: string}[]}
 * @throws {TimError} PARSE when the file is not valid JSON
 */
export const loadParkedUpgrades = (workspaceRoot) => {
  const path = join(workspaceRoot, PARKED_STATE_FILE)
  if (!existsSync(path)) return []
  try {
    return JSON.parse(readFileSync(path, 'utf8')).parked ?? []
  } catch (error) {
    throw new TimError(
      'PARSE',
      `${PARKED_STATE_FILE} is not valid JSON: ${error.message}`,
      error
    )
  }
}

/**
 * Ask the npm registry for a package's publish times once, however many
 * repos declare it.
 *
 * @param {{publishTimes: (name: string) => Promise<Record<string, string>>}} npm - From `createNpmRegistryClient`
 * @returns {(name: string) => Promise<Record<string, string>>}
 */
export const cachedPublishTimes = (npm) => {
  const answers = new Map()
  return (name) => {
    if (!answers.has(name)) answers.set(name, npm.publishTimes(name))
    return answers.get(name)
  }
}

const releasesAbove = (published, floor, cooldownDays) =>
  Object.entries(published)
    .filter(
      ([version]) => isStableVersion(version) && semver.gt(version, floor)
    )
    .map(([version, publishedAt]) => ({
      version,
      installableAt: new Date(
        new Date(publishedAt).getTime() + cooldownDays * ONE_DAY_MS
      )
    }))
    .sort((left, right) => semver.compare(left.version, right.version))

const holdCovering = ({ holds, packageName, repo, version }) =>
  holds.find(
    (hold) =>
      hold.package === packageName &&
      hold.repos.includes(repo) &&
      rangeCoversVersion(hold, exactVersionOf(version))
  )

const parkedCovering = ({ parked, packageName, repo, version }) =>
  parked.find(
    (entry) =>
      entry.package === packageName &&
      (entry.repos ?? []).includes(repo) &&
      (entry.to === version || entry.to === `${semver.major(version)}.x`)
  )

const earliest = (releases) =>
  releases.reduce((first, release) =>
    release.installableAt < first.installableAt ? release : first
  )

const notTakenYet = (target, cause, reason, installableOn) => ({
  target,
  section: 'notTakenYet',
  cause,
  reason,
  installableOn
})

const worthFlagging = (target, cause, reason, installableOn) => ({
  target,
  section: 'worthFlagging',
  cause,
  reason,
  installableOn
})

const heldClassification = (hold, target) =>
  notTakenYet(
    target,
    'held',
    `Held at ${hold.versions} since ${hold.since}${hold.clashesWith ? `, as it clashes with ${hold.clashesWith}` : ''}.`,
    null
  )

const cooldownClassification = (releases, cooldownDays) => {
  const first = earliest(releases)
  const installableOn = localDateOf(first.installableAt)
  return notTakenYet(
    releases.at(-1).version,
    'cooldown',
    `Inside the ${cooldownDays}-day npm cooldown: ${first.version} is installable from ${installableOn}.`,
    installableOn
  )
}

const parkedClassification = (entry, target, installableOn) =>
  notTakenYet(
    target,
    'parked',
    `Parked by the changelog-driven job on ${entry.date}: ${entry.reason}`,
    installableOn
  )

const takerOf = ({ policy, set, scope }) => {
  if (scope === 'cross-repo' && set === 'govuk-frontend') {
    return {
      cause: 'cross-repo-set',
      taker: 'the changelog-driven job, one version at a time in every frontend'
    }
  }
  if (scope === 'cross-repo') {
    return {
      cause: 'cross-repo-set',
      taker: `the cross-repo-sets job, which moves the ${set} set in every repo at once`
    }
  }
  if (policy === 'changelog-driven') {
    return { cause: 'changelog-driven', taker: 'the changelog-driven job' }
  }
  return {
    cause: 'ci-is-enough',
    taker: "the deps-fix job, from Dependabot's pull request"
  }
}

const takenInGraceClassification = ({
  target,
  since,
  policy,
  flagAfterDays,
  now
}) => {
  const { cause, taker } = takerOf(policy)
  const installableOn = localDateOf(since)
  const flagFrom = new Date(since.getTime() + flagAfterDays * ONE_DAY_MS)
  if (now < flagFrom) {
    return notTakenYet(
      target,
      cause,
      `Installable since ${installableOn}. It is for ${taker}, which has until ${localDateOf(flagFrom)} before it is flagged.`,
      installableOn
    )
  }
  const days = Math.floor((now.getTime() - since.getTime()) / ONE_DAY_MS)
  return worthFlagging(
    target,
    cause,
    `Installable since ${installableOn}, ${days} days ago, and not taken yet. It is for ${taker}.`,
    installableOn
  )
}

const unreadable = (target, reason) =>
  worthFlagging(target, 'unread', reason, null)

const classifyReleases = ({ entry, repo, published, context }) => {
  const { dependencySets, parked, now } = context
  const { cooldownDays, flagAfterDays } = dependencySets.defaults
  const packageName = entry.package
  const floor = semver.minVersion(entry.current)
  const releases = releasesAbove(published, floor, cooldownDays)
  if (releases.length === 0) {
    return unreadable(
      null,
      `The npm registry lists no stable release above ${floor.version}.`
    )
  }
  const lookup = { holds: dependencySets.holds, packageName, repo }
  const notHeld = releases.filter(
    ({ version }) => !holdCovering({ ...lookup, version })
  )
  if (notHeld.length === 0) {
    const latest = releases.at(-1).version
    return heldClassification(
      holdCovering({ ...lookup, version: latest }),
      latest
    )
  }
  const installable = notHeld.filter(
    ({ installableAt }) => installableAt <= now
  )
  if (installable.length === 0) {
    return cooldownClassification(notHeld, cooldownDays)
  }
  const target = installable.at(-1).version
  const since = earliest(installable).installableAt
  const parkedEntry = parkedCovering({
    parked,
    packageName,
    repo,
    version: target
  })
  if (parkedEntry) {
    return parkedClassification(parkedEntry, target, localDateOf(since))
  }
  return takenInGraceClassification({
    target,
    since,
    policy: mergePolicyFor({
      dependencySets,
      packageName,
      from: floor.version,
      to: target,
      repo
    }),
    flagAfterDays,
    now
  })
}

/**
 * Why a newer release of one package in one repo has not been taken yet,
 * or that it is worth flagging. It is `notTakenYet` when every newer
 * release is held or inside the npm cooldown, when the changelog-driven
 * job has parked the newest installable one, or when that one has been
 * installable for less than `defaults.flagAfterDays` days. Otherwise it is
 * `worthFlagging`, as is a package whose releases tim cannot read.
 *
 * @param {object} args
 * @param {{package: string, current: string}} args.entry - One package from a repo's drift
 * @param {string} args.repo
 * @param {(name: string) => Promise<Record<string, string>>} args.publishTimesOf - From {@link cachedPublishTimes}
 * @param {object} args.context
 * @param {object} args.context.dependencySets - From `loadDependencySets`
 * @param {object[]} args.context.parked - From {@link loadParkedUpgrades}
 * @param {Date} args.context.now
 * @returns {Promise<{target: string|null, section: 'notTakenYet'|'worthFlagging', cause: 'held'|'cooldown'|'parked'|'cross-repo-set'|'changelog-driven'|'ci-is-enough'|'unread', reason: string, installableOn: string|null}>}
 *   `target` is the newest release the reason is about. `installableOn` is
 *   the date the first newer release clears, or cleared, the cooldown;
 *   null when held or unread
 */
export const classifyRelease = async ({
  entry,
  repo,
  publishTimesOf,
  context
}) => {
  if (!semver.validRange(entry.current)) {
    return unreadable(
      null,
      `Its range ${entry.current} names no version, so tim cannot tell which releases are newer.`
    )
  }
  let published
  try {
    published = await publishTimesOf(entry.package)
  } catch (error) {
    return unreadable(
      null,
      `tim cannot read its releases from the npm registry: ${error.message}`
    )
  }
  return classifyReleases({ entry, repo, published, context })
}

const groupKeyOf = ({ package: packageName, target, cause, reason }) =>
  JSON.stringify([packageName, target, cause, reason])

const addToGroup = (groups, { repo, entry }) => {
  const key = groupKeyOf(entry)
  const group = groups.get(key) ?? {
    package: entry.package,
    target: entry.target,
    cause: entry.cause,
    reason: entry.reason,
    installableOn: entry.installableOn,
    repos: []
  }
  group.repos.push({ repo, current: entry.current })
  groups.set(key, group)
  return groups
}

const groupedIn = (repoResults, section) =>
  [
    ...repoResults
      .flatMap(({ repo, packages }) =>
        packages
          .filter((entry) => entry.section === section)
          .map((entry) => ({ repo, entry }))
      )
      .reduce(addToGroup, new Map())
      .values()
  ].sort((left, right) => left.package.localeCompare(right.package))

/**
 * Every repo's newer releases, one entry per package, release and reason,
 * with the repos it applies to: those not taken yet, and those worth
 * flagging.
 *
 * @param {object[]} repoResults - Each with `repo` and classified `packages`
 * @returns {{notTakenYet: object[], worthFlagging: object[]}}
 */
export const driftSections = (repoResults) => ({
  notTakenYet: groupedIn(repoResults, 'notTakenYet'),
  worthFlagging: groupedIn(repoResults, 'worthFlagging')
})
