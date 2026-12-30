import { rmSync } from 'node:fs'
import { basename, join } from 'node:path'
import { run as execRun } from '../exec/exec.js'

/**
 * Extract the files of one commit of a clone into an empty folder, with git
 * archive and tar. Nothing of the commit is checked out or installed.
 *
 * @param {object} args
 * @param {string} args.repoPath - The clone holding the commit
 * @param {string} args.commit
 * @param {string} args.destination - An existing empty folder
 * @param {(detail: string) => Error} args.refusal - Makes the error thrown when a step fails, from what the step said
 * @param {Function} [args.run] - The subprocess seam used for git and tar
 * @throws {Error} What `refusal` makes
 */
export const extractCommit = async ({
  repoPath,
  commit,
  destination,
  refusal,
  run = execRun
}) => {
  const tarPath = join(destination, '..', `${basename(destination)}.tar`)
  const archive = await run('git', [
    '-C',
    repoPath,
    'archive',
    '--format=tar',
    '-o',
    tarPath,
    commit
  ])
  if (archive.exitCode !== 0) {
    throw refusal(
      `${archive.stderr.trim()} Fetch the commit with git -C ${repoPath} fetch, then try again.`
    )
  }
  try {
    const unpack = await run('tar', ['-xf', tarPath, '-C', destination])
    if (unpack.exitCode !== 0) throw refusal(unpack.stderr.trim())
  } finally {
    rmSync(tarPath, { force: true })
  }
}
