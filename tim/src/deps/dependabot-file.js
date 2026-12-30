import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { TimError } from '../errors.js'
import {
  assertHoldsInScope,
  assertReposInScope,
  holdScopesOf,
  loadDependencySets,
  mavenReposInScope
} from './dependency-sets.js'
import { renderDependabotConfig } from './dependabot.js'
import { WORKSPACE_NPM_PROJECT, depsCheckoutPath } from './checkout.js'
import { findDockerFiles } from './docker-images.js'
import { declaredNamesIn, npmProjectFoldersNaming } from './npm-projects.js'
import { trackedFilesOnDisk } from './repo-files.js'

export const DEPENDABOT_MODES = ['print', 'write', 'check']

/**
 * The folders the generated Dependabot config gives an npm update, as
 * Dependabot names them: `/tim` for `tim`, each folder whose `package.json`
 * declares one of `maven.npmProjectsNaming` for a repo in scope for Maven
 * updates, else `/`.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.repo - A repo in `repos.json`, or `tim`
 * @param {{files: () => Promise<string[]>, read: (path: string) => Promise<string|null>}} args.source - The repo's files, from `trackedFilesAt` or `trackedFilesOnDisk`
 * @param {object} dependencySets - From `loadDependencySets`
 * @returns {Promise<string[]>}
 */
export const npmUpdateFolders = async (
  { workspaceRoot, repo, source },
  dependencySets
) => {
  if (repo === WORKSPACE_NPM_PROJECT) return [`/${WORKSPACE_NPM_PROJECT}`]
  if (!mavenReposInScope(workspaceRoot, dependencySets).includes(repo)) {
    return ['/']
  }
  return npmProjectFoldersNaming(
    source,
    await source.files(),
    dependencySets.maven.npmProjectsNaming
  )
}

const checkoutOf = (workspaceRoot, repo) =>
  repo === WORKSPACE_NPM_PROJECT
    ? workspaceRoot
    : depsCheckoutPath(workspaceRoot, repo)

const dependabotTargetOf = async (
  workspaceRoot,
  repo,
  ecosystem,
  dependencySets
) => {
  const npm = await npmUpdateFolders(
    {
      workspaceRoot,
      repo,
      source: trackedFilesOnDisk(checkoutOf(workspaceRoot, repo))
    },
    dependencySets
  )
  if (repo === WORKSPACE_NPM_PROJECT) {
    return {
      path: join('.github', 'dependabot.yml'),
      directories: { npm, actions: ['/', '/.github/actions/*'] }
    }
  }
  return {
    path: join('repos', repo, '.github', 'dependabot.yml'),
    directories:
      ecosystem === 'maven'
        ? { maven: '/', npm, actions: ['/'] }
        : { npm, actions: ['/'] }
  }
}

const npmPackageNamesOf = (workspaceRoot, repo, npmDirectories) => {
  const checkout = checkoutOf(workspaceRoot, repo)
  const names = npmDirectories.flatMap((folder) => {
    const path = join(checkout, folder, 'package.json')
    return existsSync(path) ? declaredNamesIn(readFileSync(path, 'utf8')) : []
  })
  return [...new Set(names)].sort()
}

const dockerFilesOf = (workspaceRoot, repo) =>
  repo === WORKSPACE_NPM_PROJECT
    ? findDockerFiles(workspaceRoot, { skipFolders: ['repos', 'workareas'] })
    : findDockerFiles(depsCheckoutPath(workspaceRoot, repo))

const ecosystemOfRepo = (repo, scopes) =>
  scopes.maven.includes(repo) ? 'maven' : 'npm'

const assertRepoCanTakeConfig = (workspaceRoot, repo, scopes) => {
  assertReposInScope([repo], [...scopes.npm, ...scopes.maven].sort())
  const checkout = depsCheckoutPath(workspaceRoot, repo)
  if (!existsSync(checkout)) {
    throw new TimError(
      'NOT_FOUND',
      `Can't find ${repo} at ${checkout}. This command writes Dependabot config for repos cloned under repos/, and for the workspace's own tim folder.`
    )
  }
}

const readCurrent = (path) =>
  existsSync(path) ? readFileSync(path, 'utf8') : null

/**
 * Generate a repo's `.github/dependabot.yml` from the workspace's coupled
 * package sets, then print it, write it or compare it with the file. A
 * repo in scope for Maven updates gets Maven and GitHub Actions updates;
 * any other gets npm and GitHub Actions updates, with a group for each
 * repo-scoped set its `package.json` declares a
 * member of. For `tim` the file is the
 * workspace's own, at its root, with npm updates for the `tim` folder and
 * GitHub Actions updates for its workflows and composite actions. Each
 * folder of the checkout holding a Dockerfile or Compose file with an
 * image no set moves gets a `docker` or `docker-compose` update; for `tim`
 * that is the workspace outside `repos/` and `workareas/`.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.repo - A repo in scope for the sets or for Maven updates, cloned under `repos/`, or `tim`
 * @param {'print'|'write'|'check'} args.mode
 * @returns {Promise<{repo: string, path: string, mode: string, upToDate: boolean, written: boolean, content: string}>}
 *   `path` is relative to the workspace root. `upToDate` says whether the
 *   file matched the generated text before anything was written.
 * @throws {TimError} USAGE when the repo, or a repo a hold covers, is not in scope; NOT_FOUND when the repo is not cloned, or git cannot list its files
 */
export const syncDependabotConfig = async ({ workspaceRoot, repo, mode }) => {
  const dependencySets = loadDependencySets(workspaceRoot)
  const scopes = holdScopesOf(workspaceRoot, dependencySets)
  assertHoldsInScope(dependencySets.holds, scopes)
  assertRepoCanTakeConfig(workspaceRoot, repo, scopes)
  const ecosystem = ecosystemOfRepo(repo, scopes)
  const { path, directories } = await dependabotTargetOf(
    workspaceRoot,
    repo,
    ecosystem,
    dependencySets
  )
  const absolutePath = join(workspaceRoot, path)
  const content = renderDependabotConfig({
    repo,
    dependencySets,
    ecosystem,
    directories,
    dockerFiles: await dockerFilesOf(workspaceRoot, repo),
    packageNames: npmPackageNamesOf(workspaceRoot, repo, directories.npm)
  })
  const upToDate = readCurrent(absolutePath) === content
  const written = mode === 'write' && !upToDate
  if (written) {
    mkdirSync(dirname(absolutePath), { recursive: true })
    writeFileSync(absolutePath, content)
  }
  return { repo, path, mode, upToDate, written, content }
}
