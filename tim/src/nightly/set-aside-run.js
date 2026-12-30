import { existsSync, mkdirSync, renameSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { TimError } from '../errors.js'

const RUN_STATE_FOLDERS = [
  join('workareas', 'npm-upgrades'),
  join('workareas', 'govuk-upgrades'),
  join('workareas', 'nightly', 'changelog-driven')
]

const refuseUnlessRunId = (runId) => {
  if (!/^[A-Z]+-\d+-[a-z0-9][a-z0-9.-]*$/.test(runId)) {
    throw new TimError(
      'USAGE',
      `--run-id must be a branch name without chore/, such as EUDPA-802-cssnano-10.0.0. You gave "${runId}".`
    )
  }
}

const refuseUnlessDate = (parkedOn) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(parkedOn)) {
    throw new TimError(
      'USAGE',
      `--parked-on must be a date as YYYY-MM-DD, such as 2026-12-15. You gave "${parkedOn}".`
    )
  }
}

const refuseUnlessRepos = (repos) => {
  if (repos.length === 0) {
    throw new TimError(
      'USAGE',
      'Give at least one --repo: the repos taken out of the parked entry.'
    )
  }
  const notARepoName = repos.find((repo) => !/^[a-z0-9][a-z0-9-]*$/.test(repo))
  if (notARepoName !== undefined) {
    throw new TimError(
      'USAGE',
      `--repo must be a repo's folder name, such as trade-imports-animals-frontend. You gave "${notARepoName}".`
    )
  }
}

const movesOf = (workspaceRoot, { runId, parkedOn, repos }) =>
  RUN_STATE_FOLDERS.flatMap((folder) =>
    repos.map((repo) => ({
      from: join(folder, runId, repo),
      to: join(folder, `${runId}.parked-${parkedOn}`, repo)
    }))
  ).filter(({ from }) => existsSync(join(workspaceRoot, from)))

const refuseExistingTargets = (workspaceRoot, moves) => {
  const taken = moves.find(({ to }) => existsSync(join(workspaceRoot, to)))
  if (taken) {
    throw new TimError(
      'REFUSED',
      `${taken.to} already exists, so the repo's state cannot be set aside there. Look at both folders and remove the one you do not need.`
    )
  }
}

const moveFolder = (workspaceRoot, { from, to }) => {
  mkdirSync(dirname(join(workspaceRoot, to)), { recursive: true })
  renameSync(join(workspaceRoot, from), join(workspaceRoot, to))
}

/**
 * Moves the given repos' state of an upgrade run aside, so a repo that
 * starts again on the same run id begins with no evidence or plan from the
 * parked run. For each repo, each of `workareas/npm-upgrades/<runId>/<repo>`,
 * `workareas/govuk-upgrades/<runId>/<repo>` and
 * `workareas/nightly/changelog-driven/<runId>/<repo>` that exists becomes
 * `<runId>.parked-<parkedOn>/<repo>` beside it. Other repos' folders and the
 * run's own files stay where they are. A repo with no state moves nothing.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.runId - The run's branch without chore/, such as EUDPA-802-cssnano-10.0.0
 * @param {string} args.parkedOn - The date the run was parked, as YYYY-MM-DD
 * @param {string[]} args.repos - At least one repo folder name
 * @returns {{runId: string, repos: string[], moved: {from: string, to: string}[]}} Paths relative to the workspace root
 * @throws {TimError} USAGE when the run id, date or a repo is malformed or no repo is given, REFUSED when a set-aside folder of that name already exists
 */
export const setAsideRunState = ({ workspaceRoot, runId, parkedOn, repos }) => {
  refuseUnlessRunId(runId)
  refuseUnlessDate(parkedOn)
  refuseUnlessRepos(repos)
  const moves = movesOf(workspaceRoot, { runId, parkedOn, repos })
  refuseExistingTargets(workspaceRoot, moves)
  moves.forEach((move) => moveFolder(workspaceRoot, move))
  return { runId, repos, moved: moves }
}
