import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { rosterOf } from '../../constants/repos.js'
import { TimError } from '../../errors.js'
import { WORKSPACE_NPM_PROJECT } from '../checkout.js'
import { loadDependencySets, mavenReposInScope } from '../dependency-sets.js'
import { dockerEcosystemOfPath } from '../docker-images.js'
import { npmProjectFoldersNaming, packageJsonPathsIn } from '../npm-projects.js'
import { trackedFilesAt, trackedFilesOnDisk } from '../repo-files.js'
import { unpinnedActionRefsIn } from './action-refs.js'
import { npmInstallFindingsIn } from './dockerfile-npm.js'
import { literalOverridesIn } from './overrides.js'
import { rangedSetMembersIn } from './set-ranges.js'
import {
  STACK_COMPOSE_FILE,
  TEST_IMAGE_FILE,
  TEST_SOURCE_FILE,
  stackImageMismatchesIn,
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

const npmFoldersOf = async ({ workspaceRoot, repo, source, paths }, sets) => {
  if (repo === WORKSPACE_NPM_PROJECT) return [`/${WORKSPACE_NPM_PROJECT}`]
  if (!mavenReposInScope(workspaceRoot, sets).includes(repo)) return ['/']
  return npmProjectFoldersNaming(source, paths, sets.maven.npmProjectsNaming)
}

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
    testImageFiles,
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
    if (testImageFiles.length === 0 && testSourceFiles.length === 0) return []
    const stackFiles = await context.stackFiles()
    return [
      ...stackImageMismatchesIn(testImageFiles, stackFiles),
      ...testImageLiteralsIn(testSourceFiles, stackFiles)
    ]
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
 * Run the dependency checks against one repo, or `tim` for the workspace,
 * and list what each finds:
 *
 * - `overrides`: an npm `overrides` entry that writes a version, not a
 *   reference such as `"$joi"`
 * - `set-ranges`: a cross-repo set member declared with a range
 * - `action-refs`: a GitHub Actions `uses:` that is neither a full commit
 *   SHA with a version comment nor `@main` on a repo
 *   `actions.mainBranchAllowed` names
 * - `stack-images`: an image in a test Dockerfile ({@link TEST_IMAGE_FILE})
 *   at a tag other than the one the workspace stack runs, and an image
 *   test code ({@link TEST_SOURCE_FILE}) writes as a string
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
    testImageFiles: await readRepoTestFiles(TEST_IMAGE_FILE),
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
      npmFoldersOf({ workspaceRoot, repo, source, paths }, dependencySets),
    npmrcTracked: paths.includes('.npmrc')
  })
  const ordered = REPO_CHECKS.filter((check) => checks.includes(check))
  const findings = await Promise.all(ordered.map((check) => runners[check]()))
  return { repo, ref: ref ?? null, checks: ordered, findings: findings.flat() }
}
