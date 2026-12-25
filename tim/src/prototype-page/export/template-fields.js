import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fieldNameOf, macroCallsIn } from '../words/macro-calls.js'

export const DATE_KINDS = ['date-parts', 'date-picker']

const FIELD_MACROS = {
  govukRadios: { kind: 'radios', label: 'fieldset.legend.text', items: true },
  govukCheckboxes: {
    kind: 'checkboxes',
    label: 'fieldset.legend.text',
    items: true
  },
  govukSelect: { kind: 'select', label: 'label.text', items: true },
  govukInput: { kind: 'text', label: 'label.text' },
  govukTextarea: { kind: 'textarea', label: 'label.text' },
  govukCharacterCount: { kind: 'textarea', label: 'label.text' },
  govukDateInput: { kind: 'date-parts', label: 'fieldset.legend.text' },
  mojDatePicker: { kind: 'date-picker', label: 'label.text' }
}

const BUTTON_MACRO = 'govukButton'
const DATE_BOUND = /^(\d{4}-\d{2}-\d{2}|today)$/

const valueAt = (value, path) =>
  path
    .split('.')
    .reduce((node, key) => (node === undefined ? node : node[key]), value)

const isPartUnread = (unread, path) =>
  unread.some((item) => item === path || item.startsWith(`${path}.`))

const textAt = ({ call, path, words }) => {
  const literal = valueAt(call.args, path)
  if (typeof literal === 'string') return { text: literal }
  const copyKey = call.references[path]
  const text = copyKey === undefined ? undefined : valueAt(words, copyKey)
  return typeof text === 'string' ? { text, copyKey } : undefined
}

const itemIndexesOf = (call) => {
  const indexes = new Set(Object.keys(call.args.items ?? {}).map(Number))
  const itemPaths = [...Object.keys(call.references), ...call.unread]
  itemPaths
    .map((path) => /^items\.(\d+)/.exec(path)?.[1])
    .filter((index) => index !== undefined)
    .forEach((index) => indexes.add(Number(index)))
  return [...indexes].sort((first, second) => first - second)
}

const optionOf = ({ call, index, words }) => {
  const value = call.args.items?.[index]?.value
  const label = textAt({ call, path: `items.${index}.text`, words })
  if (typeof value !== 'string' || !label) return undefined
  const hint = textAt({ call, path: `items.${index}.hint.text`, words })
  return {
    label: label.text,
    value,
    hint: hint?.text ?? '',
    checked: false,
    copyKeys: {
      label: label.copyKey,
      ...(hint?.copyKey && { hint: hint.copyKey })
    }
  }
}

const optionsFromCopyKeyNamedAfter = ({ name, words }) => {
  const held = words[name]
  const isOptionTable =
    held !== null &&
    typeof held === 'object' &&
    Object.values(held).length > 0 &&
    Object.values(held).every((label) => typeof label === 'string')
  return isOptionTable
    ? Object.entries(held).map(([value, label]) => ({
        label,
        value,
        hint: '',
        checked: false,
        copyKeys: { label: `${name}.${value}` }
      }))
    : undefined
}

const optionsOf = ({ call, name, words }) => {
  if (call.unread.includes('items')) {
    return optionsFromCopyKeyNamedAfter({ name, words })
  }
  const options = itemIndexesOf(call)
    .filter((index) => !call.args.items?.[index]?.divider)
    .map((index) => optionOf({ call, index, words }))
  return options.every(Boolean) ? options : undefined
}

const nameOf = ({ args }) => {
  const name = fieldNameOf(args)
  return typeof name === 'string' ? name : undefined
}

const inputTypeOf = ({ args }) => {
  if (args.type === 'email') return 'email'
  return args.inputmode === 'numeric' ? 'number' : undefined
}

const boundOf = (value) =>
  typeof value === 'string' && DATE_BOUND.test(value) ? value : undefined

const rulesOf = (call) => ({
  ...(typeof call.args.maxlength === 'number' && {
    maxLength: call.args.maxlength
  }),
  ...(inputTypeOf(call) && { inputType: inputTypeOf(call) }),
  ...(boundOf(call.args.minDate) && { earliest: call.args.minDate }),
  ...(boundOf(call.args.maxDate) && { latest: call.args.maxDate })
})

const fieldOf = ({ call, words }) => {
  const { kind, label: labelPath, items: hasItems } = FIELD_MACROS[call.macro]
  const name = nameOf(call)
  const label = textAt({ call, path: labelPath, words })
  const hint = textAt({ call, path: 'hint.text', words })
  const options = hasItems ? optionsOf({ call, name, words }) : undefined
  const notRead = [
    ...(name === undefined ? ['name'] : []),
    ...(label ? [] : ['label']),
    ...(hasItems && !options ? ['items'] : []),
    ...(isPartUnread(call.unread, 'hint') ? ['hint'] : [])
  ]
  return {
    name: name ?? null,
    kind,
    label: label?.text ?? '',
    hint: hint?.text ?? '',
    ...(options && { options }),
    controls: name === undefined ? [] : [name],
    ...rulesOf(call),
    copyKeys: {
      ...(label?.copyKey && { label: label.copyKey }),
      ...(hint?.copyKey && { hint: hint.copyKey })
    },
    notRead
  }
}

const buttonOf = ({ call, words }) => ({
  name: null,
  value: null,
  text: textAt({ call, path: 'text', words })?.text ?? ''
})

const templatesIn = (folder) =>
  readdirSync(folder)
    .filter((file) => file.endsWith('.njk'))
    .sort()
    .map((file) => readFileSync(join(folder, file), 'utf8'))

/**
 * The fields and submit buttons a feature folder's templates show, read from
 * their GOV.UK macro calls in template order. Each field carries its kind,
 * name, label, hint, options, the rules its macro states (`maxLength`,
 * `inputType`, `earliest`, `latest`), the copy key of each string read from
 * copy (`copyKeys`) and `notRead`, the parts (`name`, `label`, `items`,
 * `hint`) it could not read.
 *
 * @param {object} args
 * @param {string} args.folder - The page's feature folder
 * @param {object} args.words - The page's English copy as data
 * @returns {{ fields: object[], submitControls: object[] }}
 */
export const templateFieldsOf = ({ folder, words }) => {
  const calls = templatesIn(folder).flatMap(macroCallsIn)
  return {
    fields: calls
      .filter(({ macro }) => Object.hasOwn(FIELD_MACROS, macro))
      .map((call) => fieldOf({ call, words })),
    submitControls: calls
      .filter(({ macro }) => macro === BUTTON_MACRO)
      .map((call) => buttonOf({ call, words }))
      .filter(({ text }) => text !== '')
  }
}
