import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import {
  NODE_SET_REPO,
  createNodeSetWorkspace
} from '../../test-support/node-set-workspace.js'
import {
  currentNodeOf,
  nodePinScopeOf,
  readNodePins,
  wholeVersionPattern
} from './pins.js'
import { trackedFilesAt, trackedFilesOnDisk } from '../repo-files.js'
import { imageTagParser } from './releases.js'

const imageTagOf = imageTagParser(
  '^(?<image>\\d+\\.\\d+\\.\\d+)-node(?<node>\\d+\\.\\d+\\.\\d+)$'
)

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const pinsAtMain = (repo, options = {}) => {
  const { folder, holdsPins } = nodePinScopeOf(root, repo)
  return readNodePins({
    source: trackedFilesAt(folder, 'origin/main'),
    holdsPins,
    ...options
  })
}

const kindAndValue = ({ file, line, kind, value }) => ({
  file,
  line,
  kind,
  value
})

describe('#readNodePins', () => {
  test("Should read every kind of Node pin in a repo's files at a ref", async () => {
    ;({ root } = await createNodeSetWorkspace())

    const pins = await pinsAtMain(NODE_SET_REPO)

    expect(pins.map(kindAndValue)).toEqual([
      {
        file: '.github/workflows/check-pull-request.yml',
        line: 6,
        kind: 'workflowNodeVersionFile',
        value: '.nvmrc'
      },
      {
        file: '.github/workflows/lighthouse.yml',
        line: 9,
        kind: 'workflowNodeVersion',
        value: '26'
      },
      {
        file: '.github/workflows/lighthouse.yml',
        line: 12,
        kind: 'workflowNodeVersion',
        value: `\${{ matrix.node }}`
      },
      { file: '.nvmrc', line: 1, kind: 'nvmrc', value: 'v26.13.1' },
      {
        file: 'Dockerfile',
        line: 1,
        kind: 'parentVersion',
        value: '3.2.8-node26.13.1'
      },
      {
        file: 'package.json',
        line: 4,
        kind: 'enginesNode',
        value: '>=26.13.1'
      },
      { file: 'package.json', line: 5, kind: 'enginesNpm', value: '>=11.6.2' },
      {
        file: 'package.json',
        line: 7,
        kind: 'packageManager',
        value: 'npm@11.19.0'
      }
    ])
  })

  test('Should read the Markdown lines that name a version given, as whole versions, leaving CHANGELOG.md out', async () => {
    ;({ root } = await createNodeSetWorkspace())

    const pins = await pinsAtMain(NODE_SET_REPO, { docVersions: ['26.13.1'] })

    expect(
      pins.filter(({ kind }) => kind === 'docMention').map(kindAndValue)
    ).toEqual([
      { file: 'README.md', line: 3, kind: 'docMention', value: '26.13.1' }
    ])
  })

  test('Should leave out the Markdown in an ADR or analysis folder, which records the past', async () => {
    ;({ root } = await createNodeSetWorkspace({
      repoFiles: {
        '.nvmrc': 'v26.13.1\n',
        'docs/adr/0001-node.md': 'We chose Node 26.13.1.\n',
        'docs/analysis/runtime.md': 'Measured on Node 26.13.1.\n',
        'docs/running.md': 'Install Node 26.13.1.\n'
      }
    }))

    const pins = await pinsAtMain(NODE_SET_REPO, { docVersions: ['26.13.1'] })

    expect(
      pins.filter(({ kind }) => kind === 'docMention').map(kindAndValue)
    ).toEqual([
      {
        file: 'docs/running.md',
        line: 1,
        kind: 'docMention',
        value: '26.13.1'
      }
    ])
  })

  test("Should read tim's pins from tim/package.json and the workspace's own workflows", async () => {
    ;({ root } = await createNodeSetWorkspace())

    const pins = await pinsAtMain('tim')

    expect(pins.map(kindAndValue)).toEqual([
      {
        file: '.github/workflows/tim-ci.yml',
        line: 6,
        kind: 'workflowNodeVersion',
        value: '26'
      },
      {
        file: 'tim/package.json',
        line: 4,
        kind: 'enginesNode',
        value: '>=26.13.1'
      }
    ])
  })

  test('Should read a FROM line on a Node image with a written tag, and an ARG naming a Node version or base image tag, as pins tim does not manage', async () => {
    ;({ root } = await createNodeSetWorkspace({
      repoFiles: {
        Dockerfile: [
          'ARG PARENT_VERSION=3.2.8-node26.13.1',
          'ARG FRONTEND_NODE_VERSION=26.13.1',
          `ARG FRONTEND_PARENT_VERSION=3.2.8-node\${FRONTEND_NODE_VERSION}`,
          'FROM node:26.13.1-bookworm-slim AS node',
          'FROM --platform=linux/amd64 defradigital/node:3.2.8-node26.13.1 AS pinned',
          `FROM defradigital/node:\${PARENT_VERSION} AS production`,
          'FROM mcr.microsoft.com/playwright:v1.66.1-jammy',
          ''
        ].join('\n')
      }
    }))

    const pins = await pinsAtMain(NODE_SET_REPO)

    expect(
      pins.map(({ line, kind, value, managed }) => ({
        line,
        kind,
        value,
        managed
      }))
    ).toEqual([
      {
        line: 1,
        kind: 'parentVersion',
        value: '3.2.8-node26.13.1',
        managed: true
      },
      { line: 2, kind: 'nodeArg', value: '26.13.1', managed: false },
      {
        line: 3,
        kind: 'nodeArg',
        value: `3.2.8-node\${FRONTEND_NODE_VERSION}`,
        managed: false
      },
      {
        line: 4,
        kind: 'fromNodeImage',
        value: '26.13.1-bookworm-slim',
        managed: false
      },
      {
        line: 5,
        kind: 'fromNodeImage',
        value: '3.2.8-node26.13.1',
        managed: false
      }
    ])
  })

  test('Should read an edit on disk that is not committed from the working tree', async () => {
    let repoPath
    ;({ root, repoPath } = await createNodeSetWorkspace())
    writeFileSync(join(repoPath, '.nvmrc'), 'v26.15.1\n')
    const { holdsPins } = nodePinScopeOf(root, NODE_SET_REPO)

    const pins = await readNodePins({
      source: trackedFilesOnDisk(repoPath),
      holdsPins
    })

    expect(pins.find(({ kind }) => kind === 'nvmrc').value).toBe('v26.15.1')
  })
})

