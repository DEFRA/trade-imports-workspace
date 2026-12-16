import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { run as execRun } from '../exec/exec.js'
import { extractCommit } from '../git/extract-commit.js'
import { TimError } from '../errors.js'
import {
  appNamed,
  captureDirFor,
  readCaptureConfig,
  workareaPathFor
} from './config.js'
import { readInventory } from './inventory.js'
import {
  defaultMachineConfigPath,
  machineWorkersFor,
  readMachineConfig
} from '../build/machine-config.js'
import { runFitSuite } from './fit-run.js'
import { coverageFor, readTraceCoverage } from './coverage.js'
import {
  COVERAGE_FILE,
  MANIFEST_FILE,
  copyTraces,
  findTraces,
  refuseExistingCapture,
  writeCaptureFile
} from './traces.js'

const headSha = async (repoPath, run) => {
  const { exitCode, stdout } = await run('git', [
    '-C',
    repoPath,
    'rev-parse',
    'HEAD'
  ])
  if (exitCode !== 0 || stdout.trim() === '') {
    throw new TimError(
      'USAGE',
      `Can't read the commit ${repoPath} is on. Check it is a git checkout with at least one commit.`
    )
  }
  return stdout.trim()
}

const repoPathFor = (workspaceRoot, repo) => {
  const path = join(workspaceRoot, repo)
  if (!existsSync(path)) {
    throw new TimError('NOT_FOUND', `Can't find the repo at ${path}.`)
  }
  return path
}

const coverageOfTraces = async ({
  traces,
  captureDir,
  inventory,
  pagePath,
  pageAddresses,
  readTrace
}) => {
  const workDir = mkdtempSync(join(tmpdir(), 'tim-capture-trace-'))
  try {
    const perTrace = []
    for (const { file } of traces) {
      perTrace.push({
        file,
        reached: await readTrace({
          tracePath: join(captureDir, file),
          pages: inventory,
          pagePath,
          pageAddresses,
          workDir
        })
      })
    }
    return coverageFor({ inventory, perTrace })
  } finally {
    rmSync(workDir, { recursive: true, force: true })
  }
}

const refuseStep = ({ commit, repo, step, detail }) =>
  new TimError(
    'USAGE',
    `Can't capture ${commit} of ${repo}: the ${step} step failed. ${detail}`
  )

const installDependencies = async ({ runDir, repo, commit, run }) => {
  const install = await run('npm', ['ci'], { cwd: runDir })
  if (install.exitCode !== 0) {
    throw refuseStep({
      commit,
      repo,
      step: 'install',
      detail: `npm ci exited ${install.exitCode}. ${install.stderr.trim()}`
    })
  }
}

const runFolderFor = async ({ repoPath, repo, commit, run }) => {
  const runDir = mkdtempSync(join(tmpdir(), 'tim-capture-commit-'))
  try {
    await extractCommit({
      repoPath,
      commit,
      destination: runDir,
      run,
      refusal: (detail) => refuseStep({ commit, repo, step: 'extract', detail })
    })
    await installDependencies({ runDir, repo, commit, run })
    return runDir
  } catch (error) {
    rmSync(runDir, { recursive: true, force: true })
    throw error
  }
}

/**
 * Run an app's own FIT suite with tracing on, keep the traces under the
 * workarea, and say which of the journey's pages the suite reached. The suite
 * runs at this machine's FIT worker count for the app's repo when
 * config/machine.json names one.
 *
 * With `commit`, the suite runs in a copy of that commit extracted from the
 * repo into a temporary folder, which is removed afterwards.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.workareaPath - The folder the traces are kept under
 * @param {string} args.app - The name the capture folder is kept under
 * @param {{repo: string, fitScript: string, projects: string[], flow: string, pagePath: string, pageAddresses?: Record<string, string>}} args.config - The app's settings
 * @param {string} [args.commit] - Full sha to capture instead of the repo's HEAD
 * @param {Function} [args.runFit] - The FIT-suite seam
 * @param {Function} [args.readTrace] - The trace-reading seam
 * @param {Function} [args.run] - The subprocess seam used for git, tar and npm
 * @returns {Promise<object>}
 * @throws {TimError} USAGE, NOT_FOUND or PARSE
 */
export const captureApp = async ({
  workspaceRoot,
  workareaPath,
  app,
  config,
  commit,
  runFit = runFitSuite,
  readTrace = readTraceCoverage,
  run = execRun
}) => {
  const repoPath = repoPathFor(workspaceRoot, config.repo)
  const machine = readMachineConfig(defaultMachineConfigPath(workspaceRoot))
  const sha = commit ?? (await headSha(repoPath, run))
  const captureDir = captureDirFor(workareaPath, app, sha)
  refuseExistingCapture(captureDir, sha)
  const runDir = commit
    ? await runFolderFor({ repoPath, repo: config.repo, commit, run })
    : undefined

  const outputDir = mkdtempSync(join(tmpdir(), 'tim-capture-run-'))
  let suite
  let traces
  let inventory
  try {
    inventory = await readInventory({
      repoPath: runDir ?? repoPath,
      flow: config.flow
    })
    suite = await runFit({
      repoPath: runDir ?? repoPath,
      fitScript: config.fitScript,
      projects: config.projects,
      outputDir,
      workers: machineWorkersFor(machine, basename(config.repo), 'fit')
    })
    traces = copyTraces({ traces: findTraces(outputDir), captureDir })
  } finally {
    rmSync(outputDir, { recursive: true, force: true })
    if (runDir) rmSync(runDir, { recursive: true, force: true })
  }

  const capturedAt = new Date().toISOString()
  writeCaptureFile({
    captureDir,
    name: MANIFEST_FILE,
    content: {
      app,
      repo: config.repo,
      sha,
      capturedAt,
      command: suite.command,
      fitScript: config.fitScript,
      projects: config.projects,
      suite: {
        exitCode: suite.exitCode,
        passed: suite.passed,
        durationMs: suite.durationMs
      },
      traces
    }
  })

  const coverage = await coverageOfTraces({
    traces,
    captureDir,
    inventory,
    pagePath: config.pagePath,
    pageAddresses: config.pageAddresses,
    readTrace
  })
  writeCaptureFile({
    captureDir,
    name: COVERAGE_FILE,
    content: { app, sha, capturedAt, ...coverage }
  })

  return {
    app,
    repo: config.repo,
    sha,
    captureDir,
    capturedAt,
    suite: { ...suite },
    traces,
    ...coverage
  }
}

/**
 * Run the capture an app's entry in the workarea's capture.json describes.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.workarea
 * @param {string} args.app
 * @param {string} [args.commit] - Full sha to capture instead of the repo's HEAD
 * @param {Function} [args.runFit] - The FIT-suite seam
 * @param {Function} [args.readTrace] - The trace-reading seam
 * @param {Function} [args.run] - The subprocess seam used for git, tar and npm
 * @returns {Promise<object>} What `captureApp` returns, with the `workarea`
 * @throws {TimError} USAGE, NOT_FOUND or PARSE
 */
export const runCapture = async ({ workspaceRoot, workarea, app, ...rest }) => {
  const config = appNamed(readCaptureConfig(workspaceRoot, workarea), app)
  const result = await captureApp({
    workspaceRoot,
    workareaPath: workareaPathFor(workspaceRoot, workarea),
    app,
    config,
    ...rest
  })
  return { workarea, ...result }
}
