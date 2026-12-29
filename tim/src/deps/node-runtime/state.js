import { existsSync } from 'node:fs'
import { upstreamOf } from '../../constants/repos.js'
import { TimError } from '../../errors.js'
import { fetchOrigin } from '../../git/fetch-origin.js'
import {
  DEPENDENCY_SETS_FILE,
  assertReposInScope,
  loadDependencySets,
  stackReposInScope
} from '../dependency-sets.js'
import { installableCutoff, publishedVersionsOf } from '../versions.js'
import { currentNodeOf, nodePinScopeOf, readNodePins } from './pins.js'
import { trackedFilesAt } from '../repo-files.js'
import { baseImageReleases, imageTagParser } from './releases.js'
import { nodeSetTarget } from './target.js'

/**
 * The set in `config/dependency-sets.json` that carries a `runtime`: the
 * Node set.
 *
 * @param {{sets: object[]}} dependencySets - From `loadDependencySets`
 * @returns {object}
 * @throws {TimError} NOT_FOUND when no set has a runtime
 */
export const nodeSetOf = ({ sets }) => {
  const set = sets.find(({ runtime }) => runtime !== undefined)
  if (!set) {
    throw new TimError(
      'NOT_FOUND',
      `${DEPENDENCY_SETS_FILE} has no set with a runtime. Give the node set a runtime with its base images and tag pattern.`
    )
  }
  return set
}

/**
 * The repos the Node set covers: every repo in `repos.json` on
 * `runtime.repos.stack`, plus `include`, less `exclude`, sorted by name.
 *
 * @param {string} workspaceRoot
 * @param {{runtime: {repos: {stack: string, include: string[], exclude: string[]}}}} set - From `nodeSetOf`
 * @returns {string[]}
 */
export const nodeSetReposOf = (workspaceRoot, { runtime }) =>
  stackReposInScope(workspaceRoot, runtime.repos)

/**
 * The tags of each Docker Hub image the set's runtime names, in its order.
 *
 * @param {{tags: (namespace: string, repository: string) => Promise<object[]>}} dockerHub - From `createDockerHubClient`
 * @param {string[]} images - Such as `defradigital/node`
 * @returns {Promise<{name: string, pushedAt: string|null}[][]>}
 */
export const tagsOfEachImage = (dockerHub, images) =>
  Promise.all(
    images.map((image) => {
      const [namespace, repository] = image.split('/')
      return dockerHub.tags(namespace, repository)
    })
  )

const unreadRepo = (repo, upstream, fetchedEntry) => ({
  repo,
  upstream,
  read: false,
  ...fetchedEntry,
  node: null,
  tag: null,
  image: null,
  npm: null,
  consistent: true,
  pins: []
})

const readRepoAt = async ({ workspaceRoot, repo, ref, fetch, imageTagOf }) => {
  const { folder, holdsPins } = nodePinScopeOf(workspaceRoot, repo)
  const upstream = upstreamOf(workspaceRoot, repo)
  const cloned = existsSync(folder)
  const fetchedEntry = fetch
    ? { fetched: cloned && (await fetchOrigin(folder)) }
    : {}
  if (!cloned) return unreadRepo(repo, upstream, fetchedEntry)
  const pins = await readNodePins({
    source: trackedFilesAt(folder, ref),
    holdsPins
  })
  if (pins.length === 0) return unreadRepo(repo, upstream, fetchedEntry)
  return {
    repo,
    upstream,
    read: true,
    ...fetchedEntry,
    ...currentNodeOf(pins, imageTagOf),
    pins
  }
}

const readEachRepo = async (repos, request) => {
  const results = []
  for (const repo of repos) {
    results.push(await readRepoAt({ ...request, repo }))
  }
  return results
}

const unmanagedPinsOf = (repoStates) =>
  repoStates.flatMap(({ repo, pins }) =>
    pins
      .filter(({ managed }) => !managed)
      .map(({ file, line, kind, text, value }) => ({
        repo,
        file,
        line,
        kind,
        text,
        value
      }))
  )

const installableNpmVersions = async (npm, cutoff) =>
  (await publishedVersionsOf('npm', { npm }, { cutoff })).versions

/**
 * The state of the Node set: the Node, base image tag and npm each repo
 * pins at a ref, and the move `nodeSetTarget` gives from Docker Hub's tags
 * of the base images, the nodejs.org release index and the npm registry.
 * It reads every repo `nodeSetReposOf` gives, so the current line and the
 * target are the same whichever `repos` it reports. With `fetch`, each
 * checkout in scope fetches origin first; a repo whose fetch fails is still
 * read, from its local ref, and marked `fetched: false`. A repo with no
 * checkout, or no pin at the ref, is `read: false`. Each repo's `upstream`
 * is the repo it takes its pins from when it syncs, as `repos.json` names
 * it, or null. `unmanaged` lists each pin in a reported repo that
 * `readNodePins` marks `managed: false`, with its repo.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string[]} [args.repos] - The repos to report. Defaults to every repo the Node set covers
 * @param {string} args.ref
 * @param {boolean} [args.fetch]
 * @param {{tags: Function}} args.dockerHub - From `createDockerHubClient`
 * @param {{releases: Function}} args.nodejs - From `createNodejsDistClient`
 * @param {{publishedVersions: Function, publishTimes: Function}} args.npm - From `createNpmRegistryClient`
 * @param {Date} [args.now]
 * @returns {Promise<{ref: string, policy: object, line: number|null, target: object|null, security: object|null, olderLines: object[], major: object|null, repos: object[], unmanaged: {repo: string, file: string, line: number, kind: string, text: string, value: string}[]}>}
 * @throws {TimError} USAGE naming each repo given that is not in scope, NOT_FOUND when no set has a runtime
 */
export const nodeSetState = async ({
  workspaceRoot,
  repos,
  ref,
  fetch = false,
  dockerHub,
  nodejs,
  npm,
  now = new Date()
}) => {
  const dependencySets = loadDependencySets(workspaceRoot)
  const set = nodeSetOf(dependencySets)
  const inScope = nodeSetReposOf(workspaceRoot, set)
  if (repos) assertReposInScope(repos, inScope, 'node')
  const imageTagOf = imageTagParser(set.runtime.tagPattern)
  const { cooldownDays } = dependencySets.defaults
  const repoStates = await readEachRepo(inScope, {
    workspaceRoot,
    ref,
    fetch,
    imageTagOf
  })
  const [imageTags, nodeReleases, npmVersions] = await Promise.all([
    tagsOfEachImage(dockerHub, set.runtime.images),
    nodejs.releases(),
    installableNpmVersions(npm, installableCutoff(now, cooldownDays))
  ])
  const standing = nodeSetTarget({
    repos: repoStates,
    imageReleases: baseImageReleases({
      tagsOfEachImage: imageTags,
      imageTagOf,
      nodeReleases
    }),
    nodeReleases,
    npmVersions,
    set,
    cooldownDays,
    now
  })
  const reported = repos ?? inScope
  const reportedStates = repoStates.filter(({ repo }) =>
    reported.includes(repo)
  )
  return {
    ref,
    policy: {
      set: set.policy,
      parkedMajorFlagAfterDays: set.runtime.parkedMajorFlagAfterDays,
      majorPolicy: set.runtime.majorPolicy,
      cooldownDays,
      securityReleasesSkipCooldown: set.runtime.securityReleasesSkipCooldown
    },
    ...standing,
    repos: standing.repos.filter(({ repo }) => reported.includes(repo)),
    unmanaged: unmanagedPinsOf(reportedStates)
  }
}
