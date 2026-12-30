import {
  fakeComposeDownLine,
  fakeComposeStartLines,
  STACK_SERVICES,
  writeStackInitSources
} from '../test-support/fake-docker.js'
import { markWorkspaceRoot } from '../test-support/workspace-marker.js'
import { describe, test, expect, afterEach } from 'vitest'
import { createServer } from 'node:net'
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  chmodSync,
  rmSync
} from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { execa } from 'execa'
import { DOMAIN_NAMES } from '../stack/definition.js'
import { GATES_PATH } from './gates.js'
import { serviceFingerprints } from '../exec/stack-fingerprints.js'
import {
  commitAll,
  createRepoOnBranchFromMain,
  writeFiles
} from '../test-support/branched-repo.js'
import {
  SET_UP_FIRST_LINE,
  testFileWithSetUp
} from '../test-support/copied-set-up.js'
import {
  runGate,
  cannotRunBecause,
  defaultLogsDir,
  CI_PERFORMANCE_EVIDENCE
} from './gate.js'
import { isPortHeld } from './ports.js'

const WORKAREA = 'shared/programme'

let root

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

const writeExecutable = (path, body) => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `#!/usr/bin/env bash\n${body}\n`)
  chmodSync(path, 0o755)
}

const stackStatePath = () => join(root, 'stack-state')
const stackCallsPath = () => join(root, 'stack-calls')
const stackWorkingDirPath = () => join(root, 'stack-working-dir')

const workspaceWith = ({ gates, repos, parallelRepos, stackAfterLocal }) => {
  root = mkdtempSync(join(tmpdir(), 'tim-build-gate-'))
  markWorkspaceRoot(root)
  mkdirSync(dirname(join(root, GATES_PATH)), { recursive: true })
  writeFileSync(
    join(root, GATES_PATH),
    JSON.stringify({ parallelRepos, stackAfterLocal, repos: gates })
  )
  for (const [folder, scripts] of Object.entries(repos)) {
    const dir = join(root, 'repos', folder)
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      join(dir, 'package.json'),
      JSON.stringify({ name: folder, version: '0.0.0', scripts })
    )
  }
  const workarea = join(root, 'workareas', 'shared', 'programme')
  mkdirSync(workarea, { recursive: true })
  writeFileSync(
    join(workarea, 'backlog.json'),
    JSON.stringify({
      repos: Object.fromEntries(
        Object.keys(repos).map((folder) => [
          folder,
          { path: `repos/${folder}` }
        ])
      )
    })
  )
  const state = stackStatePath()
  const calls = stackCallsPath()
  writeStackInitSources(root)
  writeExecutable(
    join(root, 'fake-bin', 'docker'),
    [
      fakeComposeStartLines({
        callsPath: calls,
        services: STACK_SERVICES,
        onUp: `if [ -f '${root}/up-fails' ]; then echo boom; exit 9; fi; echo up > '${state}'`
      }),
      fakeComposeDownLine({ statePath: state, callsPath: calls }),
      `if [ "$1" != ps ] || [ ! -f '${state}' ]; then exit 0; fi`,
      `case "$5" in *working_dir*) cat '${stackWorkingDirPath()}' 2>/dev/null || echo '${join(root, 'docker', 'stack')}' ;; *) echo trade-imports-frontend-1 ;; esac`
    ].join('\n')
  )
  return { PATH: `${join(root, 'fake-bin')}:${process.env.PATH}` }
}

const leasePath = () => join(root, 'state', 'stack-lease.json')

const machineConfigPath = () => join(root, 'machine.json')

const GATE_HOLDER = 'ibl-20261001T090000Z inc-001 ladder'

const gate = (env, options = {}) =>
  runGate({
    workspaceRoot: root,
    workarea: WORKAREA,
    env,
    holder: GATE_HOLDER,
    leasePath: leasePath(),
    machineConfigPath: machineConfigPath(),
    ...options
  })

const writeLease = (lease) => {
  mkdirSync(dirname(leasePath()), { recursive: true })
  writeFileSync(
    leasePath(),
    JSON.stringify({
      mode: 'dev',
      acquiredAt: '2026-10-01T09:00:00.000Z',
      branches: { 'trade-imports-ins-frontend': 'feat/EUDPA-1-x' },
      state: 'up',
      pid: null,
      containers: ['trade-imports-frontend-1'],
      ...lease
    })
  )
}

const leaseOnDisk = () =>
  existsSync(leasePath()) ? JSON.parse(readFileSync(leasePath(), 'utf8')) : null

const stackCalls = () =>
  existsSync(stackCallsPath())
    ? readFileSync(stackCallsPath(), 'utf8').trim().split('\n')
    : []

const stackIsUp = () => existsSync(stackStatePath())

const outcomeOf = (rungs) =>
  rungs.map(({ repo, name, ok }) => `${repo}:${name}:${ok ? 'pass' : 'FAIL'}`)

const unitOnly = () => ({
  gates: {
    frontend: {
      rungs: [
        { name: 'format', phase: 'unit', run: 'format:check' },
        { name: 'unit', phase: 'unit', run: 'test' }
      ]
    }
  },
  repos: {
    frontend: { 'format:check': 'echo formatted', test: 'echo tested' }
  }
})

const withE2e = (testsScripts) => ({
  gates: {
    frontend: { rungs: [{ name: 'unit', phase: 'unit', run: 'test' }] },
    tests: {
      rungs: [
        {
          name: 'e2e-plants',
          phase: 'e2e',
          run: 'test:docker-compose',
          scope: ['tests/plants/'],
          forRepos: ['frontend']
        }
      ]
    }
  },
  repos: {
    frontend: { test: 'echo tested' },
    tests: testsScripts
  }
})

