import { describe, test, expect } from 'vitest'
import { execa } from 'execa'
import { mkdirSync, writeFileSync, chmodSync } from 'node:fs'
import { join } from 'node:path'
import { upstreamOf } from '../../constants/repos.js'
import { bundledRoster, timWorkspaceRoot } from '../../test-support/roster.js'
import {
  TIM_CLI_PATH,
  useCliWorkspaceAndFixtures
} from '../../test-support/tim-cli.js'
import {
  createBareRepo,
  createFatClone
} from '../../test-support/git-fixtures.js'

const { repos: REPOS } = bundledRoster
const upstreamOfRepo = (repo) => upstreamOf(timWorkspaceRoot, repo)

const folders = useCliWorkspaceAndFixtures('setup')

const initEmptyClone = async (repo) => {
  await execa('git', [
    'init',
    '--quiet',
    join(folders.workspace, 'repos', repo)
  ])
}

const initEmptyClonesExcept = async (clonedRepo) => {
  for (const repo of REPOS.filter((repo) => repo !== clonedRepo)) {
    await initEmptyClone(repo)
  }
}

const runSetup = (env = {}) =>
  execa(
    'node',
    [
      TIM_CLI_PATH,
      'workspace',
      'setup',
      '--workspace',
      folders.workspace,
      '--json'
    ],
    { reject: false, env }
  )

const replaceGitConfig = (dir, key, value) =>
  execa('git', ['-C', dir, 'config', '--replace-all', key, value])

const runSetupFromFixtures = () =>
  runSetup({ TIM_GITHUB_BASE_URL: `file://${folders.fixturesDir}` })

const resultEntryOf = (payload, repo) =>
  payload.result.find((entry) => entry.repo === repo)

const GH_PAGES_EXCLUDED_REFSPECS = [
  '+refs/heads/*:refs/remotes/origin/*',
  '^refs/heads/gh-pages'
]

const oldGitShim = async () => {
  const { stdout: realGit } = await execa('which', ['git'])
  const shimDir = join(folders.workspace, 'shim-bin')
  mkdirSync(shimDir)
  const shim = join(shimDir, 'git')
  writeFileSync(
    shim,
    `#!/bin/sh\nif [ "$1" = "version" ]; then\n  echo "git version 2.25.1"\n  exit 0\nfi\nexec "${realGit.trim()}" "$@"\n`
  )
  chmodSync(shim, 0o755)
  return `${shimDir}:${process.env.PATH}`
}

const UPSTREAM_FETCH_REFSPEC = '+refs/heads/main:refs/remotes/upstream/main'

const upstreamRemoteConfig = async (dir) => {
  const read = (key) =>
    execa('git', ['-C', dir, 'config', '--get', key], { reject: false })
  const readAll = async (key) => {
    const result = await execa('git', ['-C', dir, 'config', '--get-all', key], {
      reject: false
    })
    return result.exitCode === 0 ? result.stdout.split('\n') : []
  }
  const url = await read('remote.upstream.url')
  return {
    url: url.exitCode === 0 ? url.stdout.trim() : null,
    fetch: await readAll('remote.upstream.fetch'),
    tagOpt: (await read('remote.upstream.tagOpt')).stdout.trim() || null,
    pushurl: (await read('remote.upstream.pushurl')).stdout.trim() || null
  }
}

const fetchRefspecs = async (dir) => {
  const { stdout } = await execa('git', [
    '-C',
    dir,
    'config',
    '--get-all',
    'remote.origin.fetch'
  ])
  return stdout.split('\n')
}

const remoteBranches = async (dir) => {
  const { stdout } = await execa('git', ['-C', dir, 'branch', '-r'])
  return stdout
}

