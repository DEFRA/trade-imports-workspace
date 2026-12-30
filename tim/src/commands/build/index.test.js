import { markWorkspaceRoot } from '../../test-support/workspace-marker.js'
import { describe, test, expect, afterEach } from 'vitest'
import { execa } from 'execa'
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  rmSync
} from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import {
  configureIdentity,
  createBareRepo,
  createFatClone,
  installRefusingPreCommitHook
} from '../../test-support/git-fixtures.js'
import { GATES_PATH } from '../../build/gates.js'
import { renderBranchText, renderGateText } from './index.js'

const here = dirname(fileURLToPath(import.meta.url))
const cliPath = join(here, '..', '..', 'cli.js')
const WORKAREA = 'shared/programme'

let root
let container

afterEach(() => {
  rmSync(container ?? root, { recursive: true, force: true })
  container = undefined
})

const runTim = (args) =>
  execa('node', [cliPath, ...args, '--workspace', root], {
    reject: false,
    env: { TIM_NO_AUTO_PULL: '1' }
  })

const envelopeOf = (run) => JSON.parse(run.stdout.trim())

const seedWorkspace = (repoFolders) => {
  root = mkdtempSync(join(tmpdir(), 'tim-build-cli-'))
  markWorkspaceRoot(root)
  mkdirSync(join(root, 'repos'), { recursive: true })
  const workarea = join(root, 'workareas', 'shared', 'programme')
  mkdirSync(workarea, { recursive: true })
  writeFileSync(
    join(workarea, 'backlog.json'),
    JSON.stringify({
      repos: Object.fromEntries(
        repoFolders.map((folder) => [folder, { path: `repos/${folder}` }])
      )
    })
  )
}

const seedClonedRepo = async (folder) => {
  seedWorkspace([folder])
  const { barePath, shas } = await createBareRepo(join(root), folder, {
    withGhPages: false
  })
  await createFatClone(barePath, join(root, 'repos', folder))
  return shas
}

const seedOpenableWorkspace = async () => {
  container = mkdtempSync(join(tmpdir(), 'tim-build-open-'))
  root = join(container, 'ws')
  const origins = join(container, 'origins')
  mkdirSync(origins)
  const workspaceOrigin = await createBareRepo(origins, 'workspace', {
    withGhPages: false
  })
  await createFatClone(workspaceOrigin.barePath, root)
  const frontendOrigin = await createBareRepo(origins, 'frontend', {
    withGhPages: false
  })
  const frontendPath = join(root, 'repos', 'frontend')
  await createFatClone(frontendOrigin.barePath, frontendPath)
  await Promise.all([root, frontendPath].map(configureIdentity))
  markWorkspaceRoot(root)
  const workarea = join(root, 'workareas', 'shared', 'programme')
  mkdirSync(workarea, { recursive: true })
  writeFileSync(
    join(workarea, 'backlog.json'),
    JSON.stringify({
      branch: 'feat/EUDPA-10-open',
      ticket: 'EUDPA-10',
      repos: { frontend: { path: 'repos/frontend' } }
    })
  )
  return frontendPath
}

const seedGateRepo = (scripts) => {
  seedWorkspace(['frontend'])
  mkdirSync(dirname(join(root, GATES_PATH)), { recursive: true })
  writeFileSync(
    join(root, GATES_PATH),
    JSON.stringify({
      repos: {
        frontend: { rungs: [{ name: 'unit', phase: 'unit', run: 'test' }] }
      }
    })
  )
  mkdirSync(join(root, 'repos', 'frontend'))
  writeFileSync(
    join(root, 'repos', 'frontend', 'package.json'),
    JSON.stringify({ name: 'frontend', version: '0.0.0', scripts })
  )
}

