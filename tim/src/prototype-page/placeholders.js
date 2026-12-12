import { TimError } from '../errors.js'

const PLACEHOLDER_VALUE = 'PLACEHOLDER-VALUE'

const isDropped = ({ mandatory, kind }) => mandatory && kind === 'not-rendered'

/**
 * The stated placeholders for the mandatory fields the taken page does not
 * ask for, keyed by field name.
 *
 * @throws {TimError} REFUSED when an `applyTo` gate reads a dropped field
 */
export const placeholdersFor = (fields) => {
  const dropped = fields.filter(isDropped)
  const gateRead = dropped.find(({ gateRead: isRead }) => isRead)
  if (gateRead) {
    throw new TimError(
      'REFUSED',
      `needs a person: ${gateRead.name} is read by an applyTo gate`
    )
  }
  return Object.fromEntries(
    dropped.map(({ name }) => [name, PLACEHOLDER_VALUE])
  )
}
