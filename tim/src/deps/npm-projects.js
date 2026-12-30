import { posix } from 'node:path'

const PACKAGE_JSON = /(^|\/)package\.json$/
const SKIPPED_FOLDERS = new Set(['node_modules', '__fixtures__', 'fixtures'])

const DECLARING_FIELDS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies'
]

/**
 * The folder holding a file, as a Dependabot `directory` names it: `/` for
 * the repo's root, else `/` and the folder's path.
 *
 * @param {string} path - Relative to the repo's root, with `/` between folders
 * @returns {string}
 */
export const dependabotFolderOf = (path) => {
  const folder = posix.dirname(path)
  return folder === '.' ? '/' : `/${folder}`
}

/**
 * Every `package.json` in a list of tracked paths, leaving out those in
 * `node_modules` and in test fixture folders.
 *
 * @param {string[]} paths
 * @returns {string[]}
 */
export const packageJsonPathsIn = (paths) =>
  paths.filter(
    (path) =>
      PACKAGE_JSON.test(path) &&
      !path
        .split('/')
        .slice(0, -1)
        .some((folder) => SKIPPED_FOLDERS.has(folder))
  )

/**
 * The npm packages a `package.json` declares in any dependency field.
 *
 * @param {string} text - The `package.json`
 * @returns {string[]}
 */
export const declaredNamesIn = (text) => {
  const packageJson = JSON.parse(text)
  return DECLARING_FIELDS.flatMap((field) =>
    Object.keys(packageJson?.[field] ?? {})
  )
}

/**
 * The folders of the `package.json` files that declare any of `naming`, as
 * Dependabot names them, sorted.
 *
 * @param {{read: (path: string) => Promise<string|null>}} source - From `trackedFilesAt` or `trackedFilesOnDisk`
 * @param {string[]} paths - The tracked paths of `source`
 * @param {string[]} naming - Exact npm package names
 * @returns {Promise<string[]>}
 */
export const npmProjectFoldersNaming = async (source, paths, naming) => {
  const declaring = await Promise.all(
    packageJsonPathsIn(paths).map(async (path) => {
      const text = await source.read(path)
      const names = text === null ? [] : declaredNamesIn(text)
      return names.some((name) => naming.includes(name)) ? [path] : []
    })
  )
  return [...new Set(declaring.flat().map(dependabotFolderOf))].sort()
}