describe('tim build branch', () => {
  test('cuts the branch in every backlog repo and reports each one', async () => {
    const shas = await seedClonedRepo('frontend')

    const run = await runTim([
      'build',
      'branch',
      WORKAREA,
      'feat/EUDPA-9',
      '--json'
    ])

    expect({ exitCode: run.exitCode, envelope: envelopeOf(run) }).toEqual({
      exitCode: 0,
      envelope: expect.objectContaining({
        ok: true,
        result: expect.objectContaining({
          branch: 'feat/EUDPA-9',
          repos: [
            expect.objectContaining({
              repo: 'frontend',
              head: shas.main,
              created: true
            })
          ]
        })
      })
    })
  })

  test('refuses a branch name git would not accept', async () => {
    seedWorkspace(['frontend'])

    const run = await runTim(['build', 'branch', WORKAREA, 'feat..bad'])

    expect({ exitCode: run.exitCode, stderr: run.stderr }).toEqual({
      exitCode: 2,
      stderr: expect.stringContaining('The branch name is not valid.')
    })
  })

  test('exits 1 with DIRTY_TREE when a repo has uncommitted work', async () => {
    await seedClonedRepo('frontend')
    writeFileSync(join(root, 'repos', 'frontend', 'scratch.txt'), 'x\n')

    const run = await runTim(['build', 'branch', WORKAREA, 'feat/x', '--json'])

    expect({
      exitCode: run.exitCode,
      code: envelopeOf(run).errors[0].code
    }).toEqual({ exitCode: 1, code: 'DIRTY_TREE' })
  })

  test('exits 2 with a plain message when no branch and no --open are given', async () => {
    seedWorkspace(['frontend'])

    const run = await runTim(['build', 'branch', WORKAREA])

    expect({ exitCode: run.exitCode, stderr: run.stderr }).toEqual({
      exitCode: 2,
      stderr: expect.stringContaining('Name a branch, or use --open')
    })
  })

  test('emits a USAGE envelope with --json when no branch and no --open are given', async () => {
    seedWorkspace(['frontend'])

    const run = await runTim(['build', 'branch', WORKAREA, '--json'])

    expect({
      exitCode: run.exitCode,
      ok: envelopeOf(run).ok,
      code: envelopeOf(run).errors[0].code
    }).toEqual({ exitCode: 2, ok: false, code: 'USAGE' })
  })

  test('opens the envelope’s branch in every repo and the workspace and reports each repo’s origin', async () => {
    await seedOpenableWorkspace()

    const run = await runTim(['build', 'branch', WORKAREA, '--open', '--json'])

    expect({ exitCode: run.exitCode, envelope: envelopeOf(run) }).toEqual({
      exitCode: 0,
      envelope: expect.objectContaining({
        ok: true,
        result: expect.objectContaining({
          branch: 'feat/EUDPA-10-open',
          repos: [
            expect.objectContaining({
              key: 'frontend',
              openingCommit: expect.stringMatching(/^[0-9a-f]{40}$/),
              onOrigin: false,
              pushNeeded: true
            }),
            expect.objectContaining({
              key: 'workspace',
              repo: 'trade-imports-workspace',
              openingCommit: expect.stringMatching(/^[0-9a-f]{40}$/),
              onOrigin: false,
              pushNeeded: true
            })
          ]
        })
      })
    })
  })

  test('exits 1 with OPENING_COMMIT_FAILED when a hook refuses the opening commit', async () => {
    const frontendPath = await seedOpenableWorkspace()
    installRefusingPreCommitHook(frontendPath, 'no commits today')

    const run = await runTim(['build', 'branch', WORKAREA, '--open', '--json'])

    expect({ exitCode: run.exitCode, errors: envelopeOf(run).errors }).toEqual({
      exitCode: 1,
      errors: [
        { code: 'OPENING_COMMIT_FAILED', message: 'frontend: no commits today' }
      ]
    })
  })

  test('shows --open and an open-mode example in --help', async () => {
    seedWorkspace(['frontend'])

    const run = await runTim(['build', 'branch', '--help'])

    expect(run.stdout).toEqual(
      expect.stringMatching(
        /--open[\s\S]*pushes or calls GitHub[\s\S]*tim build branch shared\/my-programme --open --json/
      )
    )
  })
})

