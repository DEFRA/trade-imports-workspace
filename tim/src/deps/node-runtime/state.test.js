import { rmSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { fixtureDependencySets } from '../../test-support/deps-workspace.js'
import {
  closeHttpMocks,
  installHttpMocks
} from '../../test-support/http-mock.js'
import {
  answerNodeSetNetwork,
  nodeSetClients
} from '../../test-support/node-set-network.js'
import {
  DOCKERFILE,
  NODE_SET_REPO,
  PACKAGE_JSON,
  createNodeSetWorkspace
} from '../../test-support/node-set-workspace.js'
import { nodeSetOf, nodeSetState } from './state.js'

const NOW = new Date('2026-12-18T12:00:00Z')

let root
let mockPool

beforeEach(() => {
  ;({ mockPool } = installHttpMocks())
})

afterEach(() => {
  closeHttpMocks()
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const stateOf = (request = {}) =>
  nodeSetState({
    workspaceRoot: root,
    ref: 'origin/main',
    now: NOW,
    ...nodeSetClients(),
    ...request
  })

const standingOf = ({ repo, read, node, tag, npm, behind, jump, policy }) => ({
  repo,
  read,
  node,
  tag,
  npm,
  behind,
  jump,
  policy
})

describe('#nodeSetState', () => {
  test('Should read each repo in scope at the ref and say how far behind the security target it is', async () => {
    ;({ root } = await createNodeSetWorkspace())
    answerNodeSetNetwork(mockPool)

    const state = await stateOf()

    expect(state.repos.map(standingOf)).toEqual([
      {
        repo: 'tim',
        read: true,
        node: '26.13.1',
        tag: null,
        npm: null,
        behind: true,
        jump: 'minor',
        policy: 'ci-is-enough'
      },
      {
        repo: NODE_SET_REPO,
        read: true,
        node: '26.13.1',
        tag: '3.2.8-node26.13.1',
        npm: '11.19.0',
        behind: true,
        jump: 'minor',
        policy: 'ci-is-enough'
      }
    ])
  })

  test('Should target the security release past its cooldown, with the npm newest in its bundled major', async () => {
    ;({ root } = await createNodeSetWorkspace())
    answerNodeSetNetwork(mockPool)

    const { target } = await stateOf()

    expect(target).toMatchObject({
      tag: '3.2.13-node26.15.1',
      node: '26.15.1',
      npm: '11.21.3',
      skipsCooldown: true,
      reason:
        'nodejs.org marks 26.15.1 as a security release, so it skips the cooldown'
    })
  })

  test('Should give the policy it judged by: the set, the majors, the cooldown and whether security skips it', async () => {
    ;({ root } = await createNodeSetWorkspace())
    answerNodeSetNetwork(mockPool)

    const { policy } = await stateOf()

    expect(policy).toEqual({
      set: 'ci-is-enough',
      parkedMajorFlagAfterDays: 60,
      majorPolicy: 'changelog-driven',
      cooldownDays: 7,
      securityReleasesSkipCooldown: true
    })
  })

  test('Should wait for an image, and keep the target where the repos are, when one base image lacks the security release tag', async () => {
    ;({ root } = await createNodeSetWorkspace())
    answerNodeSetNetwork(mockPool, { developmentTags: ['3.2.8-node26.13.1'] })

    const { target, security } = await stateOf()

    expect({
      tag: target.tag,
      waitingForImage: security.waitingForImage
    }).toEqual({
      tag: '3.2.8-node26.13.1',
      waitingForImage: { node: '26.15.1', since: '2026-12-09' }
    })
  })

  test('Should keep a repo on a newer image than the installable target on its own tag, moving only its npm up to the npm its own Node bundles', async () => {
    ;({ root } = await createNodeSetWorkspace({
      repoFiles: {
        Dockerfile: DOCKERFILE.replace(
          '3.2.8-node26.13.1',
          '3.2.13-node26.15.1'
        ),
        '.nvmrc': 'v26.15.1\n',
        'package.json': PACKAGE_JSON.replace('>=26.13.1', '>=26.15.1')
      }
    }))
    answerNodeSetNetwork(mockPool, { developmentTags: ['3.2.8-node26.13.1'] })

    const { target, repos } = await stateOf({ repos: [NODE_SET_REPO] })

    expect({ target: target.tag, repo: repos[0] }).toMatchObject({
      target: '3.2.8-node26.13.1',
      repo: {
        node: '26.15.1',
        tag: '3.2.13-node26.15.1',
        npm: '11.19.0',
        behind: true,
        jump: 'npm',
        to: { tag: '3.2.13-node26.15.1', node: '26.15.1', npm: '11.21.0' }
      }
    })
  })

  test('Should list a repo with no checkout as not read', async () => {
    ;({ root } = await createNodeSetWorkspace())
    answerNodeSetNetwork(mockPool)
    rmSync(`${root}/repos/${NODE_SET_REPO}`, { recursive: true, force: true })

    const { repos } = await stateOf({ repos: [NODE_SET_REPO] })

    expect(repos.map(standingOf)).toEqual([
      {
        repo: NODE_SET_REPO,
        read: false,
        node: null,
        tag: null,
        npm: null,
        behind: false,
        jump: null,
        policy: null
      }
    ])
  })

  test('Should take the current line from every repo in scope when it reports only the repos given', async () => {
    ;({ root } = await createNodeSetWorkspace({
      repoFiles: { '.nvmrc': 'v24.22.3\n' }
    }))
    answerNodeSetNetwork(mockPool)

    const { line, repos } = await stateOf({ repos: [NODE_SET_REPO] })

    expect({ line, repos: repos.map(standingOf) }).toEqual({
      line: 26,
      repos: [
        {
          repo: NODE_SET_REPO,
          read: true,
          node: '24.22.3',
          tag: null,
          npm: null,
          behind: true,
          jump: 'major',
          policy: 'changelog-driven'
        }
      ]
    })
  })

  test('Should refuse a repo out of scope for the dependency sets', async () => {
    ;({ root } = await createNodeSetWorkspace())

    await expect(
      stateOf({ repos: ['trade-imports-animals-backend'] })
    ).rejects.toMatchObject({ code: 'USAGE' })
  })
})

describe('#nodeSetOf', () => {
  test('Should refuse dependency sets with no runtime set', () => {
    const sets = fixtureDependencySets().sets.map(({ runtime, ...set }) => set)

    expect(() => nodeSetOf({ sets })).toThrow(
      expect.objectContaining({ code: 'NOT_FOUND' })
    )
  })

  test('Should give the set that carries the runtime', () => {
    expect(nodeSetOf(fixtureDependencySets()).name).toBe('node')
  })
})
