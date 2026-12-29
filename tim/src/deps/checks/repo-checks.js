import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { rosterOf } from '../../constants/repos.js'
import { TimError } from '../../errors.js'
import { WORKSPACE_NPM_PROJECT } from '../checkout.js'
import { loadDependencySets } from '../dependency-sets.js'
import { trackedFilesAt, trackedFilesOnDisk } from '../repo-files.js'
import { unpinnedActionRefsIn } from './action-refs.js'
import { literalOverridesIn } from './overrides.js'
import { rangedSetMembersIn } from './set-ranges.js'
import {
  STACK_COMPOSE_FILE,
  TEST_IMAGE_FILE,
  TEST_SOURCE_FILE,
  stackImageMismatchesIn,
  testImageLiteralsIn
} from './stack-images.js'

const GITHUB_FILE =
  /^\.github\/(workflows\/[^/]+|actions\/(.+\/)?action)\.ya?ml$/

/**
 * The checks `checkRepo` can run, in the order it runs them.
 */
export const REPO_CHECKS = [
  'overrides',
  'set-ranges',
  'action-refs',
  'stack-images'
]

const scopeOf = (workspaceRoot, repo) =>
  repo === WORKSPACE_NPM_PROJECT
    ? { folder: workspaceRoot, manifests: ['tim/package.json'] }
    : {
        folder: join(workspaceRoot, 'repos', repo),
        manifests: ['package.json']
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
  { manifests, githubFiles, testImageFiles, testSourceFiles },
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
  }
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
 * - `stack-images`: an image in `src/test/resources/containers/*.Dockerfile`
 *   at a tag other than the one the workspace stack runs, and an image
 *   Java or TypeScript test code under `src/test/` writes as a string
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
  const { folder, manifests } = scopeOf(workspaceRoot, repo)
  assertCheckable(workspaceRoot, repo, folder)
  const source = ref ? trackedFilesAt(folder, ref) : trackedFilesOnDisk(folder)
  const paths = await source.files()
  const readRepoTestFiles = (pattern) =>
    repo === WORKSPACE_NPM_PROJECT
      ? []
      : readMatching(source, paths, (path) => pattern.test(path))
  const files = {
    manifests: await readMatching(source, paths, (path) =>
      manifests.includes(path)
    ),
    githubFiles: await readMatching(source, paths, (path) =>
      GITHUB_FILE.test(path)
    ),
    testImageFiles: await readRepoTestFiles(TEST_IMAGE_FILE),
    testSourceFiles: await readRepoTestFiles(TEST_SOURCE_FILE)
  }
  const runners = checkRunners(files, {
    dependencySets: loadDependencySets(workspaceRoot),
    stackFiles: () => stackComposeFilesOf(workspaceRoot)
  })
  const ordered = REPO_CHECKS.filter((check) => checks.includes(check))
  const findings = await Promise.all(ordered.map((check) => runners[check]()))
  return { repo, ref: ref ?? null, checks: ordered, findings: findings.flat() }
}
