import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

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
