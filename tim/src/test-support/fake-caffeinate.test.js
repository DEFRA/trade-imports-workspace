import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { binWithFakeCaffeinate } from './fake-caffeinate.js'

let sandbox

const waitUntilExists = async (file) => {
  const deadline = Date.now() + 5000
  while (!existsSync(file) && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
}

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
    const { env, recorded } = binWithFakeCaffeinate(sandbox, {
      keepsRunning: true
    })
    const caffeinate = spawn('caffeinate', ['-w', '4242'], { env })

    await waitUntilExists(recorded)
    const exited = await Promise.race([
      once(caffeinate, 'exit').then(() => true),
      new Promise((resolve) => setTimeout(() => resolve(false), 200))
    ])
    const args = readFileSync(recorded, 'utf8')
    caffeinate.kill('SIGTERM')

    expect({ exited, args }).toEqual({ exited: false, args: '-w 4242\n' })
  })
})
