import {
  fakeComposeDownLine,
  fakeComposeStartLines,
  writeStackInitSources
} from '../../test-support/fake-docker.js'
import { markWorkspaceRoot } from '../../test-support/workspace-marker.js'
import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import { execa } from 'execa'
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  chmodSync,
  rmSync
} from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'

const here = dirname(fileURLToPath(import.meta.url))
const cliPath = join(here, '..', '..', 'cli.js')
const HOLDER = 'ibl-20261001T090000Z inc-003 ladder'

let workspace

const writeExecutable = (path, body) => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, `#!/usr/bin/env bash\n${body}\n`)
  chmodSync(path, 0o755)
}

const statePath = (root = workspace) => join(root, 'stack-state')
const leasePath = () => join(workspace, 'state', 'stack-lease.json')
const callsPath = (root = workspace) => join(root, 'stack-calls')
const stackLogsOf = (root) => join(root, 'workareas', 'stack-logs')

const makeWorkspace = () => {
  const root = mkdtempSync(join(tmpdir(), 'tim-docker-lease-'))
  markWorkspaceRoot(root)
  mkdirSync(join(root, 'repos'))
  writeStackInitSources(root)
  writeExecutable(
    join(root, 'fake-bin', 'docker'),
    [
      fakeComposeStartLines({
        callsPath: callsPath(root),
        recordAlso: ' STUB_PROFILE=$STUB_PROFILE',
        onUp: `echo "started in ${root}"; echo up > '${statePath(root)}'`
      }),
      fakeComposeDownLine({ statePath: statePath(root) }),
      `if [ "$1" != ps ] || [ ! -f '${statePath(root)}' ]; then exit 0; fi`,
      `case "$5" in *working_dir*) echo '${join(root, 'docker', 'stack')}' ;; *) echo trade-imports-frontend-1 ;; esac`
    ].join('\n')
  )
  return root
}

const workspacesMade = []

beforeEach(() => {
  workspace = makeWorkspace()
  workspacesMade.push(workspace)
})

afterEach(() => {
  workspacesMade
    .splice(0)
    .forEach((root) => rmSync(root, { recursive: true, force: true }))
})

const runDocker = (args, { env = {}, root = workspace } = {}) =>
  execa('node', [cliPath, 'docker', ...args, '--workspace', root], {
    reject: false,
    env: {
      TIM_NO_AUTO_PULL: '1',
      TIM_STACK_LEASE: leasePath(),
      STUB_PROFILE: '',
      PATH: `${join(root, 'fake-bin')}:${process.env.PATH}`,
      ...env
    }
  })

const runTim = (args, options) => runDocker(['lease', ...args], options)

const envelopeOf = (run) => JSON.parse(run.stdout.trim())

const leaseOnDisk = () => JSON.parse(readFileSync(leasePath(), 'utf8'))

const stackCalls = () =>
  existsSync(callsPath())
    ? readFileSync(callsPath(), 'utf8').trim().split('\n')
    : []

const writeLease = (holder, fields = {}) => {
  mkdirSync(dirname(leasePath()), { recursive: true })
  writeFileSync(
    leasePath(),
    JSON.stringify({
      holder,
      mode: 'dev',
      acquiredAt: '2026-10-01T08:00:00.000Z',
      branches: {},
      state: 'up',
      pid: null,
      containers: ['trade-imports-frontend-1'],
      ...fields
    })
  )
}

