import { describe, test, expect, afterEach } from 'vitest'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'
import * as yaml from 'js-yaml'
import { syncDependabotConfig } from './dependabot-file.js'
import { renderDependabotConfig } from './dependabot.js'
import {
  AXE_HOLD,
  CHECKOUT_WORKSPACE_ROOT,
  createDepsWorkspace,
  trackFiles,
  OUTBOUND_PROXY_SET,
  SPRINGDOC_HOLD,
  fixtureDependencySets,
  fixtureDependencySetsAdding,
  fixtureDependencySetsHolding
} from '../test-support/deps-workspace.js'

const REPO = 'trade-imports-animals-frontend'
const JAVA_REPO = 'trade-imports-animals-backend'
const CONFIG_PATH = join('repos', REPO, '.github', 'dependabot.yml')

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const generated = () =>
  renderDependabotConfig({
    repo: REPO,
    dependencySets: fixtureDependencySets(),
    packageNames: []
  })

const seedConfig = (text) => {
  mkdirSync(join(root, 'repos', REPO, '.github'))
  writeFileSync(join(root, CONFIG_PATH), text)
}

describe('#syncDependabotConfig', () => {
  test('Should return the generated text without writing it in print mode', async () => {
    root = createDepsWorkspace()

    const result = await syncDependabotConfig({
      workspaceRoot: root,
      repo: REPO,
      mode: 'print'
    })

    expect({
      result,
      fileExists: existsSync(join(root, CONFIG_PATH))
    }).toEqual({
      result: {
        repo: REPO,
        path: CONFIG_PATH,
        mode: 'print',
        upToDate: false,
        written: false,
        content: generated()
      },
      fileExists: false
    })
  })

  test('Should write the generated text into the repo in write mode', async () => {
    root = createDepsWorkspace()

    const result = await syncDependabotConfig({
      workspaceRoot: root,
      repo: REPO,
      mode: 'write'
    })

    expect({
      written: result.written,
      onDisk: readFileSync(join(root, CONFIG_PATH), 'utf8')
    }).toEqual({ written: true, onDisk: generated() })
  })

  test('Should leave a file that already matches untouched in write mode', async () => {
    root = createDepsWorkspace()
    seedConfig(generated())

    const result = await syncDependabotConfig({
      workspaceRoot: root,
      repo: REPO,
      mode: 'write'
    })

    expect({ upToDate: result.upToDate, written: result.written }).toEqual({
      upToDate: true,
      written: false
    })
  })

  test('Should report a hand-edited file as out of date in check mode and leave it as it is', async () => {
    root = createDepsWorkspace()
    const handEdited = generated().replace('default-days: 7', 'default-days: 1')
    seedConfig(handEdited)

    const result = await syncDependabotConfig({
      workspaceRoot: root,
      repo: REPO,
      mode: 'check'
    })

    expect({
      upToDate: result.upToDate,
      onDisk: readFileSync(join(root, CONFIG_PATH), 'utf8')
    }).toEqual({ upToDate: false, onDisk: handEdited })
  })

  test('Should report a file that lacks a hold on the repo as out of date in check mode', async () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsHolding([AXE_HOLD])
    })
    seedConfig(generated())

    const result = await syncDependabotConfig({
      workspaceRoot: root,
      repo: REPO,
      mode: 'check'
    })

    expect(result.upToDate).toBe(false)
  })

  test('Should report a file that still carries a lifted hold as out of date in check mode', async () => {
    root = createDepsWorkspace()
    seedConfig(
      renderDependabotConfig({
        repo: REPO,
        dependencySets: fixtureDependencySetsHolding([AXE_HOLD]),
        packageNames: []
      })
    )

    const result = await syncDependabotConfig({
      workspaceRoot: root,
      repo: REPO,
      mode: 'check'
    })

    expect(result.upToDate).toBe(false)
  })

  test('Should refuse a repo the sets do not cover, listing the npm and Maven repos they do', async () => {
    root = createDepsWorkspace({ cloned: ['trade-imports-plants-prototype'] })

    await expect(
      syncDependabotConfig({
        workspaceRoot: root,
        repo: 'trade-imports-plants-prototype',
        mode: 'print'
      })
    ).rejects.toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message:
          'trade-imports-plants-prototype is not in scope for the dependency sets. Repos in scope: tim, trade-imports-animals-backend, trade-imports-animals-frontend.'
      })
    )
  })

  test('Should write Maven and GitHub Actions updates for a repo whose stack is java, with its Maven hold', async () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsHolding([SPRINGDOC_HOLD]),
      cloned: [JAVA_REPO]
    })

    const result = await syncDependabotConfig({
      workspaceRoot: root,
      repo: JAVA_REPO,
      mode: 'write'
    })

    expect({
      path: result.path,
      onDisk: readFileSync(join(root, result.path), 'utf8')
    }).toEqual({
      path: join('repos', JAVA_REPO, '.github', 'dependabot.yml'),
      onDisk: renderDependabotConfig({
        repo: JAVA_REPO,
        dependencySets: fixtureDependencySetsHolding([SPRINGDOC_HOLD]),
        ecosystem: 'maven'
      })
    })
  })

  test('Should refuse a Maven hold on a repo whose stack is not java, naming the Maven repos', async () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsHolding([
        { ...SPRINGDOC_HOLD, repos: [REPO] }
      ])
    })

    await expect(
      syncDependabotConfig({ workspaceRoot: root, repo: REPO, mode: 'check' })
    ).rejects.toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message: `config/dependency-sets.json: the hold on ${SPRINGDOC_HOLD.package} covers a repo out of scope. ${REPO} is not in scope for Maven updates. Repos in scope: ${JAVA_REPO}.`
      })
    )
  })

  test.each(['write', 'check'])(
    'Should refuse a config whose hold covers a repo out of scope in %s mode, naming the hold and the repo',
    async (mode) => {
      root = createDepsWorkspace({
        dependencySets: fixtureDependencySetsHolding([
          { ...AXE_HOLD, repos: ['trade-imports-animals-bakend'] }
        ])
      })

      await expect(
        syncDependabotConfig({ workspaceRoot: root, repo: REPO, mode })
      ).rejects.toThrow(
        expect.objectContaining({
          code: 'USAGE',
          message:
            'config/dependency-sets.json: the hold on @axe-core/playwright covers a repo out of scope. trade-imports-animals-bakend is not in scope for the dependency sets. Repos in scope: tim, trade-imports-animals-frontend.'
        })
      )
    }
  )

  test('Should refuse a repo in scope that is not cloned under repos/', async () => {
    root = createDepsWorkspace({ cloned: [] })

    await expect(
      syncDependabotConfig({ workspaceRoot: root, repo: REPO, mode: 'print' })
    ).rejects.toThrow(
      expect.objectContaining({
        code: 'NOT_FOUND',
        message: `Can't find ${REPO} at ${join(root, 'repos', REPO)}. This command writes Dependabot config for repos cloned under repos/, and for the workspace's own tim folder.`
      })
    )
  })

  test("Should find the workspace's committed Dependabot config matches its dependency sets", async () => {
    const result = await syncDependabotConfig({
      workspaceRoot: CHECKOUT_WORKSPACE_ROOT,
      repo: 'tim',
      mode: 'check'
    })

    expect(result.upToDate).toBe(true)
  })

  test("Should write tim's config as the workspace's own file, with npm updates for the tim folder", async () => {
    root = createDepsWorkspace({ cloned: ['tim'] })

    const result = await syncDependabotConfig({
      workspaceRoot: root,
      repo: 'tim',
      mode: 'write'
    })

    expect({
      path: result.path,
      onDisk: readFileSync(join(root, '.github', 'dependabot.yml'), 'utf8')
    }).toEqual({
      path: join('.github', 'dependabot.yml'),
      onDisk: renderDependabotConfig({
        repo: 'tim',
        dependencySets: fixtureDependencySets(),
        packageNames: [],
        directories: {
          npm: ['/tim'],
          actions: ['/', '/.github/actions/*']
        }
      })
    })
  })
})

