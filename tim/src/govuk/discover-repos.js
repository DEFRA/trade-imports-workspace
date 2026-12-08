import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { writeJsonAtomic } from '../backlog/io.js'
import { rosterOf } from '../constants/repos.js'
import { loadDependencySets, reposInScope } from '../deps/dependency-sets.js'
import { TimError } from '../errors.js'
import { runFolder } from './state.js'
import { stateTimestamp } from './transitions.js'

const PACKAGE = 'govuk-frontend'

const dependsOnGovuk = (packagePath) => {
  const manifest = JSON.parse(readFileSync(packagePath, 'utf8'))
  return Object.hasOwn(
    { ...manifest.dependencies, ...manifest.devDependencies },
    PACKAGE
  )
}

const byPackagePath = (left, right) => {
  const leftPath = `${left}/package.json`
  const rightPath = `${right}/package.json`
  if (leftPath === rightPath) return 0
  return leftPath < rightPath ? -1 : 1
}

const clonedFoldersIn = (reposDir) =>
  readdirSync(reposDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)

const refuseReposOutside = (repos, allowed, { outsideText, allowedText }) => {
  const outside = repos.filter((repo) => !allowed.includes(repo))
  if (outside.length === 0) return
  throw new TimError(
    'USAGE',
    `${outside.join(', ')} ${outsideText(outside.length)}. ${allowedText}: ${allowed.join(', ') || 'none'}.`
  )
}

const OUT_OF_SCOPE = {
  outsideText: (count) =>
    `${count === 1 ? 'is' : 'are'} not in scope for the dependency sets`,
  allowedText: 'Repos in scope'
}

const NOT_USING_GOVUK = {
  outsideText: (count) =>
    `${count === 1 ? 'is' : 'are'} not cloned under repos/ with govuk-frontend in package.json`,
  allowedText: 'Repos that are'
}

/**
 * The repos a govuk-frontend upgrade covers: each repo in scope for the
 * dependency sets (`defaults.repos` in `config/dependency-sets.json`,
 * `exclude` honoured) that is a real folder, not a symlink, under the
 * repos folder and whose own package.json lists govuk-frontend in
 * dependencies or devDependencies. Other folders under repos/ are left
 * out. With `repos`, only those.
 *
 * @param {string} workspaceRoot
 * @param {object} [options]
 * @param {string[]} [options.repos] - Narrows the run to these repos
 * @returns {string[]} Repo names in package.json path order
 * @throws {TimError} NOT_FOUND when the repos folder or config/dependency-sets.json is missing; USAGE naming each repo given that is not in scope or does not depend on govuk-frontend
 */
export const reposUsingGovuk = (workspaceRoot, { repos } = {}) => {
  const reposDir = join(workspaceRoot, rosterOf(workspaceRoot).reposDir)
  if (!existsSync(reposDir)) {
    throw new TimError('NOT_FOUND', `Repos dir not found: ${reposDir}`)
  }
  const inScope = reposInScope(workspaceRoot, loadDependencySets(workspaceRoot))
  const usingGovuk = clonedFoldersIn(reposDir)
    .filter((repo) => inScope.includes(repo))
    .filter((repo) => existsSync(join(reposDir, repo, 'package.json')))
    .toSorted(byPackagePath)
    .filter((repo) => dependsOnGovuk(join(reposDir, repo, 'package.json')))
  if (!repos) return usingGovuk
  refuseReposOutside(repos, inScope, OUT_OF_SCOPE)
  refuseReposOutside(repos, usingGovuk, NOT_USING_GOVUK)
  return usingGovuk.filter((repo) => repos.includes(repo))
}

const runMetaPath = (workspaceRoot, runId) =>
  join(runFolder(workspaceRoot, runId), '.run-meta.json')

/**
 * Finds the repos a govuk-frontend upgrade run covers and writes the run's
 * `.run-meta.json`. An unattended run also records its mode.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.runId
 * @param {string} [args.ticket] - The key commit messages carry. Defaults to the run id
 * @param {boolean} [args.unattended=false]
 * @param {string} [args.branch]
 * @param {string} [args.target] - As given, prefix and all
 * @param {string[]} [args.repos] - Narrows the run to these repos, recorded as `repos_given`
 * @returns {{path: string, meta: {ticket: string, mode?: 'unattended', branch: string|null, target_version: string|null, repos_given?: string[], repos: string[], discovered_at: string}}}
 * @throws {TimError} NOT_FOUND when the repos folder or config/dependency-sets.json is missing; USAGE when a repo given is out of scope
 */
export const writeRunMeta = ({
  workspaceRoot,
  runId,
  ticket = runId,
  unattended = false,
  branch,
  target,
  repos
}) => {
  const meta = {
    ticket,
    ...(unattended ? { mode: 'unattended' } : {}),
    branch: branch || null,
    target_version: target || null,
    ...(repos ? { repos_given: repos } : {}),
    repos: reposUsingGovuk(workspaceRoot, { repos }),
    discovered_at: stateTimestamp()
  }
  const path = runMetaPath(workspaceRoot, runId)
  writeJsonAtomic(path, meta)
  return { path, meta }
}

/**
 * The ticket key a run's commit messages carry: the `ticket` in its
 * `.run-meta.json`, else the run id.
 *
 * @param {string} workspaceRoot
 * @param {string} runId
 * @returns {string}
 */
export const runTicket = (workspaceRoot, runId) => {
  const path = runMetaPath(workspaceRoot, runId)
  if (!existsSync(path)) return runId
  return JSON.parse(readFileSync(path, 'utf8')).ticket || runId
}

/**
 * @param {ReturnType<typeof writeRunMeta>} written
 * @returns {string[]}
 */
export const runMetaLines = ({ path, meta: { repos } }) => [
  `Discovered ${repos.length} repo(s) consuming govuk-frontend:`,
  ...repos.map((repo) => `  ${repo}`),
  '',
  `Wrote: ${path}`
]
