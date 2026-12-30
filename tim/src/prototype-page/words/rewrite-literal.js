import { parse } from 'acorn'

export const WELSH_NEEDED = '[Welsh needed]'

export const welshTextOf = (text) => `${WELSH_NEEDED} ${text}`

const nameOf = (property) =>
  String(
    property.key.type === 'Identifier' ? property.key.name : property.key.value
  )

const isNamed = (key) => (property) =>
  property.type === 'Property' &&
  !property.computed &&
  ['Identifier', 'Literal'].includes(property.key.type) &&
  nameOf(property) === key

const copyObjectOf = ({ body }) => {
  const named = body
    .filter(({ type }) => type === 'ExportNamedDeclaration')
    .flatMap(({ declaration }) => declaration?.declarations ?? [])
    .find(({ id }) => id.name === 'copy')
  const exportedDefault = body.find(
    ({ type }) => type === 'ExportDefaultDeclaration'
  )
  return named?.init ?? exportedDefault?.declaration
}

const childOf = (node, key) => {
  if (node?.type === 'ObjectExpression') {
    return node.properties.find(isNamed(key))?.value
  }
  if (node?.type === 'ArrayExpression') return node.elements[Number(key)]
  return undefined
}

const isPlainStringLiteral = (node) =>
  (node?.type === 'Literal' && typeof node.value === 'string') ||
  (node?.type === 'TemplateLiteral' && node.expressions.length === 0)

const literalNodeAt = ({ source, keyPath }) => {
  const program = parse(source, { ecmaVersion: 'latest', sourceType: 'module' })
  const leaf = keyPath.reduce(
    (node, key) => childOf(node, key),
    copyObjectOf(program)
  )
  return isPlainStringLiteral(leaf) ? leaf : undefined
}

/**
 * The text of the plain string literal at a key path of a copy source.
 *
 * @param {object} args
 * @param {string} args.source - A copy module that exports `copy` or a default object
 * @param {string[]} args.keyPath
 * @returns {string | undefined} undefined when the leaf is not a plain string literal
 */
export const literalTextAt = ({ source, keyPath }) => {
  const leaf = literalNodeAt({ source, keyPath })
  if (!leaf) return undefined
  return leaf.type === 'Literal' ? leaf.value : leaf.quasis[0].value.cooked
}

const literalFor = (text, quote) => {
  const escaped = text
    .replace(/\\/g, () => '\\\\')
    .replace(/\n/g, () => '\\n')
    .replace(/\r/g, () => '\\r')
    .replaceAll(quote, () => `\\${quote}`)
  return `${quote}${quote === '`' ? escaped.replaceAll('${', () => '\\${') : escaped}${quote}`
}

/**
 * A copy source with the plain string literal at a key path set to new text,
 * keeping the literal's quote style and every other byte of the source.
 *
 * @param {object} args
 * @param {string} args.source - A copy module that exports `copy` or a default object
 * @param {string[]} args.keyPath
 * @param {string} args.text
 * @returns {string | null} null when the leaf at the key path is not a plain string literal
 */
export const rewriteLiteral = ({ source, keyPath, text }) => {
  const leaf = literalNodeAt({ source, keyPath })
  if (!leaf) return null
  return `${source.slice(0, leaf.start)}${literalFor(text, source[leaf.start])}${source.slice(leaf.end)}`
}

/**
 * Both copy sources with one leaf changed: the English leaf holds the new
 * text and the Welsh leaf holds the marker and the new English text.
 *
 * @param {object} args
 * @param {string} args.englishSource
 * @param {string} args.welshSource
 * @param {string[]} args.keyPath
 * @param {string} args.text - The new English text
 * @returns {{ englishSource: string, welshSource: string } | { reason: 'english-not-literal' | 'welsh-not-literal' }}
 */
export const rewriteLeaf = ({ englishSource, welshSource, keyPath, text }) => {
  const english = rewriteLiteral({ source: englishSource, keyPath, text })
  if (english === null) return { reason: 'english-not-literal' }
  const welsh = rewriteLiteral({
    source: welshSource,
    keyPath,
    text: welshTextOf(text)
  })
  if (welsh === null) return { reason: 'welsh-not-literal' }
  return { englishSource: english, welshSource: welsh }
}
