import { describe, test, expect, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  defaultMachineConfigPath,
  machineWorkersFor,
  readMachineConfig,
  withMachineWorkers
} from './machine-config.js'

describe('#machineWorkersFor', () => {
  const machine = { workers: { 'repo-a/fit': 3 } }

  test('gives the count for a named repo and rung', () => {
    expect(machineWorkersFor(machine, 'repo-a', 'fit')).toBe(3)
  })

  test('gives nothing for a repo and rung the machine does not name', () => {
    expect(machineWorkersFor(machine, 'repo-b', 'fit')).toBeUndefined()
  })

  test('gives nothing when there is no machine config', () => {
    expect(machineWorkersFor(null, 'repo-a', 'fit')).toBeUndefined()
  })
})

let folder

afterEach(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
  folder = undefined
})

const fileWith = (text) => {
  folder = mkdtempSync(join(tmpdir(), 'tim-machine-config-'))
  const path = join(folder, 'machine.json')
  writeFileSync(path, text)
  return path
}

const fitRung = { repo: 'frontend', name: 'fit', phase: 'fit', refusal: null }

describe('#defaultMachineConfigPath', () => {
  test('Should prefer TIM_MACHINE_CONFIG, then the workspace config folder', () => {
    expect([
      defaultMachineConfigPath('/ws', {
        TIM_MACHINE_CONFIG: '/a/machine.json'
      }),
      defaultMachineConfigPath('/ws', {})
    ]).toEqual(['/a/machine.json', '/ws/config/machine.json'])
  })
})

describe('#readMachineConfig', () => {
  test('Should give null when this machine has no file', () => {
    folder = mkdtempSync(join(tmpdir(), 'tim-machine-config-'))

    expect(readMachineConfig(join(folder, 'machine.json'))).toBeNull()
  })

  test('Should name the file when it is not JSON', () => {
    const path = fileWith('{ workers: ')

    expect(() => readMachineConfig(path)).toThrow(`${path} is not valid JSON`)
  })

  test('Should read the settings with the path they came from', () => {
    const path = fileWith(
      JSON.stringify({ parallelRepos: 1, workers: { 'frontend/fit': 4 } })
    )

    expect(readMachineConfig(path)).toEqual({
      path,
      parallelRepos: 1,
      workers: { 'frontend/fit': 4 }
    })
  })
})

describe('#readMachineConfig e2e', () => {
  test('Should read where this machine runs its e2e rungs', () => {
    const path = fileWith(JSON.stringify({ e2e: 'ci' }))

    expect(readMachineConfig(path)).toEqual({ path, e2e: 'ci', workers: {} })
  })

  test('Should refuse an e2e setting the gate does not offer, naming the field', () => {
    const path = fileWith(JSON.stringify({ e2e: 'cloud' }))

    expect(() => readMachineConfig(path)).toThrow(
      'e2e: e2e must be one of: local, targeted, ci.'
    )
  })

  test('Should read targeted as an e2e setting', () => {
    const path = fileWith(JSON.stringify({ e2e: 'targeted' }))

    expect(readMachineConfig(path)).toEqual({
      path,
      e2e: 'targeted',
      workers: {}
    })
  })
})

describe('#withMachineWorkers', () => {
  test('Should give the named FIT rung its count and leave a refused one alone', () => {
    const machine = { workers: { 'frontend/fit': 4, 'tests/e2e': 3 } }
    const refusedE2e = {
      repo: 'tests',
      name: 'e2e',
      phase: 'e2e',
      refusal: 'not covered'
    }

    expect(
      withMachineWorkers([fitRung, refusedE2e], machine).map(
        ({ workers }) => workers ?? null
      )
    ).toEqual([4, null])
  })
})
