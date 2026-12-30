import { join } from 'node:path'

/**
 * The command that runs `@playwright/test`'s own runner from a folder's
 * `node_modules`, never the `playwright` package npm hoisted beside it.
 *
 * @param {string} folder - The folder holding `node_modules`
 * @param {string[]} runnerArgs - Such as `['test', '--list']`
 * @returns {{command: string, args: string[]}}
 */
export const playwrightTestRunner = (folder, runnerArgs) => ({
  command: process.execPath,
  args: [
    join(folder, 'node_modules', '@playwright', 'test', 'cli.js'),
    ...runnerArgs
  ]
})
