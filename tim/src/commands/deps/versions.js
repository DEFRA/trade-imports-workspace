import { z } from 'zod'
import { createMavenCentralClient } from '../../clients/maven-central-client.js'
import { createNpmRegistryClient } from '../../clients/npm-registry-client.js'
import { loadDependencySets } from '../../deps/dependency-sets.js'
import { localDateOf } from '../../deps/holds.js'
import { installableCutoff, publishedVersionsOf } from '../../deps/versions.js'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { zodOptionsParser } from '../_parse-options.js'
import { makeRunAction } from '../_run-action.js'
import { writeLine } from '../_write-line.js'

const optionsSchema = z.object({
  installable: z.boolean().default(false),
  json: z.boolean().default(false),
  workspace: z.string().optional()
})

/**
 * The plain-text report of `tim deps versions`: one version a line.
 *
 * @param {{versions: string[]}} result
 * @returns {string}
 */
export const renderVersionsText = ({ versions }) => versions.join('\n')

const cutoffFor = async (workspace) => {
  const { defaults } = loadDependencySets(
    resolveWorkspaceRoot({ explicit: workspace })
  )
  const cutoff = installableCutoff(new Date(), defaults.cooldownDays)
  await writeLine(
    process.stderr,
    `Installable: stable versions published before ${cutoff.toISOString()} (${localDateOf(cutoff)}), ${defaults.cooldownDays} days ago, the cooldown in config/dependency-sets.json.`
  )
  return cutoff
}

export const register = (program, { timVersion }) => {
  program
    .command('versions <package>')
    .description(
      "List every published version of a package: an npm package from the npm registry, or a Maven groupId:artifactId from Maven Central's maven-metadata.xml. --json adds when each was published."
    )
    .option(
      '--installable',
      'Only the stable versions published more than defaults.cooldownDays (config/dependency-sets.json) days ago, which npm will install. Says the cut-off on stderr'
    )
    .addHelpText(
      'after',
      '\nVersions print one a line, prereleases included, in the order the registry gives them. npm versions and publish times come from npm_config_registry when set, else the public npm registry. Maven versions come from MAVEN_CENTRAL_URL when set, else https://repo1.maven.org/maven2, and Maven publish times from Maven Central search: MAVEN_CENTRAL_SEARCH_URL when set, else https://search.maven.org.\n' +
        '\nWith --json, result.published gives each version listed and when it was published. A version with no known publish time is left out of --installable, since its age cannot be shown.\n' +
        '\nExamples:\n' +
        '  tim deps versions @axe-core/playwright\n' +
        '  tim deps versions cssnano --installable\n' +
        '  tim deps versions org.springdoc:springdoc-openapi-starter-webmvc-ui\n' +
        '  tim deps versions org.testcontainers:testcontainers --installable --json'
    )
    .action(
      makeRunAction({
        parseOptions: zodOptionsParser(optionsSchema),
        run: async (
          { args: [packageName] },
          { installable, json, workspace }
        ) =>
          publishedVersionsOf(
            packageName,
            {
              npm: createNpmRegistryClient(),
              maven: createMavenCentralClient()
            },
            {
              publishTimes: json,
              cutoff: installable ? await cutoffFor(workspace) : undefined
            }
          ),
        renderText: renderVersionsText,
        timVersion
      })
    )
}
