import { execa } from 'execa'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, test } from 'vitest'
import { recordTimStackRun } from '../../test-support/fake-docker.js'

const composeCallsIn = ({ sequence, concurrent }) =>
  [...sequence, ...concurrent]
    .filter(({ tool, args }) => tool === 'docker' && args[0] === 'compose')
    .map(({ args }) => args)

const here = dirname(fileURLToPath(import.meta.url))
const cliPath = join(here, '..', '..', 'cli.js')

const runTim = (args) =>
  execa('node', [cliPath, ...args], { reject: false, all: true })

describe('tim docker domain list', () => {
  test('Should name every domain and how many services it starts', async () => {
    const run = await runTim(['docker', 'domain', 'list'])

    expect(
      run.stdout.split('\n').filter((line) => !line.startsWith(' '))
    ).toEqual([
      'animals (15)',
      'ins-administration (7)',
      'ins-administration-animals (13)',
      'ins-administration-animals-dlq (8)',
      'ins-administration-plants (10)',
      'ins (17)',
      'plants (10)'
    ])
  })

  test('Should give each domain its services in --json', async () => {
    const run = await runTim(['docker', 'domain', 'list', '--json'])
    const envelope = JSON.parse(run.stdout.split('\n').at(-1))

    expect({
      ok: envelope.ok,
      plants: envelope.result.find(({ domain }) => domain === 'plants').services
    }).toEqual({
      ok: true,
      plants: [
        'floci',
        'floci-init',
        'mongodb',
        'redis',
        'trade-imports-address-book',
        'trade-imports-defra-id-stub',
        'trade-imports-plants-backend',
        'trade-imports-plants-frontend',
        'trade-imports-reference-data',
        'trade-imports-stub'
      ]
    })
  })
})

describe('tim docker domain verify', () => {
  test('Should refuse a domain it does not know, and name the ones it does', async () => {
    const run = await runTim(['docker', 'domain', 'verify', 'germinal'])

    expect({
      exitCode: run.exitCode,
      mentionsDomains: run.all.includes('plants')
    }).toEqual({
      exitCode: 1,
      mentionsDomains: true
    })
  })

  test('Should refuse to start while a stack is already up, and start nothing', async () => {
    const run = await recordTimStackRun(['domain', 'verify', 'plants'], {
      fake: {
        runningContainers: ['trade-imports-mongodb-1', 'trade-imports-mssql-1']
      }
    })

    expect({
      exitCode: run.exitCode,
      stderr: run.stderr,
      composeCalls: composeCallsIn(run)
    }).toEqual({
      exitCode: 1,
      stderr:
        'error: The workspace stack is already up (2 running containers). Services outside the domain would answer its specs, so the run would prove nothing. Run tim docker down, which wipes its data, then verify again.\n',
      composeCalls: []
    })
  })

  test('Should start the domain stack when no stack is up', async () => {
    const run = await recordTimStackRun(['domain', 'verify', 'plants'])

    expect(composeCallsIn(run).some((args) => args.includes('up'))).toBe(true)
  })

  test('Should say in --help that it takes the stack up and down itself', async () => {
    const run = await runTim(['docker', 'domain', 'verify', '--help'])

    expect(run.stdout.replace(/\s+/g, ' ')).toContain('no lease may be held')
  })
})
