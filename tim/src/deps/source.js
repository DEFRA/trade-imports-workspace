import { TimError } from '../errors.js'
import { exactPackageName, holdEcosystemOf } from './dependency-sets.js'
import {
  compareExactVersions,
  exactVersionOf,
  isStableVersion
} from './exact-version.js'

const CHANGELOG_FILES = [
  'CHANGELOG.md',
  'CHANGES.md',
  'RELEASE_NOTES.md',
  'HISTORY.md'
]
const MOST_PARENTS = 5

const GITHUB_PATH = /github\.com[/:]([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:[/#?]|$)/

/**
 * The `owner/name` of the GitHub repository a URL points into, ignoring
 * any path below the repository.
 *
 * @param {string|null|undefined} url
 * @returns {string|null}
 */
export const githubOwnerAndName = (url) => {
  const match = GITHUB_PATH.exec(url ?? '')
  return match ? `${match[1]}/${match[2]}` : null
}

const SHORTHAND = /^(?:github:)?([\w.-]+\/[\w.-]+)$/

const repositoryFieldUrl = (repository) => {
  if (typeof repository === 'string') {
    const shorthand = SHORTHAND.exec(repository)
    return shorthand ? `https://github.com/${shorthand[1]}` : repository
  }
  return typeof repository?.url === 'string' ? repository.url : null
}

const npmVersionOf = (record, packageName, version) => {
  const chosen = version ?? record['dist-tags']?.latest
  if (!chosen || !record.versions?.[chosen]) {
    throw new TimError(
      'NOT_FOUND',
      `The npm registry has no ${packageName} ${chosen ?? 'latest version'}.`
    )
  }
  return chosen
}

const npmSource = (record, chosen) => {
  const repository = record.versions[chosen].repository ?? record.repository
  const url = repositoryFieldUrl(repository)
  return { repository: url, github: githubOwnerAndName(url) }
}

const NESTED_BLOCKS = [
  'parent',
  'licenses',
  'developers',
  'contributors',
  'organization',
  'issueManagement',
  'ciManagement',
  'mailingLists',
  'distributionManagement',
  'dependencyManagement',
  'dependencies',
  'build',
  'reporting',
  'profiles',
  'repositories',
  'pluginRepositories'
]

const blockOf = (xml, tag) =>
  new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(xml)?.[1] ?? null

const valueOf = (xml, tag) => blockOf(xml, tag)?.trim() || null

const withoutComments = (xml) => xml.replace(/<!--[\s\S]*?-->/g, '')

const projectLevelOf = (pomText) =>
  NESTED_BLOCKS.reduce(
    (xml, tag) =>
      xml.replace(new RegExp(`<${tag}>[\\s\\S]*?</${tag}>`, 'g'), ''),
    withoutComments(pomText)
  )

const PROJECT_PROPERTY = /\$\{project\.(artifactId|groupId|version)\}/g

const resolvedUrl = (url, coordinate) =>
  url?.replace(PROJECT_PROPERTY, (_reference, field) => coordinate[field]) ??
  null

const usableUrl = (url) => (url && !url.includes('${') ? url : null)

const pomUrlOf = (pomText, coordinate) => {
  const project = projectLevelOf(pomText)
  const scm = blockOf(project, 'scm') ?? ''
  const scmUrl = usableUrl(resolvedUrl(valueOf(scm, 'url'), coordinate))
  return scmUrl ?? usableUrl(resolvedUrl(valueOf(project, 'url'), coordinate))
}

const parentOf = (pomText) => {
  const parent = blockOf(withoutComments(pomText), 'parent')
  if (!parent) return null
  const coordinate = {
    groupId: valueOf(parent, 'groupId'),
    artifactId: valueOf(parent, 'artifactId'),
    version: valueOf(parent, 'version')
  }
  return Object.values(coordinate).every(Boolean) ? coordinate : null
}

const newestStable = (versions) =>
  versions
    .filter(isStableVersion)
    .toSorted((left, right) =>
      compareExactVersions(exactVersionOf(left), exactVersionOf(right))
    )
    .at(-1)

const mavenVersionOf = async (packageName, version, registry) => {
  if (version) return version
  const chosen = newestStable(await registry.publishedVersions(packageName))
  if (!chosen) {
    throw new TimError(
      'NOT_FOUND',
      `Maven Central has no stable release of ${packageName}. Give one with --version.`
    )
  }
  return chosen
}

const urlFromPomChain = async (registry, coordinate, parentsLeft) => {
  const pomText = await registry.pom(
    coordinate.groupId,
    coordinate.artifactId,
    coordinate.version
  )
  const url = pomUrlOf(pomText, coordinate)
  if (url) return url
  const parent = parentOf(pomText)
  if (!parent || parentsLeft === 0) return null
  return urlFromPomChain(registry, parent, parentsLeft - 1)
}

const mavenSource = async (packageName, version, registry) => {
  const [groupId, artifactId] = packageName.split(':')
  const url = await urlFromPomChain(
    registry,
    { groupId, artifactId, version },
    MOST_PARENTS
  )
  return { repository: url, github: githubOwnerAndName(url) }
}

/**
 * Where a package's changelog lives: the repository its npm record or
 * Maven POM names, the GitHub `owner/name` in it, and the file names a
 * changelog usually has there. A POM with no `<scm><url>` or `<url>`
 * passes the question to its `<parent>`, up to 5 parents up. tim reads no
 * GitHub, so it names the repository and leaves reading releases to `gh`.
 *
 * @param {string} packageName - An npm package name or a Maven groupId:artifactId
 * @param {object} registries
 * @param {{packageRecord: (name: string) => Promise<object>}} registries.npm - From `createNpmRegistryClient`
 * @param {{publishedVersions: (coordinate: string) => Promise<string[]>, pom: (groupId: string, artifactId: string, version: string) => Promise<string>}} registries.maven - From `createMavenCentralClient`
 * @param {object} [options]
 * @param {string} [options.version] - Defaults to npm's latest tag, or the newest stable Maven release
 * @returns {Promise<{package: string, version: string, repository: string|null, github: string|null, changelogFiles: string[]}>}
 * @throws {TimError} USAGE for a name that is neither; NOT_FOUND when the registry has no such package, version or POM
 */
export const changelogSourceOf = async (
  packageName,
  registries,
  { version } = {}
) => {
  if (!exactPackageName.safeParse(packageName).success) {
    throw new TimError(
      'USAGE',
      `Give an npm package name, such as govuk-frontend, or a Maven groupId:artifactId, such as org.testcontainers:testcontainers. "${packageName}" is neither.`
    )
  }
  if (holdEcosystemOf(packageName) === 'maven') {
    const chosen = await mavenVersionOf(packageName, version, registries.maven)
    return {
      package: packageName,
      version: chosen,
      ...(await mavenSource(packageName, chosen, registries.maven)),
      changelogFiles: CHANGELOG_FILES
    }
  }
  const record = await registries.npm.packageRecord(packageName)
  const chosen = npmVersionOf(record, packageName, version)
  return {
    package: packageName,
    version: chosen,
    ...npmSource(record, chosen),
    changelogFiles: CHANGELOG_FILES
  }
}
