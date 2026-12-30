import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { execa } from 'execa'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import {
  AXE_HOLD,
  SPRINGDOC_HOLD,
  createDepsWorkspace,
  fixtureDependencySetsHolding
} from '../test-support/deps-workspace.js'
import { closeHttpMocks, installHttpMocks } from '../test-support/http-mock.js'
import { depsCheckoutPath } from './checkout.js'
import { crossRepoSetsBehind, dependencyDrift, jumpBetween } from './drift.js'

const FRONTEND = 'trade-imports-animals-frontend'
const PUBLIC_REGISTRY = 'https://registry.npmjs.org'

let http

const serveRegistryPackage = (name, versions) =>
  http
    .mockPool(PUBLIC_REGISTRY)
    .persist()
    .get((path) => decodeURIComponent(path) === `/${name}`)
    .reply(200, {
      name,
      'dist-tags': { latest: versions.at(-1) },
      versions: Object.fromEntries(
        versions.map((version) => [version, { name, version }])
      ),
      time: Object.fromEntries(
        versions.map((version) => [version, '2025-01-01T00:00:00.000Z'])
      )
    })

const git = (cwd, ...args) =>
  execa(
    'git',
    ['-c', 'user.name=tim', '-c', 'user.email=tim@example.test', ...args],
    { cwd }
  )

const commitPackageJson = async (folder, packageJson, lockedVersions) => {
  await git(folder, 'init', '--quiet')
  writeFileSync(join(folder, 'package.json'), JSON.stringify(packageJson))
  await git(folder, 'add', 'package.json')
  if (lockedVersions) {
    writeFileSync(
      join(folder, 'package-lock.json'),
      JSON.stringify({
        lockfileVersion: 3,
        packages: Object.fromEntries(
          Object.entries(lockedVersions).map(([name, version]) => [
            `node_modules/${name}`,
            { version }
          ])
        )
      })
    )
    await git(folder, 'add', 'package-lock.json')
  }
  await git(folder, 'commit', '--quiet', '-m', 'package.json')
}

const upstreamWithPackageJson = async (workspaceRoot, packageJson) => {
  const barePath = join(workspaceRoot, 'origins', `${FRONTEND}.git`)
  const seedPath = join(workspaceRoot, 'origins', 'seed')
  mkdirSync(barePath, { recursive: true })
  await git(barePath, 'init', '--quiet', '--bare', '--initial-branch=main')
  mkdirSync(seedPath)
  await commitPackageJson(seedPath, packageJson)
  await git(seedPath, 'branch', '-M', 'main')
  await git(seedPath, 'remote', 'add', 'origin', barePath)
  await git(seedPath, 'push', '--quiet', 'origin', 'main')
  const push = async (nextPackageJson) => {
    writeFileSync(
      join(seedPath, 'package.json'),
      JSON.stringify(nextPackageJson)
    )
    await git(seedPath, 'commit', '--quiet', '-am', 'package.json')
    await git(seedPath, 'push', '--quiet', 'origin', 'main')
  }
  return { barePath, push }
}

let root

beforeEach(() => {
  http = installHttpMocks()
})

