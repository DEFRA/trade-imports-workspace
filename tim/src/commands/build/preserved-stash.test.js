import { describe, test, expect, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  BRANCH,
  createRepoOnBranchFromMain,
  git,
  writeFiles
} from '../../test-support/branched-repo.js'
import { markWorkspaceRoot } from '../../test-support/workspace-marker.js'
import { envelopeOf, runTimInWorkspace } from '../../test-support/tim-cli.js'
import { renderPreservedStashText } from './preserved-stash.js'

let root

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

const workspaceWithStashes = async (...contents) => {
  root = mkdtempSync(join(tmpdir(), 'tim-build-preserved-stash-'))
  markWorkspaceRoot(root)
  await createRepoOnBranchFromMain(root, {
    'repos.json': '{}\n',
    'tim/src/kept.js': 'kept\n'
  })
  for (const content of contents) {
    writeFiles(root, { 'tim/src/kept.js': content })
    await git(root, 'stash', 'push', '--quiet', '-m', 'failed-row-7')
  }
  return root
}

const preservedStashRun = (workspace) =>
  runTimInWorkspace(workspace, [
    'build',
    'preserved-stash',
    '--name',
    'failed-row-7',
    '--branch',
    BRANCH,
    '--json'
  ])

describe('tim build preserved-stash', () => {
  test('Should print the ref of the stash saved on the branch under the name', async () => {
    const workspace = await workspaceWithStashes('first\n')

    const run = await preservedStashRun(workspace)

    expect({
      exitCode: run.exitCode,
      result: envelopeOf(run).result
    }).toEqual({
      exitCode: 0,
      result: { subject: `On ${BRANCH}: failed-row-7`, ref: 'stash@{0}' }
    })
  })

  test('Should refuse two stashes of the name on the branch, naming both refs', async () => {
    const workspace = await workspaceWithStashes('first\n', 'second\n')

    const run = await preservedStashRun(workspace)

    expect({
      exitCode: run.exitCode,
      errors: envelopeOf(run).errors
    }).toEqual({
      exitCode: 1,
      errors: [
        {
          code: 'REFUSED',
          message: `2 stashes are named "On ${BRANCH}: failed-row-7": stash@{0}, stash@{1}. Apply none of them: tell them apart by hand.`
        }
      ]
    })
  })

  test('Should refuse an empty --name before reading any stash', async () => {
    const workspace = await workspaceWithStashes()

    const run = await runTimInWorkspace(workspace, [
      'build',
      'preserved-stash',
      '--name',
      ' ',
      '--branch',
      BRANCH,
      '--json'
    ])

    expect({
      exitCode: run.exitCode,
      errors: envelopeOf(run).errors
    }).toEqual({
      exitCode: 2,
      errors: [{ code: 'USAGE', message: 'Name the stash with --name.' }]
    })
  })
})

describe('#renderPreservedStashText', () => {
  test('Should say no stash has the subject when none matches', () => {
    expect(
      renderPreservedStashText({
        subject: 'On feat/x: failed-row-7',
        ref: null
      })
    ).toBe('No stash is named "On feat/x: failed-row-7".')
  })

  test('Should print the ref alone when one matches', () => {
    expect(
      renderPreservedStashText({
        subject: 'On feat/x: failed-row-7',
        ref: 'stash@{0}'
      })
    ).toBe('stash@{0}')
  })
})
