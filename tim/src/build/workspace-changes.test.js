import { describe, test, expect, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  createRepoOnBranchFromMain,
  git,
  writeFiles
} from '../test-support/branched-repo.js'
import { workspaceChanges } from './workspace-changes.js'

const TIM_RUNGS = {
  repos: {
    'trade-imports-workspace': {
      rungs: [
        { name: 'lint', phase: 'unit', run: 'lint', cwd: 'tim' },
        { name: 'unit', phase: 'unit', run: 'test', cwd: 'tim' }
      ]
    }
  }
}

const COMMITTED = {
  'tim/src/kept.js': 'kept\n',
  'tim/src/cut.js': 'cut\n',
  'docs/guide.md': 'guide\n',
  'workareas/shared/programme/backlog.json': '{}\n',
  'openspec/specs/page/spec.md': 'spec\n'
}

let root

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

const committedWorkspace = async () => {
  root = mkdtempSync(join(tmpdir(), 'tim-workspace-changes-'))
  await createRepoOnBranchFromMain(root, COMMITTED)
  return root
}

describe('workspaceChanges', () => {
  test('lists every tracked change outside workareas/ and openspec/, staged or not, deletions included', async () => {
    const workspace = await committedWorkspace()
    writeFileSync(join(workspace, 'tim/src/kept.js'), 'edited\n')
    writeFileSync(join(workspace, 'docs/guide.md'), 'staged\n')
    await git(workspace, 'add', 'docs/guide.md')
    await git(workspace, 'rm', '--quiet', 'tim/src/cut.js')
    writeFiles(workspace, {
      'workareas/shared/programme/backlog.json': '{"done":true}\n',
      'openspec/specs/page/spec.md': 'synced\n'
    })

    const changes = await workspaceChanges(workspace, TIM_RUNGS)

    expect(changes).toEqual([
      'docs/guide.md',
      'tim/src/cut.js',
      'tim/src/kept.js'
    ])
  })

  test('lists an untracked file inside the folder the workspace rungs run in, and no other untracked file', async () => {
    const workspace = await committedWorkspace()
    writeFiles(workspace, {
      'tim/src/added.js': 'added\n',
      'scratch/notes.md': 'notes\n',
      'workareas/shared/programme/logs/run.log': 'log\n'
    })

    const changes = await workspaceChanges(workspace, TIM_RUNGS)

    expect(changes).toEqual(['tim/src/added.js'])
  })

  test('lists an untracked file under docs/, .claude/, config/ or tools/', async () => {
    const workspace = await committedWorkspace()
    writeFiles(workspace, {
      'docs/new-guide.md': 'guide\n',
      '.claude/skills/new-skill/SKILL.md': 'skill\n',
      'config/new-settings.json': '{}\n',
      'tools/new-hook.sh': 'hook\n'
    })

    const changes = await workspaceChanges(workspace, TIM_RUNGS)

    expect(changes).toEqual([
      '.claude/skills/new-skill/SKILL.md',
      'config/new-settings.json',
      'docs/new-guide.md',
      'tools/new-hook.sh'
    ])
  })

  test('lists nothing for a workspace whose only changes are its run state and its spec', async () => {
    const workspace = await committedWorkspace()
    writeFiles(workspace, {
      'workareas/shared/programme/backlog.json': '{"done":true}\n',
      'openspec/specs/page/spec.md': 'synced\n'
    })

    const changes = await workspaceChanges(workspace, TIM_RUNGS)

    expect(changes).toEqual([])
  })

  test('refuses a folder that is not a git repo', async () => {
    root = mkdtempSync(join(tmpdir(), 'tim-workspace-changes-'))

    await expect(workspaceChanges(root, TIM_RUNGS)).rejects.toMatchObject({
      code: 'UNKNOWN'
    })
  })
})
