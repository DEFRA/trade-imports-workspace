import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import semver from 'semver'
import { TimError } from '../../errors.js'
import { wholeVersionPattern } from './pins.js'

const refuse = ({ file, line, text }, why) => {
  throw new TimError(
    'PARSE',
    `Can't move the Node pin at ${file}:${line} ("${text.trim()}"): ${why}. Move it by hand, or change it to a form tim deps node move knows.`
  )
}

const replaceValue = (pin, to) => pin.text.replace(pin.value, to)

const FLOOR = /^>=\s*v?(\d+(?:\.\d+){0,2})$/

const floorPinLine = (pin, version) => {
  if (!FLOOR.test(pin.value.trim())) {
    refuse(pin, 'it is not a >= floor')
  }
  return replaceValue(pin, `>=${version}`)
}

const floorMajorOf = (value) =>
  Number(FLOOR.exec(value.trim())?.[1].split('.')[0])

const packageManagerLine = (pin, npm) => {
  const match = /^npm@(\d+\.\d+\.\d+)$/.exec(pin.value)
  if (!match) refuse(pin, 'it is not npm@<version> with no hash')
  return replaceValue(pin, `npm@${npm}`)
}

const unquoted = (value) => value.replace(/^(['"])(.*)\1$/, '$2')

const workflowNodeVersionLine = (pin, { node }) => {
  const value = unquoted(pin.value)
  if (value.includes('${{')) return pin.text
  const major = /^(\d+)(\.x)?$/.exec(value)
  if (major) {
    return replaceValue(
      pin,
      pin.value.replace(major[1], String(semver.major(node)))
    )
  }
  if (/^v?\d+\.\d+\.\d+$/.test(value)) {
    return replaceValue(pin, pin.value.replace(value.replace(/^v/, ''), node))
  }
  return refuse(pin, 'it is neither a major nor a full version')
}

const nvmrcLine = (pin, { node }) =>
  `${pin.value.startsWith('v') ? 'v' : ''}${node}`

const lineMovers = {
  parentVersion: (pin, { tag }) => (tag ? replaceValue(pin, tag) : pin.text),
  nvmrc: nvmrcLine,
  enginesNode: (pin, { node }) => floorPinLine(pin, node),
  enginesNpm: (pin, { npm }) =>
    npm && floorMajorOf(pin.value) !== semver.major(npm)
      ? floorPinLine(pin, npm)
      : pin.text,
  packageManager: (pin, { npm }) =>
    npm ? packageManagerLine(pin, npm) : pin.text,
  workflowNodeVersion: workflowNodeVersionLine,
  workflowNodeVersionFile: (pin) => pin.text,
  docMention: (pin, { node, fromNode }) =>
    pin.text.replace(wholeVersionPattern(fromNode), node),
  nodeArg: (pin) => refuse(pin, 'tim deps node does not move this ARG'),
  fromNodeImage: (pin) =>
    refuse(pin, 'tim deps node does not move a tag written in a FROM line')
}

/**
 * The line each pin moves to for a target: the base image tag in
 * `ARG PARENT_VERSION`, `.nvmrc` to the Node version, `engines.node` to
 * `>=` it, `packageManager` to the npm version, `engines.npm` to `>=` it
 * only when the npm major changes, a workflow's `node-version` to the
 * target's major (or full version, when it names one), and a Markdown
 * mention of `fromNode` to the Node version. A `node-version-file` and a
 * workflow expression stay as they are.
 *
 * @param {object[]} pins - From `readNodePins`
 * @param {{tag: string|null, node: string, npm: string|null, fromNode: string}} to
 * @returns {{file: string, line: number, from: string, to: string}[]} Only the lines that change
 * @throws {TimError} PARSE naming a pin in a form it cannot move, or a pin `readNodePins` marks `managed: false`
 */
export const pinMoves = (pins, to) =>
  pins
    .map((pin) => ({
      file: pin.file,
      line: pin.line,
      from: pin.text,
      to: lineMovers[pin.kind](pin, to)
    }))
    .filter(({ from, to: moved }) => from !== moved)

const applyToFile = (folder, file, moves) => {
  const path = join(folder, file)
  const lines = readFileSync(path, 'utf8').split('\n')
  const stale = moves.find(({ line, from }) => lines[line - 1] !== from)
  if (stale) {
    throw new TimError(
      'LOST_UPDATE',
      `${file}:${stale.line} changed while tim was reading it. Run the move again.`
    )
  }
  const moveByLine = new Map(moves.map((move) => [move.line, move.to]))
  const moved = lines.map((text, index) => moveByLine.get(index + 1) ?? text)
  writeFileSync(path, moved.join('\n'))
}

/**
 * Write pin moves into a checkout, one file at a time.
 *
 * @param {string} folder
 * @param {{file: string, line: number, from: string, to: string}[]} moves - From {@link pinMoves}
 * @throws {TimError} LOST_UPDATE when a line no longer holds what was read
 */
export const writePinMoves = (folder, moves) => {
  const byFile = Object.groupBy(moves, ({ file }) => file)
  Object.entries(byFile).forEach(([file, fileMoves]) =>
    applyToFile(folder, file, fileMoves)
  )
}
