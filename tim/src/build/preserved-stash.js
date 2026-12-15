import { run } from '../exec/exec.js'
import { TimError } from '../errors.js'

const REF_AND_SUBJECT = '--format=%gd%x09%gs'

const entryOf = (line) => {
  const tab = line.indexOf('\t')
  return { ref: line.slice(0, tab), subject: line.slice(tab + 1) }
}

const stashEntries = async (repoRoot) => {
  const { exitCode, stdout, stderr } = await run(
    'git',
    ['stash', 'list', REF_AND_SUBJECT],
    { cwd: repoRoot, reject: false }
  )
  if (exitCode !== 0) {
    throw new TimError(
      'UNKNOWN',
      `git stash list failed in ${repoRoot}: ${stderr.trim()}`
    )
  }
  return stdout.split('\n').filter(Boolean).map(entryOf)
}

/**
 * The stash `git stash push -m <name>` saved on `branch`: the one entry of
 * `git stash list` whose subject is exactly `On <branch>: <name>`. A stash
 * whose name only starts with `name`, or that was saved on another branch,
 * does not match.
 *
 * @param {string} repoRoot
 * @param {{name: string, branch: string}} wanted
 * @returns {Promise<{subject: string, ref: string|null}>} ref is null when no stash matches
 * @throws {TimError} REFUSED when more than one stash matches, naming every ref
 * @throws {TimError} UNKNOWN when git stash list fails
 */
export const preservedStash = async (repoRoot, { name, branch }) => {
  const subject = `On ${branch}: ${name}`
  const matches = (await stashEntries(repoRoot)).filter(
    (entry) => entry.subject === subject
  )
  if (matches.length > 1) {
    throw new TimError(
      'REFUSED',
      `${matches.length} stashes are named "${subject}": ${matches.map(({ ref }) => ref).join(', ')}. Apply none of them: tell them apart by hand.`
    )
  }
  return { subject, ref: matches[0]?.ref ?? null }
}
