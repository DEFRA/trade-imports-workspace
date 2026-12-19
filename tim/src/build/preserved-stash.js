import { run } from '../exec/exec.js'
import { TimError } from '../errors.js'

const REF_SHA_AND_SUBJECT = '--format=%gd%x09%H%x09%gs'

const entryOf = (line) => {
  const [ref, sha, ...subject] = line.split('\t')
  return { ref, sha, subject: subject.join('\t') }
}

const gitIn = async (repoRoot, args) => {
  const { exitCode, stdout, stderr } = await run('git', args, {
    cwd: repoRoot,
    reject: false
  })
  if (exitCode !== 0) {
    throw new TimError(
      'UNKNOWN',
      `git ${args.join(' ')} failed in ${repoRoot}: ${stderr.trim()}`
    )
  }
  return stdout
}

const stashEntries = async (repoRoot) =>
  (await gitIn(repoRoot, ['stash', 'list', REF_SHA_AND_SUBJECT]))
    .split('\n')
    .filter(Boolean)
    .map(entryOf)

const subjectOf = ({ name, branch }) => `On ${branch}: ${name}`

const entriesWithSubject = async (repoRoot, subject) =>
  (await stashEntries(repoRoot)).filter((entry) => entry.subject === subject)

/**
 * The stash saved on `branch` with the message `name`: the one entry of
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
export const preservedStash = async (repoRoot, wanted) => {
  const subject = subjectOf(wanted)
  const matches = await entriesWithSubject(repoRoot, subject)
  if (matches.length > 1) {
    throw new TimError(
      'REFUSED',
      `${matches.length} stashes are named "${subject}": ${matches.map(({ ref }) => ref).join(', ')}. Apply none of them: tell them apart by hand.`
    )
  }
  return { subject, ref: matches[0]?.ref ?? null }
}

const ATTEMPT_SUFFIX = /-attempt-(\d+)$/

const highestAttemptOf = (entries, subject) =>
  Math.max(
    0,
    ...entries
      .filter((entry) => entry.subject.startsWith(`${subject}-attempt-`))
      .map((entry) => Number(entry.subject.match(ATTEMPT_SUFFIX)?.[1] ?? 0))
  )

const HOLDING_REF = 'refs/tim/preserved-stash-relabelling'

const entryHolding = async (repoRoot, { subject, sha }) =>
  (await entriesWithSubject(repoRoot, subject)).find(
    (entry) => entry.sha === sha
  )

const relabelOne = async (repoRoot, { subject, sha, relabelledAs }) => {
  await gitIn(repoRoot, ['update-ref', HOLDING_REF, sha])
  const stale = await entryHolding(repoRoot, { subject, sha })
  if (!stale) {
    await gitIn(repoRoot, ['update-ref', '-d', HOLDING_REF])
    throw new TimError(
      'UNKNOWN',
      `Can't find the stash ${sha} named "${subject}" in ${repoRoot} any more: something else dropped it while tim was relabelling. Check \`git stash list\` before you stash again.`
    )
  }
  await gitIn(repoRoot, ['stash', 'drop', '--quiet', stale.ref])
  await storeAgain(repoRoot, { sha, relabelledAs })
  await gitIn(repoRoot, ['update-ref', '-d', HOLDING_REF])
}

const storeAgain = async (repoRoot, { sha, relabelledAs }) => {
  const { exitCode, stderr } = await run(
    'git',
    ['stash', 'store', '-m', relabelledAs, sha],
    { cwd: repoRoot, reject: false }
  )
  if (
    exitCode === 0 &&
    (await entryHolding(repoRoot, { subject: relabelledAs, sha }))
  ) {
    return
  }
  const gitSaid = stderr.trim() ? ` git said: ${stderr.trim()}.` : ''
  throw new TimError(
    'UNKNOWN',
    `Can't store ${sha} again as "${relabelledAs}" in ${repoRoot}.${gitSaid} ${HOLDING_REF} still holds it: store it with \`git stash store -m "${relabelledAs}" ${sha}\`, then delete that ref.`
  )
}

/**
 * Frees the stash name `name` on `branch` for a new stash. Every stash whose
 * subject is exactly `On <branch>: <name>` is stored again as
 * `On <branch>: <name>-attempt-<n>`, oldest first, numbered on from the
 * highest attempt already there. A ref of its own holds each stash's work
 * from before its old entry is dropped until its new entry is stored, so a
 * failed step loses no work.
 *
 * @param {string} repoRoot
 * @param {{name: string, branch: string}} wanted
 * @returns {Promise<{subject: string, ref: null, relabelled: Array<{subject: string, sha: string}>}>}
 *   relabelled lists each stash moved, by its new subject, oldest first
 * @throws {TimError} UNKNOWN when git fails to list, drop or store a stash,
 *   naming the ref that still holds the work, or when a stash is dropped by
 *   something else before tim moves it
 */
export const relabelEarlierStashes = async (repoRoot, wanted) => {
  const subject = subjectOf(wanted)
  const entries = await stashEntries(repoRoot)
  const oldestFirst = entries
    .filter((entry) => entry.subject === subject)
    .reverse()
  const firstAttempt = highestAttemptOf(entries, subject) + 1
  const relabelled = oldestFirst.map(({ sha }, index) => ({
    subject: `${subject}-attempt-${firstAttempt + index}`,
    sha
  }))
  for (const { subject: relabelledAs, sha } of relabelled) {
    await relabelOne(repoRoot, { subject, sha, relabelledAs })
  }
  return { subject, ref: null, relabelled }
}
