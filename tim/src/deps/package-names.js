import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const DECLARING_FIELDS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies',
  'peerDependencies'
]

const readJson = (path) =>
  existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null

/**
 * The npm packages a project folder's `package.json` declares in any
 * dependency field. A folder with no `package.json` declares none.
 *
 * @param {string} folder
 * @returns {string[]} Sorted, each name once
 */
export const declaredPackageNamesIn = (folder) => {
  const packageJson = readJson(join(folder, 'package.json'))
  const names = DECLARING_FIELDS.flatMap((field) =>
    Object.keys(packageJson?.[field] ?? {})
  )
  return [...new Set(names)].sort()
}
