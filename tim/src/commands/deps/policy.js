import { existsSync } from 'node:fs'
import { z } from 'zod'
import { zodOptionsParser } from '../_parse-options.js'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { depsCheckoutPath } from '../../deps/checkout.js'
import {
  holdEcosystemOf,
  loadDependencySets
} from '../../deps/dependency-sets.js'
import { lockfileAt } from '../../deps/drift.js'
import { mergePolicyFor, parentRangesOf } from '../../deps/policy.js'
import { makeRunAction } from '../_run-action.js'

const optionsSchema = z.object({
  from: z.string({ error: 'Give the current version with --from.' }).min(1),
  to: z.string({ error: 'Give the target version with --to.' }).min(1),
  repo: z.string().min(1).optional(),
  ref: z.string().min(1).default('origin/main'),
  workspace: z.string().optional()
})

const parseOptions = zodOptionsParser(optionsSchema)

const parentsInRepo = async ({ workspaceRoot, repo, ref, packageName }) => {
  if (!repo || holdEcosystemOf(packageName) !== 'npm') return null
  const folder = depsCheckoutPath(workspaceRoot, repo)
  if (!existsSync(folder)) return null
  return parentRangesOf(await lockfileAt(folder, ref), packageName)
}

/**
 * The plain-text report of `tim deps policy`.
 *
 * @param {{package: string, from: string, to: string, jump: string, set: string|null, policy: string, reason: string}} result
 * @returns {string}
 */
export const renderPolicyText = ({
  package: packageName,
  from,
  to,
  jump,
  set,
  policy,
  reason
}) =>
  [
    `${packageName} ${from} to ${to}: ${policy}`,
    `Upgrade: ${jump}`,
    `Set: ${set ?? 'none'}`,
    reason
  ].join('\n')

export const register = (program, { timVersion }) => {
  program
    .command('policy <package>')
    .description(
      'Say whether moving a package from one version to another can merge on green CI (ci-is-enough), needs every changelog item checked (changelog-driven) or must not happen because a hold covers the version (held), from config/dependency-sets.json.'
    )
    .option('--from <version>', 'The version the repo has now')
    .option('--to <version>', 'The version to move to')
    .option(
      '--repo <name>',
      'Count only the holds that cover this repo, and read its package-lock.json to find the packages that depend on an npm package no package.json names. Without it, every hold on the package counts and the lockfile is not read.'
    )
    .option(
      '--ref <ref>',
      "The git ref to read the repo's package-lock.json at, such as a Dependabot pull request's branch. Defaults to origin/main."
    )
    .addHelpText(
      'after',
      '\nA version a hold covers is held: do not move to it. Otherwise a prerelease target, a step to another Spring Cloud release train (such as 2025.0 to 2025.1) and a 0.x minor are changelog-driven, a major takes the policy for majors, and anything else takes the policy of the set the package is in, or ci-is-enough when it is in none.\n' +
        '\nWith --repo, a major of an npm package that no package.json in the repo names is ci-is-enough when every package that depends on it, in the lockfile at --ref, declares a range that accepts the target. When one does not, it is changelog-driven. parents lists each of those packages with its range, and is null when a package.json names the package or the lockfile cannot be read.\n' +
        "\nVersions can be semver, with or without a leading v, a Maven version with a fourth number such as 5.9.0.7382, or a GitHub Action's major such as v4, which counts as 4.0.0.\n" +
        '\nExamples:\n' +
        '  tim deps policy actions/checkout --from v4 --to v7\n' +
        '  tim deps policy org.sonarsource.scanner.maven:sonar-maven-plugin --from 5.9.0.7382 --to 5.10.0.1\n' +
        '  tim deps policy vitest --from 4.1.0 --to 4.2.0\n' +
        '  tim deps policy govuk-frontend --from 6.5.0 --to 6.6.0 --json\n' +
        '  tim deps policy @axe-core/playwright --from 4.13.0 --to 4.14.0 --repo trade-imports-animals-frontend\n' +
        '  tim deps policy minimatch --from 10.2.6 --to 11.0.18 --repo trade-imports-performance-tests --ref origin/dependabot/npm_and_yarn/minimatch-11.0.18'
    )
    .action(
      makeRunAction({
        parseOptions,
        run: async (
          { args: [packageName] },
          { from, to, repo, ref, workspace }
        ) => {
          const workspaceRoot = resolveWorkspaceRoot({ explicit: workspace })
          const parents = await parentsInRepo({
            workspaceRoot,
            repo,
            ref,
            packageName
          })
          return {
            ...mergePolicyFor({
              dependencySets: loadDependencySets(workspaceRoot),
              packageName,
              from,
              to,
              repo,
              parents
            }),
            parents
          }
        },
        renderText: renderPolicyText,
        timVersion
      })
    )
}
