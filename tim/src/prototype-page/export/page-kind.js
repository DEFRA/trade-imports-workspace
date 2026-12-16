import { DATE_KINDS } from './template-fields.js'

const SINGLE_FIELD_KINDS = new Set([
  'radios',
  'checkboxes',
  'select',
  'textarea'
])
const FORM_KINDS = new Set(['text', 'textarea'])
const ESSENTIAL_PARTS = ['name', 'label', 'items']

const hasUnreadEssentialPart = ({ notRead = [] }) =>
  notRead.some((part) => ESSENTIAL_PARTS.includes(part))

const singleFieldKindOf = ({ kind, inputType }) => {
  if (SINGLE_FIELD_KINDS.has(kind)) return kind
  if (DATE_KINDS.includes(kind)) return 'date'
  return inputType ?? 'input'
}

/**
 * The page type the engine holds a taken page as, chosen from the fields read
 * from its templates. A field with a name, label or options that could not be
 * read, and anything the engine's types cannot hold, makes a custom page.
 *
 * @param {Array<{kind: string, inputType?: string, notRead?: string[]}>} readFields
 * @param {{ custom?: boolean }} [options]
 * @returns {string}
 */
export const pageKindOf = (readFields, { custom = false } = {}) => {
  if (custom) return 'custom'
  if (readFields.length === 0) return 'content'
  if (readFields.some(hasUnreadEssentialPart)) return 'custom'
  const [only] = readFields
  if (readFields.length === 1) return singleFieldKindOf(only)
  return readFields.every(({ kind }) => FORM_KINDS.has(kind))
    ? 'form'
    : 'custom'
}

export const isLaidOutFromTrace = (kind) => ['content', 'custom'].includes(kind)
