import { existsSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { run as execRun } from '../../exec/exec.js'
import { TimError } from '../../errors.js'
import { extractCommit } from '../../git/extract-commit.js'

const DEFAULT_BRANCH = 'main'
const FULL_SHA = /^[0-9a-f]{40}$/

const gitIn = (repoDir, run) => (args) => run('git', ['-C', repoDir, ...args])

const fullShaOf = async ({ git, commit }) => {
  const { exitCode, stdout } = await git([
    'rev-parse',
    '--verify',
    '--quiet',
    `${commit}^{commit}`
  ])
  const sha = stdout.trim()
  return exitCode === 0 && FULL_SHA.test(sha) ? sha : undefined
}

const namedCommitOf = async ({ git, commit, refusal }) => {
  const held = await fullShaOf({ git, commit })
  if (held) return held
  await git(['fetch', '--quiet', 'origin', commit])
  const fetched = await fullShaOf({ git, commit })
  if (!fetched) {
    throw refusal('the clone has no such commit, and origin has none.')
  }
  return fetched
}

/**
 * @param {string} commit - A full commit id
 * @returns {string} The first 7 characters of the id
 */
export const shortCommitOf = (commit) => {
  const shortLength = 7
  return commit.slice(0, shortLength)
}

/**
 * Makes sure the clone holds a commit, fetching it from origin when it does not.
 *
 * @param {object} args
 * @param {string} args.repoDir
 * @param {string} args.commit
 * @param {(detail: string) => Error} args.refusal - Builds the error thrown when origin has no such commit
 * @param {Function} [args.run]
 * @returns {Promise<string>} The full commit id
 */
export const ensureCommitHeld = ({ repoDir, commit, refusal, run = execRun }) =>
  namedCommitOf({ git: gitIn(repoDir, run), commit, refusal })

const branchTipOf = async ({ git, branch, refusal }) => {
  const fetch = await git([
    'fetch',
    '--quiet',
    'origin',
    `+refs/heads/${branch}:refs/remotes/origin/${branch}`
  ])
  if (fetch.exitCode !== 0) {
    throw refusal(`git fetch origin ${branch} failed. ${fetch.stderr.trim()}`)
  }
  return fullShaOf({ git, commit: `refs/remotes/origin/${branch}` })
}

export const resolveCommit = async ({
  repoDir,
  set,
  journey,
  at,
  run = execRun
}) => {
  const git = gitIn(repoDir, run)
  const branch = set.branch ?? DEFAULT_BRANCH
  const refusal = (detail) =>
    new TimError(
      'NOT_FOUND',
      `Can't take ${journey} at ${at ?? branch} from ${set.frontend}: ${detail}`
    )
  if (at) {
    return {
      commit: await namedCommitOf({ git, commit: at, refusal }),
      branch
    }
  }
  return { commit: await branchTipOf({ git, branch, refusal }), branch }
}

/**
 * @param {object} args
 * @param {string} args.repoDir
 * @param {string} args.recordedCommit - A full commit id the clone holds
 * @param {string} args.tipCommit - A full commit id the clone holds
 * @param {string} args.journey
 * @param {Function} [args.run]
 * @returns {Promise<number>} How many commits the tip has that the recorded commit does not
 * @throws {TimError} NOT_FOUND when git cannot count the commits between the two
 */
export const commitsBehindOf = async ({
  repoDir,
  recordedCommit,
  tipCommit,
  journey,
  run = execRun
}) => {
  const { exitCode, stdout, stderr } = await gitIn(
    repoDir,
    run
  )(['rev-list', '--count', `${recordedCommit}..${tipCommit}`])
  if (exitCode !== 0) {
    throw new TimError(
      'NOT_FOUND',
      `Can't count how far ${journey} is behind: git could not list the commits from ${recordedCommit} to ${tipCommit}. ${stderr.trim()}`
    )
  }
  return Number(stdout.trim())
}

const linkInstalledPackages = ({ repoDir, checkoutDir }) => {
  const installed = join(repoDir, 'node_modules')
  if (existsSync(installed)) {
    symlinkSync(installed, join(checkoutDir, 'node_modules'), 'dir')
  }
}

/**
 * Reads the frontend at a commit from a scratch copy of it. The copy resolves
 * packages from the clone's own `node_modules` when the clone has them, so a
 * flow file that imports a package can be read without installing anything.
 * The copy is deleted afterwards.
 *
 * @param {object} args
 * @param {string} args.repoDir
 * @param {string} args.commit
 * @param {string} args.journey
 * @param {Function} [args.run]
 * @param {(checkoutDir: string) => Promise<unknown>|unknown} read
 * @returns {Promise<unknown>} What `read` returns
 * @throws {TimError} USAGE when the commit cannot be extracted
 */
export const withScratchCheckout = async (
  { repoDir, commit, journey, run = execRun },
  read
) => {
  const checkoutDir = mkdtempSync(join(tmpdir(), 'tim-snapshot-'))
  try {
    await extractCommit({
      repoPath: repoDir,
      commit,
      destination: checkoutDir,
      run,
      refusal: (detail) =>
        new TimError(
          'USAGE',
          `Can't take ${journey} at ${commit}: the extract step failed. ${detail}`
        )
    })
    linkInstalledPackages({ repoDir, checkoutDir })
    return await read(checkoutDir)
  } finally {
    rmSync(checkoutDir, { recursive: true, force: true })
  }
}
