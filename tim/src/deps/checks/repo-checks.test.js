import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { fixtureDependencySets } from '../../test-support/deps-workspace.js'
import {
  NODE_SET_REPO,
  createNodeSetWorkspace
} from '../../test-support/node-set-workspace.js'
import { checkRepo } from './repo-checks.js'

const SHA = 'df8fcbf68e4d0aa897a60b23717c13dec6bfe079'

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const FRONTEND_PACKAGE_JSON = `${JSON.stringify(
  {
    name: 'trade-imports-animals-frontend',
    dependencies: { 'govuk-frontend': '^6.6.0', joi: '18.3.2' },
    overrides: { 'hapi-pulse': { joi: '18.3.2' } }
  },
  null,
  2
)}\n`

const CHECK_WORKFLOW = [
  'jobs:',
  '  build:',
  '    steps:',
  '      - uses: actions/checkout@v7',
  `      - uses: actions/setup-node@${SHA} # v7.0.0`,
  '      - uses: DEFRA/cdp-build-action/build@main',
  ''
].join('\n')

const STACK_COMPOSE = [
  'services:',
  '  floci:',
  '    image: floci/floci:2.7.0',
  ''
].join('\n')

const workspaceWithFindings = () =>
  createNodeSetWorkspace({
    dependencySets: {
      ...fixtureDependencySets(),
      actions: { mainBranchAllowed: ['DEFRA/cdp-build-action'] }
    },
    repoFiles: {
      'package.json': FRONTEND_PACKAGE_JSON,
      '.github/workflows/check-pull-request.yml': CHECK_WORKFLOW
    },
    otherRepos: {
      'trade-imports-animals-backend': {
        'src/test/resources/containers/floci.Dockerfile':
          'FROM floci/floci:2.8.0\n',
        'src/test/java/IntegrationBase.java':
          'var mongo = DockerImageName.parse("mongo:7.0");\n'
      }
    },
    workspaceFiles: {
      'docker/stack/infrastructure.compose.yml': STACK_COMPOSE,
      '.github/workflows/tim-ci.yml': `      - uses: actions/checkout@${SHA}\n`
    }
  })

const placesOf = ({ findings }) =>
  findings.map(({ check, file, line }) => `${check} ${file}:${line}`)

describe('#checkRepo', () => {
  test("Should run every check against a repo's files and list what each finds, in check order", async () => {
    ;({ root } = await workspaceWithFindings())

    const result = await checkRepo({ workspaceRoot: root, repo: NODE_SET_REPO })

    expect({ checks: result.checks, places: placesOf(result) }).toEqual({
      checks: [
        'overrides',
        'set-ranges',
        'action-refs',
        'stack-images',
        'unmoved-pins',
        'dockerfile-npm'
      ],
      places: [
        'overrides package.json:9',
        'set-ranges package.json:4',
        'action-refs .github/workflows/check-pull-request.yml:4'
      ]
    })
  })

  test("Should compare a Java repo's test images with the stack the workspace runs, and name an image its test code writes as a string", async () => {
    ;({ root } = await workspaceWithFindings())

    const result = await checkRepo({
      workspaceRoot: root,
      repo: 'trade-imports-animals-backend'
    })

    expect(placesOf(result)).toEqual([
      'stack-images src/test/resources/containers/floci.Dockerfile:1',
      'stack-images src/test/java/IntegrationBase.java:1'
    ])
  })

  test("Should compare a Node repo's test helper images with the stack, and name an image its test code writes as a string, leaving out code that is not a test", async () => {
    ;({ root } = await createNodeSetWorkspace({
      repoFiles: {
        'package.json': '{}\n',
        'src/server/common/test-helpers/floci/floci.Dockerfile':
          'FROM floci/floci:2.8.0\n',
        'src/server/common/helpers/cache.test.js':
          "const mongo = await new GenericContainer('mongo:7.0').start()\n",
        'src/server/common/helpers/cache.js':
          "const image = new GenericContainer('mongo:7.0')\n"
      },
      workspaceFiles: {
        'docker/stack/infrastructure.compose.yml': STACK_COMPOSE
      }
    }))

    const result = await checkRepo({
      workspaceRoot: root,
      repo: NODE_SET_REPO,
      checks: ['stack-images']
    })

    expect(placesOf(result)).toEqual([
      'stack-images src/server/common/test-helpers/floci/floci.Dockerfile:1',
      'stack-images src/server/common/helpers/cache.test.js:1'
    ])
  })

  test("Should check tim/package.json and the workspace's own workflows for tim", async () => {
    ;({ root } = await workspaceWithFindings())

    const result = await checkRepo({ workspaceRoot: root, repo: 'tim' })

    expect(placesOf(result)).toEqual([
      'action-refs .github/workflows/tim-ci.yml:1'
    ])
  })

  test('Should run only the checks asked for', async () => {
    ;({ root } = await workspaceWithFindings())

    const result = await checkRepo({
      workspaceRoot: root,
      repo: NODE_SET_REPO,
      checks: ['action-refs']
    })

    expect({ checks: result.checks, places: placesOf(result) }).toEqual({
      checks: ['action-refs'],
      places: ['action-refs .github/workflows/check-pull-request.yml:4']
    })
  })

  test('Should read the repo at a ref when given one, leaving out an edit on disk', async () => {
    let repoPath
    ;({ root, repoPath } = await workspaceWithFindings())
    writeFileSync(
      join(repoPath, '.github/workflows/check-pull-request.yml'),
      ''
    )

    const atMain = await checkRepo({
      workspaceRoot: root,
      repo: NODE_SET_REPO,
      ref: 'origin/main',
      checks: ['action-refs']
    })
    const onDisk = await checkRepo({
      workspaceRoot: root,
      repo: NODE_SET_REPO,
      checks: ['action-refs']
    })

    expect([placesOf(atMain).length, placesOf(onDisk).length]).toEqual([1, 0])
  })

  test('Should refuse a ref the repo does not have, naming the ref and the repo', async () => {
    ;({ root } = await workspaceWithFindings())

    await expect(
      checkRepo({
        workspaceRoot: root,
        repo: NODE_SET_REPO,
        ref: 'origin/no-such-branch'
      })
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: `Can't find origin/no-such-branch in ${NODE_SET_REPO}. Fetch the repo, or give a ref it has.`
    })
  })

  test('Should refuse a repo repos.json does not list', async () => {
    ;({ root } = await workspaceWithFindings())

    await expect(
      checkRepo({ workspaceRoot: root, repo: 'trade-imports-nowhere' })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message:
        'trade-imports-nowhere is not in repos.json. Give a repo it lists, or tim for the workspace.'
    })
  })
})

