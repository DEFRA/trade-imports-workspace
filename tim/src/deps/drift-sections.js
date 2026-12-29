import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import semver from 'semver'
import { z } from 'zod'
import { TimError } from '../errors.js'
import { daysAfter, wholeDaysBetween } from '../utils/days.js'
import { govukDateOf } from '../utils/govuk-date.js'
import { exactVersionOf, isStableVersion } from './exact-version.js'
import { localDateOf } from './holds.js'
import { mergePolicyFor, rangeCoversVersion, setOfPackage } from './policy.js'
import { installableCutoff, isInstallable } from './versions.js'

export const CHANGELOG_DRIVEN_STATE_FILE = join(
  'workareas',
  'nightly',
  'changelog-driven',
  'state.json'
)

export const CROSS_REPO_SETS_STATE_FILE = join(
  'workareas',
  'nightly',
  'cross-repo-sets',
  'state.json'
)

const parkedDate = z
  .string({ error: 'is missing: give it as YYYY-MM-DD, such as 2026-12-25' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a date as YYYY-MM-DD')

const parkedReason = z.string({ error: 'must say why it is parked' })

const changelogDrivenParkedSchema = z.object({
  package: z.string({ error: 'must name the package' }).min(1),
  to: z.string({ error: 'must name the target version' }).min(1),
  repos: z.array(z.string().min(1)).optional(),
  reason: parkedReason,
  date: parkedDate
})

const crossRepoSetsParkedSchema = z.object({
  set: z.string({ error: 'must name the set' }).min(1),
  targets: z.record(z.string(), z.string().min(1)).optional(),
  reason: parkedReason,
  date: parkedDate
})

const PARKED_SCHEMAS = {
  [CHANGELOG_DRIVEN_STATE_FILE]: changelogDrivenParkedSchema,
  [CROSS_REPO_SETS_STATE_FILE]: crossRepoSetsParkedSchema
}

const readStateFile = (path, stateFile) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    throw new TimError(
      'PARSE',
      `${stateFile} is not valid JSON: ${error.message}`,
      error
    )
  }
}

const parkedEntryLabel = (entry, index) =>
  entry?.package ?? entry?.set ?? `number ${index + 1}`

const assertParkedEntry = (stateFile) => (entry, index) => {
  const parsed = PARKED_SCHEMAS[stateFile].safeParse(entry)
  if (parsed.success) return entry
  const [issue] = parsed.error.issues
  throw new TimError(
    'PARSE',
    `${stateFile}: parked entry ${parkedEntryLabel(entry, index)}: ${issue.path.join('.')} ${issue.message}.`
  )
}

const parkedListIn = (workspaceRoot, stateFile) => {
  const path = join(workspaceRoot, stateFile)
  if (!existsSync(path)) return []
  const parked = readStateFile(path, stateFile).parked ?? []
  return parked.map(assertParkedEntry(stateFile))
}

const changelogDrivenParked = ({
  package: packageName,
  to,
  repos,
  reason,
  date
}) => ({
  job: 'changelog-driven',
  package: packageName,
  set: null,
  to,
  repos: repos ?? [],
  reason,
  date
})

const crossRepoSetsParked = ({ set, targets = {}, reason, date }) =>
  Object.entries(targets).map(([packageName, to]) => ({
    job: 'cross-repo-sets',
    package: packageName,
    set,
    to,
    repos: null,
    reason,
    date
  }))

/**
 * The upgrades the changelog-driven and cross-repo-sets jobs have parked,
 * from their state files, one entry per package. A cross-repo-sets entry
 * names its set and covers every repo, so `repos` is null. None from a
 * state file that does not exist.
 *
 * @param {string} workspaceRoot
 * @returns {{job: 'changelog-driven'|'cross-repo-sets', package: string, set: string|null, to: string, repos: string[]|null, reason: string, date: string}[]}
 * @throws {TimError} PARSE when a state file is not valid JSON, or a parked entry lacks its package (or set), target, reason or `date` as YYYY-MM-DD
 */
export const loadParkedUpgrades = (workspaceRoot) => [
  ...parkedListIn(workspaceRoot, CHANGELOG_DRIVEN_STATE_FILE).map(
    changelogDrivenParked
  ),
  ...parkedListIn(workspaceRoot, CROSS_REPO_SETS_STATE_FILE).flatMap(
    crossRepoSetsParked
  )
]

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
      installableAt: daysAfter(publishedAt, cooldownDays)
    }))
    .sort((left, right) => semver.compare(left.version, right.version))

