import { describe, test, expect, afterEach } from 'vitest'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { execa } from 'execa'
import {
  clearDetachedResult,
  recordDetachedProcess,
  waitForDetachedResult,
  writeDetachedResult
} from './detached-result.js'

const pidOfEndedProcess = async () => {
  const ended = execa('node', ['-e', ''])
  await ended
  return ended.pid
}

let folder

afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
})

const seedFolder = () => {
  folder = mkdtempSync(join(tmpdir(), 'tim-detached-result-'))
  return join(folder, 'nested', 'gate-result.json')
}

describe('detached result file', () => {
  test('a written result is what the wait returns', async () => {
    const resultPath = seedFolder()
    writeDetachedResult(resultPath, { ok: true, result: { green: true } })

    const wait = await waitForDetachedResult({ resultPath, seconds: 1 })

    expect(wait).toEqual({
      state: 'finished',
      envelope: { ok: true, result: { green: true } }
    })
  })

  test('the wait says the run is still going when no result arrives in time', async () => {
    const resultPath = seedFolder()

    const wait = await waitForDetachedResult({
      resultPath,
      seconds: 0.05,
      pollIntervalMs: 10
    })

    expect(wait).toEqual({ state: 'running' })
  })

  test('the wait picks up a result written while it waits', async () => {
    const resultPath = seedFolder()
    setTimeout(() => writeDetachedResult(resultPath, { ok: false }), 50)

    const wait = await waitForDetachedResult({
      resultPath,
      seconds: 5,
      pollIntervalMs: 10
    })

    expect(wait).toEqual({ state: 'finished', envelope: { ok: false } })
  })

  test('the wait says the run died, at once, when its recorded process has gone with no result', async () => {
    const resultPath = seedFolder()
    recordDetachedProcess(resultPath, await pidOfEndedProcess())
    const startedAt = Date.now()

    const wait = await waitForDetachedResult({
      resultPath,
      seconds: 5,
      pollIntervalMs: 10
    })

    expect({ wait, returnedEarly: Date.now() - startedAt < 1000 }).toEqual({
      wait: { state: 'died' },
      returnedEarly: true
    })
  })

  test('the wait keeps waiting while the recorded process is still running', async () => {
    const resultPath = seedFolder()
    recordDetachedProcess(resultPath, process.pid)

    const wait = await waitForDetachedResult({
      resultPath,
      seconds: 0.05,
      pollIntervalMs: 10
    })

    expect(wait).toEqual({ state: 'running' })
  })

  test('a result the run wrote before its process ended is what the wait returns', async () => {
    const resultPath = seedFolder()
    recordDetachedProcess(resultPath, await pidOfEndedProcess())
    writeDetachedResult(resultPath, { ok: true, result: { green: true } })

    const wait = await waitForDetachedResult({ resultPath, seconds: 1 })

    expect(wait).toEqual({
      state: 'finished',
      envelope: { ok: true, result: { green: true } }
    })
  })

  test('clearing removes an earlier result and leaves no part file behind', () => {
    const resultPath = seedFolder()
    writeDetachedResult(resultPath, { ok: true })

    clearDetachedResult(resultPath)

    expect({
      result: existsSync(resultPath),
      part: existsSync(`${resultPath}.part`)
    }).toEqual({ result: false, part: false })
  })

  test('clearing a result that is not there does nothing', () => {
    const resultPath = seedFolder()
    writeFileSync(join(folder, 'other.txt'), 'kept\n')

    clearDetachedResult(resultPath)

    expect(existsSync(join(folder, 'other.txt'))).toBe(true)
  })
})
