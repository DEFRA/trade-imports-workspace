import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const holdFlags = ({ pid, seconds }) =>
  pid === undefined ? ['-t', String(seconds)] : ['-w', String(pid)]

export const keepAwakeCommand = ({
  pid,
  seconds,
  platform = process.platform
}) =>
  platform === 'darwin'
    ? {
        command: 'caffeinate',
        args: ['-s', '-i', ...holdFlags({ pid, seconds })]
      }
    : null

const writeToStderr = (message) => process.stderr.write(`${message}\n`)

/**
 * Stops a Mac sleeping, idle or scheduled, until the given process ends. Does
 * nothing on another platform. When the command cannot start, it writes why to
 * `warn` and the caller carries on.
 *
 * @param {{ pid?: number, platform?: string, env?: NodeJS.ProcessEnv, warn?: (message: string) => void }} [options]
 * @returns {import('node:child_process').ChildProcess | null} the process holding the machine awake
 */
export const keepSystemAwakeWhile = ({
  pid = process.pid,
  platform = process.platform,
  env = process.env,
  warn = writeToStderr
} = {}) => {
  const keepAwake = keepAwakeCommand({ pid, platform })
  if (!keepAwake) return null
  const holder = spawn(keepAwake.command, keepAwake.args, {
    detached: true,
    stdio: 'ignore',
    env
  })
  holder.on('error', (error) =>
    warn(
      `Can't stop the machine sleeping while process ${pid} runs: ${error.message}. A machine that sleeps freezes the stack and every test running against it.`
    )
  )
  holder.unref()
  return holder
}

const readHold = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

const stopHolder = (pid) => {
  try {
    process.kill(pid, 'SIGTERM')
  } catch (error) {
    if (error.code !== 'ESRCH') throw error
  }
}

/**
 * Ends a hold `holdSystemAwake` recorded in `file`, and removes the file. A
 * hold whose time is up has ended by itself, so its process id is left alone:
 * another process may have it by now.
 *
 * @param {{ file: string, now?: () => number }} options
 * @returns {{ released: boolean, pid: number | null }} released is false when the file records no hold
 */
export const releaseSystemAwake = ({ file, now = Date.now }) => {
  const hold = readHold(file)
  if (!hold) return { released: false, pid: null }
  if (now() < Date.parse(hold.until)) stopHolder(hold.pid)
  rmSync(file, { force: true })
  return { released: true, pid: hold.pid }
}

const holderStarted = (holder) =>
  new Promise((resolve) => {
    holder.once('spawn', () => resolve({ started: true }))
    holder.once('error', (error) => resolve({ started: false, error }))
  })

/**
 * Stops a Mac sleeping, idle or scheduled, from now until
 * `releaseSystemAwake` is called with the same file, or for `minutes` at
 * most. The hold is recorded in `file`; a hold already recorded there is
 * released first. Does nothing on another platform.
 *
 * @param {{ file: string, minutes: number, platform?: string, env?: NodeJS.ProcessEnv, now?: () => number }} options
 * @returns {Promise<{ held: boolean, pid?: number, until?: string, reason?: string }>}
 */
export const holdSystemAwake = async ({
  file,
  minutes,
  platform = process.platform,
  env = process.env,
  now = Date.now
}) => {
  releaseSystemAwake({ file, now })
  const seconds = Math.round(minutes * 60)
  const keepAwake = keepAwakeCommand({ seconds, platform })
  if (!keepAwake) {
    return { held: false, reason: 'Only a Mac needs holding awake.' }
  }
  const holder = spawn(keepAwake.command, keepAwake.args, {
    detached: true,
    stdio: 'ignore',
    env
  })
  holder.unref()
  const { started, error } = await holderStarted(holder)
  if (!started) {
    return {
      held: false,
      reason: `Can't stop the machine sleeping: ${error.message}.`
    }
  }
  const until = new Date(now() + seconds * 1000).toISOString()
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${JSON.stringify({ pid: holder.pid, until })}\n`)
  return { held: true, pid: holder.pid, until }
}
