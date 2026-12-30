import { DATE_KINDS } from './template-fields.js'

const NUMBER_SITUATIONS = ['whole', 'min', 'max']

const isUsedBy = (field, situation) => {
  if (situation === 'required') return true
  if (situation === 'invalid') {
    return DATE_KINDS.includes(field.kind) || field.inputType === 'number'
  }
  if (NUMBER_SITUATIONS.includes(situation)) return field.inputType === 'number'
  if (situation === 'format') return field.inputType === 'email'
  if (situation === 'tooLong') return field.maxLength !== undefined
  if (situation === 'before') return field.earliest !== undefined
  if (situation === 'after') return field.latest !== undefined
  return false
}

const messageOf = (value) => {
  if (typeof value === 'string') return value
  return typeof value?.nunjucks === 'string' ? value.nunjucks : undefined
}

const modelledEntryOf = ({ field, situation, message, copyKey }) =>
  typeof message === 'string' && isUsedBy(field, situation)
    ? { modelled: { field: field.name, situation, message, copyKey } }
    : { notModelled: { copyKey, message: messageOf(message) ?? '' } }

const entriesOf = ({ key, value, fields }) => {
  const field = fields.find(({ name }) => name === key)
  if (typeof value === 'string' || messageOf(value) !== undefined) {
    return field
      ? [
          modelledEntryOf({
            field,
            situation: 'required',
            message: value,
            copyKey: key
          })
        ]
      : [{ notModelled: { copyKey: key, message: messageOf(value) } }]
  }
  return Object.entries(value ?? {}).map(([situation, message]) =>
    field
      ? modelledEntryOf({
          field,
          situation,
          message,
          copyKey: `${key}.${situation}`
        })
      : {
          notModelled: {
            copyKey: `${key}.${situation}`,
            message: messageOf(message) ?? ''
          }
        }
  )
}

/**
 * Sorts a page's copy `errors` into the messages the content engine can say
 * and the ones it cannot.
 *
 * A message under a key named after a field (flat, or nested by situation) is
 * modelled when the engine's situation applies to that field: `required`
 * always, `invalid` on a date or number, `whole`, `min` and `max` on a number,
 * `format` on an email, `tooLong` with a `maxLength`, `before` and `after`
 * with an `earliest` or `latest`. Every other message is not modelled and
 * keeps its copy key.
 *
 * @param {object} args
 * @param {object} [args.errors] - The page's copy `errors`, as data
 * @param {object[]} args.fields - The fields the page shows
 * @returns {{ byField: Record<string, Record<string, string>>, modelled: { field: string, situation: string, message: string, copyKey: string }[], notModelled: { copyKey: string, message: string }[] }}
 */
export const sortErrorKeys = ({ errors = {}, fields }) => {
  const entries = Object.entries(errors).flatMap(([key, value]) =>
    entriesOf({ key, value, fields })
  )
  const modelled = entries
    .map((entry) => entry.modelled)
    .filter((entry) => entry !== undefined)
  const byField = {}
  modelled.forEach(({ field, situation, message }) => {
    byField[field] = { ...byField[field], [situation]: message }
  })
  return {
    byField,
    modelled,
    notModelled: entries
      .map((entry) => entry.notModelled)
      .filter((entry) => entry !== undefined)
  }
}

const escapedForPattern = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const matchesCopyMessage = ({ seen, copyMessage }) => {
  if (seen === copyMessage) return true
  const placeholder = /\{\{.*?\}\}/g
  const fixedParts = copyMessage.split(placeholder)
  if (fixedParts.length === 1) return false
  return new RegExp(`^${fixedParts.map(escapedForPattern).join('.+')}$`).test(
    seen
  )
}

/**
 * Finds the copy error a message seen on a rendered page comes from.
 *
 * A message matches a copy error when the text is equal, or, for a template
 * message, when each `{{ … }}` placeholder stands for any text. The first
 * match wins, modelled errors before the ones not modelled.
 *
 * @param {object} args
 * @param {string} args.seen - A message the rendered page showed
 * @param {{ copyKey: string, message: string }[]} args.modelled
 * @param {{ copyKey: string, message: string }[]} args.notModelled
 * @returns {{ copyKey: string, isModelled: boolean } | undefined} Nothing when no copy error holds the message
 */
export const copyErrorOfSeenMessage = ({ seen, modelled, notModelled }) => {
  const candidates = [
    ...modelled.map((entry) => ({ ...entry, isModelled: true })),
    ...notModelled.map((entry) => ({ ...entry, isModelled: false }))
  ]
  const match = candidates.find(({ message }) =>
    matchesCopyMessage({ seen, copyMessage: message })
  )
  return match && { copyKey: match.copyKey, isModelled: match.isModelled }
}