describe('tim docker lease acquire', () => {
  test('starts a stack that is down and leases it to the holder', async () => {
    const run = await runTim(['acquire', '--holder', HOLDER, '--json'])

    expect({
      exitCode: run.exitCode,
      result: envelopeOf(run).result,
      up: existsSync(statePath()),
      lease: JSON.parse(readFileSync(leasePath(), 'utf8')).holder
    }).toEqual({
      exitCode: 0,
      result: expect.objectContaining({ acquired: true, started: true }),
      up: true,
      lease: HOLDER
    })
  })

  test('exits 1 with STACK_HELD and the holder when another holder has the stack', async () => {
    writeFileSync(statePath(), 'up\n')
    writeLease('ibl-20261001T080000Z inc-001 consistency')

    const run = await runTim(['acquire', '--holder', HOLDER, '--json'])

    expect({
      exitCode: run.exitCode,
      code: envelopeOf(run).errors[0].code,
      holder: envelopeOf(run).result.holder
    }).toEqual({
      exitCode: 1,
      code: 'STACK_HELD',
      holder: 'ibl-20261001T080000Z inc-001 consistency'
    })
  })

  test('refuses --domain and --for-workarea together, and starts nothing', async () => {
    const run = await runTim([
      'acquire',
      '--holder',
      HOLDER,
      '--domain',
      'plants',
      '--for-workarea',
      'shared/theme',
      '--json'
    ])

    expect({
      exitCode: run.exitCode,
      code: envelopeOf(run).errors[0].code,
      message: envelopeOf(run).errors[0].message,
      calls: stackCalls()
    }).toEqual({
      exitCode: 2,
      code: 'USAGE',
      message:
        'Name the domains with --domain, or let --for-workarea work them out. Not both.',
      calls: []
    })
  })

  test('refuses to run without a holder', async () => {
    const run = await runTim(['acquire'])

    expect({ exitCode: run.exitCode, stderr: run.stderr.trim() }).toEqual({
      exitCode: 2,
      stderr:
        'Name the holder with --holder, such as the build run’s id, "ibl-20261001T090000Z".'
    })
  })
})

describe('tim docker lease acquire in the background', () => {
  const resultFile = () => join(workspace, 'logs', 'lease-acquire-result.json')

  const runGateWait = (resultPath) =>
    execa(
      'node',
      [cliPath, 'build', 'gate-wait', resultPath, '--seconds', '30', '--json'],
      { reject: false }
    )

  test('returns before the stack is up, and gate-wait prints the acquire’s own result once it has taken the lease', async () => {
    const start = await runTim([
      'acquire',
      '--holder',
      HOLDER,
      '--json',
      '--result',
      resultFile(),
      '--detach'
    ])
    const resultWhenStarted = existsSync(resultFile())

    const wait = await runGateWait(resultFile())

    expect({
      startExitCode: start.exitCode,
      started: envelopeOf(start).result,
      resultWhenStarted,
      waitExitCode: wait.exitCode,
      acquired: envelopeOf(wait).result.acquired,
      lease: leaseOnDisk().holder
    }).toEqual({
      startExitCode: 0,
      started: {
        detached: true,
        pid: expect.any(Number),
        result: resultFile()
      },
      resultWhenStarted: false,
      waitExitCode: 0,
      acquired: true,
      lease: HOLDER
    })
  })

  test('writes a refusal to the result file as well as printing it', async () => {
    writeFileSync(statePath(), 'up\n')
    writeLease('ibl-20261001T080000Z inc-001 consistency')

    const run = await runTim([
      'acquire',
      '--holder',
      HOLDER,
      '--json',
      '--result',
      resultFile()
    ])

    expect(JSON.parse(readFileSync(resultFile(), 'utf8'))).toEqual(
      envelopeOf(run)
    )
    expect(envelopeOf(run).errors[0].code).toBe('STACK_HELD')
  })

  test('refuses --detach without --result, and starts nothing', async () => {
    const run = await runTim([
      'acquire',
      '--holder',
      HOLDER,
      '--detach',
      '--json'
    ])

    expect({
      exitCode: run.exitCode,
      message: envelopeOf(run).errors[0].message,
      calls: stackCalls()
    }).toEqual({
      exitCode: 2,
      message:
        'Name the file the acquire writes its result to with --result, so you can wait for it with tim build gate-wait.',
      calls: []
    })
  })
})

describe('tim docker lease release', () => {
  test('takes down the stack the holder started and clears the lease', async () => {
    writeFileSync(statePath(), 'up\n')
    writeLease(HOLDER)

    const run = await runTim(['release', '--holder', HOLDER])

    expect({
      exitCode: run.exitCode,
      stdout: run.stdout.trim(),
      up: existsSync(statePath()),
      lease: existsSync(leasePath())
    }).toEqual({
      exitCode: 0,
      stdout: `Took the workspace stack down and cleared the lease "${HOLDER}" held.`,
      up: false,
      lease: false
    })
  })

  test('exits 1 with NOT_HOLDER for a lease somebody else holds', async () => {
    writeFileSync(statePath(), 'up\n')
    writeLease('ibl-20261001T080000Z inc-001 consistency')

    const run = await runTim(['release', '--holder', HOLDER, '--json'])

    expect({
      exitCode: run.exitCode,
      code: envelopeOf(run).errors[0].code,
      up: existsSync(statePath())
    }).toEqual({ exitCode: 1, code: 'NOT_HOLDER', up: true })
  })
})