const holdCovering = ({ holds, packageName, repo, version }) =>
  holds.find(
    (hold) =>
      hold.package === packageName &&
      hold.repos.includes(repo) &&
      rangeCoversVersion(hold, exactVersionOf(version))
  )

const releaseLineOf = (version) =>
  semver.major(version) === 0
    ? `0.${semver.minor(version)}`
    : String(semver.major(version))

const releaseLineOfParked = (to) =>
  to.endsWith('.x') ? to.slice(0, -'.x'.length) : releaseLineOf(to)

const parkedCovering = ({ parked, packageName, setName, repo, versions }) =>
  parked.find(
    (entry) =>
      (entry.package === packageName ||
        (entry.set !== null && entry.set === setName)) &&
      (entry.repos === null || entry.repos.includes(repo)) &&
      versions.some(
        (version) => releaseLineOf(version) === releaseLineOfParked(entry.to)
      )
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

const upToDate = (target) => ({
  target,
  section: 'upToDate',
  cause: 'locked',
  reason: `Its lockfile already installs ${target}.`,
  installableOn: null
})

const unreadable = (target, reason) =>
  worthFlagging(target, 'unread', reason, null)

const isNewReleaseLine = ({ jump }, floor) =>
  jump === 'major' || (jump === 'minor' && floor.major === 0)

const takerOf = ({ policy, floor }) => {
  if (policy.scope === 'cross-repo' && policy.set === 'govuk-frontend') {
    return {
      cause: 'cross-repo-set',
      taker: 'the changelog-driven job, one version at a time in every frontend'
    }
  }
  if (policy.scope === 'cross-repo' && isNewReleaseLine(policy, floor)) {
    return {
      cause: 'needs-a-person',
      taker: `a person: the cross-repo-sets job does not take a new major of the ${policy.set} set`
    }
  }
  if (policy.scope === 'cross-repo') {
    return {
      cause: 'cross-repo-set',
      taker: `the cross-repo-sets job, which moves the ${policy.set} set in every repo at once`
    }
  }
  if (policy.policy === 'changelog-driven') {
    return { cause: 'changelog-driven', taker: 'the changelog-driven job' }
  }
  return {
    cause: 'ci-is-enough',
    taker: "the deps-fix job, from Dependabot's pull request"
  }
}

const policyAt = ({ dependencySets, packageName, floor, target, repo }) =>
  mergePolicyFor({
    dependencySets,
    packageName,
    from: floor.version,
    to: target,
    repo
  })

const heldClassification = (hold, target) =>
  notTakenYet(
    target,
    'held',
    `Held at ${hold.versions} since ${govukDateOf(hold.since)}${hold.clashesWith ? `, as it clashes with ${hold.clashesWith}` : ''}.`,
    null
  )

const cooldownClassification = ({ releases, cooldownDays, taker }) => {
  const first = earliest(releases)
  const installableOn = localDateOf(first.installableAt)
  return notTakenYet(
    releases.at(-1).version,
    'cooldown',
    `Inside the ${cooldownDays}-day npm cooldown: ${first.version} is installable from ${govukDateOf(installableOn)}. It is then for ${taker}.`,
    installableOn
  )
}

const parkedClassification = (entry, target, installableOn) =>
  notTakenYet(
    target,
    'parked',
    `Parked at ${entry.to} by the ${entry.job} job on ${govukDateOf(entry.date)}: ${entry.reason}`,
    installableOn
  )

const needsAPersonClassification = ({ target, installableOn, taker }) =>
  notTakenYet(
    target,
    'needs-a-person',
    `Installable since ${govukDateOf(installableOn)}. It is a new major, so it is for ${taker}.`,
    installableOn
  )

const takenInGraceClassification = ({
  target,
  since,
  cause,
  taker,
  flagAfterDays,
  now
}) => {
  const installableOn = localDateOf(since)
  const flagFrom = daysAfter(since, flagAfterDays)
  if (now < flagFrom) {
    return notTakenYet(
      target,
      cause,
      `Installable since ${govukDateOf(installableOn)}. It is for ${taker}, which has until ${govukDateOf(localDateOf(flagFrom))} before it is flagged.`,
      installableOn
    )
  }
  return worthFlagging(
    target,
    cause,
    `Installable since ${govukDateOf(installableOn)}, ${wholeDaysBetween(since, now)} days ago, and not taken yet. It is for ${taker}.`,
    installableOn
  )
}

const installedFloorOf = ({ current, locked }) =>
  semver.valid(locked) ? semver.parse(locked) : semver.minVersion(current)

const classifyInstallable = ({
  installable,
  lookup,
  floor,
  takerAt,
  context
}) => {
  const target = installable.at(-1).version
  const since = earliest(installable).installableAt
  const parkedEntry = parkedCovering({
    ...lookup,
    parked: context.parked,
    versions: installable.map(({ version }) => version)
  })
  if (parkedEntry) {
    return parkedClassification(parkedEntry, target, localDateOf(since))
  }
  const { cause, taker } = takerAt(target)
  if (cause === 'needs-a-person') {
    return needsAPersonClassification({
      target,
      installableOn: localDateOf(since),
      taker
    })
  }
  return takenInGraceClassification({
    target,
    since,
    cause,
    taker,
    flagAfterDays: context.dependencySets.defaults.flagAfterDays,
    now: context.now
  })
}

const classifyReleases = ({ entry, repo, published, context }) => {
  const { dependencySets, now } = context
  const { cooldownDays } = dependencySets.defaults
  const packageName = entry.package
  const floor = installedFloorOf(entry)
  const releases = releasesAbove(published, floor, cooldownDays)
  if (releases.length === 0) {
    return semver.valid(entry.locked)
      ? upToDate(floor.version)
      : unreadable(
          null,
          `The npm registry lists no stable release above ${floor.version}.`
        )
  }
  const lookup = {
    packageName,
    setName: setOfPackage(dependencySets.sets, packageName)?.name ?? null,
    repo
  }
  const holdOn = (version) =>
    holdCovering({ holds: dependencySets.holds, ...lookup, version })
  const notHeld = releases.filter(({ version }) => !holdOn(version))
  if (notHeld.length === 0) {
    const latest = releases.at(-1).version
    return heldClassification(holdOn(latest), latest)
  }
  const takerAt = (target) =>
    takerOf({
      policy: policyAt({ dependencySets, packageName, floor, target, repo }),
      floor
    })
  const installableNow = isInstallable(
    published,
    installableCutoff(now, cooldownDays)
  )
  const installable = notHeld.filter(({ version }) => installableNow(version))
  if (installable.length === 0) {
    return cooldownClassification({
      releases: notHeld,
      cooldownDays,
      taker: takerAt(notHeld.at(-1).version).taker
    })
  }
  return classifyInstallable({ installable, lookup, floor, takerAt, context })
}

const packageManagerClassification = ({ proposed }) =>
  notTakenYet(
    semver.coerce(proposed)?.version ?? null,
    'cross-repo-set',
    'It is the npm version packageManager names. The cross-repo-sets job moves it with the Node set, as tim deps node status gives it.',
    null
  )

/**
 * Why a newer release of one package in one repo has not been taken yet,
 * that it is worth flagging, or that the repo's lockfile already installs
 * it (`upToDate`). The version installed is the lockfile's when `locked`
 * is given, else the lowest the range allows. It is `notTakenYet` when
 * every newer release is held or inside the npm cooldown, when the
 * changelog-driven or cross-repo-sets job has parked the release line of
 * one installable, when it is a new major of an npm cross-repo set, which
 * needs a person, when it is the npm version `packageManager` names, which
 * the cross-repo-sets job moves with the Node set, or
 * when the newest installable release has been installable for less than
 * `defaults.flagAfterDays` days. Otherwise it is `worthFlagging`, as is a
 * package whose releases tim cannot read.
 *
 * @param {object} args
 * @param {{package: string, current: string, proposed: string, locked?: string|null, source?: 'dependency'|'packageManager'}} args.entry - One package from a repo's drift
 * @param {string} args.repo
 * @param {(name: string) => Promise<Record<string, string>>} args.publishTimesOf - From {@link cachedPublishTimes}
 * @param {object} args.context
 * @param {object} args.context.dependencySets - From `loadDependencySets`
 * @param {object[]} args.context.parked - From {@link loadParkedUpgrades}
 * @param {Date} args.context.now
 * @returns {Promise<{target: string|null, section: 'notTakenYet'|'worthFlagging'|'upToDate', cause: 'held'|'cooldown'|'parked'|'needs-a-person'|'cross-repo-set'|'changelog-driven'|'ci-is-enough'|'unread'|'locked', reason: string, installableOn: string|null}>}
 *   `target` is the newest release the reason is about. `installableOn` is
 *   the ISO date the first newer release clears, or cleared, the cooldown;
 *   null when held, unread, up to date or the packageManager's npm
 */
export const classifyRelease = async ({
  entry,
  repo,
  publishTimesOf,
  context
}) => {
  if (entry.source === 'packageManager') {
    return packageManagerClassification(entry)
  }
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
