import { baseTextsOf } from './changed-strings.js'

const PLACEHOLDER = /\{\{\s*\w+\s*\}\}/

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const patternOf = (nunjucks) =>
  new RegExp(
    `^${nunjucks.trim().split(PLACEHOLDER).map(escapeRegExp).join('.+')}$`,
    's'
  )

const isFunctionLeaf = (value) =>
  typeof value.nunjucks === 'string' && Array.isArray(value.args)

const leavesOf = (value, keyPath = []) => {
  if (typeof value === 'string') {
    return [{ keyPath, text: value.trim() }]
  }
  if (value === null || typeof value !== 'object') return []
  if (!Array.isArray(value) && isFunctionLeaf(value)) {
    return [{ keyPath, pattern: patternOf(value.nunjucks) }]
  }
  return Object.entries(value).flatMap(([key, item]) =>
    leavesOf(item, [...keyPath, key])
  )
}

const matches = (leaf, text) =>
  leaf.pattern ? leaf.pattern.test(text) : leaf.text === text

const parentOf = (keyPath) => keyPath.slice(0, -1).join('.')

const isNotShownBy = (shownTexts) => (leaf) =>
  !shownTexts.some((shown) => matches(leaf, shown))

const hasSiblingTheBasePageDidNotShow = ({
  leaf,
  leaves,
  notRead,
  shownTexts
}) => {
  const parent = parentOf(leaf.keyPath)
  const hiddenLeaves = leaves
    .filter((other) => other !== leaf && parentOf(other.keyPath) === parent)
    .filter(isNotShownBy(shownTexts))
  const hiddenNotRead = notRead.filter(
    (path) => parentOf(path.split('.')) === parent
  )
  return hiddenLeaves.length + hiddenNotRead.length > 0
}

/**
 * Where a changed string of a taken page belongs in the real frontend's
 * English copy, found by its base text in the base export's words.
 *
 * A text is placed on one plain leaf as `{ keyPath }`. Otherwise `reason` says
 * why an engineer has to place it: `function-leaf` (the text comes from a
 * template-literal leaf, or from a function leaf tim could not read),
 * `keyed-by-state` (the leaf is one of several in a group whose other words
 * the page did not show), `ambiguous` (two leaves hold the text) or
 * `not-in-copy` (no leaf holds it).
 *
 * @param {object} args
 * @param {object} args.baseExport - The export the page was taken from
 * @param {string} args.text - The base text of the changed string
 * @returns {{ keyPath: string[] } | { reason: string }}
 */
export const placeChange = ({ baseExport, text }) => {
  const { words, notRead } = baseExport
  const leaves = leavesOf(words)
  const found = leaves.filter((leaf) => matches(leaf, text.trim()))
  if (found.length > 1) return { reason: 'ambiguous' }
  if (found.length === 0) {
    return { reason: notRead.length > 0 ? 'function-leaf' : 'not-in-copy' }
  }
  const [leaf] = found
  if (leaf.pattern) return { reason: 'function-leaf' }
  const isInAGroup = leaf.keyPath.length > 1
  const isKeyedByState =
    isInAGroup &&
    hasSiblingTheBasePageDidNotShow({
      leaf,
      leaves,
      notRead,
      shownTexts: baseTextsOf(baseExport)
    })
  return isKeyedByState
    ? { reason: 'keyed-by-state' }
    : { keyPath: leaf.keyPath }
}
