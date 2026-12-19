import { describe, test, expect } from 'vitest'
import { execa } from 'execa'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const cliPath = join(here, '..', '..', 'cli.js')

describe('tim prototype --help', () => {
  test('lists exactly the setup, handoff, snapshot, copy, move, take-theirs, not-built-yet, real-changes and words subcommands', async () => {
    const { stdout } = await execa('node', [cliPath, 'prototype', '--help'], {
      reject: false
    })

    const commandsSection = stdout.split('Commands:')[1]
    const subcommands = commandsSection
      .split('\n')
      .filter((line) => /^ {2}\S/.test(line))
      .map((line) => line.trim().split(/[ |]/)[0])
      .filter((name) => name !== 'help')
    expect(subcommands.sort()).toEqual([
      'copy',
      'handoff',
      'move',
      'not-built-yet',
      'real-changes',
      'setup',
      'snapshot',
      'take-theirs',
      'words'
    ])
  })
})
