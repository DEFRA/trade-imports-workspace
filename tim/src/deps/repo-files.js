import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { run } from '../exec/exec.js'

const gitLines = async (folder, args) => {
  const result = await run('git', args, { cwd: folder })
  return result.exitCode === 0 ? result.stdout.split('\n').filter(Boolean) : []
}

/**
 * The tracked files of a checkout at a git ref, and a reader for each.
 *
 * @param {string} folder
 * @param {string} ref
 * @returns {{files: () => Promise<string[]>, read: (path: string) => Promise<string|null>}}
 */
export const trackedFilesAt = (folder, ref) => ({
  files: () => gitLines(folder, ['ls-tree', '-r', '--name-only', ref]),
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
 */
export const trackedFilesOnDisk = (folder) => ({
  files: () => gitLines(folder, ['ls-files']),
  read: async (path) => {
    const fullPath = join(folder, path)
    return existsSync(fullPath) ? readFileSync(fullPath, 'utf8') : null
  }
})
