import { describe, test, expect, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { GATES_PATH } from '../../build/gates.js'
import {
  createRepoOnBranchFromMain,
  writeFiles
} from '../../test-support/branched-repo.js'
import { markWorkspaceRoot } from '../../test-support/workspace-marker.js'
import { envelopeOf, runTimInWorkspace } from '../../test-support/tim-cli.js'
import { renderWorkspaceChangesText } from './workspace-changes.js'

const GATES = {
  repos: {
    'trade-imports-workspace': {
      rungs: [{ name: 'unit', phase: 'unit', run: 'test', cwd: 'tim' }]
    }
  }
}

let root

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

const committedWorkspace = async () => {
  root = mkdtempSync(join(tmpdir(), 'tim-build-workspace-changes-'))
  markWorkspaceRoot(root)
  await createRepoOnBranchFromMain(root, {
    [GATES_PATH]: JSON.stringify(GATES),
    'repos.json': '{}\n',
    'tim/src/kept.js': 'kept\n',
    'workareas/shared/programme/backlog.json': '{}\n'
  })
  return root
}

describe('tim build workspace-changes', () => {
  test('Should list the workspace’s own changes and leave out its run state', async () => {
    const workspace = await committedWorkspace()
    writeFileSync(join(workspace, 'tim/src/kept.js'), 'edited\n')
    writeFiles(workspace, {
      'tim/src/added.js': 'added\n',
      'workareas/shared/programme/backlog.json': '{"done":true}\n'
    })

    const run = await runTimInWorkspace(workspace, [
      'build',
      'workspace-changes',
      '--json'
    ])

    expect({
      exitCode: run.exitCode,
      result: envelopeOf(run).result
    }).toEqual({
      exitCode: 0,
      result: { paths: ['tim/src/added.js', 'tim/src/kept.js'] }
    })
  })
})

describe('#renderWorkspaceChangesText', () => {
  test('Should say the workspace has no changes of its own when the list is empty', () => {
    expect(renderWorkspaceChangesText({ paths: [] })).toBe(
      'The workspace has no changes of its own outside workareas/ and openspec/.'
    )
  })

  test('Should print one path a line', () => {
    expect(
      renderWorkspaceChangesText({ paths: ['docs/a.md', 'tim/src/b.js'] })
    ).toBe('docs/a.md\ntim/src/b.js')
  })
})
