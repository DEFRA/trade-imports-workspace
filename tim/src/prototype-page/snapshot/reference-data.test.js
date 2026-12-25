import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { readReferenceData } from './reference-data.js'

const set = { frontend: 'plants', setId: 'demo-set' }

const readerWriting = (files) => async (_command, args) => {
  const outDir = args[args.indexOf('--') + 2]
  Object.entries(files).forEach(([path, content]) => {
    const file = join(outDir, path)
    mkdirSync(join(file, '..'), { recursive: true })
    writeFileSync(file, content)
  })
  return { exitCode: 0, stdout: '', stderr: '' }
}

const read = (run) =>
  readReferenceData({
    prototypeDir: '/prototype',
    checkoutDir: '/checkout',
    journey: 'demo-set',
    set,
    commit: 'abc123',
    run
  })

describe('#readReferenceData', () => {
  test('gives each file at the path it is written at, the lists of entries by name and the stylesheet and image paths', async () => {
    const result = await read(
      readerWriting({
        'data/countries.json': '[{"code":"FR"}]',
        'data/happy-path.json': '{}',
        'assets/application.css': 'a {}',
        'assets/images/logo.png': 'png'
      })
    )

    expect({
      paths: result.files.map(([path]) => path).sort(),
      lists: result.lists,
      referenceLists: result.referenceLists,
      stylesheet: result.stylesheet,
      images: result.images
    }).toEqual({
      paths: [
        'app/assets/demo-set/application.css',
        'app/assets/demo-set/images/logo.png',
        'app/data/demo-set/countries.json',
        'app/data/demo-set/happy-path.json'
      ],
      lists: { countries: [{ code: 'FR' }] },
      referenceLists: { countries: 'app/data/demo-set/countries.json' },
      stylesheet: 'app/assets/demo-set/application.css',
      images: ['app/assets/demo-set/images/logo.png']
    })
  })

  test('refuses with the reader message, naming the journey and the commit, and logs the refusal', async () => {
    const logged = []

    await expect(
      readReferenceData({
        prototypeDir: '/prototype',
        checkoutDir: '/checkout',
        journey: 'demo-set',
        set,
        commit: 'abc123',
        log: (message, details) => logged.push([message, details.journey]),
        run: async () => ({ exitCode: 1, stdout: '', stderr: 'No label.\n' })
      })
    ).rejects.toThrow(
      "Can't take demo-set at abc123: the reference data and styles cannot be read. No label."
    )
    expect(logged).toEqual([['Could not read reference data', 'demo-set']])
  })
})
