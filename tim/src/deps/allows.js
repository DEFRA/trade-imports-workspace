import semver from 'semver'
import { TimError } from '../errors.js'
import { handWrittenAdvisoriesIn, reposWithAuditCi } from './audit-ci-file.js'
import {
  advisoryId,
  allowSchema,
  loadDependencySets,
  writeAllows
} from './dependency-sets.js'
import { localDateOf } from './holds.js'

const DAY_MS = 24 * 60 * 60 * 1000

const draftSchema = allowSchema.omit({ expiry: true })

const sortedUnique = (repos) => [...new Set(repos)].sort()

const daysAfter = (moment, days) => new Date(moment.getTime() + days * DAY_MS)

const dateOfFirstUtcMidnightFrom = (moment) => {
  const midnight = new Date(
    Date.UTC(moment.getUTCFullYear(), moment.getUTCMonth(), moment.getUTCDate())
  )
  const firstMidnight =
    midnight.getTime() === moment.getTime() ? midnight : daysAfter(midnight, 1)
  return firstMidnight.toISOString().slice(0, 10)
}

/**
 * Whether a value is a GitHub security advisory id, such as
 * GHSA-ghv9-86vm-4v8m.
 *
 * @param {string} value
 * @returns {boolean}
 */
export const isAdvisoryId = (value) => advisoryId.safeParse(value).success

const draftOf = (
  { advisory, package: packageName, fixedIn, repos, reason, owner, link },
  today
) => {
  const parsed = draftSchema.safeParse({
    advisory,
    package: packageName,
    fixedIn,
    repos: sortedUnique(repos),
    reason,
    owner,
    ...(link ? { link } : {}),
    since: today
  })
  if (!parsed.success) {
    const [issue] = parsed.error.issues
    throw new TimError(
      'USAGE',
      `The allow's ${issue.path.join('.')} ${issue.message}.`
    )
  }
  return parsed.data
}

const assertNoAllowFor = (draft, allows) => {
  const existing = allows.find((allow) => allow.advisory === draft.advisory)
  if (!existing) return
  throw new TimError(
    'USAGE',
    `${draft.advisory} already has an allow until ${existing.expiry}, owned by ${existing.owner}. tim does not replace or extend an allow: bump ${existing.package} to ${existing.fixedIn} or later, then run tim deps lift ${draft.advisory}.`
  )
}

const assertReposHaveAuditCi = (repos, audited) => {
  const missing = repos.filter((repo) => !audited.includes(repo))
  if (missing.length === 0) return
  throw new TimError(
    'USAGE',
    `${missing.join(', ')} ${missing.length === 1 ? 'has' : 'have'} no audit-ci.jsonc. Repos with one: ${audited.join(', ')}.`
  )
}

const assertNoHandWrittenEntry = (workspaceRoot, draft) => {
  const repos = draft.repos.filter((repo) =>
    handWrittenAdvisoriesIn(workspaceRoot, repo).includes(draft.advisory)
  )
  if (repos.length === 0) return
  throw new TimError(
    'USAGE',
    `The audit-ci.jsonc of ${repos.join(', ')} already lets ${draft.advisory} through in an entry tim deps allow did not write. A person owns that entry: leave it, or take it out before you allow the advisory.`
  )
}

const fixedReleasesOf = (publishTimes, fixedIn) =>
  Object.entries(publishTimes)
    .filter(
      ([version]) =>
        semver.prerelease(version) === null && semver.gte(version, fixedIn)
    )
    .map(([version, publishedAt]) => ({
      version,
      publishedAt: new Date(publishedAt)
    }))
    .toSorted((first, second) => first.publishedAt - second.publishedAt)

const assertNoFixOutOfCooldown = ({ draft, fixes, cooldownDays, now }) => {
  const installable = fixes.find(
    ({ publishedAt }) => now >= daysAfter(publishedAt, cooldownDays)
  )
  if (!installable) return
  throw new TimError(
    'USAGE',
    `${draft.package} ${installable.version} fixes ${draft.advisory} and came out on ${installable.publishedAt.toISOString()}, more than the ${cooldownDays}-day cooldown ago, so npm will install it. Bump ${draft.package} to ${installable.version} or later instead of allowing ${draft.advisory}.`
  )
}