afterEach(() => {
  closeHttpMocks()
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

describe('#jumpBetween', () => {
  test.each([
    ['^1.2.3', '^2.0.0', 'major'],
    ['^1.2.3', '^1.3.0', 'minor'],
    ['~1.2.3', '~1.2.9', 'patch'],
    ['1.2.3', '1.2.4', 'patch']
  ])('Should call %s to %s a %s jump', (current, proposed, jump) => {
    expect(jumpBetween(current, proposed)).toBe(jump)
  })

  test('Should give no jump for a range that names no version', () => {
    expect(jumpBetween('github:owner/repo', '^1.0.0')).toBeNull()
  })
})

describe('#dependencyDrift', () => {
  test('Should list each outdated package with its jump, set, hold and section, and count the jumps', async () => {
    serveRegistryPackage('govuk-frontend', ['6.5.0', '6.6.0'])
    serveRegistryPackage('@axe-core/playwright', ['4.13.0', '4.14.0'])
    serveRegistryPackage('vitest', ['5.1.0', '6.0.0'])
    serveRegistryPackage('pino', ['10.4.0'])
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsHolding([AXE_HOLD])
    })
    await commitPackageJson(depsCheckoutPath(root, FRONTEND), {
      dependencies: { 'govuk-frontend': '^6.5.0', pino: '^10.4.0' },
      devDependencies: { '@axe-core/playwright': '^4.13.0', vitest: '^5.1.0' }
    })

    const drift = await dependencyDrift({
      workspaceRoot: root,
      repos: [FRONTEND],
      ref: 'HEAD',
      now: new Date('2025-01-20T12:00:00Z')
    })

    expect(drift.repos).toEqual([
      {
        repo: FRONTEND,
        read: true,
        packages: [
          {
            package: '@axe-core/playwright',
            current: '^4.13.0',
            proposed: '^4.14.0',
            jump: 'minor',
            set: null,
            held: true,
            source: 'dependency',
            locked: null,
            target: '4.14.0',
            section: 'notTakenYet',
            cause: 'held',
            reason:
              'Held at 4.14.x since 19 November 2026, as it clashes with govuk-frontend.',
            installableOn: null
          },
          {
            package: 'govuk-frontend',
            current: '^6.5.0',
            proposed: '^6.6.0',
            jump: 'minor',
            set: 'govuk-frontend',
            held: false,
            source: 'dependency',
            locked: null,
            target: '6.6.0',
            section: 'worthFlagging',
            cause: 'cross-repo-set',
            reason:
              'Installable since 8 January 2025, 12 days ago, and not taken yet. It is for the changelog-driven job, one version at a time in every frontend.',
            installableOn: '2025-01-08'
          },
          {
            package: 'vitest',
            current: '^5.1.0',
            proposed: '^6.0.0',
            jump: 'major',
            set: 'vitest',
            held: false,
            source: 'dependency',
            locked: null,
            target: '6.0.0',
            section: 'worthFlagging',
            cause: 'changelog-driven',
            reason:
              'Installable since 8 January 2025, 12 days ago, and not taken yet. It is for the changelog-driven job.',
            installableOn: '2025-01-08'
          }
        ],
        counts: { major: 1, minor: 2, patch: 0 }
      }
    ])
  })

  test('Should mark the npm version packageManager names as its source, for the cross-repo-sets job with the Node set', async () => {
    serveRegistryPackage('npm', ['11.19.0', '12.2.3'])
    root = createDepsWorkspace()
    await commitPackageJson(depsCheckoutPath(root, FRONTEND), {
      packageManager: 'npm@11.19.0+sha512.abc'
    })

    const drift = await dependencyDrift({
      workspaceRoot: root,
      repos: [FRONTEND],
      ref: 'HEAD',
      now: new Date('2025-01-20T12:00:00Z')
    })

    expect(
      drift.repos[0].packages.map(
        ({ package: name, current, source, section, cause }) => ({
          name,
          current,
          source,
          section,
          cause
        })
      )
    ).toEqual([
      {
        name: 'npm',
        current: '11.19.0',
        source: 'packageManager',
        section: 'notTakenYet',
        cause: 'cross-repo-set'
      }
    ])
  })

  test('Should leave out a package whose lockfile already installs its newest release', async () => {
    serveRegistryPackage('zod', ['4.1.0', '4.6.7'])
    root = createDepsWorkspace()
    await commitPackageJson(
      depsCheckoutPath(root, FRONTEND),
      { dependencies: { zod: '^4.1.0' } },
      { zod: '4.6.7' }
    )

    const drift = await dependencyDrift({
      workspaceRoot: root,
      repos: [FRONTEND],
      ref: 'HEAD',
      now: new Date('2025-01-20T12:00:00Z')
    })

    expect({
      repo: drift.repos[0],
      notTakenYet: drift.notTakenYet,
      worthFlagging: drift.worthFlagging
    }).toEqual({
      repo: {
        repo: FRONTEND,
        read: true,
        packages: [],
        counts: { major: 0, minor: 0, patch: 0 }
      },
      notTakenYet: [],
      worthFlagging: []
    })
  })

  test('Should judge a package from the version its lockfile installs when that is older than the newest release', async () => {
    serveRegistryPackage('zod', ['4.1.0', '4.5.0', '4.6.7'])
    root = createDepsWorkspace()
    await commitPackageJson(
      depsCheckoutPath(root, FRONTEND),
      { dependencies: { zod: '^4.1.0' } },
      { zod: '4.5.0' }
    )

    const drift = await dependencyDrift({
      workspaceRoot: root,
      repos: [FRONTEND],
      ref: 'HEAD',
      now: new Date('2025-01-20T12:00:00Z')
    })

    expect(drift.repos[0].packages).toEqual([
      expect.objectContaining({
        package: 'zod',
        current: '^4.1.0',
        locked: '4.5.0',
        target: '4.6.7',
        section: 'worthFlagging'
      })
    ])
  })

  test('Should sort the newer releases into not taken yet and worth flagging, reading the parked upgrades from the workspace', async () => {
    serveRegistryPackage('cssnano', ['9.9.0', '10.0.0'])
    serveRegistryPackage('pino', ['10.4.0', '10.5.0'])
    root = createDepsWorkspace()
    await commitPackageJson(depsCheckoutPath(root, FRONTEND), {
      dependencies: { cssnano: '^9.9.0', pino: '^10.4.0' }
    })
    const statePath = join(
      root,
      'workareas',
      'nightly',
      'changelog-driven',
      'state.json'
    )
    mkdirSync(join(statePath, '..'), { recursive: true })
    writeFileSync(
      statePath,
      JSON.stringify({
        runs: {},
        parked: [
          {
            package: 'cssnano',
            to: '10.0.0',
            repos: [FRONTEND],
            reason: 'Needs a person: the minifier drops a rule',
            date: '2025-01-10'
          }
        ]
      })
    )

    const drift = await dependencyDrift({
      workspaceRoot: root,
      repos: [FRONTEND],
      ref: 'HEAD',
      now: new Date('2025-01-20T12:00:00Z')
    })

    expect({
      notTakenYet: drift.notTakenYet,
      worthFlagging: drift.worthFlagging
    }).toEqual({
      notTakenYet: [
        {
          package: 'cssnano',
          target: '10.0.0',
          cause: 'parked',
          reason:
            'Parked at 10.0.0 by the changelog-driven job on 10 January 2025: Needs a person: the minifier drops a rule',
          installableOn: '2025-01-08',
          repos: [{ repo: FRONTEND, current: '^9.9.0' }]
        }
      ],
      worthFlagging: [
        {
          package: 'pino',
          target: '10.5.0',
          cause: 'ci-is-enough',
          reason:
            "Installable since 8 January 2025, 12 days ago, and not taken yet. It is for the deps-fix job, from Dependabot's pull request.",
          installableOn: '2025-01-08',
          repos: [{ repo: FRONTEND, current: '^10.4.0' }]
        }
      ]
    })
  })

  test('Should read only the npm repos beside a Maven hold, marking only the npm hold', async () => {
    serveRegistryPackage('@axe-core/playwright', ['4.13.0', '4.14.0'])
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsHolding([AXE_HOLD, SPRINGDOC_HOLD]),
      cloned: [FRONTEND, 'trade-imports-animals-backend']
    })
    await commitPackageJson(depsCheckoutPath(root, FRONTEND), {
      devDependencies: { '@axe-core/playwright': '^4.13.0' }
    })

    const drift = await dependencyDrift({ workspaceRoot: root, ref: 'HEAD' })

    expect(
      drift.repos.map(({ repo, read, packages }) => ({
        repo,
        read,
        held: packages.map(({ package: name, held }) => ({ name, held }))
      }))
    ).toEqual([
      { repo: 'tim', read: false, held: [] },
      {
        repo: FRONTEND,
        read: true,
        held: [{ name: '@axe-core/playwright', held: true }]
      }
    ])
  })

  test('Should list the cross-repo set a repo is behind on, and leave out a repo-scoped set', async () => {
    serveRegistryPackage('govuk-frontend', ['6.5.0', '6.6.0'])
    serveRegistryPackage('vitest', ['5.1.0', '6.0.0'])
    root = createDepsWorkspace()
    await commitPackageJson(depsCheckoutPath(root, FRONTEND), {
      dependencies: { 'govuk-frontend': '^6.5.0', vitest: '^5.1.0' }
    })

    const drift = await dependencyDrift({
      workspaceRoot: root,
      repos: [FRONTEND],
      ref: 'HEAD'
    })

    expect(drift.setsBehind).toEqual([
      {
        set: 'govuk-frontend',
        behind: [
          {
            repo: FRONTEND,
            package: 'govuk-frontend',
            current: '^6.5.0',
            proposed: '^6.6.0',
            held: false
          }
        ]
      }
    ])
  })

  test('Should read package.json at the ref, not the working tree', async () => {
    serveRegistryPackage('pino', ['10.4.0', '11.0.0'])
    root = createDepsWorkspace()
    const folder = depsCheckoutPath(root, FRONTEND)
    await commitPackageJson(folder, { dependencies: { pino: '^11.0.0' } })
    writeFileSync(
      join(folder, 'package.json'),
      JSON.stringify({ dependencies: { pino: '^10.4.0' } })
    )

    const drift = await dependencyDrift({
      workspaceRoot: root,
      repos: [FRONTEND],
      ref: 'HEAD'
    })

    expect(drift.repos[0]).toMatchObject({ read: true, packages: [] })
  })

  test('Should read origin/main as last fetched without fetch, and as origin has it now with fetch', async () => {
    serveRegistryPackage('pino', ['10.4.0', '11.0.0'])
    root = createDepsWorkspace({ cloned: [] })
    const upstream = await upstreamWithPackageJson(root, {
      dependencies: { pino: '^10.4.0' }
    })
    await git(
      root,
      'clone',
      '--quiet',
      upstream.barePath,
      depsCheckoutPath(root, FRONTEND)
    )
    await upstream.push({ dependencies: { pino: '^11.0.0' } })
    const request = {
      workspaceRoot: root,
      repos: [FRONTEND],
      ref: 'origin/main'
    }

    const stale = await dependencyDrift(request)
    const fetched = await dependencyDrift({ ...request, fetch: true })

    expect(stale.repos[0].packages.map(({ package: name }) => name)).toEqual([
      'pino'
    ])
    expect(stale.repos[0]).not.toHaveProperty('fetched')
    expect(fetched.repos[0]).toMatchObject({
      read: true,
      fetched: true,
      packages: []
    })
  })

  test('Should still read the local ref, marked fetched false, when fetching origin fails', async () => {
    serveRegistryPackage('pino', ['10.4.0'])
    root = createDepsWorkspace()
    await commitPackageJson(depsCheckoutPath(root, FRONTEND), {
      dependencies: { pino: '^10.4.0' }
    })

    const drift = await dependencyDrift({
      workspaceRoot: root,
      repos: [FRONTEND],
      ref: 'HEAD',
      fetch: true
    })

    expect(drift.repos[0]).toMatchObject({
      read: true,
      fetched: false,
      packages: []
    })
  })

  test('Should mark a repo whose checkout has no package.json at the ref as not read', async () => {
    root = createDepsWorkspace()

    const drift = await dependencyDrift({
      workspaceRoot: root,
      repos: [FRONTEND],
      ref: 'origin/main'
    })

    expect(drift.repos).toEqual([
      {
        repo: FRONTEND,
        read: false,
        packages: [],
        counts: { major: 0, minor: 0, patch: 0 }
      }
    ])
  })

  test('Should refuse a repo that is not in scope for the dependency sets', async () => {
    root = createDepsWorkspace()

    await expect(
      dependencyDrift({
        workspaceRoot: root,
        repos: ['trade-imports-animals-backend'],
        ref: 'origin/main'
      })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message: expect.stringMatching(
        /^trade-imports-animals-backend is not in scope/
      )
    })
  })
})

describe('#crossRepoSetsBehind', () => {
  test('Should leave out a set with no members', () => {
    const sets = [{ name: 'node', scope: 'cross-repo', members: [] }]
    const results = [
      {
        repo: FRONTEND,
        packages: [
          { package: 'node', set: 'node', current: '1', proposed: '2' }
        ]
      }
    ]

    expect(crossRepoSetsBehind(sets, results)).toEqual([])
  })
})
