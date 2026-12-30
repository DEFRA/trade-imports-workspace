import { describe, test, expect, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { declaredPackageNamesIn } from './package-names.js'

let folder

afterEach(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
  folder = undefined
})

const writeJson = (name, value) =>
  writeFileSync(join(folder, name), JSON.stringify(value))

describe('#declaredPackageNamesIn', () => {
  test("Should list every package the package.json's dependency fields declare", () => {
    folder = mkdtempSync(join(tmpdir(), 'tim-package-names-'))
    writeJson('package.json', {
      name: 'service',
      dependencies: { '@hapi/hapi': '^21.0.0' },
      devDependencies: { vitest: '^4.0.0' },
      optionalDependencies: { 'global-agent': '^3.0.0' },
      peerDependencies: { undici: '^7.0.0' }
    })

    const names = declaredPackageNamesIn(folder)

    expect(names).toEqual(['@hapi/hapi', 'global-agent', 'undici', 'vitest'])
  })

  test('Should list only what the package.json declares, not what the package-lock.json installs beneath it', () => {
    folder = mkdtempSync(join(tmpdir(), 'tim-package-names-'))
    writeJson('package.json', {
      name: 'service',
      devDependencies: { testcontainers: '^12.0.0' }
    })
    writeJson('package-lock.json', {
      lockfileVersion: 3,
      packages: {
        '': { name: 'service' },
        'node_modules/testcontainers': {},
        'node_modules/undici': {}
      }
    })

    const names = declaredPackageNamesIn(folder)

    expect(names).toEqual(['testcontainers'])
  })

  test('Should list no package for a folder with no package.json', () => {
    folder = mkdtempSync(join(tmpdir(), 'tim-package-names-'))

    const names = declaredPackageNamesIn(folder)

    expect(names).toEqual([])
  })
})
