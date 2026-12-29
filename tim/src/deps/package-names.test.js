import { describe, test, expect, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { packageNamesIn } from './package-names.js'

let folder

afterEach(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
  folder = undefined
})

const writeJson = (name, value) =>
  writeFileSync(join(folder, name), JSON.stringify(value))

describe('#packageNamesIn', () => {
  test("Should list every package the package.json's dependency fields declare", () => {
    folder = mkdtempSync(join(tmpdir(), 'tim-package-names-'))
    writeJson('package.json', {
      name: 'service',
      dependencies: { '@hapi/hapi': '^21.0.0' },
      devDependencies: { vitest: '^4.0.0' },
      optionalDependencies: { 'global-agent': '^3.0.0' },
      peerDependencies: { undici: '^7.0.0' }
    })

    const names = packageNamesIn(folder)

    expect(names).toEqual(['@hapi/hapi', 'global-agent', 'undici', 'vitest'])
  })

  test('Should list every package the package-lock.json installs, nested ones included', () => {
    folder = mkdtempSync(join(tmpdir(), 'tim-package-names-'))
    writeJson('package-lock.json', {
      lockfileVersion: 3,
      packages: {
        '': { name: 'service' },
        'node_modules/@hapi/wreck': {},
        'node_modules/@hapi/wreck/node_modules/undici': {}
      }
    })

    const names = packageNamesIn(folder)

    expect(names).toEqual(['@hapi/wreck', 'undici'])
  })

  test('Should list no package for a folder with neither file', () => {
    folder = mkdtempSync(join(tmpdir(), 'tim-package-names-'))

    const names = packageNamesIn(folder)

    expect(names).toEqual([])
  })
})
