import { TimError } from '../errors.js'
import { exactPackageName, holdEcosystemOf } from './dependency-sets.js'
import { daysAfter } from '../utils/days.js'
import { isStableVersion } from './exact-version.js'

/**
 * The moment a release must be published before for npm to install it:
 * `cooldownDays` days before `now`.
 *
 * @param {Date} now
 * @param {number} cooldownDays - `defaults.cooldownDays` from `config/dependency-sets.json`
 * @returns {Date}
 */
export const installableCutoff = (now, cooldownDays) =>
  daysAfter(now, -cooldownDays)

/**
 * Whether npm installs a version under the cooldown: a stable version
 * published before the cutoff.
 *
 * @param {Record<string, string>} published - Each version's publish time
 * @param {Date} cutoff - From {@link installableCutoff}
 * @returns {(version: string) => boolean}
 */
export const isInstallable = (published, cutoff) => (version) =>
  isStableVersion(version) &&
  published[version] !== undefined &&
  new Date(published[version]) < cutoff

const publishedOnlyFor = (versions, published) =>
  Object.fromEntries(
    versions
      .filter((version) => published[version] !== undefined)
      .map((version) => [version, published[version]])
  )

/**
 * Every published version of a package: from the npm registry for an npm
 * name, from Maven Central for a `groupId:artifactId`. With `publishTimes`,
 * also when each was published. With `cutoff`, only the stable versions
 * published before it, which the cooldown lets npm install; a version with
 * no known publish time is left out.
 *
 * @param {string} packageName
 * @param {object} registries
 * @param {{publishedVersions: (name: string) => Promise<string[]>, publishTimes: (name: string) => Promise<Record<string, string>>}} registries.npm - From `createNpmRegistryClient`
 * @param {{publishedVersions: (coordinate: string) => Promise<string[]>, publishTimes: (coordinate: string) => Promise<Record<string, string>>}} registries.maven - From `createMavenCentralClient`
 * @param {object} [options]
 * @param {boolean} [options.publishTimes=false]
 * @param {Date} [options.cutoff] - From {@link installableCutoff}
 * @returns {Promise<{package: string, ecosystem: 'npm'|'maven', versions: string[], published?: Record<string, string>, installableBefore?: string}>}
 * @throws {TimError} USAGE when the name is neither an npm package name nor a groupId:artifactId
 */
export const publishedVersionsOf = async (
  packageName,
  registries,
  { publishTimes = false, cutoff } = {}
) => {
  if (!exactPackageName.safeParse(packageName).success) {
    throw new TimError(
      'USAGE',
      `Give an npm package name, such as govuk-frontend, or a Maven groupId:artifactId, such as org.springdoc:springdoc-openapi-starter-webmvc-ui. "${packageName}" is neither.`
    )
  }
  const ecosystem = holdEcosystemOf(packageName)
  const registry = registries[ecosystem]
  const versions = await registry.publishedVersions(packageName)
  if (!publishTimes && !cutoff) {
    return { package: packageName, ecosystem, versions }
  }
  const published = await registry.publishTimes(packageName)
  const listed = cutoff
    ? versions.filter(isInstallable(published, cutoff))
    : versions
  return {
    package: packageName,
    ecosystem,
    versions: listed,
    published: publishedOnlyFor(listed, published),
    ...(cutoff ? { installableBefore: cutoff.toISOString() } : {})
  }
}
