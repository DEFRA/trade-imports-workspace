import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/**
 * Deletes and writes files under the prototype, creating the folders a write
 * needs.
 *
 * @param {object} args
 * @param {string} args.prototypeDir
 * @param {Array<[string, string | Buffer]>} args.writes - Each path from the prototype root and its content
 * @param {string[]} args.deletes - Paths from the prototype root
 */
export const writeFiles = ({ prototypeDir, writes, deletes }) => {
  deletes.forEach((path) => rmSync(join(prototypeDir, path), { force: true }))
  writes.forEach(([path, content]) => {
    const file = join(prototypeDir, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
  })
}
