import { TimError } from '../../errors.js'

const requirementIdsOf = ({ requirements }) =>
  requirements.length > 0
    ? ` (${requirements.map(({ id }) => id).join(', ')})`
    : ''

const removedFieldLineOf = (item) =>
  `removed field ${item.field} on ${item.page}${item.needsCheck ? ': a person checks, since the real flow may read it' : ''}`

const describeItemOfKind = {
  'new-page': (item) => `new page ${item.page}`,
  'removed-page': (item) => `removed page ${item.page}`,
  'new-field': (item) => `new field ${item.field} on ${item.page}`,
  'removed-field': removedFieldLineOf,
  'new-option': (item) =>
    `new option ${item.option} of ${item.field} on ${item.page}`,
  'removed-option': (item) =>
    `removed option ${item.option} of ${item.field} on ${item.page}`,
  'changed-string': (item) =>
    `changed string "${item.where}" on ${item.page}${item.copyKey ? ` (${item.copyKey})` : ''}: ${item.from === undefined ? '' : `"${item.from}" to `}"${item.to}"`,
  'template-changed': (item) =>
    `view of ${item.page} changed, for a person to read`
}

/**
 * @param {{ kind: string, page: string, requirements: { id: string }[], needsCheck?: boolean }} item - An item of a Not built yet list or a real-changes report
 * @returns {string} The item as one indented line with its requirement ids; a removed field says a person checks it only when the item has `needsCheck`
 * @throws {TimError} UNKNOWN when the item's kind is not one it can describe
 */
export const itemLineOf = (item) => {
  const describe = describeItemOfKind[item.kind]
  if (!describe) {
    throw new TimError('UNKNOWN', `Cannot describe the item kind ${item.kind}.`)
  }
  return `  ${describe(item)}${requirementIdsOf(item)}`
}
