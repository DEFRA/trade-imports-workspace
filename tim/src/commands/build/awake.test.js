import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { envelopeOf, runTim } from '../../test-support/tim-cli.js'
import { renderAwakeText } from './awake.js'

let sandbox

beforeEach(() => {
  sandbox = mkdtempSync(join(tmpdir(), 'tim-build-awake-'))
})

afterEach(() => {
  rmSync(sandbox, { recursive: true, force: true })
})

const pathWithWaitingCaffeinate = () => {
  const bin = join(sandbox, 'bin')
  mkdirSync(bin)
  writeFileSync(join(bin, 'caffeinate'), '#!/bin/sh\nexec sleep 30\n')
  chmodSync(join(bin, 'caffeinate'), 0o755)
  return `${bin}:${process.env.PATH}`
}

describe('tim build awake', () => {
  test('Should release the hold it took, removing the file that records it', async () => {
    const env = { PATH: pathWithWaitingCaffeinate() }
    const file = join(sandbox, 'logs', 'awake.json')

    const hold = await runTim(['build', 'awake', file, '--json'], { env })
    const release = await runTim(
      ['build', 'awake', file, '--release', '--json'],
      { env }
    )

    expect({
      holdExit: hold.exitCode,
      releaseExit: release.exitCode,
      released: envelopeOf(release).result.released,
      file: existsSync(file)
    }).toEqual({
      holdExit: 0,
      releaseExit: 0,
      released: process.platform === 'darwin',
      file: false
    })
  })

  test('Should say nothing was released when no hold is recorded', async () => {
    const run = await runTim([
      'build',
      'awake',
      join(sandbox, 'none.json'),
      '--release'
    ])

    expect({ exitCode: run.exitCode, stdout: run.stdout.trim() }).toEqual({
      exitCode: 0,
      stdout: 'Nothing was holding the machine awake.'
    })
  })

  test('Should refuse a hold longer than 720 minutes, and hold nothing', async () => {
    const file = join(sandbox, 'awake.json')

    const run = await runTim([
      'build',
      'awake',
      file,
      '--minutes',
      '721',
      '--json'
    ])

    expect({
      exitCode: run.exitCode,
      message: envelopeOf(run).errors[0].message,
      file: existsSync(file)
    }).toEqual({
      exitCode: 2,
      message: '--minutes must be 720 or fewer.',
      file: false
    })
  })
})

describe('#renderAwakeText', () => {
  test('Should say until when the machine is held awake', () => {
    expect(
      renderAwakeText({ held: true, pid: 1, until: '2026-12-15T13:00:00.000Z' })
    ).toBe(
      'Holding the machine awake until 2026-12-15T13:00:00.000Z, or until you run this again with --release.'
    )
  })

  test('Should give the reason when nothing is held', () => {
    expect(
      renderAwakeText({
        held: false,
        reason: 'Only a Mac needs holding awake.'
      })
    ).toBe('Only a Mac needs holding awake.')
  })
})
