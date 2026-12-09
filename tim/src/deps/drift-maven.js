import { existsSync } from 'node:fs'
import { run } from '../exec/exec.js'
import { isTimError, TimError } from '../errors.js'
import { fetchOrigin } from '../git/fetch-origin.js'
import { depsCheckoutPath } from './checkout.js'
import { loadDependencySets, mavenReposInScope } from './dependency-sets.js'
import {
  compareExactVersions,
  exactVersionOf,
  isStableVersion,
  jumpBetweenExactVersions
} from './exact-version.js'
import { mergePolicyFor } from './policy.js'
import { pomCoordinates } from './pom.js'

const JUMPS = ['major', 'minor', 'patch']

const countsOf = (packages) =>
  Object.fromEntries(
    JUMPS.map((jump) => [
      jump,
      packages.filter((entry) => entry.jump === jump).length
    ])
  )

const pomAt = async (folder, ref) => {
  const result = await run('git', ['show', `${ref}:./pom.xml`], {
    cwd: folder
  })
  return result.exitCode === 0 ? result.stdout : null
}

const newestStableOf = (versions) =>
  versions
    .filter(isStableVersion)
    .map(exactVersionOf)
    .toSorted(compareExactVersions)
    .at(-1)

/**
 * Asks Maven Central for each coordinate once, however many repos set it.
 *
 * @param {{publishedVersions: (coordinate: string) => Promise<string[]>}} maven - From `createMavenCentralClient`
 * @returns {(coordinate: string) => Promise<string[]>}
 */
export const cachedPublishedVersions = (maven) => {
  const asked = new Map()
  return (coordinate) => {
    if (!asked.has(coordinate)) {
      asked.set(coordinate, maven.publishedVersions(coordinate))
    }
    return asked.get(coordinate)
  }
}

const notCheckedEntry = (entry, reason) => ({
  package: entry.package,
  current: entry.current,
  reason
})

const driftOf = ({ entry, newest, dependencySets, repo }) => {
  const current = exactVersionOf(entry.current)
  const proposed = newest.text
  const { policy } = mergePolicyFor({
    dependencySets,
    packageName: entry.package,
    from: entry.current,
    to: proposed,
    repo
  })
  return {
    package: entry.package,
    current: entry.current,
    proposed,
    jump: jumpBetweenExactVersions(current, newest),
    policy,
    held: policy === 'held',
    source: entry.source
  }
}

const checkEntry = async ({ entry, versionsOf, dependencySets, repo }) => {
  const current = exactVersionOf(entry.current)
  if (!current) {
    return { notChecked: notCheckedEntry(entry, 'tim cannot read its version') }
  }
  let versions
  try {
    versions = await versionsOf(entry.package)
  } catch (error) {
    if (!isTimError(error)) throw error
    return { notChecked: notCheckedEntry(entry, error.message) }
  }
  const newest = newestStableOf(versions)
  if (!newest || compareExactVersions(newest, current) <= 0) return {}
  return { drift: driftOf({ entry, newest, dependencySets, repo }) }
}

const byPackage = (left, right) => left.package.localeCompare(right.package)

/**
 * The Maven packages one Java service's `pom.xml` at a ref could move to
 * their newest stable release on Maven Central: its parent, imported BOMs,
 * versioned dependencies and plugins, and the properties that override a
 * version Spring Boot manages, which Dependabot cannot see. Each comes
 * with its jump, its merge policy for this repo (a version a hold covers
 * is `held`) and where the POM sets its version. A coordinate Maven
 * Central cannot answer for is listed under `notChecked`.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.repo
 * @param {string} args.ref - The git ref to read `pom.xml` at, such as `origin/main`
 * @param {object} args.dependencySets - From `loadDependencySets`
 * @param {(coordinate: string) => Promise<string[]>} args.versionsOf - From {@link cachedPublishedVersions}
 * @param {boolean} [args.fetch] - Fetch origin in the checkout before reading the ref
 * @returns {Promise<{repo: string, read: boolean, fetched?: boolean, packages: object[], notChecked: object[], counts: {major: number, minor: number, patch: number}}>}
 */
export const repoMavenDrift = async ({
  workspaceRoot,
  repo,
  ref,
  dependencySets,
  versionsOf,
  fetch = false
}) => {
  const folder = depsCheckoutPath(workspaceRoot, repo)
  const cloned = existsSync(folder)
  const fetchedEntry = fetch
    ? { fetched: cloned && (await fetchOrigin(folder)) }
    : {}
  const text = cloned ? await pomAt(folder, ref) : null
  if (text === null) {
    return {
      repo,
      read: false,
      ...fetchedEntry,
      packages: [],
      notChecked: [],
      counts: countsOf([])
    }
  }
  const checked = await Promise.all(
    pomCoordinates(text).map((entry) =>
      checkEntry({ entry, versionsOf, dependencySets, repo })
    )
  )
  const packages = checked
    .flatMap(({ drift }) => (drift ? [drift] : []))
    .toSorted(byPackage)
  return {
    repo,
    read: true,
    ...fetchedEntry,
    packages,
    notChecked: checked.flatMap(({ notChecked }) =>
      notChecked ? [notChecked] : []
    ),
    counts: countsOf(packages)
  }
}

const assertMavenReposInScope = (repos, inScope) => {
  const outside = repos.filter((repo) => !inScope.includes(repo))
  if (outside.length === 0) return
  throw new TimError(
    'USAGE',
    `${outside.join(', ')} ${outside.length === 1 ? 'is' : 'are'} not in scope for Maven updates. Repos in scope: ${inScope.join(', ')}.`
  )
}

/**
 * Each Java service's Maven drift at the ref, read one repo at a time, so
 * Maven Central is asked about each coordinate once. With `fetch`, each
 * repo fetches origin first; a repo whose fetch fails is still read, from
 * its local ref, and marked `fetched: false`.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string[]} [args.repos] - Defaults to every repo in `maven.repos` of `config/dependency-sets.json`
 * @param {string} args.ref
 * @param {boolean} [args.fetch]
 * @param {{publishedVersions: (coordinate: string) => Promise<string[]>}} args.maven - From `createMavenCentralClient`
 * @returns {Promise<{ref: string, repos: object[]}>}
 * @throws {TimError} USAGE naming each repo given that is not in scope for Maven updates
 */
export const mavenDependencyDrift = async ({
  workspaceRoot,
  repos,
  ref,
  fetch = false,
  maven
}) => {
  const dependencySets = loadDependencySets(workspaceRoot)
  const inScope = mavenReposInScope(workspaceRoot, dependencySets)
  if (repos) assertMavenReposInScope(repos, inScope)
  const versionsOf = cachedPublishedVersions(maven)
  const results = []
  for (const repo of repos ?? inScope) {
    results.push(
      await repoMavenDrift({
        workspaceRoot,
        repo,
        ref,
        dependencySets,
        versionsOf,
        fetch
      })
    )
  }
  return { ref, repos: results }
}