describe('tim build gate', () => {
  test('passes and exits 0 when every rung passes', async () => {
    seedGateRepo({ test: 'echo tested' })

    const run = await runTim([
      'build',
      'gate',
      WORKAREA,
      '--phase',
      'unit',
      '--json'
    ])

    expect({ exitCode: run.exitCode, envelope: envelopeOf(run) }).toEqual({
      exitCode: 0,
      envelope: expect.objectContaining({
        ok: true,
        errors: [],
        result: expect.objectContaining({
          green: true,
          rungs: [
            expect.objectContaining({
              repo: 'frontend',
              name: 'unit',
              ok: true
            })
          ]
        })
      })
    })
  })

  test('exits 1 and keeps the rung results when a rung fails', async () => {
    seedGateRepo({ test: 'exit 2' })

    const run = await runTim([
      'build',
      'gate',
      WORKAREA,
      '--phase',
      'unit',
      '--json'
    ])

    expect({ exitCode: run.exitCode, envelope: envelopeOf(run) }).toEqual({
      exitCode: 1,
      envelope: expect.objectContaining({
        ok: false,
        errors: [
          { code: 'GATE_FAILED', message: 'The gate failed: frontend unit.' }
        ],
        result: expect.objectContaining({
          green: false,
          rungs: [expect.objectContaining({ ok: false, exitCode: 2 })]
        })
      })
    })
  })

  test('prints nothing from the rung itself', async () => {
    seedGateRepo({ test: 'echo SHOULD-ONLY-BE-IN-THE-LOG' })

    const run = await runTim(['build', 'gate', WORKAREA, '--phase', 'unit'])

    expect(run.stdout).not.toContain('SHOULD-ONLY-BE-IN-THE-LOG')
  })

  test('runs serially with --serial and says so, with how long it took', async () => {
    seedGateRepo({ test: 'echo tested' })

    const run = await runTim([
      'build',
      'gate',
      WORKAREA,
      '--phase',
      'unit',
      '--serial',
      '--json'
    ])

    expect(envelopeOf(run).result).toEqual(
      expect.objectContaining({
        serial: true,
        durationMs: expect.any(Number),
        phases: { unit: { durationMs: expect.any(Number) } }
      })
    )
  })

  test('runs repos at the same time by default', async () => {
    seedGateRepo({ test: 'echo tested' })

    const run = await runTim([
      'build',
      'gate',
      WORKAREA,
      '--phase',
      'unit',
      '--json'
    ])

    expect(envelopeOf(run).result.serial).toBe(false)
  })

  test('refuses an --e2e the gate does not offer', async () => {
    seedGateRepo({ test: 'echo tested' })

    const run = await runTim(['build', 'gate', WORKAREA, '--e2e', 'cloud'])

    expect({ exitCode: run.exitCode, stderr: run.stderr.trim() }).toEqual({
      exitCode: 2,
      stderr: '--e2e must be one of: local, targeted, ci.'
    })
  })

  test('reports where e2e ran with --e2e ci', async () => {
    seedGateRepo({ test: 'echo tested' })

    const run = await runTim([
      'build',
      'gate',
      WORKAREA,
      '--phase',
      'unit',
      '--e2e',
      'ci',
      '--json'
    ])

    expect(envelopeOf(run).result.e2e).toEqual({
      where: 'ci',
      leftToCi: [],
      evidence: expect.stringContaining('e2e-tests.yml')
    })
  })

  test('refuses an unknown phase', async () => {
    seedGateRepo({ test: 'echo tested' })

    const run = await runTim(['build', 'gate', WORKAREA, '--phase', 'smoke'])

    expect({ exitCode: run.exitCode, stderr: run.stderr.trim() }).toEqual({
      exitCode: 2,
      stderr: '--phase must be one of: unit, fit, e2e, all.'
    })
  })

  test('writes the same result it prints to the --result file', async () => {
    seedGateRepo({ test: 'exit 2' })
    const resultPath = join(root, 'logs', 'gate-result.json')

    const run = await runTim([
      'build',
      'gate',
      WORKAREA,
      '--phase',
      'unit',
      '--json',
      '--result',
      resultPath
    ])

    expect(JSON.parse(readFileSync(resultPath, 'utf8'))).toEqual(
      envelopeOf(run)
    )
  })

  test('replaces an earlier result in its logs folder even without --result', async () => {
    seedGateRepo({ test: 'echo tested' })
    const logs = join(root, 'logs')
    const resultPath = join(logs, 'gate-result-unit.json')
    mkdirSync(logs, { recursive: true })
    writeFileSync(resultPath, JSON.stringify({ ok: false, stale: true }))

    const run = await runTim([
      'build',
      'gate',
      WORKAREA,
      '--phase',
      'unit',
      '--json',
      '--logs',
      logs
    ])

    expect(JSON.parse(readFileSync(resultPath, 'utf8'))).toEqual(
      envelopeOf(run)
    )
  })

  test('writes an error to the --result file when the gate cannot start', async () => {
    seedWorkspace(['frontend'])
    const resultPath = join(root, 'logs', 'gate-result.json')

    await runTim([
      'build',
      'gate',
      'shared/missing',
      '--phase',
      'unit',
      '--json',
      '--result',
      resultPath
    ])

    expect(JSON.parse(readFileSync(resultPath, 'utf8')).ok).toBe(false)
  })
})

