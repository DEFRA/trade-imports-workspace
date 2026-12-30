import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Writes a fake `caffeinate` into `<dir>/bin`. It writes its arguments to a
 * partial file and renames it, so `recorded` only ever holds them whole.
 *
 * @param {string} dir - An empty temporary folder
 * @param {{ keepsRunning?: boolean }} [options] - `keepsRunning` keeps the
 *   fake running for 30 seconds after it records its arguments, instead of
 *   exiting
 * @returns {{ bin: string, recorded: string, env: { PATH: string } }} The
 *   fake's folder, the file its arguments land in, and an env whose `PATH`
 *   finds it first
 */
export const binWithFakeCaffeinate = (dir, { keepsRunning = false } = {}) => {
  const bin = join(dir, 'bin')
  const recorded = join(dir, 'caffeinate-args')
  const partial = `${recorded}.partial`
  const script = [
    '#!/bin/sh',
    `echo "$@" > ${partial}`,
    `mv ${partial} ${recorded}`,
    ...(keepsRunning ? ['exec sleep 30'] : [])
  ]
  mkdirSync(bin, { recursive: true })
  writeFileSync(join(bin, 'caffeinate'), `${script.join('\n')}\n`, {
    mode: 0o755
  })
  return { bin, recorded, env: { PATH: `${bin}:/bin:/usr/bin` } }
}