describe('runGate — unit and FIT rungs', () => {
  test('runs every rung and passes when each one does', async () => {
    const env = workspaceWith(unitOnly())

    const outcome = await gate(env, { phase: 'unit' })

    expect({ green: outcome.green, rungs: outcomeOf(outcome.rungs) }).toEqual({
      green: true,
      rungs: ['frontend:format:pass', 'frontend:unit:pass']
    })
  })

  test('runs the workspace repo’s rungs in the folder each names, under the workspace’s own folder name', async () => {
    workspaceWith({ gates: {}, repos: {} })
    writeFileSync(
      join(root, GATES_PATH),
      JSON.stringify({
        repos: {
          'trade-imports-workspace': {
            rungs: [{ name: 'unit', phase: 'unit', run: 'test', cwd: 'tim' }]
          }
        }
      })
    )
    mkdirSync(join(root, 'tim'))
    writeFileSync(
      join(root, 'tim', 'package.json'),
      JSON.stringify({ name: 'tim', scripts: { test: 'echo tested tim' } })
    )
    writeFileSync(
      join(root, 'workareas', 'shared', 'programme', 'backlog.json'),
      JSON.stringify({ repos: { workspace: { path: '.' } } })
    )

    const outcome = await gate({}, { phase: 'unit' })

    expect({
      rungs: outcomeOf(outcome.rungs),
      log: outcome.rungs[0].log,
      said: readFileSync(outcome.rungs[0].log, 'utf8')
    }).toEqual({
      rungs: ['trade-imports-workspace:unit:pass'],
      log: join(
        defaultLogsDir(root, WORKAREA),
        'gate-trade-imports-workspace-unit.log'
      ),
      said: expect.stringContaining('tested tim')
    })
  })

  test("writes each rung's output to its own log beside the backlog", async () => {
    const env = workspaceWith(unitOnly())

    const outcome = await gate(env, { phase: 'unit' })

    const log = join(defaultLogsDir(root, WORKAREA), 'gate-frontend-unit.log')
    expect({
      log: outcome.rungs[1].log,
      body: readFileSync(log, 'utf8')
    }).toEqual({ log, body: expect.stringContaining('tested') })
  })

  test('writes the logs to the folder it is given', async () => {
    const env = workspaceWith(unitOnly())
    const logs = join(root, 'elsewhere')

    const outcome = await gate(env, { phase: 'unit', logsDir: logs })

    expect(outcome.rungs.map(({ log }) => log)).toEqual([
      join(logs, 'gate-frontend-format.log'),
      join(logs, 'gate-frontend-unit.log')
    ])
  })

  test('fails on a failing rung and still runs the rungs after it', async () => {
    const env = workspaceWith({
      ...unitOnly(),
      repos: { frontend: { 'format:check': 'exit 3', test: 'echo tested' } }
    })

    const outcome = await gate(env, { phase: 'unit' })

    expect({
      green: outcome.green,
      first: outcome.rungs[0],
      rungs: outcomeOf(outcome.rungs)
    }).toEqual({
      green: false,
      first: expect.objectContaining({
        exitCode: 3,
        reason: expect.stringContaining('npm exited 3.')
      }),
      rungs: ['frontend:format:FAIL', 'frontend:unit:pass']
    })
  })

  test('fails a rung whose script the repo does not have, with the reason', async () => {
    const env = workspaceWith({
      ...unitOnly(),
      repos: { frontend: { test: 'echo tested' } }
    })

    const outcome = await gate(env, { phase: 'unit' })

    expect(outcome.rungs[0]).toEqual(
      expect.objectContaining({
        ok: false,
        exitCode: null,
        reason: `frontend's package.json has no "format:check" script.`
      })
    )
  })

  test('runs only the repos --repo names, leaving the rest of the envelope alone', async () => {
    const env = workspaceWith({
      gates: {
        ...unitOnly().gates,
        backend: { rungs: [{ name: 'unit', phase: 'unit', run: 'test' }] }
      },
      repos: { ...unitOnly().repos, backend: { test: 'echo tested' } }
    })

    const outcome = await gate(env, { phase: 'unit', repoKeys: ['frontend'] })

    expect({ green: outcome.green, rungs: outcomeOf(outcome.rungs) }).toEqual({
      green: true,
      rungs: ['frontend:format:pass', 'frontend:unit:pass']
    })
  })

  test('runs every repo when no --repo is given', async () => {
    const env = workspaceWith({
      gates: {
        ...unitOnly().gates,
        backend: { rungs: [{ name: 'unit', phase: 'unit', run: 'test' }] }
      },
      repos: { ...unitOnly().repos, backend: { test: 'echo tested' } }
    })

    const outcome = await gate(env, { phase: 'unit' })

    expect(outcomeOf(outcome.rungs)).toEqual([
      'frontend:format:pass',
      'frontend:unit:pass',
      'backend:unit:pass'
    ])
  })

  describe('with the workspace’s own changes', () => {
    const WORKSPACE_TIM_RUNGS = {
      'trade-imports-workspace': {
        rungs: [{ name: 'unit', phase: 'unit', run: 'test', cwd: 'tim' }]
      }
    }

    const workspaceWithTim = async () => {
      const env = workspaceWith({
        gates: { ...unitOnly().gates, ...WORKSPACE_TIM_RUNGS },
        repos: unitOnly().repos
      })
      writeFiles(root, {
        'tim/package.json': JSON.stringify({
          name: 'tim',
          version: '0.0.0',
          scripts: { test: 'echo tim tested' }
        }),
        'tim/src/kept.js': 'kept\n'
      })
      await execa('git', ['init', '--quiet', '-b', 'main', root])
      await commitAll(root, 'workspace')
      return env
    }

    test('runs the workspace’s rungs as well when it has a change of its own', async () => {
      const env = await workspaceWithTim()
      writeFileSync(join(root, 'tim/src/kept.js'), 'edited\n')

      const outcome = await gate(env, {
        phase: 'unit',
        repoKeys: ['frontend'],
        withWorkspaceChanges: true
      })

      expect(outcomeOf(outcome.rungs)).toEqual([
        'frontend:format:pass',
        'frontend:unit:pass',
        'trade-imports-workspace:unit:pass'
      ])
    })

    test('leaves the workspace out when its only changes are its run state', async () => {
      const env = await workspaceWithTim()
      writeFiles(root, { 'workareas/shared/programme/notes.md': 'notes\n' })

      const outcome = await gate(env, {
        phase: 'unit',
        repoKeys: ['frontend'],
        withWorkspaceChanges: true
      })

      expect(outcomeOf(outcome.rungs)).toEqual([
        'frontend:format:pass',
        'frontend:unit:pass'
      ])
    })
  })

  test('refuses a --repo the envelope does not have', async () => {
    const env = workspaceWith(unitOnly())

    await expect(
      gate(env, { phase: 'unit', repoKeys: ['backend'] })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message: 'The backlog has no repo backend. It builds frontend.'
    })
  })

  test('is green with no rungs for a phase the repos have no rungs in', async () => {
    const env = workspaceWith(unitOnly())

    const outcome = await gate(env, { phase: 'fit' })

    expect({ green: outcome.green, rungs: outcome.rungs }).toEqual({
      green: true,
      rungs: []
    })
  })

  test('fails a repo that gates.json has no rungs for', async () => {
    const env = workspaceWith({
      ...unitOnly(),
      repos: { ...unitOnly().repos, backend: { test: 'echo tested' } }
    })

    const outcome = await gate(env, { phase: 'unit' })

    expect(outcomeOf(outcome.rungs)).toEqual([
      'backend:rungs:FAIL',
      'frontend:format:pass',
      'frontend:unit:pass'
    ])
  })

  describe('when a repo’s installed dependencies differ from its lockfile', () => {
    const lockUndiciIn = (folder) => {
      const dir = join(root, 'repos', folder)
      const manifest = JSON.parse(
        readFileSync(join(dir, 'package.json'), 'utf8')
      )
      writeFileSync(
        join(dir, 'package.json'),
        JSON.stringify({ ...manifest, devDependencies: { undici: '8.12.3' } })
      )
      writeFileSync(
        join(dir, 'package-lock.json'),
        JSON.stringify({
          lockfileVersion: 3,
          packages: { 'node_modules/undici': { version: '8.12.3' } }
        })
      )
    }

    const withNpmCiExiting = async (env, exitCode) => {
      const { stdout: realNpm } = await execa('which', ['npm'])
      writeExecutable(
        join(root, 'fake-bin', 'npm'),
        `if [ "$1" = ci ]; then echo ci >> '${join(root, 'npm-ci-calls')}'; exit ${exitCode}; fi\nexec '${realNpm}' "$@"`
      )
      return env
    }

    test('runs npm ci before the repo’s rungs, then runs them, and reports the install', async () => {
      const env = await withNpmCiExiting(workspaceWith(unitOnly()), 0)
      lockUndiciIn('frontend')

      const outcome = await gate(env, { phase: 'unit' })

      expect({
        rungs: outcomeOf(outcome.rungs),
        dependencies: outcome.dependencies,
        ciCalls: readFileSync(join(root, 'npm-ci-calls'), 'utf8')
      }).toEqual({
        rungs: ['frontend:format:pass', 'frontend:unit:pass'],
        dependencies: [
          {
            repo: 'frontend',
            path: join(root, 'repos', 'frontend'),
            stale: 'undici missing (locked 8.12.3)',
            installed: true,
            reason: null
          }
        ],
        ciCalls: 'ci\n'
      })
    })

    test('fails the repo’s rungs with the reason when npm ci fails, without running them', async () => {
      const env = await withNpmCiExiting(workspaceWith(unitOnly()), 5)
      lockUndiciIn('frontend')
      const installLog = join(
        defaultLogsDir(root, WORKAREA),
        'gate-frontend-install.log'
      )

      const outcome = await gate(env, { phase: 'unit' })

      expect(
        outcome.rungs.map(({ name, ok, reason }) => ({ name, ok, reason }))
      ).toEqual(
        ['format', 'unit'].map((name) => ({
          name,
          ok: false,
          reason: `npm ci exited 5 in frontend. Read ${installLog}.`
        }))
      )
    })
  })

  const listenOnPortWithNextOneFree = async () => {
    const server = createServer()
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { port } = server.address()
    if (!(await isPortHeld(port + 1))) return { server, port }
    await closeServer(server)
    return listenOnPortWithNextOneFree()
  }

  const closeServer = (server) =>
    new Promise((resolve) => server.close(resolve))

  const fitGateOn = (ports, script = 'echo "fit on port $PORT"') =>
    workspaceWith({
      gates: {
        frontend: {
          rungs: [{ name: 'fit', phase: 'fit', run: 'test:fit:ci', ports }]
        }
      },
      repos: { frontend: { 'test:fit:ci': script } }
    })

  test('serves a FIT rung on its planned port, passed as PORT, when the port is free', async () => {
    const { server, port } = await listenOnPortWithNextOneFree()
    await closeServer(server)
    const env = fitGateOn([port])

    const outcome = await gate(env, { phase: 'fit' })

    expect({
      ok: outcome.rungs[0].ok,
      ports: outcome.rungs[0].ports,
      logged: readFileSync(outcome.rungs[0].log, 'utf8')
    }).toEqual({
      ok: true,
      ports: [{ planned: port, used: port, heldBy: null }],
      logged: expect.stringContaining(`fit on port ${port}\n`)
    })
  })

  test('moves a FIT rung whose planned port is held to the next free one, passes it as PORT, and names the holder', async () => {
    const { server, port } = await listenOnPortWithNextOneFree()
    const env = fitGateOn([port])

    const outcome = await gate(env, { phase: 'fit' })

    await closeServer(server)
    expect({
      ok: outcome.rungs[0].ok,
      ports: outcome.rungs[0].ports,
      logged: readFileSync(outcome.rungs[0].log, 'utf8')
    }).toEqual({
      ok: true,
      ports: [
        {
          planned: port,
          used: port + 1,
          heldBy: expect.stringMatching(
            new RegExp(`^\\S+ \\(pid ${process.pid}\\)$`)
          )
        }
      ],
      logged: expect.stringContaining(`fit on port ${port + 1}\n`)
    })
  })

  test('moves a FIT rung off a port the workspace stack holds without reporting the stack held', async () => {
    const { server, port } = await listenOnPortWithNextOneFree()
    const env = fitGateOn([port])
    writeExecutable(
      join(root, 'fake-bin', 'docker'),
      `if [ "$1" = ps ]; then printf 'trade-imports-animals-frontend-1\\ttrade-imports\\n'; fi`
    )

    const outcome = await gate(env, { phase: 'fit' })

    await closeServer(server)
    expect({
      ok: outcome.rungs[0].ok,
      ports: outcome.rungs[0].ports,
      held: outcome.stack.held
    }).toEqual({
      ok: true,
      ports: [
        {
          planned: port,
          used: port + 1,
          heldBy:
            "the workspace stack's trade-imports-animals-frontend-1 container"
        }
      ],
      held: null
    })
  })

  test('gives two FIT rungs running at the same time on one planned port a port each, naming the rung that holds it', async () => {
    const { server, port } = await listenOnPortWithNextOneFree()
    await closeServer(server)
    const fitRung = { name: 'fit', phase: 'fit', run: 'test:fit:ci' }
    const script = 'sleep 0.5; echo "fit on port $PORT"'
    const env = workspaceWith({
      gates: {
        alpha: { rungs: [{ ...fitRung, ports: [port] }] },
        beta: { rungs: [{ ...fitRung, ports: [port] }] }
      },
      repos: {
        alpha: { 'test:fit:ci': script },
        beta: { 'test:fit:ci': script }
      }
    })

    const outcome = await gate(env, { phase: 'fit' })

    const used = outcome.rungs.map(({ ports }) => ports[0].used)
    const servedOnPlanned = outcome.rungs.find(
      ({ ports }) => ports[0].used === port
    )
    const moved = outcome.rungs.find(({ ports }) => ports[0].used !== port)
    expect({
      ok: outcome.rungs.map(({ ok }) => ok),
      distinct: new Set(used).size,
      lowest: Math.min(...used),
      heldBy: moved.ports[0].heldBy
    }).toEqual({
      ok: [true, true],
      distinct: 2,
      lowest: port,
      heldBy: `the ${servedOnPlanned.repo} fit rung of this gate`
    })
  })

  test('leaves the workspace stack alone for unit and FIT rungs', async () => {
    const env = workspaceWith(unitOnly())
    writeFileSync(stackStatePath(), 'up\n')

    const outcome = await gate(env, { phase: 'all' })

    expect({
      calls: stackCalls(),
      up: stackIsUp(),
      stack: outcome.stack
    }).toEqual({
      calls: [],
      up: true,
      stack: expect.objectContaining({ wasUp: null, startedForE2e: false })
    })
  })
})