describe('tim docker lease logs', () => {
  const logText = (path) => readFileSync(path, 'utf8')

  const devStartLog = (root) =>
    [
      '$ tim docker dev',
      `# in ${root}`,
      '',
      'Profiles: database infrastructure servicebus stubs backend frontend',
      '  stub:            built (source)',
      `started in ${root}`,
      ''
    ].join('\n')

  test('acquire writes the output of starting the stack to workareas/stack-logs in the workspace', async () => {
    await runTim(['acquire', '--holder', HOLDER])

    expect(logText(join(stackLogsOf(workspace), 'lease-acquire.log'))).toBe(
      devStartLog(workspace)
    )
  })

  test('release writes the tim docker down output to workareas/stack-logs in the workspace', async () => {
    writeFileSync(statePath(), 'up\n')
    writeLease(HOLDER)

    await runTim(['release', '--holder', HOLDER])

    expect(logText(join(stackLogsOf(workspace), 'lease-release.log'))).toBe(
      [
        '$ tim docker down',
        `# in ${workspace}`,
        '',
        'Tearing down stack...',
        ''
      ].join('\n')
    )
  })

  test('two clones write their logs in their own workspaces and share one lease file', async () => {
    const otherClone = makeWorkspace()
    workspacesMade.push(otherClone)

    await runTim(['acquire', '--holder', HOLDER])
    await runTim(['release', '--holder', HOLDER])
    await runTim(['acquire', '--holder', HOLDER], { root: otherClone })

    expect({
      firstClone: logText(join(stackLogsOf(workspace), 'lease-acquire.log')),
      otherClone: logText(join(stackLogsOf(otherClone), 'lease-acquire.log')),
      leaseHeldFrom: leaseOnDisk().workspace
    }).toEqual({
      firstClone: devStartLog(workspace),
      otherClone: devStartLog(otherClone),
      leaseHeldFrom: otherClone
    })
  })

  test('--logs writes the log to the folder given and nothing to workareas/stack-logs', async () => {
    const givenFolder = join(workspace, 'run-logs')

    await runTim(['acquire', '--holder', HOLDER, '--logs', givenFolder])

    expect({
      given: logText(join(givenFolder, 'lease-acquire.log')),
      stackLogsWritten: existsSync(stackLogsOf(workspace))
    }).toEqual({
      given: devStartLog(workspace),
      stackLogsWritten: false
    })
  })
})

describe('tim docker lease status', () => {
  test('says the stack is up with nobody holding it', async () => {
    writeFileSync(statePath(), 'up\n')

    const run = await runTim(['status'])

    expect(run.stdout.trim()).toBe(
      `The workspace stack is up (1 container, started from ${workspace}). Nobody holds a lease on it, so somebody started it by hand.`
    )
  })

  test('says the stack is in perf mode and which profile its stubs run', async () => {
    writeFileSync(statePath(), 'up\n')
    writeLease('perf', { mode: 'perf', stubProfile: 'sla' })

    const run = await runTim(['status'])

    expect(run.stdout.trim()).toBe(
      `The workspace stack is up (1 container, started from ${workspace}). It is leased to "perf" (perf mode, stubs on sla, since 2026-10-01T08:00:00.000Z).`
    )
  })

  test('gives the clone that started the running stack as workspace in --json', async () => {
    writeFileSync(statePath(), 'up\n')

    const run = await runTim(['status', '--json'])

    expect(envelopeOf(run).result.workspace).toBe(workspace)
  })

  test('gives no workspace while the stack is down', async () => {
    const run = await runTim(['status', '--json'])

    expect({
      workspace: envelopeOf(run).result.workspace,
      up: envelopeOf(run).result.up
    }).toEqual({ workspace: null, up: false })
  })
})

