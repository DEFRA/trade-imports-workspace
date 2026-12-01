import { describe, test, expect } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  programmeWorkareasOf,
  readIndex,
  themesIndexPathOf
} from './programme-workareas.js'

describe('#programmeWorkareasOf', () => {
  test('Should list the parent, the landing order, the split-off themes and the themes still held', () => {
    const parentBacklog = {
      themes: [{ id: 'documents' }],
      splitOff: [{ theme: 'origin', workarea: 'shared/prog/themes/origin' }]
    }
    const index = { themes: [{ workarea: 'shared/prog/themes/review' }] }

    expect(programmeWorkareasOf('shared/prog', parentBacklog, index)).toEqual([
      'shared/prog',
      'shared/prog/themes/review',
      'shared/prog/themes/origin',
      'shared/prog/themes/documents'
    ])
  })

  test('Should list only the parent when it has no themes and no landing order', () => {
    expect(programmeWorkareasOf('shared/prog', null, null)).toEqual([
      'shared/prog'
    ])
  })
})

describe('#themesIndexPathOf', () => {
  test('Should name themes/themes.json under the parent workarea', () => {
    expect(themesIndexPathOf('/ws', 'shared/prog')).toBe(
      join('/ws', 'workareas', 'shared', 'prog', 'themes', 'themes.json')
    )
  })
})

describe('#readIndex', () => {
  test('Should read the file when it is there, and give null when it is not', () => {
    const folder = mkdtempSync(join(tmpdir(), 'tim-index-'))
    const path = join(folder, 'themes.json')
    writeFileSync(path, JSON.stringify({ themes: [] }))

    const read = readIndex(path)
    const missing = readIndex(join(folder, 'missing.json'))

    expect(read).toEqual({ themes: [] })
    expect(missing).toBeNull()
    rmSync(folder, { recursive: true, force: true })
  })
})
