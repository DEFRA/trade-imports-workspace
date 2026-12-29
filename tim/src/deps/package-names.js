import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const DECLARING_FIELDS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies'
]

const INSTALLED_PATH = 'node_modules/'

const readJson = (path) =>
  existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null

const declaredNamesOf = (packageJson) =>
  DECLARING_FIELDS.flatMap((field) => Object.keys(packageJson?.[field] ?? {}))

const installedNamesOf = (lockfile) =>
  Object.keys(lockfile?.packages ?? {})
    .filter((path) => path.includes(INSTALLED_PATH))
    .map((path) =>
      path.slice(path.lastIndexOf(INSTALLED_PATH) + INSTALLED_PATH.length)
    )

/**
 * The npm packages a project folder names: those its `package.json`
 * declares in any dependency field, and those its `package-lock.json`
 * installs at any depth. A missing file names none.
 *
 * @param {string} folder
 * @returns {string[]} Sorted, each name once
 */
export const packageNamesIn = (folder) => {
  const names = [
    ...declaredNamesOf(readJson(join(folder, 'package.json'))),
    ...installedNamesOf(readJson(join(folder, 'package-lock.json')))
  ]
  return [...new Set(names)].sort()
}
