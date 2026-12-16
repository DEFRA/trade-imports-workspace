import { existsSync, renameSync } from 'node:fs'
import { join } from 'node:path'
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

const moveOf = (workspaceRoot, folder, runId, parkedOn) => ({
  from: join(folder, runId),
  to: join(folder, `${runId}.parked-${parkedOn}`),
  exists: existsSync(join(workspaceRoot, folder, runId))
})

const refuseExistingTargets = (workspaceRoot, moves) => {
  const taken = moves.find(({ to }) => existsSync(join(workspaceRoot, to)))
  if (taken) {
    throw new TimError(
      'REFUSED',
      `${taken.to} already exists, so the run's state cannot be set aside there. Look at both folders and remove the one you do not need.`
    )
  }
}

/**
 * Moves an upgrade run's state aside, so a run that starts again on the
 * same run id begins with no evidence or plan from the parked one. Each of
 * `workareas/npm-upgrades/<runId>`, `workareas/govuk-upgrades/<runId>` and
 * `workareas/nightly/changelog-driven/<runId>` that exists becomes
 * `<runId>.parked-<parkedOn>` beside it. A run with no state moves nothing.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.runId - The run's branch without chore/, such as EUDPA-802-cssnano-10.0.0
 * @param {string} args.parkedOn - The date the run was parked, as YYYY-MM-DD
 * @returns {{runId: string, moved: {from: string, to: string}[]}} Paths relative to the workspace root
 * @throws {TimError} USAGE when the run id or date is malformed, REFUSED when a set-aside folder of that name already exists
 */
export const setAsideRunState = ({ workspaceRoot, runId, parkedOn }) => {
  refuseUnlessRunId(runId)
  refuseUnlessDate(parkedOn)
  const moves = RUN_STATE_FOLDERS.map((folder) =>
    moveOf(workspaceRoot, folder, runId, parkedOn)
  ).filter(({ exists }) => exists)
  refuseExistingTargets(workspaceRoot, moves)
  moves.forEach(({ from, to }) =>
    renameSync(join(workspaceRoot, from), join(workspaceRoot, to))
  )
  return { runId, moved: moves.map(({ from, to }) => ({ from, to })) }
}
