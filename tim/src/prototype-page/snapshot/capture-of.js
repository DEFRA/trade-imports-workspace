import { rmSync } from 'node:fs'
import { join, relative } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { captureApp } from '../../capture/run.js'
import { captureDirFor, workareaPathFor } from '../../capture/config.js'
import { completeCaptureAt } from '../../capture/traces.js'
import { TimError } from '../../errors.js'

const CAPTURE_SETTINGS = ['fitScript', 'projects', 'pagePath']
const SNAPSHOT_WORKAREA = 'prototype-snapshots'

export const refuseMissingCaptureSettings = ({ journey, set }) => {
  const missing = CAPTURE_SETTINGS.filter((key) => !set[key])
  if (missing.length > 0) {
    throw new TimError(
      'USAGE',
      `Can't take ${journey}: the design prototype's real frontends file gives the set ${set.setId} no ${missing.join(', ')}, which the capture of its test suite needs. Nothing was written.`
    )
  }
}

const reusedCaptureOf = ({ captureDir, manifest, coverage }) => ({
  sha: manifest.sha,
  captureDir,
  suite: manifest.suite,
  traces: manifest.traces,
  pages: coverage.pages,
  gaps: coverage.gaps,
  reused: true
})

const testsChosenBy = ({ fitScript, projects = [] }) => ({
  fitScript,
  projects: projects.toSorted()
})

const ranTheSameTests = (manifest, set) =>
  isDeepStrictEqual(testsChosenBy(manifest), testsChosenBy(set))

/**
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.journey
 * @param {object} args.set - The registry entry of the journey's set
 * @param {string} args.commit
 * @param {Function} args.log
 * @param {object} [args.seams] - `runFit`, `readTrace` and `run`
 * @returns {Promise<object>}
 * @throws {TimError} USAGE, NOT_FOUND or PARSE
 */
export const captureOf = async ({
  workspaceRoot,
  journey,
  set,
  commit,
  log,
  seams = {}
}) => {
  const workareaPath = workareaPathFor(workspaceRoot, SNAPSHOT_WORKAREA)
  const captureDir = captureDirFor(workareaPath, journey, commit)
  const finished = completeCaptureAt(captureDir)
  if (finished && ranTheSameTests(finished.manifest, set)) {
    log('Reused capture', { journey, commit, captureDir })
    return reusedCaptureOf({ captureDir, ...finished })
  }
  if (finished) {
    log(
      "Capture's tests differ from the set's or are not recorded, capturing again",
      {
        journey,
        commit,
        captureDir
      }
    )
    rmSync(captureDir, { recursive: true, force: true })
  }
  const capture = await captureApp({
    workspaceRoot,
    workareaPath,
    app: journey,
    commit,
    config: {
      repo: relative(workspaceRoot, set.repoFolder),
      fitScript: set.fitScript,
      projects: set.projects,
      flow: set.flow,
      pagePath: set.pagePath,
      pageAddresses: set.pageAddresses
    },
    ...seams
  })
  if (!capture.suite.passed) {
    log('Suite failed, taking the traces it left', {
      journey,
      commit,
      exitCode: capture.suite.exitCode,
      captureDir
    })
  }
  return { ...capture, reused: false }
}

export const traceFilesOf = ({ captureDir, traces }) =>
  traces.map(({ file }) => join(captureDir, file))
