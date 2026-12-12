const ARROW_WITH_TEMPLATE =
  /^\s*(?:\(([^)]*)\)|([A-Za-z_$][\w$]*))\s*=>\s*`((?:[^`\\]|\\.)*)`\s*$/
const SUBSTITUTION = /\$\{([^}]*)\}/g
const IDENTIFIER = /^\s*([A-Za-z_$][\w$]*)\s*$/

const argumentNamesOf = (parenthesised, bare) =>
  (parenthesised ?? bare)
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)

const nunjucksOf = (template) => {
  let readable = true
  const converted = template.replace(SUBSTITUTION, (_, expression) => {
    const identifier = IDENTIFIER.exec(expression)?.[1]
    if (!identifier) readable = false
    return `{{ ${identifier} }}`
  })
  return readable ? converted : null
}

const readFunctionLeaf = (leaf) => {
  const match = ARROW_WITH_TEMPLATE.exec(leaf.toString())
  if (!match) return null
  const [, parenthesised, bare, template] = match
  const nunjucks = nunjucksOf(template)
  return nunjucks === null
    ? null
    : { nunjucks, args: argumentNamesOf(parenthesised, bare) }
}

const isPlainObject = (value) =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

/**
 * A copy module's words as plain data. A function leaf whose body is one
 * template literal becomes `{ nunjucks, args }`, with each `${x}` written
 * as `{{ x }}` and the argument names kept in order. Any other function
 * leaf is left out of the data and its key path listed in `notRead`.
 *
 * @param {object} copy
 * @returns {{ data: object, notRead: string[] }}
 */
export const copyAsData = (copy) => {
  const notRead = []
  const walk = (value, keyPath) => {
    if (typeof value === 'function') {
      const leaf = readFunctionLeaf(value)
      if (!leaf) notRead.push(keyPath.join('.'))
      return leaf
    }
    if (Array.isArray(value)) {
      return value.map((item, index) => walk(item, [...keyPath, index]))
    }
    if (isPlainObject(value)) {
      const entries = Object.entries(value).map(([key, item]) => [
        key,
        walk(item, [...keyPath, key])
      ])
      return Object.fromEntries(entries.filter(([, item]) => item !== null))
    }
    return value
  }
  return { data: walk(copy, []), notRead }
}
