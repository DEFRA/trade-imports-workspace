const SINGLE_FIELD_KINDS = new Set([
  'radios',
  'checkboxes',
  'select',
  'textarea'
])

/**
 * The page type the engine holds a taken page as, chosen from the rendered
 * controls. Anything the engine's types cannot hold is a custom page.
 *
 * @param {Array<{kind: string}>} renderedFields
 * @param {{ custom?: boolean }} [options]
 * @returns {string}
 */
export const pageKindOf = (renderedFields, { custom = false } = {}) => {
  if (custom) return 'custom'
  if (renderedFields.length === 0) return 'content'
  const [only] = renderedFields
  if (renderedFields.length === 1 && SINGLE_FIELD_KINDS.has(only.kind)) {
    return only.kind
  }
  if (renderedFields.every(({ kind }) => kind === 'text')) {
    return renderedFields.length === 1 ? 'input' : 'form'
  }
  return 'custom'
}