const LOG_CHECK_PACKAGE_JSON = `${JSON.stringify({
  dependencies: { '@defra/cdp-log-pipeline': '0.1.0' }
})}\n`

const javaRepoWorkspace = ({ npmProjectsNaming, acceptedUnmovedPins }) => {
  const dependencySets = fixtureDependencySets()
  return createNodeSetWorkspace({
    dependencySets: {
      ...dependencySets,
      maven: { ...dependencySets.maven, npmProjectsNaming },
      acceptedUnmovedPins
    },
    repoFiles: { 'package.json': '{}\n' },
    otherRepos: {
      'trade-imports-animals-backend': {
        '.mvn/wrapper/maven-wrapper.properties':
          'distributionUrl=https://repo.maven.apache.org/apache-maven-3.10.3-bin.zip\n',
        '.github/scripts/package.json': LOG_CHECK_PACKAGE_JSON,
        'compose.yml':
          'services:\n  floci:\n    image: hectorvent/floci:latest-aws\n'
      }
    }
  })
}

describe('#checkRepo unmoved-pins', () => {
  test("Should name a Java repo's Maven wrapper, an npm project no update covers and a floating image", async () => {
    ;({ root } = await javaRepoWorkspace({
      npmProjectsNaming: [],
      acceptedUnmovedPins: []
    }))

    const result = await checkRepo({
      workspaceRoot: root,
      repo: 'trade-imports-animals-backend',
      checks: ['unmoved-pins']
    })

    expect(placesOf(result)).toEqual([
      'unmoved-pins .mvn/wrapper/maven-wrapper.properties:1',
      'unmoved-pins .github/scripts/package.json:1',
      'unmoved-pins compose.yml:3'
    ])
  })

  test('Should leave out an npm project the generated config covers and each pin the accepted list names', async () => {
    ;({ root } = await javaRepoWorkspace({
      npmProjectsNaming: ['@defra/cdp-log-pipeline'],
      acceptedUnmovedPins: [
        { kind: 'maven-wrapper', movedBy: 'A person.', reason: 'No bot.' },
        {
          kind: 'floating-image',
          image: 'hectorvent/floci:latest-aws',
          movedBy: 'Nothing.',
          reason: 'No versioned tag.'
        }
      ]
    }))

    const result = await checkRepo({
      workspaceRoot: root,
      repo: 'trade-imports-animals-backend',
      checks: ['unmoved-pins']
    })

    expect(result.findings).toEqual([])
  })
})

describe('#checkRepo dockerfile-npm', () => {
  test("Should name an npm ci in a repo's Dockerfile that runs before .npmrc is copied, when the repo tracks .npmrc", async () => {
    ;({ root } = await createNodeSetWorkspace({
      repoFiles: {
        'package.json': '{}\n',
        '.npmrc': 'min-release-age=7\n',
        Dockerfile: 'FROM node:26.13.1\nCOPY package*.json ./\nRUN npm ci\n'
      }
    }))

    const result = await checkRepo({
      workspaceRoot: root,
      repo: NODE_SET_REPO,
      checks: ['dockerfile-npm']
    })

    expect(placesOf(result)).toEqual(['dockerfile-npm Dockerfile:3'])
  })
})
