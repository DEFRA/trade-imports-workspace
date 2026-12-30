import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { binWithFakeCaffeinate } from './fake-caffeinate.js'

let sandbox

beforeEach(() => {
  sandbox = mkdtempSync(join(tmpdir(), 'tim-fake-caffeinate-'))
})

afterEach(() => {
  rmSync(sandbox, { recursive: true, force: true })
})

describe('#binWithFakeCaffeinate', () => {
  test('puts a caffeinate on the PATH that records its arguments and exits', () => {
    const { env, recorded } = binWithFakeCaffeinate(sandbox)

    execFileSync('caffeinate', ['-s', '-i', '-t', '600'], { env })

    expect(readFileSync(recorded, 'utf8')).toBe('-s -i -t 600\n')
  })

  test('keeps running after it records its arguments when asked to', async () => {
    const { env } = binWithFakeCaffeinate(sandbox, { keepsRunning: true })
    const caffeinate = spawn('caffeinate', ['-w', '4242'], { env })

    const exited = await Promise.race([
      once(caffeinate, 'exit').then(() => true),
      new Promise((resolve) => setTimeout(() => resolve(false), 500))
    ])
    caffeinate.kill('SIGTERM')

    expect(exited).toBe(false)
  })
})