describe('tim docker lease with the same holder name from another clone', () => {
  const otherClone = '/clones/trade-imports-workspace-a'

  test('acquire exits 1 with STACK_HELD and leaves the stack alone', async () => {
    writeFileSync(statePath(), 'up\n')
    writeLease(HOLDER, { workspace: otherClone })

    const run = await runTim(['acquire', '--holder', HOLDER, '--json'])

    expect({
      exitCode: run.exitCode,
      code: envelopeOf(run).errors[0].code,
      message: envelopeOf(run).errors[0].message,
      calls: stackCalls()
    }).toEqual({
      exitCode: 1,
      code: 'STACK_HELD',
      message: expect.stringContaining(`from another clone, ${otherClone}`),
      calls: []
    })
  })

  test('acquire --force reuses the stack', async () => {
    writeFileSync(statePath(), 'up\n')
    writeLease(HOLDER, { workspace: otherClone })

    const run = await runTim([
      'acquire',
      '--holder',
      HOLDER,
      '--force',
      '--json'
    ])

    expect({
      exitCode: run.exitCode,
      reused: envelopeOf(run).result.reused
    }).toEqual({ exitCode: 0, reused: true })
  })

  test('release exits 1 with NOT_HOLDER and leaves the stack up', async () => {
    writeFileSync(statePath(), 'up\n')
    writeLease(HOLDER, { workspace: otherClone })

    const run = await runTim(['release', '--holder', HOLDER, '--json'])

    expect({
      exitCode: run.exitCode,
      code: envelopeOf(run).errors[0].code,
      up: existsSync(statePath())
    }).toEqual({ exitCode: 1, code: 'NOT_HOLDER', up: true })
  })

  test('release --force takes the stack down and clears the lease', async () => {
    writeFileSync(statePath(), 'up\n')
    writeLease(HOLDER, { workspace: otherClone })

    const run = await runTim(['release', '--holder', HOLDER, '--force'])

    expect({
      exitCode: run.exitCode,
      up: existsSync(statePath()),
      lease: existsSync(leasePath())
    }).toEqual({ exitCode: 0, up: false, lease: false })
  })
})

describe('tim docker lease acquire --mode perf', () => {
  test('is accepted', async () => {
    const run = await runTim([
      'acquire',
      '--holder',
      HOLDER,
      '--mode',
      'perf',
      '--json'
    ])

    expect({ exitCode: run.exitCode, mode: leaseOnDisk().mode }).toEqual({
      exitCode: 0,
      mode: 'perf'
    })
  })
})

describe('tim docker perf', () => {
  test('starts the stack with --perf and leases it to "perf <this clone>" in perf mode', async () => {
    const run = await runDocker(['perf'])

    expect({
      exitCode: run.exitCode,
      stdout: run.stdout.trim(),
      calls: stackCalls(),
      lease: leaseOnDisk()
    }).toEqual({
      exitCode: 0,
      stdout: `Started the workspace stack in perf mode, with both stubs on the sla latency profile, and leased it to "perf ${workspace}". Release it with tim docker lease release --holder "perf ${workspace}".`,
      calls: ['tim docker up --perf STUB_PROFILE='],
      lease: expect.objectContaining({
        holder: `perf ${workspace}`,
        mode: 'perf',
        stubProfile: 'sla'
      })
    })
  })

  test('takes the holder from --holder', async () => {
    await runDocker(['perf', '--holder', HOLDER])

    expect(leaseOnDisk().holder).toBe(HOLDER)
  })

  test('passes STUB_PROFILE to the stack and records it', async () => {
    await runDocker(['perf'], { env: { STUB_PROFILE: 'zero-delay' } })

    expect({
      calls: stackCalls(),
      stubProfile: leaseOnDisk().stubProfile
    }).toEqual({
      calls: ['tim docker up --perf STUB_PROFILE=zero-delay'],
      stubProfile: 'zero-delay'
    })
  })

  test('refuses an unknown STUB_PROFILE before starting anything', async () => {
    const run = await runDocker(['perf'], { env: { STUB_PROFILE: 'fast' } })

    expect({
      exitCode: run.exitCode,
      stderr: run.stderr.trim(),
      up: existsSync(statePath()),
      lease: existsSync(leasePath())
    }).toEqual({
      exitCode: 2,
      stderr: 'STUB_PROFILE must be zero-delay or sla, not "fast".',
      up: false,
      lease: false
    })
  })

  test('exits 1 with STACK_HELD when a build holds the stack', async () => {
    writeFileSync(statePath(), 'up\n')
    writeLease('ibl-20261001T080000Z inc-001 consistency')

    const run = await runDocker(['perf', '--json'])

    expect({
      exitCode: run.exitCode,
      code: envelopeOf(run).errors[0].code,
      holder: envelopeOf(run).result.holder,
      calls: stackCalls()
    }).toEqual({
      exitCode: 1,
      code: 'STACK_HELD',
      holder: 'ibl-20261001T080000Z inc-001 consistency',
      calls: []
    })
  })
})
