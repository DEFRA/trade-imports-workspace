import { createHash } from 'node:crypto'

/**
 * The id git gives a file with these bytes: the SHA-1 of the object header
 * `blob <byte length>` and a null byte, then the bytes.
 *
 * @param {string | Buffer} content
 * @returns {string}
 */
export const blobIdOf = (content) => {
  const bytes = Buffer.from(content)
  return createHash('sha1')
    .update(`blob ${bytes.length}\0`)
    .update(bytes)
    .digest('hex')
}
