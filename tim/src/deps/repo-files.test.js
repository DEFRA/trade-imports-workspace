import { execa } from 'execa'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { commitAll, writeFiles } from '../test-support/branched-repo.js'
import { trackedFilesAt, trackedFilesOnDisk } from './repo-files.js'

let folder

afterEach(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
  folder = undefined
})

const committedRepo = async (files) => {
  const repo = mkdtempSync(join(tmpdir(), 'tim-repo-files-'))
  await execa('git', ['init', '--quiet', '-b', 'main', repo])
  writeFiles(repo, files)
  await commitAll(repo, 'main')
  return repo
}

describe('#trackedFilesAt', () => {
  test('Should list and read the files committed at a ref, trimmed, and read nothing for a file the ref lacks', async () => {
    folder = await committedRepo({ 'a.txt': 'one\n', 'b/c.txt': 'two\n' })
    writeFileSync(join(folder, 'a.txt'), 'edited\n')
    const files = trackedFilesAt(folder, 'main')

    expect({
      paths: await files.files(),
      text: await files.read('a.txt'),
      missing: await files.read('d.txt')
    }).toEqual({ paths: ['a.txt', 'b/c.txt'], text: 'one', missing: null })
  })
})

describe('#trackedFilesOnDisk', () => {
  test('Should list the tracked files and read each as it is on disk', async () => {
    folder = await committedRepo({ 'a.txt': 'one\n' })
    writeFileSync(join(folder, 'a.txt'), 'edited\n')
    writeFileSync(join(folder, 'untracked.txt'), 'new\n')
    const files = trackedFilesOnDisk(folder)

    expect({
      paths: await files.files(),
      text: await files.read('a.txt')
    }).toEqual({ paths: ['a.txt'], text: 'edited\n' })
  })
})