describe('runGate — e2e rungs', () => {
  test('starts the stack from local source, runs the scoped e2e rung, and stops it', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      green: outcome.green,
      calls: stackCalls(),
      up: stackIsUp(),
      stack: outcome.stack
    }).toEqual({
      green: true,
      calls: ['tim docker dev', 'docker compose down'],
      up: false,
      stack: expect.objectContaining({
        wasUp: false,
        startedForE2e: true,
        stoppedAfter: true,
        servedFrom: 'local-source'
      })
    })
  })

  test('passes the rung scope to the e2e script', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))

    const outcome = await gate(env, { phase: 'e2e' })

    expect(readFileSync(outcome.rungs[0].log, 'utf8')).toContain(
      'e2e tests/plants/'
    )
  })

  test('holds the lease as its own holder while the e2e rungs run, and clears it after', async () => {
    const env = workspaceWith(
      withE2e({
        'test:docker-compose':
          'cp ../../state/stack-lease.json ../../lease-during-e2e.json #'
      })
    )

    await gate(env, { phase: 'e2e' })

    expect({
      during: JSON.parse(
        readFileSync(join(root, 'lease-during-e2e.json'), 'utf8')
      ).holder,
      after: leaseOnDisk()
    }).toEqual({ during: GATE_HOLDER, after: null })
  })

  test('reuses a stack its own holder already leases without starting it again, and leaves it up', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    writeFileSync(stackStatePath(), 'up\n')
    writeLease({ holder: GATE_HOLDER })

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      calls: stackCalls(),
      up: stackIsUp(),
      lease: leaseOnDisk()?.holder,
      green: outcome.green,
      stack: outcome.stack
    }).toEqual({
      calls: [],
      up: true,
      lease: GATE_HOLDER,
      green: true,
      stack: expect.objectContaining({
        wasUp: true,
        startedForE2e: false,
        stoppedAfter: false,
        servedFrom: 'local-source',
        refresh: expect.objectContaining({
          ok: true,
          rebuilt: [],
          restarted: [],
          left: []
        })
      })
    })
  })

  test('starts the stack again for a holder whose lease outlived it, and leaves it up and leased to them', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    writeLease({ holder: GATE_HOLDER })

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      calls: stackCalls(),
      up: stackIsUp(),
      lease: leaseOnDisk(),
      green: outcome.green,
      stack: outcome.stack
    }).toEqual({
      calls: ['tim docker dev'],
      up: true,
      lease: expect.objectContaining({ holder: GATE_HOLDER, state: 'up' }),
      green: true,
      stack: expect.objectContaining({
        wasUp: false,
        startedForE2e: true,
        stoppedAfter: false,
        keptForHolder: true,
        downLog: null
      })
    })
  })

  test('keeps the lease for a holder whose lease outlived the stack when the stack will not come up again', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    writeLease({ holder: GATE_HOLDER })
    writeFileSync(join(root, 'up-fails'), '')

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      green: outcome.green,
      lease: leaseOnDisk()?.holder,
      startError: outcome.stack.startError
    }).toEqual({
      green: false,
      lease: GATE_HOLDER,
      startError: expect.stringContaining(
        `the lease kept for "${GATE_HOLDER}", who held it before.`
      )
    })
  })

  const withDevService = async () => {
    mkdirSync(join(root, 'docker', 'stack'), { recursive: true })
    writeFileSync(
      join(root, 'docker', 'stack', 'dev.compose.yml'),
      'services:\n  frontend:\n    build:\n      context: ../../repos/frontend\n    volumes:\n      - ../../repos/frontend/src:/home/node/src\n'
    )
    const repo = join(root, 'repos', 'frontend')
    mkdirSync(join(repo, 'src'), { recursive: true })
    writeFileSync(join(repo, 'src', 'index.js'), 'export {}\n')
    await execa('git', ['init', '--quiet', repo])
    writeExecutable(
      join(root, 'fake-bin', 'docker'),
      [
        `if [ "$1" = ps ]; then case "$5" in *working_dir*) echo '${join(root, 'docker', 'stack')}' ;; *) echo trade-imports-frontend-1 ;; esac; exit 0; fi`,
        'if [ "$1" != compose ]; then exit 0; fi',
        'shift',
        'while [ "$1" = -f ] || [ "$1" = --profile ]; do shift 2; done',
        `echo "compose $*" >> '${stackCallsPath()}'`,
        `if [ -f '${root}/compose-fails' ]; then exit 4; fi`
      ].join('\n')
    )
    writeFileSync(stackStatePath(), 'up\n')
    writeLease({
      holder: GATE_HOLDER,
      fingerprints: await serviceFingerprints(root)
    })
  }

  test('rebuilds only the service whose build inputs changed under its own lease, and reports it', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    await withDevService()
    writeFileSync(
      join(root, 'repos', 'frontend', 'package.json'),
      JSON.stringify({ name: 'frontend', scripts: { test: 'echo changed' } })
    )

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      green: outcome.green,
      calls: stackCalls(),
      refresh: outcome.stack.refresh
    }).toEqual({
      green: true,
      calls: ['compose up --build --no-deps --wait --detach frontend'],
      refresh: {
        ok: true,
        restacked: false,
        restackLog: null,
        stackFilesKnown: false,
        rebuilt: ['frontend'],
        restarted: [],
        left: [],
        rebuildLog: join(
          defaultLogsDir(root, WORKAREA),
          'gate-stack-rebuild.log'
        ),
        restartLog: null,
        reason: null
      }
    })
  })

  test('restarts only the service whose source changed under its own lease', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    await withDevService()
    writeFileSync(join(root, 'repos', 'frontend', 'src', 'index.js'), '1\n')

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      calls: stackCalls(),
      restarted: outcome.stack.refresh.restarted
    }).toEqual({
      calls: [
        'compose restart frontend',
        'compose up --no-deps --no-recreate --wait --detach frontend'
      ],
      restarted: ['frontend']
    })
  })

  test('fails the e2e rungs without running them when a service will not refresh, and leaves the stack up', async () => {
    const env = workspaceWith(
      withE2e({ 'test:docker-compose': `touch '${join(root, 'e2e-ran')}'` })
    )
    await withDevService()
    writeFileSync(join(root, 'repos', 'frontend', 'src', 'index.js'), '1\n')
    writeFileSync(join(root, 'compose-fails'), '')

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      green: outcome.green,
      e2eRan: existsSync(join(root, 'e2e-ran')),
      up: stackIsUp(),
      reason: outcome.rungs[0].reason
    }).toEqual({
      green: false,
      e2eRan: false,
      up: true,
      reason: `Restarting frontend failed (docker compose exited 4). Read ${join(defaultLogsDir(root, WORKAREA), 'gate-stack-restart.log')}.`
    })
  })

  test('refuses a stack that is up with no lease, and leaves it alone', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    writeFileSync(stackStatePath(), 'up\n')

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      calls: stackCalls(),
      up: stackIsUp(),
      rungs: outcome.rungs.map(({ ok, reason }) => ({ ok, reason })),
      held: outcome.stack.held
    }).toEqual({
      calls: [],
      up: true,
      rungs: [
        {
          ok: false,
          reason:
            'The workspace stack is up and nobody holds a lease on it, so somebody started it by hand (tim docker dev, say), outside any build. Leave it alone: ask whoever started it to take it down.'
        }
      ],
      held: { holder: null, detail: expect.stringContaining('nobody holds') }
    })
  })

  test('refuses a stack leased to another holder, naming the holder, and leaves it alone', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    writeFileSync(stackStatePath(), 'up\n')
    writeLease({ holder: 'ibl-20261001T080000Z inc-007 consistency' })

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      calls: stackCalls(),
      up: stackIsUp(),
      green: outcome.green,
      held: outcome.stack.held
    }).toEqual({
      calls: [],
      up: true,
      green: false,
      held: {
        holder: 'ibl-20261001T080000Z inc-007 consistency',
        detail:
          'The workspace stack is leased to "ibl-20261001T080000Z inc-007 consistency" (dev mode, since 2026-10-01T09:00:00.000Z, repos on trade-imports-ins-frontend feat/EUDPA-1-x). Leave it alone: it is theirs to release.'
      }
    })
  })

  test('refuses a stack another clone started, naming that clone, and leaves it alone', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    const otherClone = '/clones/trade-imports-workspace-a'
    writeFileSync(stackStatePath(), 'up\n')
    writeFileSync(
      stackWorkingDirPath(),
      `${join(otherClone, 'docker', 'stack')}\n`
    )

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      calls: stackCalls(),
      up: stackIsUp(),
      lease: existsSync(leasePath()),
      rungs: outcome.rungs.map(({ ok, reason }) => ({ ok, reason })),
      held: outcome.stack.held
    }).toEqual({
      calls: [],
      up: true,
      lease: false,
      rungs: [
        {
          ok: false,
          reason: `The stack belongs to ${otherClone}. Run E2E there, or push and let GitHub Actions run it.`
        }
      ],
      held: {
        holder: null,
        detail: `The stack belongs to ${otherClone}. Run E2E there, or push and let GitHub Actions run it.`
      }
    })
  })

  test('refuses while another clone is still starting the stack under its lease', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    const otherClone = '/clones/trade-imports-workspace-a'
    writeLease({
      holder: GATE_HOLDER,
      workspace: otherClone,
      state: 'starting',
      pid: process.pid
    })

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      calls: stackCalls(),
      reasons: outcome.rungs.map(({ reason }) => reason),
      held: outcome.stack.held
    }).toEqual({
      calls: [],
      reasons: [
        `The stack belongs to ${otherClone}. Run E2E there, or push and let GitHub Actions run it.`
      ],
      held: {
        holder: GATE_HOLDER,
        detail: `The stack belongs to ${otherClone}. Run E2E there, or push and let GitHub Actions run it.`
      }
    })
  })

  test('refuses a stack another clone started under a lease, naming the lease holder', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    const otherClone = '/clones/trade-imports-workspace-a'
    writeFileSync(stackStatePath(), 'up\n')
    writeFileSync(
      stackWorkingDirPath(),
      `${join(otherClone, 'docker', 'stack')}\n`
    )
    writeLease({
      holder: 'ibl-20261001T080000Z inc-007 consistency',
      workspace: otherClone
    })

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      calls: stackCalls(),
      up: stackIsUp(),
      held: outcome.stack.held
    }).toEqual({
      calls: [],
      up: true,
      held: {
        holder: 'ibl-20261001T080000Z inc-007 consistency',
        detail: `The stack belongs to ${otherClone}. Run E2E there, or push and let GitHub Actions run it.`
      }
    })
  })

  test('fails the e2e rungs without starting the stack when the lease is not valid JSON', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    mkdirSync(dirname(leasePath()), { recursive: true })
    writeFileSync(leasePath(), '{not json')

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      calls: stackCalls(),
      reasons: outcome.rungs.map(({ reason }) => reason)
    }).toEqual({
      calls: [],
      reasons: [
        expect.stringMatching(
          /^Can't tell whether the workspace stack is free: The stack lease at .* is not valid JSON/
        )
      ]
    })
  })

  test('starts the stack over a lease another clone left behind when its stack has gone', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    writeLease({
      holder: 'ibl-20261001T080000Z inc-007 consistency',
      workspace: '/clones/trade-imports-workspace-a',
      state: 'up',
      pid: null
    })

    const outcome = await gate(env, { phase: 'e2e' })

    expect({ green: outcome.green, calls: stackCalls() }).toEqual({
      green: true,
      calls: ['tim docker dev', 'docker compose down']
    })
  })

  test('stops the stack it started when an e2e rung fails', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'exit 1' }))

    const outcome = await gate(env, { phase: 'e2e' })

    expect({ green: outcome.green, up: stackIsUp() }).toEqual({
      green: false,
      up: false
    })
  })

  describe("keeping the stack's container logs", () => {
    const e2eRungOf = (outcome) =>
      outcome.rungs.find((rung) => rung.phase === 'e2e')
    const stackLogFor = () =>
      join(
        root,
        'workareas',
        'shared',
        'programme',
        'logs',
        'gate-stack-after-tests-e2e-plants-trade-imports-frontend-1.log'
      )

    test('writes each container’s log beside a red e2e rung’s, before the stack goes', async () => {
      const env = workspaceWith(withE2e({ 'test:docker-compose': 'exit 1' }))

      const outcome = await gate(env, { phase: 'e2e' })

      expect({
        stackLogs: e2eRungOf(outcome).stackLogs,
        written: existsSync(stackLogFor())
      }).toEqual({ stackLogs: [stackLogFor()], written: true })
    })

    test('writes them for a green e2e rung that only passed on a retry', async () => {
      const env = workspaceWith(
        withE2e({
          'test:docker-compose': 'echo "  2 flaky"; echo "  340 passed"'
        })
      )

      const outcome = await gate(env, { phase: 'e2e' })

      expect(e2eRungOf(outcome).stackLogs).toEqual([stackLogFor()])
    })

    test('writes none for a clean green e2e rung', async () => {
      const env = workspaceWith(
        withE2e({ 'test:docker-compose': 'echo "  340 passed"' })
      )

      const outcome = await gate(env, { phase: 'e2e' })

      expect(e2eRungOf(outcome).stackLogs).toBeUndefined()
    })
  })

  test('fails the e2e rungs when the stack does not come up, still stops it, clears the lease, and reports why the stack did not start', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    writeFileSync(join(root, 'up-fails'), '')

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      rungs: outcome.rungs,
      calls: stackCalls(),
      lease: leaseOnDisk(),
      held: outcome.stack.held,
      startError: outcome.stack.startError
    }).toEqual({
      rungs: [
        expect.objectContaining({
          ok: false,
          reason: expect.stringContaining(
            'The workspace stack did not come up (tim docker dev exited 9).'
          )
        })
      ],
      calls: ['tim docker dev', 'docker compose down'],
      lease: null,
      held: null,
      startError: expect.stringMatching(
        /^The workspace stack did not come up \(tim docker dev exited 9\)\. .* It was taken down again and the lease cleared\.$/
      )
    })
  })

  test('runs unit rungs, then e2e, in one gate', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))

    const outcome = await gate(env)

    expect(outcomeOf(outcome.rungs)).toEqual([
      'frontend:unit:pass',
      'tests:e2e-plants:pass'
    ])
  })

  test('does not touch the stack when no e2e rung can run', async () => {
    const env = workspaceWith(withE2e({ lint: 'echo lint' }))

    const outcome = await gate(env, { phase: 'e2e' })

    expect({ rungs: outcome.rungs, calls: stackCalls() }).toEqual({
      rungs: [
        expect.objectContaining({
          ok: false,
          reason: `tests's package.json has no "test:docker-compose" script.`
        })
      ],
      calls: []
    })
  })
})