const firstFixInMajorOf = (fixes, draft) => {
  const major = semver.major(draft.fixedIn)
  const first = fixes.find(({ version }) => semver.major(version) === major)
  if (first) return first
  throw new TimError(
    'NOT_FOUND',
    `The npm registry has no ${draft.package} release from ${draft.fixedIn} in major ${major}. Check --fixed-in against the advisory.`
  )
}

/**
 * Add the allow for a security advisory to `config/dependency-sets.json`.
 * The fix date is the publish time of the earliest published release at or
 * after `fixedIn` in the same major. `expiry` is the first UTC date whose
 * start is not before that time plus `defaults.cooldownDays` and
 * `defaults.auditAllowGraceDays`.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {{advisory: string, package: string, fixedIn: string, repos: string[], reason: string, owner: string, link?: string}} args.request
 * @param {Date} args.now - Its local date is recorded as the allow's `since`
 * @param {{publishTimes: (name: string) => Promise<Object<string, string>>}} args.registry - From `createNpmRegistryClient`
 * @returns {Promise<{allow: object, firstFix: string, installableFrom: string, regenerate: string[]}>}
 *   `firstFix` is the release that sets the fix date, and `installableFrom`
 *   when npm will install it. `regenerate` lists the repos the allow covers,
 *   sorted.
 * @throws {TimError} USAGE when the allow is malformed, when the advisory already has an allow, when a repo has no audit-ci config or lets the advisory through in an entry tim did not write, or when any release at or after `fixedIn` has cleared the cooldown; NOT_FOUND when the registry has no release at or after `fixedIn` in its major
 */
export const allowAdvisory = async ({
  workspaceRoot,
  request,
  now,
  registry
}) => {
  const draft = draftOf(request, localDateOf(now))
  const dependencySets = loadDependencySets(workspaceRoot)
  assertNoAllowFor(draft, dependencySets.allows)
  assertReposHaveAuditCi(draft.repos, reposWithAuditCi(workspaceRoot))
  assertNoHandWrittenEntry(workspaceRoot, draft)
  const { cooldownDays, auditAllowGraceDays } = dependencySets.defaults
  const fixes = fixedReleasesOf(
    await registry.publishTimes(draft.package),
    draft.fixedIn
  )
  assertNoFixOutOfCooldown({ draft, fixes, cooldownDays, now })
  const firstFix = firstFixInMajorOf(fixes, draft)
  const allow = {
    ...draft,
    expiry: dateOfFirstUtcMidnightFrom(
      daysAfter(firstFix.publishedAt, cooldownDays + auditAllowGraceDays)
    )
  }
  writeAllows(workspaceRoot, [...dependencySets.allows, allow])
  return {
    allow,
    firstFix: firstFix.version,
    installableFrom: daysAfter(
      firstFix.publishedAt,
      cooldownDays
    ).toISOString(),
    regenerate: allow.repos
  }
}

/**
 * Remove the allow for a security advisory from
 * `config/dependency-sets.json`.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.advisory
 * @returns {{lifted: object, regenerate: string[]}} `regenerate` lists the repos the allow covered, sorted
 * @throws {TimError} NOT_FOUND when the advisory is not allowed
 */
export const liftAllow = ({ workspaceRoot, advisory }) => {
  const { allows } = loadDependencySets(workspaceRoot)
  const lifted = allows.find((allow) => allow.advisory === advisory)
  if (!lifted) {
    throw new TimError(
      'NOT_FOUND',
      `${advisory} is not allowed. Run tim deps holds to see the allowed advisories.`
    )
  }
  writeAllows(
    workspaceRoot,
    allows.filter((allow) => allow !== lifted)
  )
  return { lifted, regenerate: sortedUnique(lifted.repos) }
}
