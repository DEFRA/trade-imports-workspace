import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { run as execRun } from '../exec/exec.js'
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
import { writeProxyConfig } from './proxy-config.js'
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
    throw new TimError(
      'NOT_FOUND',
      `Can't find the repo at ${path}. Check the "repo" path in capture.json.`
    )
  }
  return path
}

const coverageOfTraces = async ({
  traces,
  captureDir,
  inventory,
  pagePath,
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

const extractCommit = async ({ repoPath, repo, commit, runDir, run }) => {
  const tarPath = join(runDir, '..', `${basename(runDir)}.tar`)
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
    throw refuseStep({
      commit,
      repo,
      step: 'extract',
      detail: `${archive.stderr.trim()} Fetch the commit with git -C ${repoPath} fetch, then try again.`
    })
  }
  try {
    const unpack = await run('tar', ['-xf', tarPath, '-C', runDir])
    if (unpack.exitCode !== 0) {
      throw refuseStep({
        commit,
        repo,
        step: 'extract',
        detail: unpack.stderr.trim()
      })
    }
  } finally {
    rmSync(tarPath, { force: true })
  }
}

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
    await extractCommit({ repoPath, repo, commit, runDir, run })
    await installDependencies({ runDir, repo, commit, run })
    return runDir
  } catch (error) {
    rmSync(runDir, { recursive: true, force: true })
    throw error
  }
}

const hasProxyOptions = ({ baseUrl, storageState, noWebServer }) =>
  Boolean(baseUrl || storageState || noWebServer)

const proxyOptionsOf = ({ baseUrl, storageState, noWebServer }) => ({
  baseUrl,
  storageState,
  noWebServer: Boolean(noWebServer)
})

/**
 * Run an app's own FIT suite with tracing on, keep the traces under the
 * workarea, and say which of the journey's pages the suite reached. The suite
 * runs at this machine's FIT worker count for the app's repo when
 * config/machine.json names one.
 *
 * With `commit`, the suite runs in a copy of that commit extracted from the
 * repo into a temporary folder, which is removed afterwards. `baseUrl`,
 * `storageState` and `noWebServer` need `commit`: they make tim run the suite
 * through a Playwright config it writes into that folder.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.workarea
 * @param {string} args.app
 * @param {string} [args.commit] - Full sha to capture instead of the repo's HEAD
 * @param {string} [args.baseUrl] - Origin every project's pages are opened on
 * @param {string} [args.storageState] - Path to a Playwright storage state file
 * @param {boolean} [args.noWebServer] - Drop the config's web server
 * @param {Function} [args.runFit] - The FIT-suite seam
 * @param {Function} [args.readTrace] - The trace-reading seam
 * @param {Function} [args.run] - The subprocess seam used for git, tar and npm
 * @returns {Promise<object>}
 * @throws {TimError} USAGE, NOT_FOUND or PARSE
 */
export const runCapture = async ({
  workspaceRoot,
  workarea,
  app,
  commit,
  baseUrl,
  storageState,
  noWebServer,
  runFit = runFitSuite,
  readTrace = readTraceCoverage,
  run = execRun
}) => {
  const workareaPath = workareaPathFor(workspaceRoot, workarea)
  const config = appNamed(readCaptureConfig(workspaceRoot, workarea), app)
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
    const configPath = hasProxyOptions({ baseUrl, storageState, noWebServer })
      ? writeProxyConfig({
          runDir,
          ...proxyOptionsOf({ baseUrl, storageState, noWebServer })
        })
      : undefined
    suite = await runFit({
      repoPath: runDir ?? repoPath,
      fitScript: config.fitScript,
      projects: config.projects,
      outputDir,
      configPath,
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
      ...(commit
        ? {
            webServer: !noWebServer,
            baseUrl: baseUrl ?? null,
            storageStateUsed: Boolean(storageState)
          }
        : {}),
      command: suite.command,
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
    readTrace
  })
  writeCaptureFile({
    captureDir,
    name: COVERAGE_FILE,
    content: { app, sha, capturedAt, ...coverage }
  })

  return {
    app,
    workarea,
    repo: config.repo,
    sha,
    captureDir,
    capturedAt,
    suite: { ...suite },
    traces,
    ...coverage
  }
}
