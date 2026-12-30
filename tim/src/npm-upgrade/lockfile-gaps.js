import { existsSync, readFileSync } from 'node:fs'

const NESTED = '/node_modules/'

const parentFolderOf = (key) => {
  const nestedAt = key.lastIndexOf(NESTED)
  return nestedAt === -1 ? '' : key.slice(0, nestedAt)
}

const candidateKeyIn = (folder, name) =>
  folder === '' ? `node_modules/${name}` : `${folder}/node_modules/${name}`

const resolvesFrom = (packages, key, name) => {
  const candidate = candidateKeyIn(key, name)
  if (Object.hasOwn(packages, candidate)) return true
  if (key === '') return false
  return resolvesFrom(packages, parentFolderOf(key), name)
}

const declaredNamesOf = (key, entry) =>
  Object.keys({
    ...entry.dependencies,
    ...entry.optionalDependencies,
    ...(key === '' ? entry.devDependencies : {})
  })

const gapsOfEntry = (packages, [key, entry]) =>
  declaredNamesOf(key, entry)
    .filter((name) => !resolvesFrom(packages, key, name))
    .map((name) => ({ name, neededBy: key === '' ? '(root)' : key }))

/**
 * Every dependency a package-lock.json entry declares, optional ones
 * included, that resolves to no entry in the lockfile, by Node's walk up
 * the `node_modules` folders.
 *
 * @param {{packages?: Record<string, object>}} lock - A parsed lockfile (version 2 or 3)
 * @returns {{name: string, neededBy: string}[]} Sorted by `neededBy`, then `name`
 */
export const lockfileGaps = ({ packages = {} }) =>
  Object.entries(packages)
    .flatMap((packageEntry) => gapsOfEntry(packages, packageEntry))
    .sort(
      (left, right) =>
        left.neededBy.localeCompare(right.neededBy) ||
        left.name.localeCompare(right.name)
    )

/**
 * @param {string} path - A package-lock.json
 * @returns {{name: string, neededBy: string}[]} The gaps {@link lockfileGaps} finds; none when the file does not exist
 */
export const lockfileGapsAt = (path) =>
  existsSync(path) ? lockfileGaps(JSON.parse(readFileSync(path, 'utf8'))) : []

const gapId = ({ name, neededBy }) => `${neededBy} ${name}`

/**
 * @param {{name: string, neededBy: string}[]} before
 * @param {{name: string, neededBy: string}[]} after
 * @returns {{name: string, neededBy: string}[]} The gaps in `after` that `before` did not have
 */
export const newLockfileGaps = (before, after) => {
  const known = new Set(before.map(gapId))
  return after.filter((gap) => !known.has(gapId(gap)))
}

const gapText = ({ name, neededBy }) => `${name} (for ${neededBy})`

/**
 * @param {string} npmCommand - The command that wrote the lockfile, such as `npm update`
 * @param {{name: string, neededBy: string}[]} gaps - The gaps that command added
 * @returns {string} The reason a command that ran it gives for undoing it
 */
export const lockfileGapsReason = (npmCommand, gaps) =>
  `${npmCommand} left entries that npm ci needs out of package-lock.json: ${gaps.map(gapText).join(', ')}`
