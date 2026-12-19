import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { writeFiles } from './write-files.js'

const folders = []
afterEach(() =>
  folders.splice(0).forEach((dir) => rmSync(dir, { recursive: true }))
)

const prototypeFolder = () => {
  const dir = mkdtempSync(join(tmpdir(), 'tim-write-files-'))
  folders.push(dir)
  return dir
}

describe('#writeFiles', () => {
  test('Should write each file under new folders and delete each named path', () => {
    const prototypeDir = prototypeFolder()
    mkdirSync(join(prototypeDir, 'old'))
    writeFileSync(join(prototypeDir, 'old', 'gone.txt'), 'gone')

    writeFiles({
      prototypeDir,
      writes: [['new/deep/kept.txt', 'kept']],
      deletes: ['old/gone.txt']
    })

    expect(readFileSync(join(prototypeDir, 'new/deep/kept.txt'), 'utf8')).toBe(
      'kept'
    )
    expect(existsSync(join(prototypeDir, 'old/gone.txt'))).toBe(false)
  })
})