describe('tim build gate-wait', () => {
  test('prints a finished gate’s result and exits as the gate did', async () => {
    seedGateRepo({ test: 'exit 2' })
    const resultPath = join(root, 'logs', 'gate-result.json')
    const gate = await runTim([
      'build',
      'gate',
      WORKAREA,
      '--phase',
      'unit',
      '--json',
      '--result',
      resultPath
    ])

    const wait = await runTim(['build', 'gate-wait', resultPath, '--json'])

    expect({ exitCode: wait.exitCode, envelope: envelopeOf(wait) }).toEqual({
      exitCode: 1,
      envelope: envelopeOf(gate)
    })
  })

  test('says the gate is still running when no result arrives in time', async () => {
    seedWorkspace(['frontend'])
    const resultPath = join(root, 'logs', 'gate-result.json')

    const wait = await runTim([
      'build',
      'gate-wait',
      resultPath,
      '--seconds',
      '0.1',
      '--json'
    ])

    expect({
      exitCode: wait.exitCode,
      code: envelopeOf(wait).errors[0].code
    }).toEqual({ exitCode: 1, code: 'STILL_RUNNING' })
  })

  test('prints the result of a gate started with --detach, which returned before the gate finished', async () => {
    seedGateRepo({ test: 'sleep 1 && exit 2' })
    const resultPath = join(root, 'logs', 'gate-result.json')
    const start = await runTim([
      'build',
      'gate',
      WORKAREA,
      '--phase',
      'unit',
      '--json',
      '--result',
      resultPath,
      '--detach'
    ])
    const resultWhenStarted = existsSync(resultPath)

    const wait = await runTim(['build', 'gate-wait', resultPath, '--json'])

    expect({
      startExitCode: start.exitCode,
      started: envelopeOf(start).result,
      resultWhenStarted,
      waitExitCode: wait.exitCode,
      rungs: envelopeOf(wait).result.rungs.map(({ repo, name, ok }) => ({
        repo,
        name,
        ok
      }))
    }).toEqual({
      startExitCode: 0,
      started: { detached: true, pid: expect.any(Number), result: resultPath },
      resultWhenStarted: false,
      waitExitCode: 1,
      rungs: [{ repo: 'frontend', name: 'unit', ok: false }]
    })
  })

  test('says the gate died when its process has gone without writing a result', async () => {
    seedWorkspace(['frontend'])
    const resultPath = join(root, 'logs', 'gate-result.json')
    const ended = execa('node', ['-e', ''])
    await ended
    mkdirSync(dirname(resultPath), { recursive: true })
    writeFileSync(`${resultPath}.pid`, `${ended.pid}\n`)

    const wait = await runTim(['build', 'gate-wait', resultPath, '--json'])

    expect({
      exitCode: wait.exitCode,
      code: envelopeOf(wait).errors[0].code
    }).toEqual({ exitCode: 1, code: 'DIED_WITHOUT_RESULT' })
  })

  test('refuses a wait longer than the Bash tool allows', async () => {
    seedWorkspace(['frontend'])

    const wait = await runTim([
      'build',
      'gate-wait',
      join(root, 'gate-result.json'),
      '--seconds',
      '900'
    ])

    expect({ exitCode: wait.exitCode, stderr: wait.stderr.trim() }).toEqual({
      exitCode: 2,
      stderr: '--seconds must be 590 or fewer.'
    })
  })
})