const atRoot = (file) => `../../${file}`

const passesOnlyWhileRunningBeside = (mine, theirs) =>
  `touch ${atRoot(mine)}; tries=0; while [ ! -f ${atRoot(theirs)} ]; do tries=$((tries+1)); [ $tries -gt 100 ] && exit 1; sleep 0.05; done`

const appendTo = (file, line) => `echo ${line} >> ${atRoot(file)}`

const linesOf = (file) =>
  readFileSync(join(root, file), 'utf8').trim().split('\n')

const twoRepos = (scripts) => ({
  gates: {
    alpha: {
      rungs: [
        { name: 'format', phase: 'unit', run: 'format:check' },
        { name: 'unit', phase: 'unit', run: 'test' }
      ]
    },
    beta: { rungs: [{ name: 'unit', phase: 'unit', run: 'test' }] }
  },
  repos: scripts
})

const CONCURRENCY_TIMEOUT_MS = 20_000

describe('runGate — running repos at the same time', () => {
  test(
    'runs rungs from different repos at the same time',
    async () => {
      const env = workspaceWith(
        twoRepos({
          alpha: {
            'format:check': 'true',
            test: passesOnlyWhileRunningBeside('alpha', 'beta')
          },
          beta: { test: passesOnlyWhileRunningBeside('beta', 'alpha') }
        })
      )

      const outcome = await gate(env, { phase: 'unit' })

      expect(outcomeOf(outcome.rungs)).toEqual([
        'alpha:format:pass',
        'alpha:unit:pass',
        'beta:unit:pass'
      ])
    },
    CONCURRENCY_TIMEOUT_MS
  )

  test(
    'runs no more repos at once than gates.json’s parallelRepos allows',
    async () => {
      const startThenEnd = (repo) =>
        `${appendTo('timeline', `start-${repo}`)}; sleep 0.2; ${appendTo('timeline', `end-${repo}`)}`
      const unitOnly = { rungs: [{ name: 'unit', phase: 'unit', run: 'test' }] }
      const env = workspaceWith({
        parallelRepos: 1,
        gates: { alpha: unitOnly, beta: unitOnly, gamma: unitOnly },
        repos: {
          alpha: { test: startThenEnd('alpha') },
          beta: { test: startThenEnd('beta') },
          gamma: { test: startThenEnd('gamma') }
        }
      })

      await gate(env, { phase: 'unit' })

      expect(linesOf('timeline')).toEqual([
        'start-alpha',
        'end-alpha',
        'start-beta',
        'end-beta',
        'start-gamma',
        'end-gamma'
      ])
    },
    CONCURRENCY_TIMEOUT_MS
  )

  test(
    'starts the stack only once layer one has finished when gates.json sets stackAfterLocal',
    async () => {
      const fixture = withE2e({ 'test:docker-compose': 'echo e2e' })
      const env = workspaceWith({
        ...fixture,
        stackAfterLocal: true,
        repos: {
          ...fixture.repos,
          frontend: {
            test: `sleep 0.3; ${appendTo('stack-calls', 'unit-done')}`
          }
        }
      })

      await gate(env, { phase: 'all' })

      expect(stackCalls()).toEqual([
        'unit-done',
        'tim docker dev',
        'docker compose down'
      ])
    },
    CONCURRENCY_TIMEOUT_MS
  )

  test(
    "keeps one repo's rungs in their listed order",
    async () => {
      const env = workspaceWith(
        twoRepos({
          alpha: {
            'format:check': `sleep 0.3; ${appendTo('alpha-order', 'format')}`,
            test: appendTo('alpha-order', 'unit')
          },
          beta: { test: 'true' }
        })
      )

      await gate(env, { phase: 'unit' })

      expect(linesOf('alpha-order')).toEqual(['format', 'unit'])
    },
    CONCURRENCY_TIMEOUT_MS
  )

  test(
    'reports rungs in plan order, whichever finished first',
    async () => {
      const env = workspaceWith({
        gates: {
          slow: { rungs: [{ name: 'unit', phase: 'unit', run: 'test' }] },
          fast: {
            rungs: [
              { name: 'unit', phase: 'unit', run: 'test' },
              { name: 'fit', phase: 'fit', run: 'test:fit:ci', ports: [1] }
            ]
          }
        },
        repos: {
          slow: { test: 'sleep 0.5' },
          fast: { test: 'true', 'test:fit:ci': 'true' }
        }
      })

      const outcome = await gate(env, { phase: 'all' })

      expect(outcomeOf(outcome.rungs)).toEqual([
        'slow:unit:pass',
        'fast:unit:pass',
        'fast:fit:pass'
      ])
    },
    CONCURRENCY_TIMEOUT_MS
  )

  test(
    'starts the stack while the unit rungs run',
    async () => {
      const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
      writeFileSync(
        join(root, 'repos', 'frontend', 'package.json'),
        JSON.stringify({
          scripts: { test: passesOnlyWhileRunningBeside('unit', 'stack-state') }
        })
      )

      const outcome = await gate(env)

      expect({
        rungs: outcomeOf(outcome.rungs),
        calls: stackCalls()
      }).toEqual({
        rungs: ['frontend:unit:pass', 'tests:e2e-plants:pass'],
        calls: ['tim docker dev', 'docker compose down']
      })
    },
    CONCURRENCY_TIMEOUT_MS
  )

  test(
    'starts no e2e rung until every unit rung has finished, and still runs them when a unit rung failed',
    async () => {
      const env = workspaceWith(
        withE2e({
          'test:docker-compose': `${appendTo('order', 'e2e-start')} #`
        })
      )
      writeFileSync(
        join(root, 'repos', 'frontend', 'package.json'),
        JSON.stringify({
          scripts: {
            test: `sleep 0.5; ${appendTo('order', 'unit-end')}; exit 1`
          }
        })
      )

      const outcome = await gate(env)

      expect({
        order: linesOf('order'),
        rungs: outcomeOf(outcome.rungs)
      }).toEqual({
        order: ['unit-end', 'e2e-start'],
        rungs: ['frontend:unit:FAIL', 'tests:e2e-plants:pass']
      })
    },
    CONCURRENCY_TIMEOUT_MS
  )

  test(
    'runs one rung at a time, unit then e2e, when asked to run serially',
    async () => {
      const env = workspaceWith(
        withE2e({
          'test:docker-compose': `${appendTo('order', 'e2e')} #`
        })
      )
      writeFileSync(
        join(root, 'repos', 'frontend', 'package.json'),
        JSON.stringify({
          scripts: { test: `sleep 0.3; ${appendTo('order', 'unit')}` }
        })
      )

      const outcome = await gate(env, { serial: true })

      expect({
        order: linesOf('order'),
        serial: outcome.serial,
        green: outcome.green
      }).toEqual({ order: ['unit', 'e2e'], serial: true, green: true })
    },
    CONCURRENCY_TIMEOUT_MS
  )

  const bracketed = (name) =>
    `${appendTo('order', `${name}-start`)}; sleep 0.2; ${appendTo('order', `${name}-end`)}`

  const withExclusiveRung = () =>
    workspaceWith({
      gates: {
        alpha: { rungs: [{ name: 'unit', phase: 'unit', run: 'test' }] },
        beta: { rungs: [{ name: 'unit', phase: 'unit', run: 'test' }] },
        tests: {
          rungs: [
            {
              name: 'e2e',
              phase: 'e2e',
              run: 'test:docker-compose',
              forRepos: ['alpha']
            }
          ]
        },
        perf: {
          rungs: [
            {
              name: 'e2e-k6',
              phase: 'e2e',
              run: 'test:docker-compose',
              forRepos: ['alpha'],
              exclusive: true
            }
          ]
        }
      },
      repos: {
        alpha: { test: bracketed('alpha') },
        beta: { test: bracketed('beta') },
        tests: { 'test:docker-compose': bracketed('tests') },
        perf: { 'test:docker-compose': bracketed('perf') }
      }
    })

  test(
    'runs an exclusive rung alone, after the unit rungs and before the other e2e rungs',
    async () => {
      const env = withExclusiveRung()

      await gate(env)

      const order = linesOf('order')
      expect({
        local: order.slice(0, 4).every((line) => /^(alpha|beta)-/.test(line)),
        after: order.slice(4)
      }).toEqual({
        local: true,
        after: ['perf-start', 'perf-end', 'tests-start', 'tests-end']
      })
    },
    CONCURRENCY_TIMEOUT_MS
  )

  test(
    'reports an exclusive rung in plan order and times it as its own layer',
    async () => {
      const env = withExclusiveRung()

      const outcome = await gate(env)

      expect({
        rungs: outcomeOf(outcome.rungs),
        layers: Object.keys(outcome.layers),
        performanceAtLeastItsSleep: outcome.layers.performance.durationMs >= 200
      }).toEqual({
        rungs: [
          'alpha:unit:pass',
          'beta:unit:pass',
          'tests:e2e:pass',
          'perf:e2e-k6:pass'
        ],
        layers: ['local', 'performance', 'e2e'],
        performanceAtLeastItsSleep: true
      })
    },
    CONCURRENCY_TIMEOUT_MS
  )

  test('records how long the gate and each phase took', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    writeFileSync(
      join(root, 'repos', 'frontend', 'package.json'),
      JSON.stringify({ scripts: { test: 'sleep 0.3' } })
    )

    const outcome = await gate(env)

    expect({
      phases: Object.keys(outcome.phases),
      unitAtLeastItsSleep: outcome.phases.unit.durationMs >= 300,
      gateAtLeastEachPhase:
        outcome.durationMs >= outcome.phases.unit.durationMs &&
        outcome.durationMs >= outcome.phases.e2e.durationMs,
      serial: outcome.serial
    }).toEqual({
      phases: ['unit', 'e2e'],
      unitAtLeastItsSleep: true,
      gateAtLeastEachPhase: true,
      serial: false
    })
  })

  test(
    'counts only the time after layer one in the e2e phase and layer when the stack was ready first',
    async () => {
      const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
      writeFileSync(
        join(root, 'repos', 'frontend', 'package.json'),
        JSON.stringify({ scripts: { test: 'sleep 1.5' } })
      )

      const outcome = await gate(env)

      expect({
        layers: Object.keys(outcome.layers),
        localAtLeastItsSleep: outcome.layers.local.durationMs >= 1500,
        e2eShorterThanLayerOne: outcome.phases.e2e.durationMs < 1500,
        e2eLayerMatchesPhase:
          outcome.layers.e2e.durationMs === outcome.phases.e2e.durationMs
      }).toEqual({
        layers: ['local', 'performance', 'e2e'],
        localAtLeastItsSleep: true,
        e2eShorterThanLayerOne: true,
        e2eLayerMatchesPhase: true
      })
    },
    CONCURRENCY_TIMEOUT_MS
  )
})

