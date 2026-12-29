import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import {
  NODE_SET_REPO,
  createNodeSetWorkspace
} from '../../test-support/node-set-workspace.js'
import { pinMoves, writePinMoves } from './move.js'
import { trackedFilesOnDisk } from '../repo-files.js'
import { nodePinScopeOf, readNodePins } from './pins.js'

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const TO_26_15_1 = {
  tag: '3.2.13-node26.15.1',
  node: '26.15.1',
  npm: '11.21.0',
  fromNode: '26.13.1'
}

const repoPins = async (repoPath) =>
  readNodePins({
    source: trackedFilesOnDisk(repoPath),
    holdsPins: nodePinScopeOf(root, NODE_SET_REPO).holdsPins,
    docVersions: ['26.13.1']
  })

const pinOf = (kind, value, text = `x ${value}`) => ({
  file: 'f',
  line: 1,
  kind,
  text,
  value
})

describe('#pinMoves', () => {
  test('Should move the image tag, .nvmrc, engines.node, packageManager and the README, and leave the rest', async () => {
    let repoPath
    ;({ root, repoPath } = await createNodeSetWorkspace())

    const moves = pinMoves(await repoPins(repoPath), TO_26_15_1)

    expect(moves).toEqual([
      { file: '.nvmrc', line: 1, from: 'v26.13.1', to: 'v26.15.1' },
      {
        file: 'Dockerfile',
        line: 1,
        from: 'ARG PARENT_VERSION=3.2.8-node26.13.1',
        to: 'ARG PARENT_VERSION=3.2.13-node26.15.1'
      },
      {
        file: 'README.md',
        line: 3,
        from: 'Node 26.13.1 or later, and npm 11.6.2 or later.',
        to: 'Node 26.15.1 or later, and npm 11.6.2 or later.'
      },
      {
        file: 'package.json',
        line: 4,
        from: '    "node": ">=26.13.1",',
        to: '    "node": ">=26.15.1",'
      },
      {
        file: 'package.json',
        line: 7,
        from: '  "packageManager": "npm@11.19.0",',
        to: '  "packageManager": "npm@11.21.0",'
      }
    ])
  })

  test('Should move engines.npm and a workflow node-version major on a move to another major', () => {
    const moves = pinMoves(
      [
        pinOf('enginesNpm', '>=11.6.2', '"npm": ">=11.6.2"'),
        pinOf('workflowNodeVersion', '24', 'node-version: 24')
      ],
      { tag: null, node: '26.15.1', npm: '12.0.0', fromNode: '24.22.3' }
    )

    expect(moves.map(({ to }) => to)).toEqual([
      '"npm": ">=12.0.0"',
      'node-version: 26'
    ])
  })

  test('Should move a workflow node-version that names a full version to the target version', () => {
    const moves = pinMoves(
      [pinOf('workflowNodeVersion', "'26.13.1'", "node-version: '26.13.1'")],
      TO_26_15_1
    )

    expect(moves.map(({ to }) => to)).toEqual(["node-version: '26.15.1'"])
  })

  test.each([
    ['an engines.node that is not a floor', pinOf('enginesNode', '^26.13.1')],
    [
      'a packageManager with a hash',
      pinOf('packageManager', 'npm@11.19.0+sha512.abc')
    ],
    [
      'a workflow node-version it cannot read',
      pinOf('workflowNodeVersion', 'lts/*')
    ]
  ])('Should refuse %s, naming the file and line', (_case, pin) => {
    expect(() => pinMoves([pin], TO_26_15_1)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: expect.stringMatching(/^Can't move the Node pin at f:1 /)
      })
    )
  })

  test.each([
    [
      'a FROM line on the official Node image',
      pinOf('fromNodeImage', '26.13.1-bookworm-slim')
    ],
    [
      'an ARG naming a Node version',
      pinOf('nodeArg', '26.13.1', 'ARG FRONTEND_NODE_VERSION=26.13.1')
    ]
  ])('Should leave out %s, which tim does not move', (_case, pin) => {
    const nvmrc = { ...pinOf('nvmrc', 'v26.13.1', 'v26.13.1'), line: 2 }

    const moves = pinMoves([{ ...pin, managed: false }, nvmrc], TO_26_15_1)

    expect(moves).toEqual([
      { file: 'f', line: 2, from: 'v26.13.1', to: 'v26.15.1' }
    ])
  })
})

describe('#writePinMoves', () => {
  test('Should write each moved line into its file and leave every other line as it was', async () => {
    let repoPath
    ;({ root, repoPath } = await createNodeSetWorkspace())

    writePinMoves(repoPath, pinMoves(await repoPins(repoPath), TO_26_15_1))

    expect(readFileSync(join(repoPath, 'package.json'), 'utf8')).toBe(
      [
        '{',
        '  "name": "trade-imports-animals-frontend",',
        '  "engines": {',
        '    "node": ">=26.15.1",',
        '    "npm": ">=11.6.2"',
        '  },',
        '  "packageManager": "npm@11.21.0",',
        '  "dependencies": {',
        '    "node": "1.0.0"',
        '  }',
        '}',
        ''
      ].join('\n')
    )
  })

  test('Should refuse a line that changed after it was read, naming the file and line', async () => {
    let repoPath
    ;({ root, repoPath } = await createNodeSetWorkspace())
    const moves = pinMoves(await repoPins(repoPath), TO_26_15_1)
    writeFileSync(join(repoPath, '.nvmrc'), 'v26.14.0\n')

    expect(() => writePinMoves(repoPath, moves)).toThrow(
      expect.objectContaining({
        code: 'LOST_UPDATE',
        message:
          '.nvmrc:1 changed while tim was reading it. Run the move again.'
      })
    )
  })
})