describe('renderGateText for a held stack', () => {
  test('says the stack was not the gate’s to use, and who holds it', () => {
    expect(
      renderGateText({
        green: false,
        logs: '/logs',
        rungs: [
          {
            repo: 'tests',
            name: 'e2e-plants',
            phase: 'e2e',
            ok: false,
            reason: 'The workspace stack is leased to "x".'
          }
        ],
        stack: {
          wasUp: true,
          startedForE2e: false,
          stoppedAfter: false,
          held: {
            holder: 'x',
            detail: 'The workspace stack is leased to "x".'
          }
        }
      }).split('\n')[2]
    ).toBe(
      'The workspace stack was not the gate’s to use: The workspace stack is leased to "x".'
    )
  })
})

describe('renderGateText for a stack started again under its holder’s lease', () => {
  test('says the gate started it again and left it up, still leased to the holder', () => {
    expect(
      renderGateText({
        green: true,
        logs: '/logs',
        rungs: [{ repo: 'tests', name: 'e2e-plants', phase: 'e2e', ok: true }],
        stack: {
          wasUp: false,
          startedForE2e: true,
          stoppedAfter: false,
          keptForHolder: true,
          held: null
        }
      }).split('\n')[2]
    ).toBe(
      'The workspace stack was down under this holder’s lease. The gate started it again from local source and left it up, still leased to this holder.'
    )
  })
})

describe('renderGateText for a stack that did not start', () => {
  test('says the gate could not start the stack and why, not that the stack was left up', () => {
    const startError =
      'The workspace stack did not come up (tim docker dev exited 9). Read /logs/gate-stack-up.log. It was taken down again and the lease cleared.'

    const text = renderGateText({
      green: false,
      logs: '/logs',
      rungs: [
        {
          repo: 'tests',
          name: 'e2e-plants',
          phase: 'e2e',
          ok: false,
          reason: startError
        }
      ],
      stack: {
        wasUp: false,
        startedForE2e: false,
        stoppedAfter: false,
        downError: null,
        startError,
        held: null
      }
    })

    expect(text.split('\n')[2]).toBe(
      `The gate could not start the workspace stack, so no E2E rung ran: ${startError}`
    )
  })
})

describe('renderGateText for a repo whose dependencies it reinstalled', () => {
  const outcomeWith = (dependency) => ({
    green: true,
    logs: '/logs',
    rungs: [{ repo: 'tests', name: 'lint', phase: 'unit', ok: true }],
    dependencies: [dependency],
    stack: { wasUp: false, startedForE2e: false, stoppedAfter: false }
  })

  test('says which repo it reinstalled and which dependencies differed', () => {
    expect(
      renderGateText(
        outcomeWith({
          repo: 'tests',
          stale: '@playwright/test 1.63.0 (locked 1.64.1)',
          installed: true,
          reason: null
        })
      ).split('\n')[2]
    ).toBe(
      'Reinstalled tests’s dependencies from its lockfile: @playwright/test 1.63.0 (locked 1.64.1).'
    )
  })

  test('says why a reinstall failed', () => {
    expect(
      renderGateText(
        outcomeWith({
          repo: 'tests',
          stale: '@playwright/test 1.63.0 (locked 1.64.1)',
          installed: false,
          reason: 'npm ci exited 1 in tests. Read /logs/gate-tests-install.log.'
        })
      ).split('\n')[2]
    ).toBe(
      'Could not reinstall tests’s dependencies (@playwright/test 1.63.0 (locked 1.64.1)): npm ci exited 1 in tests. Read /logs/gate-tests-install.log.'
    )
  })
})

