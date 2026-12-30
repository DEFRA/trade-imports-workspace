import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  chmodSync,
  rmSync,
  readFileSync,
  existsSync
} from 'node:fs'
import { once } from 'node:events'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  holdSystemAwake,
  keepAwakeCommand,
  keepSystemAwakeWhile,
  releaseSystemAwake
} from './keep-awake.js'

let sandbox

beforeEach(() => {
  sandbox = mkdtempSync(join(tmpdir(), 'tim-keep-awake-'))
})

afterEach(() => {
  rmSync(sandbox, { recursive: true, force: true })
})

const binWithRecordingCaffeinate = () => {
  const bin = join(sandbox, 'bin')
  const recorded = join(sandbox, 'caffeinate-args')
  mkdirSync(bin)
  writeFileSync(join(bin, 'caffeinate'), `#!/bin/sh\necho "$@" > ${recorded}\n`)
  chmodSync(join(bin, 'caffeinate'), 0o755)
  return { env: { PATH: `${bin}:/bin:/usr/bin` }, recorded }
}

describe('#keepAwakeCommand', () => {
  test('holds a Mac out of idle and system sleep until the process ends', () => {
    expect(keepAwakeCommand({ pid: 4242, platform: 'darwin' })).toEqual({
      command: 'caffeinate',
      args: ['-s', '-i', '-w', '4242']
    })
  })

  test('holds a Mac for a number of seconds when given no process', () => {
    expect(keepAwakeCommand({ seconds: 600, platform: 'darwin' })).toEqual({
      command: 'caffeinate',
      args: ['-s', '-i', '-t', '600']
    })
  })

  test('has no command on Linux', () => {
    expect(keepAwakeCommand({ pid: 4242, platform: 'linux' })).toBeNull()
  })
})

describe('#keepSystemAwakeWhile', () => {
  test('starts caffeinate waiting on the given process on a Mac', async () => {
    const { env, recorded } = binWithRecordingCaffeinate()

    const holder = keepSystemAwakeWhile({ pid: 4242, platform: 'darwin', env })
    await once(holder, 'exit')

    expect(readFileSync(recorded, 'utf8')).toBe('-s -i -w 4242\n')
  })

  test('starts nothing on Linux', () => {
    const { env, recorded } = binWithRecordingCaffeinate()

    const holder = keepSystemAwakeWhile({ pid: 4242, platform: 'linux', env })

    expect(holder).toBeNull()
    expect(existsSync(recorded)).toBe(false)
  })

  test('says why when caffeinate cannot start, and carries on', async () => {
    const emptyBin = join(sandbox, 'empty')
    mkdirSync(emptyBin)
    const warnings = []

    const holder = keepSystemAwakeWhile({
      pid: 4242,
      platform: 'darwin',
      env: { PATH: emptyBin },
      warn: (message) => warnings.push(message)
    })
    await new Promise((resolve) => holder.on('close', resolve))

    expect(warnings).toEqual([
      "Can't stop the machine sleeping while process 4242 runs: spawn caffeinate ENOENT. A machine that sleeps freezes the stack and every test running against it."
    ])
  })
})

const binWithWaitingCaffeinate = () => {
  const bin = join(sandbox, 'bin')
  const recorded = join(sandbox, 'caffeinate-args')
  mkdirSync(bin)
  writeFileSync(
    join(bin, 'caffeinate'),
    `#!/bin/sh\necho "$@" > ${recorded}.partial\nmv ${recorded}.partial ${recorded}\nexec sleep 30\n`
  )
  chmodSync(join(bin, 'caffeinate'), 0o755)
  return { env: { PATH: `${bin}:/bin:/usr/bin` }, recorded }
}

const isRunning = (pid) => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

const pause = () => new Promise((resolve) => setTimeout(resolve, 50))

const waitUntil = async (condition) => {
  const deadline = Date.now() + 5000
  while (!condition()) {
    if (Date.now() > deadline) return false
    await pause()
  }
  return true
}

describe('#holdSystemAwake', () => {
  const NOW = Date.parse('2026-12-15T09:00:00.000Z')

  test('holds a Mac awake for the minutes given and records the hold in the file', async () => {
    const { env, recorded } = binWithWaitingCaffeinate()
    const file = join(sandbox, 'logs', 'awake.json')

    const hold = await holdSystemAwake({
      file,
      minutes: 240,
      platform: 'darwin',
      env,
      now: () => NOW
    })
    await waitUntil(() => existsSync(recorded))
    const recordedHold = JSON.parse(readFileSync(file, 'utf8'))
    releaseSystemAwake({ file, now: () => NOW })

    expect({
      hold,
      args: readFileSync(recorded, 'utf8'),
      recordedHold
    }).toEqual({
      hold: {
        held: true,
        pid: expect.any(Number),
        until: '2026-12-15T13:00:00.000Z'
      },
      args: '-s -i -t 14400\n',
      recordedHold: { pid: hold.pid, until: '2026-12-15T13:00:00.000Z' }
    })
  })

  test('holds nothing on Linux and writes no file', async () => {
    const file = join(sandbox, 'awake.json')

    const hold = await holdSystemAwake({
      file,
      minutes: 240,
      platform: 'linux'
    })

    expect({ hold, file: existsSync(file) }).toEqual({
      hold: { held: false, reason: 'Only a Mac needs holding awake.' },
      file: false
    })
  })

  test('says why when caffeinate cannot start, and writes no file', async () => {
    const emptyBin = join(sandbox, 'empty')
    mkdirSync(emptyBin)
    const file = join(sandbox, 'awake.json')

    const hold = await holdSystemAwake({
      file,
      minutes: 240,
      platform: 'darwin',
      env: { PATH: emptyBin }
    })

    expect({ hold, file: existsSync(file) }).toEqual({
      hold: {
        held: false,
        reason: "Can't stop the machine sleeping: spawn caffeinate ENOENT."
      },
      file: false
    })
  })
})

describe('#releaseSystemAwake', () => {
  test('stops the hold and removes its file', async () => {
    const { env } = binWithWaitingCaffeinate()
    const file = join(sandbox, 'awake.json')
    const hold = await holdSystemAwake({
      file,
      minutes: 240,
      platform: 'darwin',
      env
    })

    const release = releaseSystemAwake({ file })

    expect({
      release,
      stopped: await waitUntil(() => !isRunning(hold.pid)),
      file: existsSync(file)
    }).toEqual({
      release: { released: true, pid: hold.pid },
      stopped: true,
      file: false
    })
  })

  test('leaves the process alone once the hold’s time is up, since another process may have its id by then', async () => {
    const { env } = binWithWaitingCaffeinate()
    const file = join(sandbox, 'awake.json')
    const hold = await holdSystemAwake({
      file,
      minutes: 1,
      platform: 'darwin',
      env
    })

    const release = releaseSystemAwake({
      file,
      now: () => Date.now() + 2 * 60 * 1000
    })
    const stillRunning = isRunning(hold.pid)
    process.kill(hold.pid, 'SIGTERM')

    expect({ release, stillRunning, file: existsSync(file) }).toEqual({
      release: { released: true, pid: hold.pid },
      stillRunning: true,
      file: false
    })
  })

  test('says nothing was released when the file records no hold', () => {
    expect(releaseSystemAwake({ file: join(sandbox, 'none.json') })).toEqual({
      released: false,
      pid: null
    })
  })
})
