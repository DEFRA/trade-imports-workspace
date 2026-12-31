import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { rosterOf } from '../../constants/repos.js'
import { TimError } from '../../errors.js'
import { WORKSPACE_NPM_PROJECT } from '../checkout.js'
import { loadDependencySets } from '../dependency-sets.js'
import { npmUpdateFolders } from '../dependabot-file.js'
import { dockerEcosystemOfPath } from '../docker-images.js'
import { packageJsonPathsIn } from '../npm-projects.js'
import { trackedFilesAt, trackedFilesOnDisk } from '../repo-files.js'
import { unpinnedActionRefsIn } from './action-refs.js'
import { npmInstallFindingsIn } from './dockerfile-npm.js'
import { literalOverridesIn } from './overrides.js'
import { rangedSetMembersIn } from './set-ranges.js'
import {
  STACK_COMPOSE_FILE,
  TEST_SOURCE_FILE,
  testImageLiteralsIn
} from './stack-images.js'
import { MAVEN_WRAPPER_FILE, unmovedPinsIn } from './unmoved-pins.js'

const GITHUB_FILE =
  /^\.github\/(workflows\/[^/]+|actions\/(.+\/)?action)\.ya?ml$/

/**
 * The checks `checkRepo` can run, in the order it runs them.
 */
export const REPO_CHECKS = [
  'overrides',
  'set-ranges',
  'action-refs',
  'stack-images',
  'unmoved-pins',
  'dockerfile-npm'
]

const scopeOf = (workspaceRoot, repo) =>
  repo === WORKSPACE_NPM_PROJECT
    ? {
        folder: workspaceRoot,
        manifests: ['tim/package.json'],
        skipFolders: ['repos', 'workareas']
      }
    : {
        folder: join(workspaceRoot, 'repos', repo),
        manifests: ['package.json'],
        skipFolders: []
      }

const isUnderSkippedFolder = (path, skipFolders) =>
  skipFolders.includes(path.split('/')[0])

const assertCheckable = (workspaceRoot, repo, folder) => {
  if (
    repo !== WORKSPACE_NPM_PROJECT &&
    !rosterOf(workspaceRoot).repos.includes(repo)
  ) {
    throw new TimError(
      'USAGE',
      `${repo} is not in repos.json. Give a repo it lists, or tim for the workspace.`
    )
  }
  if (!existsSync(folder)) {
    throw new TimError(
      'NOT_FOUND',
      `${repo} has no checkout at ${folder}. Clone it first.`
    )
  }
}

const readMatching = async (source, paths, matches) => {
  const read = await Promise.all(
    paths.filter(matches).map(async (file) => ({
      file,
      text: await source.read(file)
    }))
  )
  return read.filter(({ text }) => text !== null)
}

const checkRunners = (
  {
    manifests,
    githubFiles,
    testSourceFiles,
    wrapperFiles,
    packageJsonFiles,
    dockerFiles
  },
  context
) => ({
  overrides: () => manifests.flatMap(literalOverridesIn),
  'set-ranges': () =>
    manifests.flatMap((manifest) =>
      rangedSetMembersIn(manifest, context.dependencySets.sets)
    ),
  'action-refs': () =>
    githubFiles.flatMap((file) =>
      unpinnedActionRefsIn(
        file,
        context.dependencySets.actions.mainBranchAllowed
      )
    ),
  'stack-images': async () => {
    if (testSourceFiles.length === 0) return []
    return testImageLiteralsIn(testSourceFiles, await context.stackFiles())
  },
  'unmoved-pins': async () =>
    unmovedPinsIn(
      { wrapperFiles, packageJsonFiles, dockerFiles },
      await context.npmFolders(),
      context.dependencySets.acceptedUnmovedPins
    ),
  'dockerfile-npm': () =>
    dockerFiles
      .filter(({ ecosystem }) => ecosystem === 'docker')
      .flatMap((dockerfile) =>
        npmInstallFindingsIn(dockerfile, {
          npmrcTracked: context.npmrcTracked
        })
      )
})

const stackComposeFilesOf = async (workspaceRoot) => {
  const workspace = trackedFilesOnDisk(workspaceRoot)
  return readMatching(workspace, await workspace.files(), (path) =>
    STACK_COMPOSE_FILE.test(path)
  )
}

/**
 * Run the dependency checks ({@link REPO_CHECKS}) against one repo, or
 * `tim` for the workspace, and list what each finds.
 *
 * A repo is read at `ref` when given, else as it is on disk. The workspace
 * stack is always read as it is on disk. For `tim`, the manifest is
 * `tim/package.json` and the GitHub files are the workspace's own.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.repo - A repo in `repos.json`, or `tim`
 * @param {string} [args.ref]
 * @param {string[]} [args.checks] - Some of {@link REPO_CHECKS}; all of them when not given
 * @returns {Promise<{repo: string, ref: string|null, checks: string[], findings: {check: string, file: string, line: number, text: string, message: string}[]}>}
 * @throws {TimError} USAGE for a repo `repos.json` does not list, NOT_FOUND for a repo with no checkout
 */
export const checkRepo = async ({
  workspaceRoot,
  repo,
  ref,
  checks = REPO_CHECKS
}) => {
  const { folder, manifests, skipFolders } = scopeOf(workspaceRoot, repo)
  assertCheckable(workspaceRoot, repo, folder)
  const source = ref ? trackedFilesAt(folder, ref) : trackedFilesOnDisk(folder)
  const paths = (await source.files()).filter(
    (path) => !isUnderSkippedFolder(path, skipFolders)
  )
  const readRepoTestFiles = (pattern) =>
    repo === WORKSPACE_NPM_PROJECT
      ? []
      : readMatching(source, paths, (path) => pattern.test(path))
  const packageJsonPaths = packageJsonPathsIn(paths)
  const files = {
    manifests: await readMatching(source, paths, (path) =>
      manifests.includes(path)
    ),
    githubFiles: await readMatching(source, paths, (path) =>
      GITHUB_FILE.test(path)
    ),
    testSourceFiles: await readRepoTestFiles(TEST_SOURCE_FILE),
    wrapperFiles: await readMatching(
      source,
      paths,
      (path) => path === MAVEN_WRAPPER_FILE
    ),
    packageJsonFiles: await readMatching(source, paths, (path) =>
      packageJsonPaths.includes(path)
    ),
    dockerFiles: (
      await readMatching(source, paths, (path) => dockerEcosystemOfPath(path))
    ).map((file) => ({ ...file, ecosystem: dockerEcosystemOfPath(file.file) }))
  }
  const dependencySets = loadDependencySets(workspaceRoot)
  const runners = checkRunners(files, {
    dependencySets,
    stackFiles: () => stackComposeFilesOf(workspaceRoot),
    npmFolders: () =>
      npmUpdateFolders({ workspaceRoot, repo, source }, dependencySets),
    npmrcTracked: paths.includes('.npmrc')
  })
  const ordered = REPO_CHECKS.filter((check) => checks.includes(check))
  const findings = await Promise.all(ordered.map((check) => runners[check]()))
  return { repo, ref: ref ?? null, checks: ordered, findings: findings.flat() }
}
