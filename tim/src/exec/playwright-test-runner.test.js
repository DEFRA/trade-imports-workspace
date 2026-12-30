import { describe, test, expect } from 'vitest'
import { join } from 'node:path'
import { playwrightTestRunner } from './playwright-test-runner.js'

describe('#playwrightTestRunner', () => {
  test("Should run @playwright/test's cli.js in the folder with this Node and the runner's arguments", () => {
    const folder = join('repos', 'tests')

    const runner = playwrightTestRunner(folder, ['test', '--list'])

    expect(runner).toEqual({
      command: process.execPath,
      args: [
        join(folder, 'node_modules', '@playwright', 'test', 'cli.js'),
        'test',
        '--list'
      ]
    })
  })
})