describe('renderGateText for a stack its holder already leased', () => {
  test('says which services it rebuilt, restarted and left, and how long each phase took', () => {
    expect(
      renderGateText({
        green: true,
        logs: '/logs',
        rungs: [],
        durationMs: 251_400,
        phases: { unit: { durationMs: 105_000 }, e2e: { durationMs: 250_600 } },
        serial: false,
        stack: {
          wasUp: true,
          startedForE2e: false,
          stoppedAfter: false,
          held: null,
          refresh: {
            ok: true,
            rebuilt: ['trade-imports-plants-frontend'],
            restarted: [],
            left: ['trade-imports-stub', 'trade-imports-ins-backend']
          }
        }
      })
        .split('\n')
        .slice(1, 3)
    ).toEqual([
      'The workspace stack was already up under this holder’s lease. The gate brought each service up to date with local source and left the stack up. Rebuilt: trade-imports-plants-frontend. Restarted: none. Left as they were: trade-imports-stub, trade-imports-ins-backend.',
      'Took 251s (unit 105s, e2e 251s), unit and FIT first, repos at the same time, then performance, then E2E.'
    ])
  })

  test('says it cannot tell whether the stack files changed in a workspace that is not a git checkout', () => {
    expect(
      renderGateText({
        green: true,
        logs: '/logs',
        rungs: [],
        durationMs: 1000,
        phases: {},
        serial: false,
        stack: {
          wasUp: true,
          startedForE2e: false,
          stoppedAfter: false,
          held: null,
          refresh: {
            ok: true,
            restacked: false,
            stackFilesKnown: false,
            rebuilt: [],
            restarted: [],
            left: ['trade-imports-stub']
          }
        }
      }).split('\n')[1]
    ).toBe(
      'The workspace stack was already up under this holder’s lease. The gate brought each service up to date with local source and left the stack up. Rebuilt: none. Restarted: none. Left as they were: trade-imports-stub. The workspace is not a git checkout, so the gate cannot tell whether its stack files (docker/stack, tim/src/stack) changed, and did not start the whole stack again.'
    )
  })

  test('says it started the whole stack again when the workspace’s stack files had changed', () => {
    expect(
      renderGateText({
        green: true,
        logs: '/logs',
        rungs: [],
        durationMs: 1000,
        phases: {},
        serial: false,
        stack: {
          wasUp: true,
          startedForE2e: false,
          stoppedAfter: false,
          held: null,
          refresh: {
            ok: true,
            restacked: true,
            restackLog: '/logs/gate-stack-restack.log',
            rebuilt: [],
            restarted: [],
            left: []
          }
        }
      }).split('\n')[1]
    ).toBe(
      'The workspace stack was already up under this holder’s lease. The gate brought each service up to date with local source and left the stack up. The workspace’s stack files had changed, so the gate started the whole stack again with them. Read /logs/gate-stack-restack.log.'
    )
  })
})

describe('renderBranchText', () => {
  test('says what happened in each repo', () => {
    expect(
      renderBranchText({
        branch: 'feat/x',
        repos: [
          {
            repo: 'frontend',
            branch: 'feat/x',
            head: 'abcdef0123456789',
            created: true,
            createdFrom: 'origin/main',
            ok: true
          },
          {
            repo: 'backend',
            branch: 'feat/x',
            head: '0123456789abcdef',
            created: false,
            switched: false,
            ok: true
          }
        ]
      })
    ).toBe(
      [
        'Every repo on feat/x:',
        '  frontend  cut feat/x from origin/main at abcdef012345',
        '  backend  already on feat/x at 0123456789ab'
      ].join('\n')
    )
  })
})

