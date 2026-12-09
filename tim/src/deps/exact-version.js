import semver from 'semver'

const FOUR_PART = /^v?(\d+\.\d+\.\d+)\.(\d+)$/
const SHORT = /^v?(\d+)(?:\.(\d+))?$/
const RELEASE_QUALIFIER = /^v?(\d+\.\d+\.\d+)[.-](?:Final|RELEASE|GA|jre)$/i

const fourPartVersion = (text) => {
  const [, core, fourth] = FOUR_PART.exec(text)
  return { text, core, fourth: Number(fourth) }
}

const shortVersion = (text) => {
  const [, major, minor = '0'] = SHORT.exec(text)
  return {
    text: text.replace(/^v/, ''),
    core: `${major}.${minor}.0`,
    fourth: 0
  }
}

/**
 * An exact version read for comparing: a semver version, with or without
 * a leading v; a Maven version with a fourth number, such as `5.9.0.7382`;
 * a Maven release qualifier such as `6.6.1.Final` or `33.3.1-jre`; or a short version such
 * as an action's `v4` or `4.2`, read as `4.0.0` and `4.2.0`.
 *
 * @param {string} text
 * @returns {{text: string, core: string, fourth: number} | null} `text` is the version as it is written, less any leading v; `core` is a semver version; null when the text is none of these
 */
export const exactVersionOf = (text) => {
  const trimmed = (text ?? '').trim()
  if (FOUR_PART.test(trimmed)) return fourPartVersion(trimmed)
  if (SHORT.test(trimmed)) return shortVersion(trimmed)
  const qualified = RELEASE_QUALIFIER.exec(trimmed)
  if (qualified) return { text: trimmed, core: qualified[1], fourth: 0 }
  const cleaned = semver.clean(trimmed)
  return cleaned ? { text: cleaned, core: cleaned, fourth: 0 } : null
}

/**
 * @param {{core: string, fourth: number}} left - From {@link exactVersionOf}
 * @param {{core: string, fourth: number}} right - From {@link exactVersionOf}
 * @returns {number} Below 0 when left is earlier, 0 when equal, above 0 when later
 */
export const compareExactVersions = (left, right) =>
  semver.compare(left.core, right.core) || left.fourth - right.fourth

/**
 * How far a move between two exact versions goes. A move in the fourth
 * number alone is a patch.
 *
 * @param {{core: string, fourth: number}} from - From {@link exactVersionOf}
 * @param {{core: string, fourth: number}} to - From {@link exactVersionOf}
 * @returns {'major'|'minor'|'patch'|'prerelease'}
 */
export const jumpBetweenExactVersions = (from, to) => {
  if (semver.prerelease(to.core)) return 'prerelease'
  if (semver.major(from.core) !== semver.major(to.core)) return 'major'
  if (semver.minor(from.core) !== semver.minor(to.core)) return 'minor'
  return 'patch'
}

/**
 * Whether a version is a release, not a prerelease or a snapshot.
 *
 * @param {string} text
 * @returns {boolean}
 */
export const isStableVersion = (text) => {
  const version = exactVersionOf(text)
  return version !== null && semver.prerelease(version.core) === null
}
