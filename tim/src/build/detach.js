import { spawn } from 'node:child_process'
import { mkdirSync, openSync } from 'node:fs'
import { dirname } from 'node:path'
import { recordDetachedProcess } from './detached-result.js'

/**
 * Starts this tim command again in its own background process, without
 * `--detach`, and returns at once. The process keeps running when the shell
 * that started it ends: its output goes to `<resultPath>.out`, and its process
 * id is recorded beside the result file so `tim build gate-wait` can tell a
 * run that died from one still going.
 *
 * @param {object} args
 * @param {string} args.resultPath - The file the background run writes its JSON result to
 * @param {string[]} [args.argv] - The command line to run again, as `process.argv`
 * @param {string} [args.execPath] - The Node binary to run it with
 * @returns {number} The background process's id
 */
export const startDetached = ({
  resultPath,
  argv = process.argv,
  execPath = process.execPath
}) => {
  mkdirSync(dirname(resultPath), { recursive: true })
  const output = openSync(`${resultPath}.out`, 'w')
  const commandArguments = argv
    .slice(1)
    .filter((argument) => argument !== '--detach')
  const child = spawn(execPath, commandArguments, {
    detached: true,
    stdio: ['ignore', output, output]
  })
  recordDetachedProcess(resultPath, child.pid)
  child.unref()
  return child.pid
}