describe('renderBranchText for an opened branch', () => {
  const opened = {
    repo: 'frontend',
    branch: 'feat/x',
    head: 'abcdef0123456789',
    created: true,
    createdFrom: 'origin/main',
    ok: true,
    openingCommit: 'abcdef0123456789',
    onOrigin: false,
    pushNeeded: true,
    originError: null
  }

  test('says whether each repo got an opening commit and needs a push', () => {
    expect(
      renderBranchText({
        branch: 'feat/x',
        repos: [
          opened,
          {
            ...opened,
            repo: 'backend',
            created: false,
            openingCommit: null,
            onOrigin: true,
            pushNeeded: false
          },
          {
            ...opened,
            repo: 'stub',
            onOrigin: null,
            pushNeeded: null,
            originError: 'no remote'
          }
        ]
      })
    ).toBe(
      [
        'Every repo on feat/x:',
        '  frontend  cut feat/x from origin/main at abcdef012345',
        '    opening commit abcdef012345',
        '    not on origin yet, needs a push',
        '  backend  already on feat/x at abcdef012345',
        '    no opening commit needed',
        '    on origin at the same head, no push needed',
        '  stub  cut feat/x from origin/main at abcdef012345',
        '    opening commit abcdef012345',
        '    origin could not be read: no remote'
      ].join('\n')
    )
  })
})

describe('renderGateText', () => {
  test('lists each rung and says what happened to the stack', () => {
    expect(
      renderGateText({
        green: false,
        logs: '/logs',
        rungs: [
          {
            repo: 'frontend',
            name: 'unit',
            phase: 'unit',
            ok: true,
            durationMs: 2000
          },
          {
            repo: 'tests',
            name: 'e2e-plants',
            phase: 'e2e',
            ok: false,
            reason: 'npm exited 1. Read /logs/gate-tests-e2e-plants.log.'
          }
        ],
        stack: { wasUp: false, startedForE2e: true, stoppedAfter: true }
      })
    ).toBe(
      [
        'Gate failed: 1 of 2 rungs failed.',
        '  pass  unit  frontend unit (2s)',
        '  FAIL  e2e  tests e2e-plants — npm exited 1. Read /logs/gate-tests-e2e-plants.log.',
        'The gate started the workspace stack from local source and stopped it afterwards.',
        'Logs are in /logs.'
      ].join('\n')
    )
  })

  test('names the e2e rungs it left to CI and what proves them', () => {
    expect(
      renderGateText({
        green: true,
        logs: '/logs',
        rungs: [],
        stack: { wasUp: null, startedForE2e: false },
        e2e: {
          where: 'ci',
          leftToCi: [{ repo: 'tests', name: 'e2e-plants' }],
          evidence: 'the pull requests.'
        }
      })
        .split('\n')
        .slice(0, 2)
    ).toEqual([
      'Gate passed: 0 rungs.',
      'Left to CI, not run here: tests e2e-plants. The evidence is the pull requests.'
    ])
  })

  test('names the port a FIT rung moved to and who holds the one it planned', () => {
    expect(
      renderGateText({
        green: true,
        logs: '/logs',
        rungs: [
          {
            repo: 'frontend',
            name: 'fit',
            phase: 'fit',
            ok: true,
            durationMs: 3000,
            ports: [{ planned: 3050, used: 3051, heldBy: 'node (pid 42)' }]
          }
        ],
        stack: { wasUp: null, startedForE2e: false }
      })
        .split('\n')
        .slice(0, 3)
    ).toEqual([
      'Gate passed: 1 rungs.',
      '  pass  fit  frontend fit (3s)',
      '        served on port 3051, because node (pid 42) holds 3050'
    ])
  })
})
