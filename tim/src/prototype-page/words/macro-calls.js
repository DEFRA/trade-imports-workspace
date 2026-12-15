import { parseExpressionAt } from 'acorn'

const MACRO_CALL = /\{\{\s*(\w+)\(([\s\S]*?)\)\s*\}\}/g

const keyOf = (property) =>
  property.key.type === 'Identifier' ? property.key.name : property.key.value

const isReadableProperty = (property) =>
  property.type === 'Property' &&
  !property.computed &&
  ['Identifier', 'Literal'].includes(property.key.type)

const valueOf = (node) => {
  if (node.type === 'Literal') return node.value
  if (node.type === 'ArrayExpression') {
    return node.elements.map((element) => (element ? valueOf(element) : null))
  }
  if (node.type === 'ObjectExpression') {
    return Object.fromEntries(
      node.properties
        .filter(isReadableProperty)
        .map((property) => [keyOf(property), valueOf(property.value)])
    )
  }
  return undefined
}

const argumentsOf = (text) => {
  try {
    const node = parseExpressionAt(text, 0, { ecmaVersion: 'latest' })
    return node.type === 'ObjectExpression' ? valueOf(node) : undefined
  } catch {
    return undefined
  }
}

/**
 * The macro calls in a template, such as `{{ govukInput({ ... }) }}`, each as
 * the macro's name and its argument object read as plain data. A call whose
 * argument is not an object literal is left out, and so is any part of an
 * argument that is not a literal.
 *
 * @param {string} template
 * @returns {{ macro: string, args: object }[]}
 */
export const macroCallsIn = (template) =>
  [...template.matchAll(MACRO_CALL)]
    .map(([, macro, text]) => ({ macro, args: argumentsOf(text) }))
    .filter(({ args }) => args !== undefined)

export const fieldNameOf = ({ name, namePrefix }) => name ?? namePrefix
