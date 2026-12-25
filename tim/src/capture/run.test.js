import { describe, test, expect, afterEach } from 'vitest'
import { execa } from 'execa'
import { run as execRun } from '../exec/exec.js'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { captureApp, runCapture } from './run.js'
import { JOURNEY_TRACE_ZIP } from '../test-support/zip-file.js'

const WORKAREA = 'shared/programme'
const APP = 'animals-frontend'
const TRACE_TEST = 'journey-walks-part-of-the-journey'

const FLOW_MODULE = `
export const sections = [
  { id: 'start', pages: [{ id: 'dashboard', slug: '' }] },
  { id: 'origin', pages: [{ id: 'origin', slug: 'origin' }] },
  {
    id: 'commodities',
    pages: [
      { id: 'commodities', slug: 'commodities' },
      { id: 'animalIdentification', slug: 'commodities/identification' }
    ]
  },
  { id: 'addresses', pages: [{ id: 'cphNumber', slug: 'cph-number' }] }
]
`

const APP_CONFIG = {
  repo: 'repos/animals-frontend',
  fitScript: 'test:fit',
  projects: ['journeys'],
  flow: 'src/flow/flow.js',
  pagePath: '/notifications/{journeyId}/{slug}'
}

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
})

const seedWorkspace = async ({
  apps = { [APP]: APP_CONFIG },
  flow = FLOW_MODULE
} = {}) => {
  root = mkdtempSync(join(tmpdir(), 'tim-capture-run-'))
  const workarea = join(root, 'workareas', 'shared', 'programme')
  mkdirSync(workarea, { recursive: true })
  writeFileSync(join(workarea, 'capture.json'), JSON.stringify({ apps }))

  const repoPath = join(root, 'repos', 'animals-frontend')
  mkdirSync(join(repoPath, 'src', 'flow'), { recursive: true })
  writeFileSync(join(repoPath, 'package.json'), '{"type":"module"}')
  writeFileSync(join(repoPath, 'src', 'flow', 'flow.js'), flow)
  await execa('git', ['init', '--quiet', '-b', 'main', repoPath])
  await execa(
    'git',
    [
      '-c',
      'user.name=tim-test',
      '-c',
      'user.email=tim-test@example.invalid',
      'commit',
      '--quiet',
      '--allow-empty',
      '-m',
      'initial'
    ],
    { cwd: repoPath }
  )
  const { stdout } = await execa('git', ['rev-parse', 'HEAD'], {
    cwd: repoPath
  })
  return { repoPath, sha: stdout.trim() }
}

const fitRunLeaving =
  (traceNames, exitCode = 0) =>
  async ({ outputDir }) => {
    for (const name of traceNames) {
      mkdirSync(join(outputDir, name), { recursive: true })
      copyFileSync(JOURNEY_TRACE_ZIP, join(outputDir, name, 'trace.zip'))
    }
    return {
      command: 'npm run test:fit',
      exitCode,
      durationMs: 100,
      passed: exitCode === 0
    }
  }

const capture = (overrides = {}) =>
  runCapture({
    workspaceRoot: root,
    workarea: WORKAREA,
    app: APP,
    runFit: fitRunLeaving([TRACE_TEST]),
    ...overrides
  })

const writeMachineFile = (content) => {
  mkdirSync(join(root, 'config'), { recursive: true })
  writeFileSync(join(root, 'config', 'machine.json'), content)
}

const workersTheSuiteWasGiven = async () => {
  const received = []
  await capture({
    runFit: async (args) => {
      received.push(args.workers)
      return fitRunLeaving([TRACE_TEST])(args)
    }
  })
  return received
}

describe('runCapture worker count', () => {
  test('runs the suite at the machine file count for the app repo', async () => {
    await seedWorkspace()
    writeMachineFile(JSON.stringify({ workers: { 'animals-frontend/fit': 3 } }))

    expect(await workersTheSuiteWasGiven()).toEqual([3])
  }, 60_000)

  test('gives the suite no count when the machine file names no key for the repo', async () => {
    await seedWorkspace()
    writeMachineFile(JSON.stringify({ workers: { 'other-repo/fit': 3 } }))

    expect(await workersTheSuiteWasGiven()).toEqual([undefined])
  }, 60_000)

  test('gives the suite no count when there is no machine file', async () => {
    await seedWorkspace()

    expect(await workersTheSuiteWasGiven()).toEqual([undefined])
  }, 60_000)

  test('refuses a malformed machine file naming it', async () => {
    await seedWorkspace()
    writeMachineFile('{ not json')

    await expect(capture()).rejects.toMatchObject({
      code: 'PARSE',
      message: expect.stringContaining('machine.json is not valid JSON')
    })
  }, 60_000)
})

