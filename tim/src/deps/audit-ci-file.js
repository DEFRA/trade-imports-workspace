import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { TimError } from '../errors.js'
import { depsCheckoutPath } from './checkout.js'
import { loadDependencySets, manifestRepoNames } from './dependency-sets.js'
import { prettierJson } from './json-layout.js'

const AUDIT_CI_FILE = 'audit-ci.jsonc'

export const TIM_ENTRY_MARKER = 'Written by tim deps allow.'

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

const notesOf = (
  { advisory, package: packageName, fixedIn, reason, owner },
  cooldownDays
) =>
  `${reason.replace(/\.+$/, '')}. Owner: ${owner}. Ends when ${packageName} ${fixedIn} clears the ${cooldownDays}-day cooldown: bump it, then run tim deps lift ${advisory}. ${TIM_ENTRY_MARKER}`

const nspRecordOf = (allow, cooldownDays) => ({
  [allow.advisory]: {
    active: true,
    expiry: allow.expiry,
    notes: notesOf(allow, cooldownDays)
  }
})

const advisoryOf = (entry) => Object.keys(entry)[0]

const byAdvisory = (first, second) =>
  advisoryOf(first).localeCompare(advisoryOf(second))

const isPlainObject = (value) =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isTimEntry = (entry) => {
  if (!isPlainObject(entry)) return false
  const records = Object.values(entry)
  if (records.length !== 1) return false
  const [{ notes } = {}] = records
  return typeof notes === 'string' && notes.endsWith(TIM_ENTRY_MARKER)
}

const advisoriesNamedBy = (entry) => {
  if (typeof entry === 'string') return [entry]
  return isPlainObject(entry) ? Object.keys(entry) : []
}

/**
 * The audit-ci allowlist entries the allows give a repo: one NSPRecord for
 * each allow that covers it, keyed by advisory id, in advisory id order.
 * Each record's notes end with `TIM_ENTRY_MARKER`.
 *
 * @param {object} args
 * @param {string} args.repo
 * @param {{defaults: {cooldownDays: number}, allows: object[]}} args.dependencySets - From `loadDependencySets`
 * @returns {object[]}
 */
export const auditCiAllowlistOf = ({ repo, dependencySets }) =>
  dependencySets.allows
    .filter((allow) => allow.repos.includes(repo))
    .map((allow) => nspRecordOf(allow, dependencySets.defaults.cooldownDays))
    .toSorted(byAdvisory)

const assertRepoInManifest = (workspaceRoot, repo) => {
  const known = manifestRepoNames(workspaceRoot)
  if (known.includes(repo)) return
  throw new TimError(
    'USAGE',
    `${repo} is not in repos.json. Repos: ${known.toSorted().join(', ')}.`
  )
}

const readAuditCi = (absolutePath, path) => {
  if (!existsSync(absolutePath)) {
    throw new TimError(
      'NOT_FOUND',
      `Can't find ${path}. This command rewrites the allowlist of an audit-ci config that is already in the repo.`
    )
  }
  const text = readFileSync(absolutePath, 'utf8')
  try {
    return { text, config: JSON.parse(text) }
  } catch {
    throw new TimError(
      'PARSE',
      `${path} is not plain JSON, so tim cannot rewrite it and keep the rest. Take out any comments or trailing commas.`
    )
  }
}

const allowlistIn = (config, path) => {
  const allowlist = config.allowlist ?? []
  if (Array.isArray(allowlist)) return allowlist
  throw new TimError('PARSE', `${path}: allowlist must be a list.`)
}

const readAllowlist = (workspaceRoot, repo) => {
  const absolutePath = auditCiPathOf(workspaceRoot, repo)
  const path = relative(workspaceRoot, absolutePath)
  const { text, config } = readAuditCi(absolutePath, path)
  return {
    absolutePath,
    path,
    text,
    config,
    entries: allowlistIn(config, path)
  }
}

/**
 * The advisories a repo's `audit-ci.jsonc` lets through in entries that
 * `tim deps allow` did not write.
 *
 * @param {string} workspaceRoot
 * @param {string} repo
 * @returns {string[]}
 * @throws {TimError} NOT_FOUND when the repo has no audit-ci config; PARSE when that config is not plain JSON or its allowlist is not a list
 */
export const handWrittenAdvisoriesIn = (workspaceRoot, repo) =>
  readAllowlist(workspaceRoot, repo)
    .entries.filter((entry) => !isTimEntry(entry))
    .flatMap(advisoriesNamedBy)

const assertNoHandWrittenEntryFor = (generated, handWritten, path) => {
  const handWrittenAdvisories = handWritten.flatMap(advisoriesNamedBy)
  const clashes = generated
    .map(advisoryOf)
    .filter((advisory) => handWrittenAdvisories.includes(advisory))
  if (clashes.length === 0) return
  throw new TimError(
    'USAGE',
    `${path} has an entry for ${clashes.join(', ')} that tim deps allow did not write. A person owns that entry: lift the allow with tim deps lift ${clashes[0]}, or take the entry out of the file.`
  )
}

/**
 * Generate the entries `tim deps allow` owns in the `allowlist` of a
 * repo's `audit-ci.jsonc` from the allows in `config/dependency-sets.json`,
 * then print the file, write it or compare it with what is there. An entry
 * is tim's when its notes end with `TIM_ENTRY_MARKER`. Every other entry,
 * and every other key, stays as the file has it, in its order, and tim's
 * entries follow them in advisory id order.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.repo - A repo in `repos.json` with an `audit-ci.jsonc`
 * @param {'print'|'write'|'check'} args.mode
 * @returns {{repo: string, path: string, mode: string, upToDate: boolean, written: boolean, content: string}}
 *   `path` is relative to the workspace root. `upToDate` says whether tim's
 *   entries in the file matched the allows before anything was written; the
 *   file is written only when they did not.
 * @throws {TimError} USAGE when the repo is not in `repos.json`, or when an entry tim did not write names an advisory an allow covers; NOT_FOUND when it has no audit-ci config; PARSE when that config is not plain JSON or its allowlist is not a list
 */
export const syncAuditCiConfig = ({ workspaceRoot, repo, mode }) => {
  const dependencySets = loadDependencySets(workspaceRoot)
  assertRepoInManifest(workspaceRoot, repo)
  const { absolutePath, path, text, config, entries } = readAllowlist(
    workspaceRoot,
    repo
  )
  const handWritten = entries.filter((entry) => !isTimEntry(entry))
  const generated = auditCiAllowlistOf({ repo, dependencySets })
  assertNoHandWrittenEntryFor(generated, handWritten, path)
  const upToDate = isDeepStrictEqual(
    entries.filter(isTimEntry).toSorted(byAdvisory),
    generated
  )
  const content = upToDate
    ? text
    : prettierJson({ ...config, allowlist: [...handWritten, ...generated] })
  const written = mode === 'write' && !upToDate
  if (written) writeFileSync(absolutePath, content)
  return { repo, path, mode, upToDate, written, content }
}
