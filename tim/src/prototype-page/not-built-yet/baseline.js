import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { TimError } from '../../errors.js'
import { blobTextWithFinalNewline } from '../../spec/diff.js'
import { blobIdOf } from '../snapshot/blob-id.js'

/**
 * The text the record's blob id names at a path, written when tim took the
 * journey or last moved it. It is read from the file on disk while the file
 * still has the recorded blob id, and from the prototype's git by that blob
 * id otherwise.
 *
 * @param {object} args
 * @param {string} args.prototypeDir
 * @param {object} args.record - The journey's record
 * @param {string} args.path - A path under the prototype, as the record lists it
 * @returns {Promise<string | undefined>} undefined when the record does not list the path
 * @throws {TimError} NOT_FOUND when the file changed and git does not hold the recorded blob
 */
export const baselineTextOf = async ({ prototypeDir, record, path }) => {
  const blobId = record.files[path]
  if (!blobId) return undefined
  const file = join(prototypeDir, path)
  if (existsSync(file)) {
    const onDisk = readFileSync(file, 'utf8')
    if (blobIdOf(onDisk) === blobId) return onDisk
  }
  const fromGit = await blobTextWithFinalNewline(prototypeDir, blobId)
  if (fromGit === null) {
    throw new TimError(
      'NOT_FOUND',
      `Cannot read what tim wrote at ${path}: the file has changed and git holds no blob ${blobId}. Commit the journey, then try again.`
    )
  }
  return fromGit
}