describe('cannotRunBecause', () => {
  test('refuses mvn verify in a repo with no pom.xml', () => {
    root = mkdtempSync(join(tmpdir(), 'tim-build-gate-'))

    expect(
      cannotRunBecause({ repo: 'backend', path: root, run: 'mvn verify' })
    ).toBe('backend has no pom.xml, so "mvn verify" cannot run.')
  })

  test('refuses a repo that is not cloned', () => {
    root = mkdtempSync(join(tmpdir(), 'tim-build-gate-'))
    const missing = join(root, 'repos', 'backend')

    expect(
      cannotRunBecause({ repo: 'backend', path: missing, run: 'test' })
    ).toBe(`backend is not cloned at ${missing}.`)
  })
})

describe('runGate — the duplication rung', () => {
  const duplicationGate = async () => {
    const env = workspaceWith({
      gates: {
        frontend: {
          rungs: [
            { name: 'duplication', phase: 'unit', run: 'tim build duplication' }
          ]
        }
      },
      repos: { frontend: {} }
    })
    const repoPath = join(root, 'repos', 'frontend')
    await createRepoOnBranchFromMain(repoPath, {
      'src/a.test.js': testFileWithSetUp('first', 'a')
    })
    return { env, repoPath }
  }

  const namesPlace = (log, file) =>
    log.includes(`${file}:${SET_UP_FIRST_LINE}-`)

  test('fails when the branch copies a test set-up block, and names both places in its log', async () => {
    const { env, repoPath } = await duplicationGate()
    writeFiles(repoPath, { 'src/b.test.js': testFileWithSetUp('second', 'b') })
    await commitAll(repoPath, 'copy the set-up')

    const outcome = await gate(env, { phase: 'unit' })

    const log = readFileSync(outcome.rungs[0].log, 'utf8')
    expect({
      rungs: outcomeOf(outcome.rungs),
      places: [
        namesPlace(log, 'src/a.test.js'),
        namesPlace(log, 'src/b.test.js')
      ]
    }).toEqual({ rungs: ['frontend:duplication:FAIL'], places: [true, true] })
  })

  test('passes when the branch adds a test file with no copied block', async () => {
    const { env, repoPath } = await duplicationGate()
    writeFiles(repoPath, {
      'src/b.test.js': "test('b', () => expect(1).toBe(1))\n"
    })
    await commitAll(repoPath, 'add a test')

    const outcome = await gate(env, { phase: 'unit' })

    expect(outcomeOf(outcome.rungs)).toEqual(['frontend:duplication:pass'])
  })
})

