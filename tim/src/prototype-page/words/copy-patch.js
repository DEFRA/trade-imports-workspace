import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { TimError } from '../../errors.js'
import { run } from '../../exec/exec.js'

const IDENTITY = [
  '-c',
  'user.name=tim',
  '-c',
  'user.email=tim@example.invalid',
  '-c',
  'commit.gpgsign=false'
]

const gitIn = async (cwd, args) => {
  const result = await run('git', [...IDENTITY, ...args], {
    cwd,
    stripFinalNewline: false
  })
  if (result.exitCode !== 0) {
    throw new TimError(
      'UNKNOWN',
      `Cannot write the copy patch: git ${args[0]} failed. ${result.stderr.trim()}`
    )
  }
  return result.stdout
}

const writeAll = (folder, files, contentOf) =>
  files.forEach((file) => {
    const target = join(folder, file.path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, contentOf(file))
  })

/**
 * The unified diff, from git, that takes each file from its text before to
 * its text after. Paths are relative to the root of the repo the patch is
 * applied in, so `git apply` runs there.
 *
 * @param {{ path: string, before: string, after: string }[]} files
 * @returns {Promise<string>} Empty when no file changed
 */
export const copyPatchOf = async (files) => {
  if (files.length === 0) return ''
  const folder = mkdtempSync(join(tmpdir(), 'tim-copy-patch-'))
  try {
    await gitIn(folder, ['init', '--quiet'])
    writeAll(folder, files, ({ before }) => before)
    await gitIn(folder, ['add', '-A'])
    await gitIn(folder, ['commit', '--quiet', '-m', 'before'])
    writeAll(folder, files, ({ after }) => after)
    return await gitIn(folder, [
      'diff',
      '--no-color',
      '--no-ext-diff',
      '--src-prefix=a/',
      '--dst-prefix=b/'
    ])
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}
