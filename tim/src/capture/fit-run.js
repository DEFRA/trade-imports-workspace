import { runStreamed } from '../exec/exec.js'

const captureArgs = ({ projects, outputDir }) => [
  '--trace',
  'on',
  '--reporter=list',
  '--output',
  outputDir,
  ...projects.map((project) => `--project=${project}`)
]

/**
 * The exact `npm` argument list the capture runs.
 *
 * @param {{fitScript: string, projects: string[], outputDir: string, configPath?: string, workers?: number}} args
 * @returns {string[]}
 */
export const fitArgs = ({
  fitScript,
  projects,
  outputDir,
  configPath,
  workers
}) => [
  'run',
  fitScript,
  '--',
  ...captureArgs({ projects, outputDir }),
  ...(configPath ? ['--config', configPath] : []),
  ...(workers ? [`--workers=${workers}`] : [])
]

const PARENT_STDERR = 2
const STREAM_TO_STDERR = ['ignore', PARENT_STDERR, PARENT_STDERR]

/**
 * Run the repo's own FIT suite with tracing on. A failing suite is reported,
 * not thrown.
 *
 * @param {object} args
 * @param {string} args.repoPath
 * @param {string} args.fitScript
 * @param {string[]} args.projects
 * @param {string} args.outputDir
 * @param {string} [args.configPath] - A Playwright config to run with instead of the repo's own
 * @param {number} [args.workers] - Playwright workers to run with; the script's own count when absent
 * @param {Function} [args.run] - The subprocess seam; defaults to runStreamed
 * @returns {Promise<{command: string, exitCode: number, durationMs: number, passed: boolean}>}
 */
export const runFitSuite = async ({
  repoPath,
  fitScript,
  projects,
  outputDir,
  configPath,
  workers,
  run = runStreamed
}) => {
  const args = fitArgs({ fitScript, projects, outputDir, configPath, workers })
  const { exitCode, durationMs } = await run('npm', args, {
    cwd: repoPath,
    stdio: STREAM_TO_STDERR
  })
  return {
    command: `npm ${args.join(' ')}`,
    exitCode,
    durationMs,
    passed: exitCode === 0
  }
}