describe("runGate — this machine's own settings", () => {
  const machineGate = (fitRung = {}) =>
    workspaceWith({
      gates: {
        frontend: {
          rungs: [
            { name: 'unit', phase: 'unit', run: 'test' },
            { name: 'fit', phase: 'fit', run: 'test:fit:ci', ...fitRung }
          ]
        }
      },
      repos: {
        frontend: { test: 'echo tested', 'test:fit:ci': 'echo fit' }
      }
    })

  const writeMachineConfig = (config) =>
    writeFileSync(machineConfigPath(), JSON.stringify(config))

  test('passes a FIT rung the worker count this machine gives it, after its scope', async () => {
    const env = machineGate({ scope: ['--project=features'] })
    writeMachineConfig({ workers: { 'frontend/fit': 4 } })

    const outcome = await gate(env, { phase: 'fit' })

    expect({
      logged: readFileSync(outcome.rungs[0].log, 'utf8').includes(
        'fit --project=features --workers=4'
      ),
      workers: outcome.rungs[0].workers,
      config: outcome.machine.config
    }).toEqual({ logged: true, workers: 4, config: machineConfigPath() })
  })

  test('never passes a worker count to a unit rung, even when the file names it', async () => {
    const env = machineGate()
    writeMachineConfig({ workers: { 'frontend/unit': 4 } })

    const outcome = await gate(env, { phase: 'unit' })

    expect(readFileSync(outcome.rungs[0].log, 'utf8')).not.toContain(
      '--workers'
    )
  })

  test('runs repos one at a time when this machine sets parallelRepos to 1, over gates.json', async () => {
    const env = workspaceWith({
      gates: {
        alpha: { rungs: [{ name: 'unit', phase: 'unit', run: 'test' }] },
        beta: { rungs: [{ name: 'unit', phase: 'unit', run: 'test' }] }
      },
      repos: { alpha: { test: 'sleep 0.3' }, beta: { test: 'sleep 0.3' } }
    })
    writeMachineConfig({ parallelRepos: 1 })

    const outcome = await gate(env, { phase: 'unit' })

    expect(outcome.durationMs).toBeGreaterThanOrEqual(600)
  })

  test('refuses a file that names a rung in the wrong shape, naming the file', async () => {
    const env = machineGate()
    writeMachineConfig({ workers: { fit: 4 } })

    await expect(gate(env, { phase: 'fit' })).rejects.toThrow(
      `${machineConfigPath()} has problems`
    )
  })

  test('leaves every rung to its own script on a machine without the file', async () => {
    const env = machineGate()

    const outcome = await gate(env, { phase: 'fit' })

    expect({
      logged: readFileSync(outcome.rungs[0].log, 'utf8').includes('--workers'),
      workers: outcome.rungs[0].workers,
      machine: outcome.machine
    }).toEqual({ logged: false, workers: null, machine: null })
  })
})

