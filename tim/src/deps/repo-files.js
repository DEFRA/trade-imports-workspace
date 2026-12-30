import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { TimError } from '../errors.js'
import { run } from '../exec/exec.js'

const gitLines = async (folder, args, failure) => {
  const result = await run('git', args, { cwd: folder })
  if (result.exitCode !== 0) throw new TimError('NOT_FOUND', failure)
  return result.stdout.split('\n').filter(Boolean)
}

/**
 * The tracked files of a checkout at a git ref, and a reader for each.
 *
 * @param {string} folder
 * @param {string} ref
 * @returns {{files: () => Promise<string[]>, read: (path: string) => Promise<string|null>}}
 *   `files` throws a NOT_FOUND `TimError` when the checkout has no such ref
 */
export const trackedFilesAt = (folder, ref) => ({
  files: () =>
    gitLines(
      folder,
      ['ls-tree', '-r', '--name-only', ref],
      `Can't find ${ref} in ${basename(folder)}. Fetch the repo, or give a ref it has.`
    ),
  read: async (path) => {
    const result = await run('git', ['show', `${ref}:./${path}`], {
      cwd: folder
    })
    return result.exitCode === 0 ? result.stdout : null
  }
})

/**
 * The tracked files of a checkout as they are on disk, edits included,
 * and a reader for each.
 *
 * @param {string} folder
 * @returns {{files: () => Promise<string[]>, read: (path: string) => Promise<string|null>}}
 *   `files` throws a NOT_FOUND `TimError` when the folder is not a git checkout
 */
export const trackedFilesOnDisk = (folder) => ({
  files: () =>
    gitLines(
      folder,
      ['ls-files'],
      `Can't list the tracked files of ${basename(folder)}. Check it is a git checkout.`
    ),
  read: async (path) => {
    const fullPath = join(folder, path)
    return existsSync(fullPath) ? readFileSync(fullPath, 'utf8') : null
  }
})
