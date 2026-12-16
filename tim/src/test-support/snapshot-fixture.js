import { execa } from 'execa'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeDistilWorkspace } from './distil-workspace.js'
import { FIXTURE_CHECKOUT, FIXTURE_SET } from './export-fixtures.js'
import { configureIdentity } from './git-fixtures.js'
import { SUITE_PAGE_PATH, walkReaching, zipOfWalk } from './recorded-suite.js'

const here = dirname(fileURLToPath(import.meta.url))
const OPENSPEC_FIXTURE = join(
  here,
  '..',
  'prototype-page',
  '__fixtures__',
  'openspec'
)
export const SNAPSHOT_REAL_REPO = 'trade-imports-plants-frontend'
export const SNAPSHOT_FLOW =
  'src/server/app/sets/demo-set/journeys/linear/flow/flow.js'

const git = (cwd, ...args) => execa('git', args, { cwd })

const FRONTEND_NAME = 'fixture-frontend'

const SUITE_RUNNER = `import { cpSync } from 'node:fs'
const outputDir = process.argv[process.argv.indexOf('--output') + 1]
cpSync('recorded-traces', outputDir, { recursive: true })
`

const writeInstallableFiles = ({ repoDir, walk }) => {
  mkdirSync(join(repoDir, 'recorded-traces', 'walk-one'), { recursive: true })
  writeFileSync(
    join(repoDir, 'recorded-traces', 'walk-one', 'trace.zip'),
    zipOfWalk(walk)
  )
  writeFileSync(join(repoDir, 'run-recorded-suite.js'), SUITE_RUNNER)
  writeFileSync(
    join(repoDir, 'package.json'),
    JSON.stringify({
      name: FRONTEND_NAME,
      version: '0.0.0',
      type: 'module',
      scripts: { 'test:fit:ci': 'node run-recorded-suite.js' }
    })
  )
  writeFileSync(
    join(repoDir, 'package-lock.json'),
    JSON.stringify({
      name: FRONTEND_NAME,
      version: '0.0.0',
      lockfileVersion: 3,
      requires: true,
      packages: { '': { name: FRONTEND_NAME, version: '0.0.0' } }
    })
  )
}

const filesUnder = (folder) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).replace(folder, ''))
    .sort()

/**
 * A throwaway workspace for the snapshot command: a design prototype holding
 * only its real frontends file, the fixture frontend committed in the clone
 * the file's clone URL names (with a bare origin to fetch from), and the
 * fixture openspec folder.
 *
 * @param {object} [options]
 * @param {object} [options.walk] - The walk the frontend's recorded suite makes, as `zipOfWalk` takes it
 * @returns {Promise<object>}
 */
export const makeSnapshotFixture = async ({
  walk = walkReaching('arrival-status', 'origin')
} = {}) => {
  const distil = makeDistilWorkspace()
  const { root } = distil
  const prototypeDir = join(root, 'repos', 'trade-imports-prototype')
  const repoDir = join(root, 'repos', SNAPSHOT_REAL_REPO)
  const originDir = join(root, 'origin.git')
  const scratchRoot = mkdtempSync(join(tmpdir(), 'tim-snapshot-scratch-'))
  cpSync(OPENSPEC_FIXTURE, join(root, 'openspec'), { recursive: true })
  cpSync(FIXTURE_CHECKOUT, repoDir, { recursive: true })
  writeInstallableFiles({ repoDir, walk })
  await git(root, 'init', '--quiet', '--bare', '-b', 'main', originDir)
  await git(repoDir, 'init', '--quiet', '-b', 'main')
  await configureIdentity(repoDir)
  await git(repoDir, 'remote', 'add', 'origin', originDir)
  await git(repoDir, 'add', '-A')
  await git(repoDir, 'commit', '--quiet', '-m', 'the real frontend')
  await git(repoDir, 'push', '--quiet', 'origin', 'main')
  const shaOf = async (ref) =>
    (await git(repoDir, 'rev-parse', ref)).stdout.trim()
  const firstSha = await shaOf('HEAD')

  const writeRegistry = ({
    branch,
    withoutCaptureSettings,
    pageAddresses
  } = {}) => {
    mkdirSync(join(prototypeDir, 'app', 'config'), { recursive: true })
    writeFileSync(
      join(prototypeDir, 'app', 'config', 'real-frontends.json'),
      JSON.stringify({
        frontends: {
          plants: {
            cloneUrl: `https://github.com/DEFRA/${SNAPSHOT_REAL_REPO}.git`,
            sets: {
              [FIXTURE_SET]: {
                flow: SNAPSHOT_FLOW,
                specPrefix: 'demo',
                ...(!withoutCaptureSettings && {
                  fitScript: 'test:fit:ci',
                  projects: ['journeys'],
                  pagePath: SUITE_PAGE_PATH
                }),
                ...(pageAddresses && { pageAddresses }),
                ...(branch && { branch })
              }
            }
          }
        }
      })
    )
  }
  writeRegistry()

  return {
    root,
    prototypeDir,
    repoDir,
    scratchRoot,
    captureDirOf: (sha) =>
      join(
        root,
        'workareas',
        'prototype-snapshots',
        'traces',
        FIXTURE_SET,
        sha
      ),
    journey: FIXTURE_SET,
    firstSha,
    writeRegistry,
    shaOfBranch: shaOf,
    commitToBranch: async (branch, message) => {
      await git(repoDir, 'checkout', '--quiet', '-B', branch, 'main')
      writeFileSync(join(repoDir, 'CHANGE.md'), `${message}\n`)
      await git(repoDir, 'add', '-A')
      await git(repoDir, 'commit', '--quiet', '-m', message)
      await git(repoDir, 'push', '--quiet', 'origin', branch)
      const sha = await shaOf('HEAD')
      await git(repoDir, 'checkout', '--quiet', 'main')
      return sha
    },
    commitToMain: async ({ path, content, message }) => {
      writeFileSync(join(repoDir, path), content)
      await git(repoDir, 'add', '-A')
      await git(repoDir, 'commit', '--quiet', '-m', message)
      await git(repoDir, 'push', '--quiet', 'origin', 'main')
    },
    prototypeFiles: () => filesUnder(prototypeDir),
    scratchEntries: () =>
      readdirSync(scratchRoot).filter(
        (entry) => entry !== 'node-compile-cache'
      ),
    remove: () => {
      distil.remove()
      rmSync(scratchRoot, { recursive: true, force: true })
    }
  }
}
