import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import {
  closeHttpMocks,
  installHttpMocks
} from '../../test-support/http-mock.js'
import {
  answerNodeSetNetwork,
  nodeSetClients
} from '../../test-support/node-set-network.js'
import {
  NODE_SET_REPO,
  REPO_FILES,
  UPSTREAM_SYNCED_REPO,
  createNodeSetWorkspace
} from '../../test-support/node-set-workspace.js'
import { moveRepoNodePins } from './move-repo.js'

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

const moveTo = (tag, request = {}) =>
  moveRepoNodePins({
    workspaceRoot: root,
    repo: NODE_SET_REPO,
    tag,
    dockerHub: nodeSetClients().dockerHub,
    ...request
  })

describe('#moveRepoNodePins', () => {
  test("Should move the repo's pins on disk to the tag and the npm given, and say from what", async () => {
    let repoPath
    ;({ root, repoPath } = await createNodeSetWorkspace())
    answerNodeSetNetwork(mockPool)

    const moved = await moveTo('3.2.13-node26.15.1', { npm: '11.21.3' })

    expect({
      from: moved.from,
      to: moved.to,
      files: moved.changed.map(({ file, line }) => `${file}:${line}`),
      nvmrc: readFileSync(join(repoPath, '.nvmrc'), 'utf8')
    }).toEqual({
      from: { node: '26.13.1', tag: '3.2.8-node26.13.1', npm: '11.19.0' },
      to: { node: '26.15.1', tag: '3.2.13-node26.15.1', npm: '11.21.3' },
      files: [
        '.nvmrc:1',
        'Dockerfile:1',
        'README.md:3',
        'package.json:4',
        'package.json:7'
      ],
      nvmrc: 'v26.15.1\n'
    })
  })

  test("Should move tim's engines.node and leave its workflow major alone inside one major", async () => {
    ;({ root } = await createNodeSetWorkspace())
    answerNodeSetNetwork(mockPool)

    const moved = await moveTo('3.2.13-node26.15.1', { repo: 'tim' })

    expect(moved.changed).toEqual([
      {
        file: 'tim/package.json',
        line: 4,
        from: '    "node": ">=26.13.1"',
        to: '    "node": ">=26.15.1"'
      }
    ])
  })

  test('Should move only the npm pins, keeping the Node and tag, when given npm and no tag', async () => {
    let repoPath
    ;({ root, repoPath } = await createNodeSetWorkspace())

    const moved = await moveTo(undefined, { npm: '11.21.3' })

    expect({
      from: moved.from,
      to: moved.to,
      changed: moved.changed,
      nvmrc: readFileSync(join(repoPath, '.nvmrc'), 'utf8')
    }).toEqual({
      from: { node: '26.13.1', tag: '3.2.8-node26.13.1', npm: '11.19.0' },
      to: { node: '26.13.1', tag: '3.2.8-node26.13.1', npm: '11.21.3' },
      changed: [
        {
          file: 'package.json',
          line: 7,
          from: '  "packageManager": "npm@11.19.0",',
          to: '  "packageManager": "npm@11.21.3",'
        }
      ],
      nvmrc: 'v26.13.1\n'
    })
  })

  test('Should refuse a move given neither a tag nor an npm version', async () => {
    ;({ root } = await createNodeSetWorkspace())

    await expect(moveTo(undefined)).rejects.toMatchObject({
      code: 'USAGE',
      message:
        'Give the base image tag to move to with --to, the npm version with --npm, or both.'
    })
  })

  test('Should refuse a tag one base image lacks', async () => {
    ;({ root } = await createNodeSetWorkspace())
    answerNodeSetNetwork(mockPool, { developmentTags: ['3.2.8-node26.13.1'] })

    await expect(moveTo('3.2.13-node26.15.1')).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message:
        'Docker Hub has no 3.2.13-node26.15.1 tag for defradigital/node-development. Move to a tag every base image has.'
    })
  })

  test('Should move a Node repo the dependency sets leave out', async () => {
    ;({ root } = await createNodeSetWorkspace({
      otherRepos: { 'trade-imports-plants-frontend': REPO_FILES }
    }))
    answerNodeSetNetwork(mockPool)

    await moveTo('3.2.13-node26.15.1', {
      repo: 'trade-imports-plants-frontend'
    })

    expect(
      readFileSync(
        join(root, 'repos', 'trade-imports-plants-frontend', '.nvmrc'),
        'utf8'
      )
    ).toBe('v26.15.1\n')
  })

  test('Should move the pins it can and list the ones it leaves behind, such as a FROM node: line', async () => {
    let repoPath
    ;({ root, repoPath } = await createNodeSetWorkspace({
      repoFiles: {
        ...REPO_FILES,
        'Dockerfile.e2e': 'FROM node:26.13.1-bookworm-slim\n'
      }
    }))
    answerNodeSetNetwork(mockPool)

    const moved = await moveTo('3.2.13-node26.15.1')

    expect({
      left: moved.left,
      nvmrc: readFileSync(join(repoPath, '.nvmrc'), 'utf8'),
      e2e: readFileSync(join(repoPath, 'Dockerfile.e2e'), 'utf8')
    }).toEqual({
      left: [
        {
          file: 'Dockerfile.e2e',
          line: 1,
          text: 'FROM node:26.13.1-bookworm-slim'
        }
      ],
      nvmrc: 'v26.15.1\n',
      e2e: 'FROM node:26.13.1-bookworm-slim\n'
    })
  })

  test('Should refuse a repo that takes its pins from its upstream, leaving its pins as they were', async () => {
    ;({ root } = await createNodeSetWorkspace({
      otherRepos: { [UPSTREAM_SYNCED_REPO]: REPO_FILES }
    }))

    const refusal = moveTo('3.2.13-node26.15.1', {
      repo: UPSTREAM_SYNCED_REPO
    })

    await expect(refusal).rejects.toMatchObject({
      code: 'USAGE',
      message:
        'trade-imports-plants-prototype takes its Node pins from trade-imports-plants-frontend when it syncs. Move trade-imports-plants-frontend, then sync trade-imports-plants-prototype from it.'
    })
    expect(
      readFileSync(join(root, 'repos', UPSTREAM_SYNCED_REPO, '.nvmrc'), 'utf8')
    ).toBe('v26.13.1\n')
  })

  test("Should refuse a tag the set's tag pattern does not read", async () => {
    ;({ root } = await createNodeSetWorkspace())

    await expect(moveTo('latest')).rejects.toMatchObject({ code: 'USAGE' })
  })
})