describe('#currentNodeOf', () => {
  test('Should give the Node .nvmrc names, the image tag, its release and the npm packageManager names', async () => {
    ;({ root } = await createNodeSetWorkspace())

    const current = currentNodeOf(await pinsAtMain(NODE_SET_REPO), imageTagOf)

    expect(current).toEqual({
      node: '26.13.1',
      tag: '3.2.8-node26.13.1',
      image: '3.2.8',
      npm: '11.19.0',
      consistent: true
    })
  })

  test('Should give the floor engines.node sets when a repo has no .nvmrc or Dockerfile', () => {
    const pins = [{ kind: 'enginesNode', value: '>=26.13.1' }]

    expect(currentNodeOf(pins, imageTagOf).node).toBe('26.13.1')
  })

  test('Should mark a repo whose .nvmrc and image tag name two versions as not consistent', () => {
    const pins = [
      { kind: 'nvmrc', value: 'v26.15.1' },
      { kind: 'parentVersion', value: '3.2.8-node26.13.1' }
    ]

    expect(currentNodeOf(pins, imageTagOf)).toMatchObject({
      node: '26.15.1',
      consistent: false
    })
  })

  test.each([
    [
      'a FROM line on the official Node image',
      'fromNodeImage',
      '26.13.1-bookworm-slim'
    ],
    ['a FROM line on a base image', 'fromNodeImage', '3.2.8-node26.13.1'],
    ['an ARG naming a Node version', 'nodeArg', '26.13.1']
  ])(
    'Should mark a repo whose .nvmrc and %s name two versions as not consistent',
    (_case, kind, value) => {
      const pins = [
        { kind: 'nvmrc', value: 'v26.15.1' },
        { kind, value }
      ]

      expect(currentNodeOf(pins, imageTagOf)).toMatchObject({
        node: '26.15.1',
        consistent: false
      })
    }
  )

  test('Should count an ARG holding a base image tag built from another ARG as no exact version', () => {
    const pins = [
      { kind: 'nvmrc', value: 'v26.15.1' },
      { kind: 'nodeArg', value: `3.2.13-node\${FRONTEND_NODE_VERSION}` }
    ]

    expect(currentNodeOf(pins, imageTagOf).consistent).toBe(true)
  })

  test('Should count an engines.node that names only a major as no exact version', () => {
    const pins = [
      { kind: 'nvmrc', value: 'v24.22.3' },
      { kind: 'enginesNode', value: '>=24' }
    ]

    expect(currentNodeOf(pins, imageTagOf)).toMatchObject({
      node: '24.22.3',
      consistent: true
    })
  })
})

describe('#wholeVersionPattern', () => {
  test.each([
    ['Node 26.13.1 or later', true],
    ['Node 126.13.1', false],
    ['Node 26.13.10', false],
    ['Node 26.13.1.', true]
  ])('Should find 26.13.1 in "%s": %s', (line, found) => {
    expect(wholeVersionPattern('26.13.1').test(line)).toBe(found)
  })
})