describe('runCapture', () => {
  test('says which pages the suite reached and which it did not', async () => {
    await seedWorkspace()

    const result = await capture()

    expect({
      reached: result.pages
        .filter(({ reached }) => reached)
        .map(({ id }) => id),
      gaps: result.gaps.map(({ id }) => id),
      reachedCount: result.reachedCount,
      pageCount: result.pageCount
    }).toEqual({
      reached: ['dashboard', 'origin', 'commodities', 'animalIdentification'],
      gaps: ['cphNumber'],
      reachedCount: 4,
      pageCount: 5
    })
  }, 60_000)

  test('names the trace that reached each page', async () => {
    await seedWorkspace()

    const result = await capture()

    expect(result.pages.at(1).reachedBy).toEqual([`${TRACE_TEST}.zip`])
  }, 60_000)

  test('keeps the traces and a manifest under the commit it captured', async () => {
    const { sha } = await seedWorkspace()

    const result = await capture()

    expect({
      captureDir: result.captureDir,
      manifest: JSON.parse(
        readFileSync(join(result.captureDir, 'manifest.json'), 'utf8')
      )
    }).toEqual({
      captureDir: join(root, 'workareas', WORKAREA, 'traces', APP, sha),
      manifest: expect.objectContaining({
        app: APP,
        repo: 'repos/animals-frontend',
        sha,
        command: 'npm run test:fit',
        fitScript: 'test:fit',
        projects: ['journeys'],
        suite: { exitCode: 0, passed: true, durationMs: 100 },
        traces: [{ file: `${TRACE_TEST}.zip`, test: TRACE_TEST }]
      })
    })
  }, 60_000)

  test('writes the coverage beside the traces', async () => {
    await seedWorkspace()

    const result = await capture()

    expect(
      JSON.parse(
        readFileSync(join(result.captureDir, 'coverage.json'), 'utf8')
      ).gaps.map(({ id }) => id)
    ).toEqual(['cphNumber'])
  }, 60_000)

  test('keeps the traces of a suite that failed and says it failed', async () => {
    await seedWorkspace()

    const result = await capture({ runFit: fitRunLeaving([TRACE_TEST], 1) })

    expect({
      passed: result.suite.passed,
      traces: result.traces.length
    }).toEqual({
      passed: false,
      traces: 1
    })
  }, 60_000)

  test('refuses to capture a commit that has already been captured', async () => {
    await seedWorkspace()
    await capture()

    await expect(capture()).rejects.toThrow('There is already a capture of')
  }, 60_000)

  describe('with a commit', () => {
    const installing = (exitCode = 0) => {
      const commands = []
      return {
        commands,
        run: async (command, args, opts) => {
          if (command === 'npm') {
            commands.push({ command, args, cwd: opts.cwd })
            return {
              exitCode,
              stdout: '',
              stderr: 'npm ERR! boom',
              durationMs: 1
            }
          }
          return execRun(command, args, opts)
        }
      }
    }

    const commitEverything = async (repoPath) => {
      await execa('git', ['add', '.'], { cwd: repoPath })
      await execa(
        'git',
        [
          '-c',
          'user.name=tim-test',
          '-c',
          'user.email=tim-test@example.invalid',
          'commit',
          '--quiet',
          '-m',
          'flow'
        ],
        { cwd: repoPath }
      )
      const { stdout } = await execa('git', ['rev-parse', 'HEAD'], {
        cwd: repoPath
      })
      return stdout.trim()
    }

    test('runs the suite in an extracted copy of that commit, records its sha and writes exactly the commit run manifest keys', async () => {
      const { repoPath } = await seedWorkspace()
      const sha = await commitEverything(repoPath)
      const { commands, run } = installing()
      const suiteRuns = []

      const result = await capture({
        commit: sha,
        run,
        runFit: async (args) => {
          suiteRuns.push({
            repoPath: args.repoPath,
            holdsFlow: existsSync(join(args.repoPath, 'src', 'flow', 'flow.js'))
          })
          return fitRunLeaving([TRACE_TEST])(args)
        }
      })

      const manifest = JSON.parse(
        readFileSync(join(result.captureDir, 'manifest.json'), 'utf8')
      )
      expect({
        captureDir: result.captureDir,
        install: commands.map(({ command, args }) => [command, ...args]),
        suiteRunsInCopy: suiteRuns.map(
          ({ repoPath: runDir, holdsFlow }) => runDir !== repoPath && holdsFlow
        ),
        manifest
      }).toEqual({
        captureDir: join(root, 'workareas', WORKAREA, 'traces', APP, sha),
        install: [['npm', 'ci']],
        suiteRunsInCopy: [true],
        manifest: expect.objectContaining({ sha })
      })
      expect(Object.keys(manifest).sort()).toEqual([
        'app',
        'capturedAt',
        'command',
        'fitScript',
        'projects',
        'repo',
        'sha',
        'suite',
        'traces'
      ])
      expect(existsSync(suiteRuns[0].repoPath)).toBe(false)
    }, 60_000)

    test('refuses a commit the repo does not have, naming the commit, the repo and the step', async () => {
      await seedWorkspace()
      const missingSha = 'f'.repeat(40)

      await expect(capture({ commit: missingSha })).rejects.toThrow(
        `Can't capture ${missingSha} of repos/animals-frontend: the extract step failed.`
      )
    }, 60_000)

    test('refuses when the install fails and removes the copy', async () => {
      const { repoPath } = await seedWorkspace()
      const sha = await commitEverything(repoPath)
      const { run } = installing(1)

      await expect(capture({ commit: sha, run })).rejects.toThrow(
        `Can't capture ${sha} of repos/animals-frontend: the install step failed. npm ci exited 1. npm ERR! boom`
      )
    }, 60_000)
  })

  test('refuses an app capture.json does not have', async () => {
    await seedWorkspace()

    await expect(capture({ app: 'plants-frontend' })).rejects.toThrow(
      'Can\'t find an app called "plants-frontend"'
    )
  })

  test('refuses a repo that is not cloned before running anything', async () => {
    await seedWorkspace({
      apps: { [APP]: { ...APP_CONFIG, repo: 'repos/not-cloned' } }
    })

    await expect(
      capture({
        runFit: async () => {
          throw new Error('the suite must not run')
        }
      })
    ).rejects.toThrow(/Can't find the repo at .*not-cloned\.$/)
  })

  test('refuses a flow module it cannot read before running the suite', async () => {
    await seedWorkspace({ flow: 'export const sections = "not a list"' })

    await expect(
      capture({
        runFit: async () => {
          throw new Error('the suite must not run')
        }
      })
    ).rejects.toThrow('does not export "sections"')
  })

  test('reports no traces and every page as a gap when the suite recorded nothing', async () => {
    await seedWorkspace()

    const result = await capture({ runFit: fitRunLeaving([]) })

    expect({ traces: result.traces, gaps: result.gaps.length }).toEqual({
      traces: [],
      gaps: 5
    })
  }, 60_000)
})

describe('captureApp', () => {
  test('captures with the settings it is given and no capture.json', async () => {
    const { sha } = await seedWorkspace()
    const workareaPath = join(root, 'workareas', 'prototype-snapshots')

    const result = await captureApp({
      workspaceRoot: root,
      workareaPath,
      app: 'journey-one',
      config: APP_CONFIG,
      runFit: fitRunLeaving([TRACE_TEST])
    })

    expect({
      captureDir: result.captureDir,
      manifest: JSON.parse(
        readFileSync(join(result.captureDir, 'manifest.json'), 'utf8')
      ).sha,
      gaps: result.gaps.map(({ id }) => id)
    }).toEqual({
      captureDir: join(workareaPath, 'traces', 'journey-one', sha),
      manifest: sha,
      gaps: ['cphNumber']
    })
  }, 60_000)
})
