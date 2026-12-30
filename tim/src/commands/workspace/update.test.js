import { describe, test, expect } from 'vitest'
import { execa } from 'execa'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  TIM_CLI_PATH,
  useCliWorkspaceAndFixtures
} from '../../test-support/tim-cli.js'
import { exemptRepos, syncedRepos } from '../../test-support/roster.js'
import {
  createBareRepo,
  createFatClone,
  pushCommit
} from '../../test-support/git-fixtures.js'

const folders = useCliWorkspaceAndFixtures('update')

const runUpdate = (extraArgs = []) =>
  execa(
    'node',
    [
      TIM_CLI_PATH,
      'workspace',
      'update',
      '--workspace',
      folders.workspace,
      '--json',
      ...extraArgs
    ],
    { reject: false }
  )

describe('tim workspace update CLI', () => {
  test('reports every synced repo as skipped when none are cloned', async () => {
    const { stdout, exitCode } = await runUpdate()
    expect(exitCode).toBe(0)
    const payload = JSON.parse(stdout.trim())
    expect(payload.ok).toBe(true)
    expect(payload.result).toHaveLength(syncedRepos.length)
    for (const entry of payload.result) {
      expect(entry.label).toContain('(not cloned, skipping)')
    }
  }, 30_000)

  test('leaves a workspace-branch-sync-exempt repo out unless --include names it', async () => {
    const exempt = exemptRepos[0]

    const without = await runUpdate()
    const withoutPayload = JSON.parse(without.stdout.trim())
    expect(withoutPayload.skipped).toEqual(exemptRepos)
    expect(withoutPayload.result.some((r) => r.repo === exempt)).toBe(false)

    const withIncluded = await runUpdate(['--include', exempt])
    const withPayload = JSON.parse(withIncluded.stdout.trim())
    expect(withPayload.skipped).toEqual(
      exemptRepos.filter((repo) => repo !== exempt)
    )
    expect(withPayload.result.some((r) => r.repo === exempt)).toBe(true)
  }, 30_000)

  test('heals a fat clone on first update, then pulls without gh-pages', async () => {
    const repo = syncedRepos[0]
    const { barePath, workPath, shas } = await createBareRepo(
      folders.fixturesDir,
      repo
    )
    const dir = join(folders.workspace, 'repos', repo)
    await createFatClone(barePath, dir)
    await execa('git', ['-C', dir, 'branch', 'local-work', shas.feature])
    writeFileSync(join(dir, 'README.md'), 'uncommitted edit\n')
    await execa('git', [
      '-C',
      dir,
      '-c',
      'user.name=tim-test',
      '-c',
      'user.email=tim-test@example.invalid',
      'stash',
      'push',
      '--quiet'
    ])
    const newMainSha = await pushCommit(workPath, 'main', 'after-clone.txt')
    await pushCommit(workPath, 'gh-pages', 'new-report.html')

    const first = await runUpdate()
    expect(first.exitCode).toBe(0)
    const firstPayload = JSON.parse(first.stdout.trim())
    expect(firstPayload.ok).toBe(true)
    const healedEntry = firstPayload.result.find((entry) => entry.repo === repo)
    expect(healedEntry.label).toContain('gh-pages excluded')

    expect(
      (
        await execa('git', [
          '-C',
          dir,
          'config',
          '--get-all',
          'remote.origin.fetch'
        ])
      ).stdout.split('\n')
    ).toEqual(['+refs/heads/*:refs/remotes/origin/*', '^refs/heads/gh-pages'])
    const branches = await execa('git', ['-C', dir, 'branch', '-a'])
    expect(branches.stdout).toContain('local-work')
    expect(branches.stdout).not.toContain('gh-pages')
    const pulledSha = await execa('git', [
      '-C',
      dir,
      'rev-parse',
      'origin/main'
    ])
    expect(pulledSha.stdout.trim()).toBe(newMainSha)
    const ghPagesObject = await execa(
      'git',
      ['-C', dir, 'cat-file', '-e', shas.ghPages],
      { reject: false }
    )
    expect(ghPagesObject.exitCode).not.toBe(0)
    const stashes = await execa('git', ['-C', dir, 'stash', 'list'])
    expect(stashes.stdout).not.toBe('')

    const second = await runUpdate()
    expect(second.exitCode).toBe(0)
    const secondEntry = JSON.parse(second.stdout.trim()).result.find(
      (entry) => entry.repo === repo
    )
    expect(secondEntry.label).toBe(`${repo} — git pull --rebase`)
  }, 60_000)
})
