import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { TimError } from '../errors.js'
import {
  assertHoldsInScope,
  assertReposInScope,
  holdScopesOf,
  loadDependencySets
} from './dependency-sets.js'
import { renderDependabotConfig } from './dependabot.js'
import { WORKSPACE_NPM_PROJECT, depsCheckoutPath } from './checkout.js'
import { findDockerFiles } from './docker-images.js'
import { npmProjectFoldersNaming } from './npm-projects.js'
import { packageNamesIn } from './package-names.js'
import { trackedFilesOnDisk } from './repo-files.js'

export const DEPENDABOT_MODES = ['print', 'write', 'check']

const WORKSPACE_TARGET = {
  path: join('.github', 'dependabot.yml'),
  directories: {
    npm: [`/${WORKSPACE_NPM_PROJECT}`],
    actions: ['/', '/.github/actions/*']
  }
}

const repoDirectoriesOf = async (checkout, ecosystem, { maven }) => {
  if (ecosystem === 'npm') return { npm: ['/'], actions: ['/'] }
  const source = trackedFilesOnDisk(checkout)
  const npm = await npmProjectFoldersNaming(
    source,
    await source.files(),
    maven.npmProjectsNaming
  )
  return { maven: '/', npm, actions: ['/'] }
}

const dependabotTargetOf = async (
  workspaceRoot,
  repo,
  ecosystem,
  dependencySets
) =>
  repo === WORKSPACE_NPM_PROJECT
    ? WORKSPACE_TARGET
    : {
        path: join('repos', repo, '.github', 'dependabot.yml'),
        directories: await repoDirectoriesOf(
          depsCheckoutPath(workspaceRoot, repo),
          ecosystem,
          dependencySets
        )
      }

const npmPackageNamesOf = (workspaceRoot, repo, npmDirectories) => {
  const checkout =
    repo === WORKSPACE_NPM_PROJECT
      ? workspaceRoot
      : depsCheckoutPath(workspaceRoot, repo)
  const names = npmDirectories.flatMap((folder) =>
    packageNamesIn(join(checkout, folder))
  )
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
 * repo-scoped set its `package.json` or `package-lock.json` names a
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
