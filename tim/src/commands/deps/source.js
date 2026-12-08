import { z } from 'zod'
import { createMavenCentralClient } from '../../clients/maven-central-client.js'
import { createNpmRegistryClient } from '../../clients/npm-registry-client.js'
import { changelogSourceOf } from '../../deps/source.js'
import { zodOptionsParser } from '../_parse-options.js'
import { makeRunAction } from '../_run-action.js'

const optionsSchema = z.object({ release: z.string().min(1).optional() })

/**
 * The plain-text report of `tim deps source`.
 *
 * @param {{package: string, version: string, repository: string|null, github: string|null, changelogFiles: string[]}} result
 * @returns {string}
 */
export const renderSourceText = ({
  package: packageName,
  version,
  repository,
  github,
  changelogFiles
}) =>
  [
    `${packageName} ${version}`,
    `Repository: ${repository ?? 'none found'}`,
    `GitHub: ${github ?? 'none found'}`,
    `Changelog files to look for: ${changelogFiles.join(', ')}`
  ].join('\n')

export const register = (program, { timVersion }) => {
  program
    .command('source <package>')
    .description(
      "Say where a package's changelog lives: the repository its npm registry record or Maven POM names, the GitHub owner/name in it, and the file names a changelog usually has. Reads no GitHub: read releases and files with gh."
    )
    .option(
      '--release <version>',
      "The version to read. Defaults to npm's latest tag, or the newest stable release on Maven Central"
    )
    .addHelpText(
      'after',
      '\nA Maven POM with no <scm><url> or <url> passes the question to its <parent>, up to 5 parents up. github is null when no GitHub repository is named. npm records come from npm_config_registry when set, else the public npm registry. POMs come from MAVEN_CENTRAL_URL when set, else https://repo1.maven.org/maven2.\n' +
        '\nExamples:\n' +
        '  tim deps source cssnano\n' +
        '  tim deps source org.mock-server:mockserver-netty --release 5.15.0\n' +
        '  tim deps source org.testcontainers:testcontainers --json'
    )
    .action(
      makeRunAction({
        parseOptions: zodOptionsParser(optionsSchema),
        run: ({ args: [packageName] }, { release }) =>
          changelogSourceOf(
            packageName,
            {
              npm: createNpmRegistryClient(),
              maven: createMavenCentralClient()
            },
            { version: release }
          ),
        renderText: renderSourceText,
        timVersion
      })
    )
}
