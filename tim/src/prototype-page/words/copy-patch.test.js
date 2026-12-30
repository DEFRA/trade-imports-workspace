import { execa } from 'execa'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { copyPatchOf } from './copy-patch.js'

let target
afterEach(() => {
  if (target) rmSync(target, { recursive: true, force: true })
  target = undefined
})

describe('#copyPatchOf', () => {
  test('Should give a patch that git apply applies at the repo root, at the files’ repo-relative paths', async () => {
    const path = 'src/copy/copy.en.js'
    const files = [
      {
        path,
        before: "export const copy = { title: 'old' }\n",
        after: "export const copy = { title: 'new' }\n"
      }
    ]
    target = mkdtempSync(join(tmpdir(), 'tim-copy-patch-target-'))
    mkdirSync(join(target, 'src/copy'), { recursive: true })
    writeFileSync(join(target, path), files[0].before)
    const patchFile = join(target, 'words.patch')

    writeFileSync(patchFile, await copyPatchOf(files))
    await execa('git', ['init', '--quiet'], { cwd: target })
    await execa('git', ['apply', patchFile], { cwd: target })

    expect(readFileSync(join(target, path), 'utf8')).toBe(files[0].after)
  })

  test('Should give an empty patch when no file changed', async () => {
    expect(
      await copyPatchOf([{ path: 'a.js', before: 'x\n', after: 'x\n' }])
    ).toBe('')
  })
})
