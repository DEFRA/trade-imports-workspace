import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { TimError } from '../errors.js'
import { depsCheckoutPath } from './checkout.js'
import {
  advisoryId,
  allowSchema,
  loadDependencySets,
  manifestRepoNames,
  writeAllows
} from './dependency-sets.js'
import { localDateOf } from './holds.js'

const AUDIT_CI_FILE = 'audit-ci.jsonc'

const DAY_MS = 24 * 60 * 60 * 1000

const draftSchema = allowSchema.omit({ expiry: true })

const sortedUnique = (repos) => [...new Set(repos)].sort()

const daysAfter = (moment, days) => new Date(moment.getTime() + days * DAY_MS)

/**
 * Whether a value is a GitHub security advisory id, such as
 * GHSA-ghv9-86vm-4v8m.
 *
 * @param {string} value
 * @returns {boolean}
 */
export const isAdvisoryId = (value) => advisoryId.safeParse(value).success

/**
 * Where a repo's audit-ci config sits: `repos/<repo>/audit-ci.jsonc`, or
 * `tim/audit-ci.jsonc` for the workspace's own tim folder.
 *
 * @param {string} workspaceRoot
 * @param {string} repo
 * @returns {string}
 */
export const auditCiPathOf = (workspaceRoot, repo) =>
  join(depsCheckoutPath(workspaceRoot, repo), AUDIT_CI_FILE)

/**
 * The repos in `repos.json` that have an audit-ci config on disk, sorted
 * by name.
 *
 * @param {string} workspaceRoot
 * @returns {string[]}
 */
export const reposWithAuditCi = (workspaceRoot) =>
  manifestRepoNames(workspaceRoot)
    .filter((repo) => existsSync(auditCiPathOf(workspaceRoot, repo)))
    .sort()

const draftOf = (
  { advisory, package: packageName, fixedIn, repos, reason, owner, link },
  today
) => {
  const draft = {
    advisory,
    package: packageName,
    fixedIn,
    repos: sortedUnique(repos),
    reason,
    owner,
    ...(link ? { link } : {}),
    since: today
  }
  const parsed = draftSchema.safeParse(draft)
  if (!parsed.success) {
    const [issue] = parsed.error.issues
    throw new TimError(
      'USAGE',
      `The allow's ${issue.path.join('.')} ${issue.message}.`
    )
  }
  return draft
}

const assertReposHaveAuditCi = (repos, audited) => {
  const missing = repos.filter((repo) => !audited.includes(repo))
  if (missing.length === 0) return
  throw new TimError(
    'USAGE',
    `${missing.join(', ')} ${missing.length === 1 ? 'has' : 'have'} no ${AUDIT_CI_FILE}. Repos with one: ${audited.join(', ')}.`
  )
}

const assertFixInCooldown = ({ draft, publishedAt, cooldownDays, now }) => {
  if (now < daysAfter(publishedAt, cooldownDays)) return
  throw new TimError(
    'USAGE',
    `${draft.package} ${draft.fixedIn} came out on ${publishedAt.toISOString()}, more than the ${cooldownDays}-day cooldown ago, so npm will install it. Bump ${draft.package} to ${draft.fixedIn} or later instead of allowing ${draft.advisory}.`
  )
}

const allowsWith = (allows, allow) =>
  allows.some((existing) => existing.advisory === allow.advisory)
    ? allows.map((existing) =>
        existing.advisory === allow.advisory ? allow : existing
      )
    : [...allows, allow]

/**
 * Add the allow for a security advisory to `config/dependency-sets.json`,
 * or replace the one it has. The allow ends when the release that fixes
 * the advisory has cleared `defaults.cooldownDays` and
 * `defaults.auditAllowGraceDays` more.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {{advisory: string, package: string, fixedIn: string, repos: string[], reason: string, owner: string, link?: string}} args.request
 * @param {Date} args.now - Its local date is recorded as the allow's `since`
 * @param {{publishedAt: (name: string, version: string) => Promise<string>}} args.registry - From `createNpmRegistryClient`
 * @returns {Promise<{allow: object, replaced: object|null, installableFrom: string, regenerate: string[]}>}
 *   `installableFrom` is when npm will install the fixed release.
 *   `regenerate` lists the repos, sorted, whose audit-ci config the change
 *   moves: those the new allow covers and those the replaced one covered.
 * @throws {TimError} USAGE when the allow is malformed or names a repo with no audit-ci config, or when the fixed release is already outside the cooldown
 */
export const allowAdvisory = async ({
  workspaceRoot,
  request,
  now,
  registry
}) => {
  const draft = draftOf(request, localDateOf(now))
  const dependencySets = loadDependencySets(workspaceRoot)
  assertReposHaveAuditCi(draft.repos, reposWithAuditCi(workspaceRoot))
  const { cooldownDays, auditAllowGraceDays } = dependencySets.defaults
  const publishedAt = new Date(
    await registry.publishedAt(draft.package, draft.fixedIn)
  )
  assertFixInCooldown({ draft, publishedAt, cooldownDays, now })
  const allow = {
    ...draft,
    expiry: daysAfter(
      publishedAt,
      cooldownDays + auditAllowGraceDays
    ).toISOString()
  }
  const replaced =
    dependencySets.allows.find(
      (existing) => existing.advisory === allow.advisory
    ) ?? null
  writeAllows(workspaceRoot, allowsWith(dependencySets.allows, allow))
  return {
    allow,
    replaced,
    installableFrom: daysAfter(publishedAt, cooldownDays).toISOString(),
    regenerate: sortedUnique([...allow.repos, ...(replaced?.repos ?? [])])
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
