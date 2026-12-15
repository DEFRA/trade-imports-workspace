import { mkdtempSync, rmSync } from 'node:fs'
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
    return await read(checkoutDir)
  } finally {
    rmSync(checkoutDir, { recursive: true, force: true })
  }
}