describe('runGate — e2e left to CI', () => {
  const writeMachineConfig = (config) =>
    writeFileSync(machineConfigPath(), JSON.stringify(config))

  const ciEvidence = {
    where: 'ci',
    leftToCi: [{ repo: 'tests', name: 'e2e-plants' }],
    evidence: expect.stringContaining('e2e-tests.yml')
  }

  test('takes no lease, runs no stack command and runs no e2e rung, and lists the rung as left to CI', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'exit 1' }))

    const outcome = await gate(env, { e2e: 'ci' })

    expect({
      green: outcome.green,
      rungs: outcomeOf(outcome.rungs),
      calls: stackCalls(),
      lease: leaseOnDisk(),
      ranE2e: existsSync(
        join(defaultLogsDir(root, WORKAREA), 'gate-tests-e2e-plants.log')
      ),
      stack: outcome.stack.wasUp,
      e2e: outcome.e2e
    }).toEqual({
      green: true,
      rungs: ['frontend:unit:pass'],
      calls: [],
      lease: null,
      ranE2e: false,
      stack: null,
      e2e: ciEvidence
    })
  })

  test('is green on the e2e phase alone, with every rung left to CI', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'exit 1' }))

    const outcome = await gate(env, { phase: 'e2e', e2e: 'ci' })

    expect({
      green: outcome.green,
      rungs: outcome.rungs,
      calls: stackCalls(),
      e2e: outcome.e2e
    }).toEqual({ green: true, rungs: [], calls: [], e2e: ciEvidence })
  })

  test('leaves e2e to CI when this machine sets e2e to ci', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'exit 1' }))
    writeMachineConfig({ e2e: 'ci' })

    const outcome = await gate(env, { phase: 'e2e' })

    expect({
      calls: stackCalls(),
      e2e: outcome.e2e,
      machine: outcome.machine.e2e
    }).toEqual({ calls: [], e2e: ciEvidence, machine: 'ci' })
  })

  test('runs e2e against the local stack when asked, over a machine set to ci', async () => {
    const env = workspaceWith(withE2e({ 'test:docker-compose': 'echo e2e' }))
    writeMachineConfig({ e2e: 'ci' })

    const outcome = await gate(env, { phase: 'e2e', e2e: 'local' })

    expect({
      calls: stackCalls(),
      rungs: outcomeOf(outcome.rungs),
      e2e: outcome.e2e
    }).toEqual({
      calls: ['tim docker dev', 'docker compose down'],
      rungs: ['tests:e2e-plants:pass'],
      e2e: { where: 'local', leftToCi: [], evidence: null }
    })
  })
})

describe('runGate — a narrowed e2e run', () => {
  const gitIn = async (dir, args) => execa('git', args, { cwd: dir })

  const commitBaseIn = async (folder) => {
    const dir = join(root, 'repos', folder)
    await gitIn(dir, ['init', '--initial-branch=main'])
    await gitIn(dir, ['config', 'user.email', 'test@example.com'])
    await gitIn(dir, ['config', 'user.name', 'Test'])
    await gitIn(dir, ['add', '.'])
    await gitIn(dir, ['commit', '-m', 'base'])
    return dir
  }

  const specIn = (dir, path) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true })
    writeFileSync(join(dir, path), 'test\n')
  }

  // A local e2e run reads the pull-request scope file to work out which
  // suites each repo's rung covers; a targeted run takes that from the
  // changed specs instead.
  const prScopeCoveringEveryRepo = () => {
    const path = join(root, 'config', 'e2e-tests-pr-scope.json')
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, JSON.stringify({ default: { suites: ['all'] } }))
  }

  const narrowedGates = {
    gates: {
      frontend: { rungs: [{ name: 'unit', phase: 'unit', run: 'test' }] },
      tests: {
        rungs: [
          {
            name: 'e2e',
            phase: 'e2e',
            run: 'test:docker-compose',
            scopeFrom: 'gate',
            forRepos: ['frontend']
          }
        ]
      }
    },
    repos: {
      frontend: { test: 'echo unit' },
      tests: { 'test:docker-compose': 'echo e2e' }
    }
  }

  test('runs only the spec the tests repo changed, uncommitted work included', async () => {
    const env = workspaceWith(narrowedGates)
    await commitBaseIn('frontend')
    const testsDir = await commitBaseIn('tests')
    specIn(testsDir, 'tests/animals/amend.spec.ts')

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'targeted',
      base: 'HEAD'
    })

    expect({
      green: outcome.green,
      rungs: outcome.rungs.map(({ repo, name }) => `${repo}:${name}`)
    }).toEqual({ green: true, rungs: ['tests:e2e'] })
    expect(readFileSync(outcome.rungs[0].log, 'utf8')).toContain(
      'e2e tests/animals/amend.spec.ts --pass-with-no-tests'
    )
  })

  test('plans no e2e rung, and says so, when the change touched no spec', async () => {
    const env = workspaceWith(narrowedGates)
    await commitBaseIn('frontend')
    await commitBaseIn('tests')

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'targeted',
      base: 'HEAD'
    })

    expect({
      green: outcome.green,
      rungs: outcome.rungs.length,
      evidence: outcome.e2e.evidence
    }).toEqual({
      green: true,
      rungs: 0,
      evidence:
        'NO end-to-end test ran here: this change touched no spec file any e2e rung runs. Nothing below is end-to-end proof — the pull request’s whole-suite run is.'
    })
  })

  test('refuses a base the repo does not have, rather than planning an empty run', async () => {
    const env = workspaceWith(narrowedGates)
    await commitBaseIn('frontend')
    await commitBaseIn('tests')

    await expect(
      gate(env, { phase: 'e2e', e2e: 'targeted', base: 'origin/nope' })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  test('reuses a narrowed stack that already covers the domains its specs run in', async () => {
    const env = workspaceWith(narrowedGates)
    await commitBaseIn('frontend')
    const testsDir = await commitBaseIn('tests')
    specIn(testsDir, 'tests/animals/amend.spec.ts')
    writeFileSync(stackStatePath(), 'up\n')
    writeLease({ holder: GATE_HOLDER, domains: ['animals', 'plants'] })

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'targeted',
      base: 'HEAD'
    })

    expect({
      green: outcome.green,
      calls: stackCalls(),
      domains: leaseOnDisk().domains
    }).toEqual({ green: true, calls: [], domains: ['animals', 'plants'] })
  })

  test('starts the stack again for a domain its specs need that the lease does not cover', async () => {
    const env = workspaceWith(narrowedGates)
    await commitBaseIn('frontend')
    const testsDir = await commitBaseIn('tests')
    specIn(testsDir, 'tests/admin/seed.spec.ts')
    writeFileSync(stackStatePath(), 'up\n')
    writeLease({ holder: GATE_HOLDER, domains: ['animals', 'plants'] })

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'targeted',
      base: 'HEAD'
    })

    expect({
      green: outcome.green,
      calls: stackCalls(),
      domains: leaseOnDisk().domains
    }).toEqual({
      green: true,
      calls: ['docker compose down', 'tim docker dev'],
      domains: ['admin']
    })
  })

  test('starts a stack wider than its specs need again for those alone, when asked to narrow', async () => {
    const env = workspaceWith(narrowedGates)
    await commitBaseIn('frontend')
    const testsDir = await commitBaseIn('tests')
    specIn(testsDir, 'tests/plants/review.spec.ts')
    writeFileSync(stackStatePath(), 'up\n')
    writeLease({ holder: GATE_HOLDER, domains: ['animals', 'plants'] })

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'targeted',
      base: 'HEAD',
      narrowStack: true
    })

    expect({
      green: outcome.green,
      calls: stackCalls(),
      domains: leaseOnDisk().domains
    }).toEqual({
      green: true,
      calls: ['docker compose down', 'tim docker dev'],
      domains: ['plants']
    })
  })

  test('leaves a stack wider than its specs need alone unless asked to narrow', async () => {
    const env = workspaceWith(narrowedGates)
    await commitBaseIn('frontend')
    const testsDir = await commitBaseIn('tests')
    specIn(testsDir, 'tests/plants/review.spec.ts')
    writeFileSync(stackStatePath(), 'up\n')
    writeLease({ holder: GATE_HOLDER, domains: ['animals', 'plants'] })

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'targeted',
      base: 'HEAD'
    })

    expect({
      green: outcome.green,
      calls: stackCalls(),
      domains: leaseOnDisk().domains
    }).toEqual({ green: true, calls: [], domains: ['animals', 'plants'] })
  })

  test('leaves a performance rung to its own pull request under a targeted run, and starts no stack for it', async () => {
    const env = workspaceWith({
      gates: {
        ...narrowedGates.gates,
        perftests: {
          rungs: [
            {
              name: 'e2e-k6',
              phase: 'e2e',
              run: 'test:docker-compose',
              exclusive: true,
              forRepos: ['perftests', 'frontend']
            }
          ]
        }
      },
      repos: {
        ...narrowedGates.repos,
        perftests: { 'test:docker-compose': 'echo k6' }
      }
    })
    await commitBaseIn('frontend')
    const perftestsDir = await commitBaseIn('perftests')
    specIn(perftestsDir, 'src/k6/journeys.js')
    const testsDir = await commitBaseIn('tests')
    specIn(testsDir, 'tests/plants/review.spec.ts')
    writeFileSync(stackStatePath(), 'up\n')
    writeLease({ holder: GATE_HOLDER, domains: [] })

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'targeted',
      base: 'HEAD',
      narrowStack: true
    })

    expect({
      green: outcome.green,
      rungsRun: outcome.rungs.map(({ repo, name }) => `${repo}:${name}`),
      domains: leaseOnDisk().domains,
      leftToCi: outcome.e2e.leftToCi
    }).toEqual({
      green: true,
      rungsRun: ['tests:e2e'],
      domains: ['plants'],
      leftToCi: [
        {
          repo: 'perftests',
          name: 'e2e-k6',
          evidence: CI_PERFORMANCE_EVIDENCE
        }
      ]
    })
  })

  test('keeps every service up for a performance rung, though the specs beside it run in one domain', async () => {
    const env = workspaceWith({
      gates: {
        ...narrowedGates.gates,
        perftests: {
          rungs: [
            {
              name: 'e2e-k6',
              phase: 'e2e',
              run: 'test:docker-compose',
              exclusive: true,
              forRepos: ['perftests', 'frontend']
            }
          ]
        }
      },
      repos: {
        ...narrowedGates.repos,
        perftests: { 'test:docker-compose': 'echo k6' }
      }
    })
    prScopeCoveringEveryRepo()
    await commitBaseIn('frontend')
    const perftestsDir = await commitBaseIn('perftests')
    specIn(perftestsDir, 'src/k6/journeys.js')
    const testsDir = await commitBaseIn('tests')
    specIn(testsDir, 'tests/plants/review.spec.ts')
    writeFileSync(stackStatePath(), 'up\n')
    writeLease({ holder: GATE_HOLDER, domains: [] })

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'local',
      narrowStack: true
    })

    expect({
      green: outcome.green,
      calls: stackCalls(),
      domains: leaseOnDisk().domains
    }).toEqual({ green: true, calls: [], domains: [] })
  })

  test('starts a stack narrower than a performance rung needs again for every domain', async () => {
    const env = workspaceWith({
      gates: {
        ...narrowedGates.gates,
        perftests: {
          rungs: [
            {
              name: 'e2e-k6',
              phase: 'e2e',
              run: 'test:docker-compose',
              exclusive: true,
              forRepos: ['perftests', 'frontend']
            }
          ]
        }
      },
      repos: {
        ...narrowedGates.repos,
        perftests: { 'test:docker-compose': 'echo k6' }
      }
    })
    prScopeCoveringEveryRepo()
    await commitBaseIn('frontend')
    const perftestsDir = await commitBaseIn('perftests')
    specIn(perftestsDir, 'src/k6/journeys.js')
    const testsDir = await commitBaseIn('tests')
    specIn(testsDir, 'tests/plants/review.spec.ts')
    writeFileSync(stackStatePath(), 'up\n')
    writeLease({ holder: GATE_HOLDER, domains: ['animals', 'plants'] })

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'local'
    })

    expect({
      green: outcome.green,
      calls: stackCalls(),
      everyDomain: leaseOnDisk().domains
    }).toEqual({
      green: true,
      calls: ['docker compose down', 'tim docker dev'],
      everyDomain: [...DOMAIN_NAMES]
    })
  })

  test('asks nothing of a stack started for every domain, so it is reused as it is', async () => {
    const env = workspaceWith(narrowedGates)
    await commitBaseIn('frontend')
    const testsDir = await commitBaseIn('tests')
    specIn(testsDir, 'tests/animals/amend.spec.ts')
    writeFileSync(stackStatePath(), 'up\n')
    writeLease({ holder: GATE_HOLDER, domains: [] })

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'targeted',
      base: 'HEAD'
    })

    expect({ green: outcome.green, calls: stackCalls() }).toEqual({
      green: true,
      calls: []
    })
  })
})

