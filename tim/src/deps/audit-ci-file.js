import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { relative } from 'node:path'
import { TimError } from '../errors.js'
import { auditCiPathOf } from './allows.js'
import { loadDependencySets, manifestRepoNames } from './dependency-sets.js'
import { prettierJson } from './json-layout.js'

const notesOf = (
  { advisory, package: packageName, fixedIn, reason, owner },
  cooldownDays
) =>
  `${reason.replace(/\.+$/, '')}. Owner ${owner}. Ends when ${packageName} ${fixedIn} clears the ${cooldownDays}-day cooldown; bump it then and lift this with tim deps lift ${advisory}.`

const nspRecordOf = (allow, cooldownDays) => ({
  [allow.advisory]: {
    active: true,
    expiry: allow.expiry,
    notes: notesOf(allow, cooldownDays)
  }
})

/**
 * The audit-ci allowlist the allows give a repo: one NSPRecord for each
 * allow that covers it, keyed by advisory id, in advisory id order.
 *
 * @param {object} args
 * @param {string} args.repo
 * @param {{defaults: {cooldownDays: number}, allows: object[]}} args.dependencySets - From `loadDependencySets`
 * @returns {object[]}
 */
export const auditCiAllowlistOf = ({ repo, dependencySets }) =>
  dependencySets.allows
    .filter((allow) => allow.repos.includes(repo))
    .toSorted((first, second) => first.advisory.localeCompare(second.advisory))
    .map((allow) => nspRecordOf(allow, dependencySets.defaults.cooldownDays))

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

/**
 * Generate the `allowlist` of a repo's `audit-ci.jsonc` from the allows in
 * `config/dependency-sets.json`, keeping every other key the file has,
 * then print the file, write it or compare it with what is there.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.repo - A repo in `repos.json` with an `audit-ci.jsonc`
 * @param {'print'|'write'|'check'} args.mode
 * @returns {{repo: string, path: string, mode: string, upToDate: boolean, written: boolean, content: string}}
 *   `path` is relative to the workspace root. `upToDate` says whether the
 *   file matched the generated text before anything was written.
 * @throws {TimError} USAGE when the repo is not in `repos.json`; NOT_FOUND when it has no audit-ci config; PARSE when that config is not plain JSON
 */
export const syncAuditCiConfig = ({ workspaceRoot, repo, mode }) => {
  const dependencySets = loadDependencySets(workspaceRoot)
  assertRepoInManifest(workspaceRoot, repo)
  const absolutePath = auditCiPathOf(workspaceRoot, repo)
  const path = relative(workspaceRoot, absolutePath)
  const { text, config } = readAuditCi(absolutePath, path)
  const content = prettierJson({
    ...config,
    allowlist: auditCiAllowlistOf({ repo, dependencySets })
  })
  const upToDate = text === content
  const written = mode === 'write' && !upToDate
  if (written) writeFileSync(absolutePath, content)
  return { repo, path, mode, upToDate, written, content }
}