describe('tim workspace setup CLI', () => {
  test('reports every repo as already-cloned when all are present', async () => {
    for (const repo of REPOS) await initEmptyClone(repo)

    const { stdout, exitCode } = await runSetup()
    expect(exitCode).toBe(0)
    const payload = JSON.parse(stdout.trim())
    expect(payload.ok).toBe(true)
    expect(payload.result.every((r) => r.ok)).toBe(true)
    expect(payload.result).toHaveLength(REPOS.length)
  }, 60_000)

  test('clones with a fetch refspec that excludes gh-pages', async () => {
    const repo = REPOS[0]
    const { shas } = await createBareRepo(folders.fixturesDir, repo)
    await initEmptyClonesExcept(repo)

    const { stdout, exitCode } = await runSetupFromFixtures()

    expect(exitCode).toBe(0)
    expect(JSON.parse(stdout.trim()).ok).toBe(true)
    const dir = join(folders.workspace, 'repos', repo)
    expect(await fetchRefspecs(dir)).toEqual(GH_PAGES_EXCLUDED_REFSPECS)
    const branches = await remoteBranches(dir)
    expect(branches).toContain('origin/feature/example')
    expect(branches).not.toContain('gh-pages')
    const tags = await execa('git', ['-C', dir, 'tag', '-l', 'v1.0.0'])
    expect(tags.stdout.trim()).toBe('v1.0.0')
    const ghPagesObject = await execa(
      'git',
      ['-C', dir, 'cat-file', '-e', shas.ghPages],
      { reject: false }
    )
    expect(ghPagesObject.exitCode).not.toBe(0)
    const checkout = await execa('git', [
      '-C',
      dir,
      'checkout',
      'feature/example'
    ])
    expect(checkout.exitCode).toBe(0)
  }, 60_000)

  test('clones a repo whose remote has no gh-pages branch', async () => {
    const repo = REPOS[0]
    await createBareRepo(folders.fixturesDir, repo, { withGhPages: false })
    await initEmptyClonesExcept(repo)

    const { stdout, exitCode } = await runSetupFromFixtures()

    expect(exitCode).toBe(0)
    expect(JSON.parse(stdout.trim()).ok).toBe(true)
    const dir = join(folders.workspace, 'repos', repo)
    expect(await fetchRefspecs(dir)).toEqual(GH_PAGES_EXCLUDED_REFSPECS)
    expect(await remoteBranches(dir)).toContain('origin/feature/example')
  }, 60_000)

  test('heals an already-cloned repo that still fetches gh-pages', async () => {
    const repo = REPOS[0]
    const { barePath, shas } = await createBareRepo(folders.fixturesDir, repo)
    const dir = join(folders.workspace, 'repos', repo)
    await createFatClone(barePath, dir)
    await initEmptyClonesExcept(repo)

    const { stdout, exitCode } = await runSetup()

    expect(exitCode).toBe(0)
    const payload = JSON.parse(stdout.trim())
    expect(payload.ok).toBe(true)
    const healed = resultEntryOf(payload, repo)
    expect(healed.label).toContain('gh-pages excluded')
    expect(await fetchRefspecs(dir)).toEqual(GH_PAGES_EXCLUDED_REFSPECS)
    expect(await remoteBranches(dir)).not.toContain('gh-pages')
    const ghPagesObject = await execa(
      'git',
      ['-C', dir, 'cat-file', '-e', shas.ghPages],
      { reject: false }
    )
    expect(ghPagesObject.exitCode).not.toBe(0)
  }, 60_000)

  test('reports a clear error when git is older than 2.29', async () => {
    await initEmptyClonesExcept(REPOS[0])

    const { stdout, exitCode } = await runSetup({ PATH: await oldGitShim() })

    expect(exitCode).toBe(1)
    const payload = JSON.parse(stdout.trim())
    expect(payload.ok).toBe(false)
    expect(payload.errors[0].code).toBe('MISSING_DEP')
    expect(payload.errors[0].message).toContain('2.29')
  }, 60_000)

  test('does not need git 2.29 when every repo is already cloned and healed', async () => {
    for (const repo of REPOS) await initEmptyClone(repo)

    const { stdout, exitCode } = await runSetup({ PATH: await oldGitShim() })

    expect(exitCode).toBe(0)
    expect(JSON.parse(stdout.trim()).ok).toBe(true)
  }, 60_000)

  describe('upstream remote (repos.json "upstream" field)', () => {
    const repoWithUpstream = REPOS.find((repo) => upstreamOfRepo(repo))
    const repoWithoutUpstream = REPOS.find((repo) => !upstreamOfRepo(repo))
    const upstreamTarget = upstreamOfRepo(repoWithUpstream)
    const fixtureUpstreamRemoteConfig = () => ({
      url: `file://${folders.fixturesDir}/${upstreamTarget}.git`,
      fetch: [UPSTREAM_FETCH_REFSPEC],
      tagOpt: '--no-tags',
      pushurl: 'DISABLED'
    })

    test('adds the upstream remote on a fresh clone', async () => {
      await createBareRepo(folders.fixturesDir, repoWithUpstream)
      await initEmptyClonesExcept(repoWithUpstream)

      const { stdout, exitCode } = await runSetupFromFixtures()

      expect(exitCode).toBe(0)
      const payload = JSON.parse(stdout.trim())
      expect(payload.ok).toBe(true)
      const entry = resultEntryOf(payload, repoWithUpstream)
      expect(entry.label).toContain('upstream remote added')

      const dir = join(folders.workspace, 'repos', repoWithUpstream)
      expect(await upstreamRemoteConfig(dir)).toEqual(
        fixtureUpstreamRemoteConfig()
      )
    }, 60_000)

    test('corrects an upstream remote that is misconfigured', async () => {
      const dir = join(folders.workspace, 'repos', repoWithUpstream)
      await execa('git', ['init', '--quiet', dir])
      await execa('git', [
        '-C',
        dir,
        'remote',
        'add',
        'upstream',
        'https://example.invalid/wrong-repo.git'
      ])
      await replaceGitConfig(
        dir,
        'remote.upstream.fetch',
        '+refs/heads/*:refs/remotes/upstream/*'
      )
      await initEmptyClonesExcept(repoWithUpstream)

      const { stdout, exitCode } = await runSetupFromFixtures()

      expect(exitCode).toBe(0)
      const payload = JSON.parse(stdout.trim())
      expect(payload.ok).toBe(true)
      const entry = resultEntryOf(payload, repoWithUpstream)
      expect(entry.label).toContain('upstream remote corrected')

      expect(await upstreamRemoteConfig(dir)).toEqual(
        fixtureUpstreamRemoteConfig()
      )
    }, 60_000)

    test('leaves an already-correct upstream remote untouched', async () => {
      const dir = join(folders.workspace, 'repos', repoWithUpstream)
      const url = `file://${folders.fixturesDir}/${upstreamTarget}.git`
      await execa('git', ['init', '--quiet', dir])
      await execa('git', ['-C', dir, 'remote', 'add', 'upstream', url])
      await replaceGitConfig(
        dir,
        'remote.upstream.fetch',
        UPSTREAM_FETCH_REFSPEC
      )
      await replaceGitConfig(dir, 'remote.upstream.tagOpt', '--no-tags')
      await replaceGitConfig(dir, 'remote.upstream.pushurl', 'DISABLED')
      await initEmptyClonesExcept(repoWithUpstream)

      const { stdout, exitCode } = await runSetupFromFixtures()

      expect(exitCode).toBe(0)
      const payload = JSON.parse(stdout.trim())
      expect(payload.ok).toBe(true)
      const entry = resultEntryOf(payload, repoWithUpstream)
      expect(entry.label).not.toContain('upstream remote added')
      expect(entry.label).not.toContain('upstream remote corrected')

      expect(await upstreamRemoteConfig(dir)).toEqual(
        fixtureUpstreamRemoteConfig()
      )
    }, 60_000)

    test('adds no upstream remote for a repo the manifest declares none for', async () => {
      for (const repo of REPOS) await initEmptyClone(repo)

      const { stdout, exitCode } = await runSetup()

      expect(exitCode).toBe(0)
      expect(JSON.parse(stdout.trim()).ok).toBe(true)
      const dir = join(folders.workspace, 'repos', repoWithoutUpstream)
      const config = await upstreamRemoteConfig(dir)
      expect(config.url).toBeNull()
    }, 60_000)
  })
})
