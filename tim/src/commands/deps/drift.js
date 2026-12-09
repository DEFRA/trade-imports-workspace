import { z } from 'zod'
import { zodOptionsParser } from '../_parse-options.js'
import { createMavenCentralClient } from '../../clients/maven-central-client.js'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { dependencyDrift } from '../../deps/drift.js'
import { mavenDependencyDrift } from '../../deps/drift-maven.js'
import { makeRunAction } from '../_run-action.js'

const optionsSchema = z.object({
  repo: z.array(z.string().min(1)).optional(),
  ref: z.string().min(1).default('origin/main'),
  fetch: z.boolean().default(false),
  maven: z.boolean().default(false),
  workspace: z.string().optional()
})

const collectRepo = (value, previous = []) => [...previous, value]

const fetchFailureNote = (fetched) =>
  fetched === false ? ' (fetching origin failed, so this is the local ref)' : ''

const repoLine =
  (manifest) =>
  ({ repo, read, fetched, counts }) =>
    (read
      ? `${repo}: ${counts.major} major, ${counts.minor} minor, ${counts.patch} patch`
      : `${repo}: no ${manifest} to read`) + fetchFailureNote(fetched)

const behindLine = ({ repo, package: packageName, current, proposed, held }) =>
  `  ${repo}: ${packageName} ${current} to ${proposed}${held ? ' (held)' : ''}`

const setLines = ({ set, behind }) => [
  `${set} is behind in:`,
  ...behind.map(behindLine)
]

/**
 * The plain-text report of `tim deps drift`.
 *
 * @param {{ref: string, repos: object[], setsBehind: object[]}} result
 * @returns {string}
 */
export const renderDriftText = ({ ref, repos, setsBehind }) =>
  [
    `Packages behind their latest release, at ${ref}:`,
    ...repos.map(repoLine('package.json')),
    '',
    ...(setsBehind.length === 0
      ? ['Every cross-repo set is on its latest release.']
      : setsBehind.flatMap(setLines))
  ].join('\n')

const sourceNote = ({ kind, property, line }) =>
  `${kind}${property ? ` ${property}` : ''}, pom.xml line ${line}`

const mavenPackageLine = ({
  package: packageName,
  current,
  proposed,
  jump,
  policy,
  source
}) =>
  `  ${packageName} ${current} to ${proposed}: ${jump}, ${policy} (${sourceNote(source)})`

const notCheckedLine = ({ package: packageName, current }) =>
  `  not checked: ${packageName} ${current}`

const mavenRepoLines = (repoResult) => [
  repoLine('pom.xml')(repoResult),
  ...repoResult.packages.map(mavenPackageLine),
  ...repoResult.notChecked.map(notCheckedLine)
]

/**
 * The plain-text report of `tim deps drift --maven`.
 *
 * @param {{ref: string, repos: object[]}} result
 * @returns {string}
 */
export const renderMavenDriftText = ({ ref, repos }) =>
  [
    `Maven packages behind their newest stable release, at ${ref}:`,
    ...repos.flatMap(mavenRepoLines)
  ].join('\n')

export const register = (program, { timVersion }) => {
  program
    .command('drift')
    .description(
      "List the packages each repo could move to a newer release, from each repo's manifest at origin/main: the jump, the set and whether a hold covers it. npm by default, as npm-check-updates proposes, with each cross-repo set some repo is behind on. With --maven, the Java services' pom.xml against Maven Central. Changes nothing."
    )
    .option(
      '--repo <name>',
      'Only this repo. Give it again for more. Without it, every repo in scope for the dependency sets, or with --maven every repo in maven.repos.',
      collectRepo
    )
    .option(
      '--ref <ref>',
      'The git ref to read each manifest at',
      'origin/main'
    )
    .option(
      '--fetch',
      'Fetch origin in each repo first, so the ref is not as old as the last fetch. A repo whose fetch fails is still read, from its local ref, and marked fetched: false.'
    )
    .option(
      '--maven',
      "Read each Java service's pom.xml instead: its parent, imported BOMs, versioned dependencies and plugins, and the properties that override a version Spring Boot manages, which Dependabot cannot see"
    )
    .addHelpText(
      'after',
      '\nIt asks the npm registry, or Maven Central, about every package, so it can take a minute or more across every repo. A repo with no checkout, or no manifest at the ref, is listed as not read.\n' +
        '\nWith --maven, each package gives its newest stable release on Maven Central, its jump, its merge policy for that repo (held when a hold covers the version) and its source: parent, bom, dependency, plugin or managed-override, with the property and the pom.xml line that sets its version. A coordinate Maven Central cannot answer for is listed under notChecked. Maven versions come from MAVEN_CENTRAL_URL when set, else https://repo1.maven.org/maven2.\n' +
        '\nExamples:\n' +
        '  tim deps drift\n' +
        '  tim deps drift --json\n' +
        '  tim deps drift --fetch --json\n' +
        '  tim deps drift --repo trade-imports-animals-frontend --repo tim\n' +
        '  tim deps drift --maven --fetch --json\n' +
        '  tim deps drift --maven --repo trade-imports-dynamics-gateway'
    )
    .action(
      makeRunAction({
        parseOptions: zodOptionsParser(optionsSchema),
        run: async (_context, { repo, ref, fetch, maven, workspace }) => {
          const request = {
            workspaceRoot: resolveWorkspaceRoot({ explicit: workspace }),
            repos: repo,
            ref,
            fetch
          }
          return maven
            ? mavenDependencyDrift({
                ...request,
                maven: createMavenCentralClient()
              })
            : dependencyDrift(request)
        },
        renderText: (result) =>
          result.setsBehind
            ? renderDriftText(result)
            : renderMavenDriftText(result),
        timVersion
      })
    )
}
