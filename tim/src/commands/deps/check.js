import { z } from 'zod'
import { ERROR, OK } from '../../constants/exitCodes.js'
import { REPO_CHECKS, checkRepo } from '../../deps/checks/repo-checks.js'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { zodOptionsParser } from '../_parse-options.js'
import { makeRunAction } from '../_run-action.js'

const optionsSchema = z.object({
  only: z
    .array(
      z.enum(REPO_CHECKS, {
        error: `Give --only as one of ${REPO_CHECKS.join(', ')}.`
      })
    )
    .optional(),
  ref: z.string().min(1).optional(),
  workspace: z.string().optional()
})

const collectCheck = (value, previous = []) => [...previous, value]

/**
 * The plain-text report of `tim deps check`.
 *
 * @param {{repo: string, ref: string|null, checks: string[], findings: {check: string, file: string, line: number, message: string}[]}} result
 * @returns {string}
 */
export const renderCheckText = ({ repo, ref, checks, findings }) => {
  const where = ref ? `${repo} at ${ref}` : repo
  if (findings.length === 0) {
    return `${where}: no findings from ${checks.join(', ')}.`
  }
  return [
    `${where}: ${findings.length} findings from ${checks.join(', ')}:`,
    ...findings.map(
      ({ check, file, line, message }) =>
        `  ${file}:${line} (${check}): ${message}`
    )
  ].join('\n')
}

export const register = (program, { timVersion }) => {
  program
    .command('check')
    .argument('<repo>', 'A repo in repos.json, or tim for the workspace')
    .description(
      "Check one repo's dependency declarations: a version written in npm overrides, a cross-repo set member declared with a range, a GitHub Actions reference that is neither a full commit SHA with a version comment nor an allowed @main, a test container image at a tag other than the one the workspace stack runs, a pin no bot moves, and a Dockerfile npm install that skips the lockfile or .npmrc. Exits 1 when it finds any. Changes nothing."
    )
    .option(
      '--only <check>',
      `Run only this check: ${REPO_CHECKS.join(', ')}. Give it again for more.`,
      collectCheck
    )
    .option(
      '--ref <ref>',
      'Read the repo at this git ref. Without it, the repo as it is on disk'
    )
    .addHelpText(
      'after',
      '\nThe checks:\n' +
        '  overrides     an npm overrides entry in package.json that writes a version or an npm: alias, not a reference to a root dependency such as "$joi". Dependabot never edits overrides.\n' +
        '  set-ranges    a member of a cross-repo set in config/dependency-sets.json that package.json declares as anything but an exact version.\n' +
        '  action-refs   a uses: in .github/workflows or .github/actions that is neither a full commit SHA with a version comment, such as "@<SHA> # v1.2.3", nor @main on a repo actions.mainBranchAllowed names. A local action and a docker:// image are left out.\n' +
        '  stack-images  an image a test Dockerfile names at a tag other than the one the Compose files under docker/stack give the same image, and an image test code writes as a string: one passed to DockerImageName.parse, a static parse or a container constructor, or any string naming an image the stack runs at a tag that is not a bare number. Test Dockerfiles are src/test/resources/containers/*.Dockerfile and any *.Dockerfile in a test-helpers folder or under a top-level test folder. Test code is Java or TypeScript under src/test, a *.test.js, *.test.mjs or *.test.ts file, or JavaScript or TypeScript in a test-helpers folder or under a top-level test folder. Only files git tracks are read. The stack is read as it is on disk, and compared tag for tag.\n' +
        '  unmoved-pins  a pin no bot moves: the Maven release in .mvn/wrapper/maven-wrapper.properties, a package.json in a folder the generated Dependabot config gives no npm update, and a Dockerfile or Compose image with no tag, no version number in its tag or a latest tag. acceptedUnmovedPins in config/dependency-sets.json lists the ones accepted, each with who moves it and why.\n' +
        '  dockerfile-npm  a Dockerfile RUN npm install, other than a global install, and, when the repo tracks .npmrc, a RUN npm ci in a stage that has not copied .npmrc yet. A stage built from an earlier stage keeps what it copied, and COPY . counts as copying .npmrc.\n' +
        "\nFor tim, the manifest is tim/package.json and the GitHub files are the workspace's own.\n" +
        '\nExamples:\n' +
        '  tim deps check trade-imports-animals-frontend\n' +
        '  tim deps check trade-imports-animals-backend --only stack-images --json\n' +
        '  tim deps check tim --only action-refs --ref origin/main'
    )
    .action(
      makeRunAction({
        parseOptions: zodOptionsParser(optionsSchema),
        run: async ({ args: [repo] }, { only, ref, workspace }) =>
          checkRepo({
            workspaceRoot: resolveWorkspaceRoot({ explicit: workspace }),
            repo,
            ref,
            checks: only
          }),
        renderText: renderCheckText,
        exitCodeForResult: ({ findings }) => (findings.length > 0 ? ERROR : OK),
        timVersion
      })
    )
}