const updateDirectories = (content) =>
  yaml
    .load(content)
    .updates.map((update) => [
      update['package-ecosystem'],
      update.directories ?? update.directory
    ])

describe('#syncDependabotConfig for Docker images', () => {
  test('Should give a repo a Docker update for each kind of file its checkout holds, by folder', async () => {
    root = createDepsWorkspace()
    trackFiles(join(root, 'repos', REPO), {
      Dockerfile: 'FROM grafana/k6:2.3.0\n',
      'src/test/resources/floci/Dockerfile': 'FROM floci/floci:2.7.0\n',
      'compose.yml': 'services:\n  db:\n    image: mongo:7.0.28\n'
    })

    const { content } = await syncDependabotConfig({
      workspaceRoot: root,
      repo: REPO,
      mode: 'print'
    })

    expect(updateDirectories(content)).toEqual([
      ['npm', '/'],
      ['github-actions', '/'],
      ['docker', ['/', '/src/test/resources/floci']],
      ['docker-compose', '/']
    ])
  })

  test("Should give tim's file a Docker update for the workspace's own Compose files, leaving out the repos and generated files", async () => {
    root = createDepsWorkspace({ cloned: ['tim', REPO] })
    trackFiles(root, {
      'docker/stack/infrastructure.compose.yml':
        'services:\n  redis:\n    image: redis:7.2.3\n',
      'docker/stack/.staged/compose.yml':
        'services:\n  redis:\n    image: redis:6\n',
      'workareas/scratch/compose.yml': 'services:\n  a:\n    image: redis:5\n'
    })
    trackFiles(join(root, 'repos', REPO), {
      Dockerfile: 'FROM grafana/k6:2.3.0\n'
    })

    const { content } = await syncDependabotConfig({
      workspaceRoot: root,
      repo: 'tim',
      mode: 'print'
    })

    expect(updateDirectories(content)).toEqual([
      ['npm', '/tim'],
      ['github-actions', ['/', '/.github/actions/*']],
      ['docker-compose', '/docker/stack']
    ])
  })
})

