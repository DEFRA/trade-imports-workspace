import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { waitForDetachedResult } from './detached-result.js'
import { startDetached } from './detach.js'

let sandbox

beforeEach(() => {
  sandbox = mkdtempSync(join(tmpdir(), 'tim-detach-'))
})

afterEach(() => {
  rmSync(sandbox, { recursive: true, force: true })
})

const scriptPrintingItsArguments = () => {
  const script = join(sandbox, 'print-arguments.mjs')
  writeFileSync(
    script,
    [
      "import { writeFileSync } from 'node:fs'",
      'const [resultPath, ...rest] = process.argv.slice(2)',
      'console.log(rest.join(" "))',
      'writeFileSync(resultPath, JSON.stringify({ ok: true, result: rest }))'
    ].join('\n')
  )
  return script
}

describe('#startDetached', () => {
  test('runs the command again in the background without --detach, recording its process and output beside the result', async () => {
    const resultPath = join(sandbox, 'logs', 'result.json')
    const argv = [
      'node',
      scriptPrintingItsArguments(),
      resultPath,
      'lease',
      '--detach',
      'acquire'
    ]

    const pid = startDetached({ resultPath, argv })
    const wait = await waitForDetachedResult({ resultPath, seconds: 10 })

    expect({
      wait,
      recordedPid: readFileSync(`${resultPath}.pid`, 'utf8'),
      output: readFileSync(`${resultPath}.out`, 'utf8')
    }).toEqual({
      wait: {
        state: 'finished',
        envelope: { ok: true, result: ['lease', 'acquire'] }
      },
      recordedPid: `${pid}\n`,
      output: 'lease acquire\n'
    })
  })
})
