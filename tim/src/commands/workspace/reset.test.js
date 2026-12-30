import { describe, test, expect } from 'vitest'
import { execa } from 'execa'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  TIM_CLI_PATH,
  useCliWorkspaceAndFixtures
} from '../../test-support/tim-cli.js'
import { exemptRepos, syncedRepos } from '../../test-support/roster.js'
import { createBareRepo, pushCommit } from '../../test-support/git-fixtures.js'

const folders = useCliWorkspaceAndFixtures('reset')

describe('tim workspace reset CLI', () => {
  test('refuses to run without --yes in --json mode and exits USER_ABORT (4)', async () => {
    const { stdout, exitCode } = await execa(
      'node',
      [
        TIM_CLI_PATH,
        'workspace',
        'reset',
        '--workspace',
        folders.workspace,
        '--json'
      ],
      { reject: false }
    )
    expect(exitCode).toBe(4)
    const payload = JSON.parse(stdout.trim())
    expect(payload.ok).toBe(false)
    expect(payload.errors[0].code).toBe('USER_ABORT')
  })

  test('with --yes on an empty workspace, reports every synced repo as skipped', async () => {
    const { stdout, exitCode } = await execa(
      'node',
      [
        TIM_CLI_PATH,
        'workspace',
        'reset',
        '--workspace',
        folders.workspace,
        '--yes',
        '--json'
      ],
      { reject: false }
    )
    expect(exitCode).toBe(0)
    const payload = JSON.parse(stdout.trim())
    expect(payload.ok).toBe(true)
    expect(payload.result).toHaveLength(syncedRepos.length)
    for (const entry of payload.result) {
      expect(entry.label).toContain('(not cloned, skipping)')
    }
  })

  test('leaves a workspace-branch-sync-exempt repo out unless --include names it', async () => {
    const exempt = exemptRepos[0]

    const withoutInclude = await execa(
      'node',
      [
        TIM_CLI_PATH,
        'workspace',
        'reset',
        '--workspace',
        folders.workspace,
        '--yes',
        '--json'
      ],
      { reject: false }
    )
    const withoutPayload = JSON.parse(withoutInclude.stdout.trim())
    expect(withoutPayload.skipped).toEqual(exemptRepos)
    expect(withoutPayload.result.some((r) => r.repo === exempt)).toBe(false)

    const withInclude = await execa(
      'node',
      [
        TIM_CLI_PATH,
        'workspace',
        'reset',
        '--workspace',
        folders.workspace,
        '--yes',
        '--include',
        exempt,
        '--json'
      ],
      { reject: false }
    )
    const withPayload = JSON.parse(withInclude.stdout.trim())
    expect(withPayload.skipped).toEqual(
      exemptRepos.filter((repo) => repo !== exempt)
    )
    expect(withPayload.result.some((r) => r.repo === exempt)).toBe(true)
  })

  test('--help describes --include in plain English', async () => {
    const { stdout } = await execa(
      'node',
      [TIM_CLI_PATH, 'workspace', 'reset', '--help'],
      { reject: false }
    )
    expect(stdout).toContain('--include <repo>')
    expect(stdout).toContain('plants prototype')
  })

  test('prints a plain skip line in text mode', async () => {
    const exempt = exemptRepos[0]

    const { stdout } = await execa(
      'node',
      [
        TIM_CLI_PATH,
        'workspace',
        'reset',
        '--workspace',
        folders.workspace,
        '--yes'
      ],
      { reject: false }
    )

    expect(stdout).toContain(
      `Skipped ${exempt}: designers' work lives there. Add --include ${exempt} to include it.`
    )
  })

  test('hard-resets a gh-pages-excluded clone to origin/main without fetching gh-pages', async () => {
    const repo = syncedRepos[0]
    const { workPath } = await createBareRepo(folders.fixturesDir, repo)
    await execa(
      'node',
      [
        TIM_CLI_PATH,
        'workspace',
        'setup',
        '--workspace',
        folders.workspace,
        '--json'
      ],
      {
        reject: false,
        env: { TIM_GITHUB_BASE_URL: `file://${folders.fixturesDir}` }
      }
    )
    const dir = join(folders.workspace, 'repos', repo)
    writeFileSync(join(dir, 'README.md'), 'local edit to discard\n')
    const newMainSha = await pushCommit(workPath, 'main', 'after-clone.txt')
    await pushCommit(workPath, 'gh-pages', 'new-report.html')

    const { stdout, exitCode } = await execa(
      'node',
      [
        TIM_CLI_PATH,
        'workspace',
        'reset',
        '--workspace',
        folders.workspace,
        '--yes',
        '--json'
      ],
      { reject: false }
    )

    expect(exitCode).toBe(0)
    const entry = JSON.parse(stdout.trim()).result.find(
      (item) => item.repo === repo
    )
    expect(entry.ok).toBe(true)
    const head = await execa('git', ['-C', dir, 'rev-parse', 'HEAD'])
    expect(head.stdout.trim()).toBe(newMainSha)
    const status = await execa('git', ['-C', dir, 'status', '--porcelain'])
    expect(status.stdout.trim()).toBe('')
    const branches = await execa('git', ['-C', dir, 'branch', '-r'])
    expect(branches.stdout).not.toContain('gh-pages')
  }, 60_000)
})
