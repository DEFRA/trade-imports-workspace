import { run } from '../../exec/exec.js'

const MAIN_BRANCH = 'main'

const git = (dir, env, args) =>
  run('git', args, { cwd: dir, env, extendEnv: false })

const succeeds = async (dir, env, args) =>
  (await git(dir, env, args)).exitCode === 0

const fetchFailureOf = (stderr) => {
  const lines = stderr
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  return (
    lines.find((line) => line.startsWith('!')) ??
    lines.at(-1) ??
    'git fetch failed'
  )
}

const staleTargetWarning = (target, reason) =>
  [
    `Can't bring your local ${target} up to date with origin/${target} (${reason}).`,
    `SonarCloud counts every line that differs from your local ${target} as new code,`,
    'so the quality gate may judge more than this branch changes.',
    ''
  ].join('\n')

/**
 * The branch SonarCloud measures an analysis's new code against: the pull
 * request's base, else main.
 *
 * @param {{pullRequest: {base: string}} | {branch: string}} scope
 * @returns {string}
 */
export const targetBranchOf = (scope) => scope.pullRequest?.base ?? MAIN_BRANCH

/**
 * Fetches the scope's target branch from origin, fast-forwarding the local
 * branch of that name when there is one. Does nothing when the repo has no
 * origin or the scope is the target itself. A fetch git refuses, such as a
 * local branch that has diverged, is reported through `writeError`.
 *
 * @param {object} args
 * @param {string} args.dir
 * @param {Record<string, string|undefined>} args.env
 * @param {{pullRequest: {base: string, branch: string}} | {branch: string}} args.scope
 * @param {(text: string) => void} args.writeError
 * @returns {Promise<void>}
 */
export const refreshTargetBranch = async ({ dir, env, scope, writeError }) => {
  const target = targetBranchOf(scope)
  const analysed = scope.pullRequest?.branch ?? scope.branch
  if (analysed === target) return
  if (!(await succeeds(dir, env, ['remote', 'get-url', 'origin']))) return
  const hasLocalTarget = await succeeds(dir, env, [
    'show-ref',
    '--verify',
    '--quiet',
    `refs/heads/${target}`
  ])
  const refspec = hasLocalTarget ? `${target}:${target}` : target
  const fetched = await git(dir, env, ['fetch', 'origin', refspec])
  if (fetched.exitCode !== 0) {
    writeError(staleTargetWarning(target, fetchFailureOf(fetched.stderr)))
  }
}