describe('runGate — what a narrowed run counts as the change', () => {
  const gitIn = async (dir, args) => execa('git', args, { cwd: dir })

  const narrowedGates = {
    gates: {
      frontend: { rungs: [{ name: 'unit', phase: 'unit', run: 'test' }] },
      tests: {
        rungs: [
          {
            name: 'e2e',
            phase: 'e2e',
            run: 'test:docker-compose',
            scopeFrom: 'gate',
            forRepos: ['frontend']
          }
        ]
      }
    },
    repos: {
      frontend: { test: 'echo unit' },
      tests: { 'test:docker-compose': 'echo e2e' }
    }
  }

  const committedBase = async (folder) => {
    const dir = join(root, 'repos', folder)
    await gitIn(dir, ['init', '--initial-branch=main'])
    await gitIn(dir, ['config', 'user.email', 'test@example.com'])
    await gitIn(dir, ['config', 'user.name', 'Test'])
    mkdirSync(join(dir, 'tests/animals'), { recursive: true })
    writeFileSync(join(dir, 'tests/animals/base.spec.ts'), 'base\n')
    await gitIn(dir, ['add', '.'])
    await gitIn(dir, ['commit', '-m', 'base'])
    return dir
  }

  const ranIn = (outcome) =>
    outcome.rungs.length === 0
      ? null
      : readFileSync(outcome.rungs[0].log, 'utf8')

  test('counts a spec the row wrote but has not committed', async () => {
    const env = workspaceWith(narrowedGates)
    await committedBase('frontend')
    const testsDir = await committedBase('tests')
    writeFileSync(join(testsDir, 'tests/animals/new.spec.ts'), 'new\n')

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'targeted',
      base: 'HEAD'
    })

    expect(ranIn(outcome)).toContain('tests/animals/new.spec.ts')
  })

  test('counts a spec the row edited but has not staged', async () => {
    const env = workspaceWith(narrowedGates)
    await committedBase('frontend')
    const testsDir = await committedBase('tests')
    writeFileSync(join(testsDir, 'tests/animals/base.spec.ts'), 'edited\n')

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'targeted',
      base: 'HEAD'
    })

    expect(ranIn(outcome)).toContain('tests/animals/base.spec.ts')
  })

  test('leaves out a spec the row deleted, which Playwright could not run', async () => {
    const env = workspaceWith(narrowedGates)
    await committedBase('frontend')
    const testsDir = await committedBase('tests')
    await gitIn(testsDir, ['rm', '--quiet', 'tests/animals/base.spec.ts'])

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'targeted',
      base: 'HEAD'
    })

    expect(outcome.rungs).toEqual([])
  })

  test('refuses a --covered-spec that names no repo of the backlog', async () => {
    const env = workspaceWith(narrowedGates)
    await committedBase('frontend')
    await committedBase('tests')

    await expect(
      gate(env, {
        phase: 'e2e',
        e2e: 'targeted',
        base: 'HEAD',
        coveredSpecs: ['nosuchrepo:tests/a.spec.ts']
      })
    ).rejects.toMatchObject({ code: 'USAGE' })
  })

  test('runs a covered spec for a repo the change never touched', async () => {
    const env = workspaceWith(narrowedGates)
    await committedBase('frontend')
    await committedBase('tests')

    const outcome = await gate(env, {
      phase: 'e2e',
      e2e: 'targeted',
      base: 'HEAD',
      coveredSpecs: ['tests:tests/animals/base.spec.ts']
    })

    expect(ranIn(outcome)).toContain('tests/animals/base.spec.ts')
  })
})
