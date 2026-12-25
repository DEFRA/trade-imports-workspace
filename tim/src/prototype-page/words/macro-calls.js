import { parseExpressionAt } from 'acorn'

const MACRO_CALL = /\{\{\s*(\w+)\(([\s\S]*?)\)\s*\}\}/g
const COPY_REFERENCE =
  /^copy((?:\.[A-Za-z_$][\w$]*)+)(?:\s*\|\s*(?:safe|trim))?$/
const OPENING = '{[('
const CLOSING = '}])'
const QUOTES = `'"`

const splitAtTopLevel = (text, separator) => {
  const parts = []
  let depth = 0
  let quote = null
  let start = 0
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quote) {
      if (char === '\\') index += 1
      else if (char === quote) quote = null
    } else if (QUOTES.includes(char)) quote = char
    else if (OPENING.includes(char)) depth += 1
    else if (CLOSING.includes(char)) depth -= 1
    else if (char === separator && depth === 0) {
      parts.push(text.slice(start, index))
      start = index + 1
    }
  }
  return [...parts, text.slice(start)]
}

const closesAtEnd = (text) => {
  let depth = 0
  let quote = null
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]
    if (quote) {
      if (char === '\\') index += 1
      else if (char === quote) quote = null
    } else if (QUOTES.includes(char)) quote = char
    else if (OPENING.includes(char)) depth += 1
    else if (CLOSING.includes(char)) {
      depth -= 1
      if (depth === 0) return index === text.length - 1
    }
  }
  return false
}

const isObjectLiteral = (text) => text.startsWith('{') && closesAtEnd(text)

const isArrayLiteral = (text) => text.startsWith('[') && closesAtEnd(text)

const literalOf = (text) => {
  try {
    const node = parseExpressionAt(text, 0, { ecmaVersion: 'latest' })
    return node.type === 'Literal' && node.end === text.length
      ? { value: node.value }
      : undefined
  } catch {
    return undefined
  }
}

const keyOf = (text) => {
  const key = text.trim()
  if (/^[A-Za-z_$][\w$]*$/.test(key)) return key
  const literal = literalOf(key)
  return typeof literal?.value === 'string' ? literal.value : undefined
}

const joinPath = (path, key) => (path === '' ? `${key}` : `${path}.${key}`)

const emptyRead = () => ({ args: undefined, references: {}, unread: [] })

const readValue = (text, path) => {
  const trimmed = text.trim()
  const read = emptyRead()
  if (isObjectLiteral(trimmed)) return readObject(trimmed, path)
  if (isArrayLiteral(trimmed)) return readArray(trimmed, path)
  const literal = literalOf(trimmed)
  if (literal) return { ...read, args: literal.value }
  const reference = COPY_REFERENCE.exec(trimmed)
  if (reference) {
    return { ...read, references: { [path]: reference[1].slice(1) } }
  }
  return { ...read, unread: [path] }
}

const mergeInto = (target, read, key) => {
  if (read.args !== undefined) target.args[key] = read.args
  Object.assign(target.references, read.references)
  target.unread.push(...read.unread)
}

const readObject = (text, path) => {
  const result = { args: {}, references: {}, unread: [] }
  const body = text.slice(1, -1)
  splitAtTopLevel(body, ',')
    .filter((property) => property.trim() !== '')
    .forEach((property) => {
      const [keyText, ...valueParts] = splitAtTopLevel(property, ':')
      const key = keyOf(keyText)
      const valueText = valueParts.join(':')
      if (key === undefined || valueParts.length === 0) {
        result.unread.push(joinPath(path, keyText.trim()))
        return
      }
      const valuePath = joinPath(path, key)
      mergeInto(result, readValue(valueText, valuePath), key)
    })
  return result
}

const readArray = (text, path) => {
  const result = { args: [], references: {}, unread: [] }
  splitAtTopLevel(text.slice(1, -1), ',')
    .filter((element) => element.trim() !== '')
    .forEach((element, index) => {
      mergeInto(result, readValue(element, joinPath(path, index)), index)
    })
  return result
}

const readCall = (macro, text) => {
  const trimmed = text.trim()
  if (!isObjectLiteral(trimmed)) {
    return { macro, args: {}, references: {}, unread: [''] }
  }
  const { args, references, unread } = readObject(trimmed, '')
  return { macro, args, references, unread }
}

/**
 * The macro calls in a template, such as `{{ govukInput({ ... }) }}`, each as
 * the macro's name and its argument object read property by property, so one
 * unreadable value never loses the rest of the call.
 *
 * - `args` holds every literal value, nested objects and arrays included.
 * - `references` maps the dotted path of a value that is a copy reference
 *   (`copy.a.b`, optionally followed by `| safe` or `| trim`) to its copy key
 *   path (`a.b`).
 * - `unread` lists the dotted path of every other value, such as an
 *   expression, a filter or a variable. A call whose argument is not an
 *   object literal lists `''`.
 *
 * @param {string} template
 * @returns {{ macro: string, args: object, references: Record<string, string>, unread: string[] }[]}
 */
export const macroCallsIn = (template) =>
  [...template.matchAll(MACRO_CALL)].map(([, macro, text]) =>
    readCall(macro, text)
  )

export const fieldNameOf = ({ name, namePrefix }) => name ?? namePrefix
