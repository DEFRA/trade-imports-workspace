import { readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { z } from 'zod'
import {
  NODE_SET_REPO,
  createNodeSetWorkspace
} from '../../test-support/node-set-workspace.js'
import { envelopeOf, runTimInWorkspace } from '../../test-support/tim-cli.js'
import {
  renderNodeMoveLeftText,
  renderNodeMoveText,
  renderNodeStatusText
} from './node.js'

const ONE_DAY_MS = 24 * 60 * 60 * 1000
const daysAgo = (days) => new Date(Date.now() - days * ONE_DAY_MS)
const dateDaysAgo = (days) => daysAgo(days).toISOString().slice(0, 10)

const tagsAnswer = (names) =>
  JSON.stringify({
    next: null,
    results: names.map((name) => ({
      name,
      tag_last_pushed: daysAgo(20).toISOString()
    }))
  })

const NODE_TAGS = ['3.2.8-node26.13.1', '3.2.12-node26.14.0']

let network
let root

afterEach(async () => {
  await network?.close()
  network = undefined
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const startNetwork = async () => {
  const answers = {
    '/v2/namespaces/defradigital/repositories/node/tags': tagsAnswer(NODE_TAGS),
    '/v2/namespaces/defradigital/repositories/node-development/tags':
      tagsAnswer(NODE_TAGS),
    '/dist/index.json': JSON.stringify([
      {
        version: 'v26.14.0',
        date: dateDaysAgo(25),
        npm: '11.20.0',
        lts: 'Krypton',
        security: false
      },
      {
        version: 'v26.13.1',
        date: dateDaysAgo(40),
        npm: '11.19.0',
        lts: 'Krypton',
        security: false
      }
    ]),
    '/npm': JSON.stringify({
      versions: { '11.19.0': {}, '11.20.0': {} },
      time: {
        '11.19.0': daysAgo(60).toISOString(),
        '11.20.0': daysAgo(30).toISOString()
      }
    })
  }
  const server = createServer((request, response) => {
    const answer = answers[new URL(request.url, 'http://network').pathname]
    response.writeHead(answer ? 200 : 404, {
      'content-type': 'application/json'
    })
    response.end(answer ?? '')
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  return {
    env: {
      DOCKER_HUB_URL: origin,
      NODEJS_DIST_URL: `${origin}/dist`,
      npm_config_registry: `${origin}/`
    },
    close: () => new Promise((resolve) => server.close(resolve))
  }
}

const statusEnvelopeSchema = z.object({
  ok: z.literal(true),
  result: z
    .object({
      ref: z.string(),
      line: z.number(),
      target: z
        .object({ tag: z.string(), node: z.string(), npm: z.string() })
        .passthrough(),
      security: z.null(),
      major: z.null(),
      repos: z.array(
        z
          .object({
            repo: z.string(),
            behind: z.boolean(),
            jump: z.string().nullable()
          })
          .passthrough()
      )
    })
    .passthrough()
})

describe('tim deps node status', () => {
  test('Should give the target and how far each repo is behind it as JSON', async () => {
    ;({ root } = await createNodeSetWorkspace())
    network = await startNetwork()

    const run = await runTimInWorkspace(
      root,
      ['deps', 'node', 'status', '--json'],
      {
        env: network.env
      }
    )

    const { result } = statusEnvelopeSchema.parse(envelopeOf(run))
    expect({
      exitCode: run.exitCode,
      target: [result.target.tag, result.target.npm],
      repos: result.repos.map(({ repo, behind, jump }) => [repo, behind, jump])
    }).toEqual({
      exitCode: 0,
      target: ['3.2.12-node26.14.0', '11.20.0'],
      repos: [
        ['tim', true, 'minor'],
        [NODE_SET_REPO, true, 'minor'],
        ['trade-imports-plants-frontend', false, null],
        ['trade-imports-plants-prototype', false, null]
      ]
    })
  })

  test('Should fail and name each Node pin tim does not manage', async () => {
    ;({ root } = await createNodeSetWorkspace({
      otherRepos: {
        'trade-imports-plants-frontend': {
          Dockerfile: [
            'ARG PARENT_VERSION=3.2.8-node26.13.1',
            'FROM node:26.13.1-bookworm-slim AS node',
            ''
          ].join('\n')
        }
      }
    }))
    network = await startNetwork()

    const run = await runTimInWorkspace(root, ['deps', 'node', 'status'], {
      env: network.env
    })

    expect({ exitCode: run.exitCode, stderr: run.stderr }).toEqual({
      exitCode: 1,
      stderr: [
        'tim deps node does not move these Node pins, so a Node move would leave them behind:',
        '  trade-imports-plants-frontend Dockerfile:2: FROM node:26.13.1-bookworm-slim AS node',
        'Take each from ARG PARENT_VERSION, or teach tim deps node to move it.'
      ].join('\n')
    })
  })

  test('Should list the Node pins tim does not manage in the JSON result', async () => {
    ;({ root } = await createNodeSetWorkspace({
      otherRepos: {
        'trade-imports-plants-frontend': {
          Dockerfile: 'ARG FRONTEND_NODE_VERSION=26.13.1\n'
        }
      }
    }))
    network = await startNetwork()

    const run = await runTimInWorkspace(
      root,
      ['deps', 'node', 'status', '--json'],
      { env: network.env }
    )

    expect({
      exitCode: run.exitCode,
      unmanaged: envelopeOf(run).result.unmanaged
    }).toEqual({
      exitCode: 1,
      unmanaged: [
        {
          repo: 'trade-imports-plants-frontend',
          file: 'Dockerfile',
          line: 1,
          kind: 'nodeArg',
          text: 'ARG FRONTEND_NODE_VERSION=26.13.1',
          value: '26.13.1'
        }
      ]
    })
  })
})

describe('tim deps node move', () => {
  test("Should move the repo's pins on disk to the tag and print each line it moved", async () => {
    let repoPath
    ;({ root, repoPath } = await createNodeSetWorkspace())
    network = await startNetwork()

    const run = await runTimInWorkspace(
      root,
      [
        'deps',
        'node',
        'move',
        '--repo',
        NODE_SET_REPO,
        '--to',
        '3.2.12-node26.14.0',
        '--npm',
        '11.20.0'
      ],
      { env: network.env }
    )

    expect({
      exitCode: run.exitCode,
      firstLine: run.stdout.split('\n')[0],
      dockerfile: readFileSync(join(repoPath, 'Dockerfile'), 'utf8').split(
        '\n'
      )[0]
    }).toEqual({
      exitCode: 0,
      firstLine: `${NODE_SET_REPO}: moved 5 Node pins to 3.2.12-node26.14.0:`,
      dockerfile: 'ARG PARENT_VERSION=3.2.12-node26.14.0'
    })
  })

  test('Should refuse a move with neither a tag nor an npm version as a usage error', async () => {
    ;({ root } = await createNodeSetWorkspace())

    const run = await runTimInWorkspace(root, [
      'deps',
      'node',
      'move',
      '--repo',
      NODE_SET_REPO
    ])

    expect({ exitCode: run.exitCode, stderr: run.stderr }).toEqual({
      exitCode: 2,
      stderr:
        'Give the base image tag to move to with --to, the npm version with --npm, or both.'
    })
  })
})

describe('#renderNodeStatusText', () => {
  test('Should print a line per repo, then the target, the security release and the major', () => {
    const text = renderNodeStatusText({
      ref: 'origin/main',
      line: 26,
      repos: [
        {
          repo: 'tim',
          read: true,
          node: '26.13.1',
          tag: null,
          npm: null,
          consistent: true,
          behind: true,
          jump: 'minor',
          policy: 'ci-is-enough'
        },
        { repo: 'trade-imports-idm-stub', read: false, fetched: false }
      ],
      target: {
        tag: '3.2.13-node26.15.1',
        node: '26.15.1',
        npm: '11.21.3',
        policy: 'ci-is-enough',
        installable: true,
        installableOn: '2026-12-25',
        skipsCooldown: true,
        reason:
          'nodejs.org marks 26.15.0 as a security release, so it skips the cooldown'
      },
      security: {
        releases: ['26.15.0'],
        reason: 'nodejs.org marks 26.15.0 as a security release',
        waitingForImage: null
      },
      olderLines: [],
      major: null
    })

    expect(text).toBe(
      [
        'The Node set at origin/main, on Node 26:',
        'tim: Node 26.13.1; behind: minor, ci-is-enough',
        'trade-imports-idm-stub: no checkout or no Node pin to read (fetching origin failed, so this is the local ref)',
        '',
        'Target: 3.2.13-node26.15.1 (Node 26.15.1, npm 11.21.3), ci-is-enough, installable now (nodejs.org marks 26.15.0 as a security release, so it skips the cooldown)',
        'Security: 26.15.0 (nodejs.org marks 26.15.0 as a security release).',
        'Major: no newer LTS major with a base image.'
      ].join('\n')
    )
  })

  test('Should print the repo a repo behind syncs its pins from', () => {
    const text = renderNodeStatusText({
      ref: 'origin/main',
      line: 26,
      repos: [
        {
          repo: 'trade-imports-plants-prototype',
          upstream: 'trade-imports-plants-frontend',
          read: true,
          node: '26.13.1',
          tag: '3.2.8-node26.13.1',
          npm: '11.19.0',
          consistent: true,
          behind: true,
          jump: 'minor',
          policy: 'ci-is-enough'
        }
      ],
      target: null,
      security: null,
      olderLines: [],
      major: null
    })

    expect(text.split('\n')[1]).toBe(
      'trade-imports-plants-prototype: Node 26.13.1, image 3.2.8-node26.13.1, npm 11.19.0; behind: minor, ci-is-enough, moves when it syncs from trade-imports-plants-frontend'
    )
  })

  test('Should print the npm and Node a repo behind only on npm moves to', () => {
    const text = renderNodeStatusText({
      ref: 'origin/main',
      line: 26,
      repos: [
        {
          repo: 'trade-imports-animals-frontend',
          read: true,
          node: '26.15.1',
          tag: '3.2.13-node26.15.1',
          npm: '11.19.0',
          consistent: true,
          behind: true,
          jump: 'npm',
          policy: 'ci-is-enough',
          to: { tag: '3.2.13-node26.15.1', node: '26.15.1', npm: '11.21.0' }
        }
      ],
      target: null,
      security: null,
      olderLines: [],
      major: null
    })

    expect(text.split('\n')[1]).toBe(
      'trade-imports-animals-frontend: Node 26.15.1, image 3.2.13-node26.15.1, npm 11.19.0; behind: npm, ci-is-enough, to npm 11.21.0 on Node 26.15.1'
    )
  })

  test('Should print each lower major with a security release and its target, and the changelogs a newer major crosses', () => {
    const text = renderNodeStatusText({
      ref: 'origin/main',
      line: 26,
      repos: [],
      target: null,
      security: null,
      olderLines: [
        {
          line: 24,
          security: {
            releases: ['24.22.4'],
            reason: 'nodejs.org marks 24.22.4 as a security release',
            waitingForImage: null
          },
          target: {
            tag: '3.2.14-node24.22.4',
            node: '24.22.4',
            npm: null,
            policy: 'ci-is-enough',
            installable: true,
            installableOn: '2026-12-23',
            skipsCooldown: true,
            reason:
              'nodejs.org marks 24.22.4 as a security release, so it skips the cooldown'
          }
        }
      ],
      major: {
        tag: '3.3.1-node28.1.0',
        node: '28.1.0',
        lts: 'Lumen',
        policy: 'changelog-driven',
        installable: true,
        installableOn: '2026-11-09',
        changelogs: ['CHANGELOG_V27.md', 'CHANGELOG_V28.md']
      }
    })

    expect(text).toBe(
      [
        'The Node set at origin/main, on Node 26:',
        '',
        'Target: no base image release on the current line is installable yet.',
        'Security: no security release newer than the Node the repos run.',
        'Node 24 security: 24.22.4 (nodejs.org marks 24.22.4 as a security release).',
        '  Target on Node 24: 3.2.14-node24.22.4 (Node 24.22.4), ci-is-enough, installable now (nodejs.org marks 24.22.4 as a security release, so it skips the cooldown)',
        'Major: 3.3.1-node28.1.0 (Node 28.1.0, LTS Lumen), changelog-driven, installable; read CHANGELOG_V27.md, CHANGELOG_V28.md'
      ].join('\n')
    )
  })
})

describe('#renderNodeMoveText', () => {
  test('Should say every pin is already at the tag when nothing moved', () => {
    expect(
      renderNodeMoveText({
        repo: 'tim',
        to: { tag: '3.2.13-node26.15.1' },
        changed: []
      })
    ).toBe('tim: every Node pin is already at 3.2.13-node26.15.1.')
  })
})

describe('#renderNodeMoveLeftText', () => {
  test('Should name each Node pin the move left behind', () => {
    expect(
      renderNodeMoveLeftText({
        repo: 'trade-imports-ins-tests',
        left: [
          {
            file: 'Dockerfile',
            line: 1,
            text: 'FROM node:26.15.1-bookworm-slim'
          }
        ]
      })
    ).toBe(
      [
        'trade-imports-ins-tests: tim deps node does not move these Node pins, so they stay as they were:',
        '  Dockerfile:1: FROM node:26.15.1-bookworm-slim',
        'Take each from ARG PARENT_VERSION, or teach tim deps node to move it.'
      ].join('\n')
    )
  })

  test('Should print nothing when the move left no pin behind', () => {
    expect(renderNodeMoveLeftText({ repo: 'tim', left: [] })).toBe('')
  })
})