describe('#syncDependabotConfig for Docker files git does not track', () => {
  test('Should give no Docker update for a Dockerfile or Compose file git does not track', async () => {
    root = createDepsWorkspace()
    const checkout = join(root, 'repos', REPO)
    mkdirSync(join(checkout, 'build'))
    writeFileSync(
      join(checkout, 'build', 'Dockerfile'),
      'FROM grafana/k6:2.3.0\n'
    )
    writeFileSync(
      join(checkout, 'compose.yml'),
      'services:\n  db:\n    image: mongo:7.0.28\n'
    )

    const { content } = await syncDependabotConfig({
      workspaceRoot: root,
      repo: REPO,
      mode: 'print'
    })

    expect(updateDirectories(content)).toEqual([
      ['npm', '/'],
      ['github-actions', '/']
    ])
  })
})

const npmGroupNames = (content) =>
  Object.keys(
    yaml
      .load(content)
      .updates.find((update) => update['package-ecosystem'] === 'npm').groups
  )

describe('#syncDependabotConfig for the packages a repo names', () => {
  test("Should group a repo-scoped set when the repo's package.json declares a member", async () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAdding([OUTBOUND_PROXY_SET])
    })
    trackFiles(join(root, 'repos', REPO), {
      'package.json': JSON.stringify({
        devDependencies: { vitest: '^4.0.0' },
        dependencies: { 'global-agent': '^3.0.0' }
      })
    })

    const { content } = await syncDependabotConfig({
      workspaceRoot: root,
      repo: REPO,
      mode: 'print'
    })

    expect(npmGroupNames(content)).toEqual([
      'vitest',
      'outbound-proxy',
      'patch-and-minor'
    ])
  })

  test('Should give a repo naming no member of a set no group for it', async () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAdding([OUTBOUND_PROXY_SET])
    })
    trackFiles(join(root, 'repos', REPO), {
      'package.json': JSON.stringify({ dependencies: { eslint: '^9.0.0' } })
    })

    const { content } = await syncDependabotConfig({
      workspaceRoot: root,
      repo: REPO,
      mode: 'print'
    })

    expect(npmGroupNames(content)).toEqual(['eslint', 'patch-and-minor'])
  })

  test("Should give no group for a set whose members only the repo's package-lock.json installs", async () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAdding([OUTBOUND_PROXY_SET])
    })
    trackFiles(join(root, 'repos', REPO), {
      'package.json': JSON.stringify({
        devDependencies: { testcontainers: '^12.0.0' }
      }),
      'package-lock.json': JSON.stringify({
        packages: {
          'node_modules/testcontainers': {},
          'node_modules/undici': {}
        }
      })
    })

    const { content } = await syncDependabotConfig({
      workspaceRoot: root,
      repo: REPO,
      mode: 'print'
    })

    expect(npmGroupNames(content)).toEqual(['patch-and-minor'])
  })
})

const LOG_CHECK_PACKAGE_JSON = `${JSON.stringify({
  name: 'log-check',
  dependencies: { '@defra/cdp-log-pipeline': '0.1.0' }
})}\n`

const namingLogPipeline = () => {
  const dependencySets = fixtureDependencySets()
  return {
    ...dependencySets,
    maven: {
      ...dependencySets.maven,
      npmProjectsNaming: ['@defra/cdp-log-pipeline']
    }
  }
}

describe('#syncDependabotConfig for the npm projects a Java repo holds', () => {
  test('Should give a Java repo an npm update for each folder whose package.json names a package maven.npmProjectsNaming lists', async () => {
    root = createDepsWorkspace({
      dependencySets: namingLogPipeline(),
      cloned: [JAVA_REPO]
    })
    trackFiles(join(root, 'repos', JAVA_REPO), {
      '.github/scripts/package.json': LOG_CHECK_PACKAGE_JSON,
      'tools/package.json': '{ "dependencies": { "left-pad": "1.3.0" } }\n'
    })

    const { content } = await syncDependabotConfig({
      workspaceRoot: root,
      repo: JAVA_REPO,
      mode: 'print'
    })

    expect(updateDirectories(content)).toEqual([
      ['maven', '/'],
      ['npm', '/.github/scripts'],
      ['github-actions', '/']
    ])
  })

  test('Should give a Java repo no npm update when no package.json names a package maven.npmProjectsNaming lists', async () => {
    root = createDepsWorkspace({ cloned: [JAVA_REPO] })
    trackFiles(join(root, 'repos', JAVA_REPO), {
      '.github/scripts/package.json': LOG_CHECK_PACKAGE_JSON
    })

    const { content } = await syncDependabotConfig({
      workspaceRoot: root,
      repo: JAVA_REPO,
      mode: 'print'
    })

    expect(updateDirectories(content)).toEqual([
      ['maven', '/'],
      ['github-actions', '/']
    ])
  })
})
