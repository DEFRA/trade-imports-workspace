import { customTemplateOf, pageMarkdownOf } from '../page-files.js'
import { parsePageFile } from '../page-merge.js'
import { fieldNameOf, macroCallsIn } from './macro-calls.js'

const isText = (value) => typeof value === 'string'

const isShown = ({ kind }) => kind !== 'not-rendered'

const comparisonOf = ({ where, base, now }) => {
  if (!isText(now) || now.trim() === '') return {}
  const to = now.trim()
  if (!isText(base) || base.trim() === '') return { newWords: [{ where, to }] }
  const from = base.trim()
  return from === to ? {} : { changes: [{ where, from, to }] }
}

const mergeComparisons = (comparisons) => ({
  changes: comparisons.flatMap(({ changes = [] }) => changes),
  newWords: comparisons.flatMap(({ newWords = [] }) => newWords),
  restructured: comparisons.flatMap(({ restructured = [] }) => restructured)
})

const keyedComparisons = ({ baseItems = [], nowItems = [], whereOf }) =>
  nowItems.map(({ key, label }) =>
    comparisonOf({
      where: whereOf(key),
      base: baseItems.find((item) => item.key === key)?.label,
      now: label
    })
  )

const optionItemsOf = (options) =>
  options?.map(({ value, label }) => ({ key: value, label }))

const fieldItemsOf = (fields) =>
  fields?.map(({ name, label }) => ({ key: name, label }))

const textEntriesOf = (value) =>
  value !== null && typeof value === 'object' ? Object.entries(value) : []

const newWordsComparisons = ({ prefix, entries }) =>
  entries.map(([key, value]) =>
    comparisonOf({ where: `${prefix} ${key}`, base: undefined, now: value })
  )

const pageErrorComparisons = ({ base, now }) =>
  textEntriesOf(now.front.errors).map(([key, value]) =>
    comparisonOf({
      where: `error ${key}`,
      base: base.front.errors?.[key],
      now: value
    })
  )

const fieldErrorComparisons = ({ base, now }) =>
  (now.front.fields ?? []).flatMap((field) => {
    const baseField = base.front.fields?.find(({ name }) => name === field.name)
    return textEntriesOf(field.errors).map(([situation, value]) =>
      comparisonOf({
        where: `error ${situation} of ${field.name}`,
        base: baseField?.errors?.[situation],
        now: value
      })
    )
  })

const errorComparisons = ({ base, now }) => [
  ...pageErrorComparisons({ base, now }),
  ...fieldErrorComparisons({ base, now })
]

const questionComparisons = ({ base, now }) => [
  comparisonOf({
    where: 'button',
    base: base.front.button,
    now: now.front.button
  }),
  comparisonOf({ where: 'hint', base: base.front.hint, now: now.front.hint })
]

const pageFileComparisons = ({ baseExport, pageFile }) => {
  const base = parsePageFile(pageMarkdownOf(baseExport))
  const now = parsePageFile(pageFile)
  return [
    comparisonOf({ where: 'heading', base: base.heading, now: now.heading }),
    ...(baseExport.kind === 'custom' ? [] : questionComparisons({ base, now })),
    ...keyedComparisons({
      baseItems: optionItemsOf(base.front.options),
      nowItems: optionItemsOf(now.front.options),
      whereOf: (value) => `option ${value}`
    }),
    ...keyedComparisons({
      baseItems: fieldItemsOf(base.front.fields),
      nowItems: fieldItemsOf(now.front.fields),
      whereOf: (name) => `label of ${name}`
    }),
    ...newWordsComparisons({
      prefix: 'text',
      entries: textEntriesOf(now.front.text)
    }),
    ...errorComparisons({ base, now }),
    comparisonOf({ where: 'body text', base: base.rest, now: now.rest })
  ]
}

const labelTextOf = (args) => args.label?.text ?? args.fieldset?.legend?.text

const itemsOf = (args) =>
  args.items?.map(({ value, text }) => ({ key: value, label: text }))

const callForField = (calls, name) =>
  calls.find(({ args }) => fieldNameOf(args) === name)

const fieldComparisonOf = ({ field, baseCalls, nowCalls }) => {
  const baseCall = callForField(baseCalls, field.name)
  const nowCall = callForField(nowCalls, field.name)
  if (!nowCall) return { restructured: [field.name] }
  const { name } = field
  return mergeComparisons([
    comparisonOf({
      where: `label of ${name}`,
      base: labelTextOf(baseCall.args),
      now: labelTextOf(nowCall.args)
    }),
    comparisonOf({
      where: `hint of ${name}`,
      base: baseCall.args.hint?.text,
      now: nowCall.args.hint?.text
    }),
    ...keyedComparisons({
      baseItems: itemsOf(baseCall.args),
      nowItems: itemsOf(nowCall.args),
      whereOf: (value) => `option ${value} of ${name}`
    })
  ])
}

const callForButton = (calls) =>
  calls.find(({ macro }) => macro === 'govukButton')

const buttonComparisonOf = ({ baseCalls, nowCalls }) => {
  const nowButton = callForButton(nowCalls)
  return nowButton
    ? comparisonOf({
        where: 'button',
        base: callForButton(baseCalls)?.args.text,
        now: nowButton.args.text
      })
    : { restructured: ['button'] }
}

const templateComparisons = ({ baseExport, template }) => {
  const baseCalls = macroCallsIn(customTemplateOf(baseExport))
  const nowCalls = macroCallsIn(template)
  return [
    ...baseExport.fields
      .filter(isShown)
      .map((field) => fieldComparisonOf({ field, baseCalls, nowCalls })),
    buttonComparisonOf({ baseCalls, nowCalls })
  ]
}

/**
 * The strings a designer changed on a taken page, against the page file and
 * template tim wrote from its base export.
 *
 * `changes` are strings that had base text, `newWords` are strings with none
 * (an added hint, a `text:` value, body text or an `errors:` entry), and
 * `restructured` names each field, or the button, whose macro call is gone
 * from the designer's template.
 *
 * @param {object} args
 * @param {object} args.baseExport - The export the page was taken from
 * @param {string} args.pageFile - The designer's page file now
 * @param {string} [args.template] - The designer's template now, for a custom page
 * @returns {{ changes: { where: string, from: string, to: string }[], newWords: { where: string, to: string }[], restructured: string[] }}
 */
export const changedStringsOf = ({ baseExport, pageFile, template }) =>
  mergeComparisons([
    ...pageFileComparisons({ baseExport, pageFile }),
    ...(baseExport.kind === 'custom' && template !== undefined
      ? templateComparisons({ baseExport, template })
      : [])
  ])

/**
 * Every string the base page showed, trimmed: its heading, buttons, and each
 * shown field's label, hint and option labels and hints.
 *
 * @param {object} baseExport
 * @returns {string[]}
 */
export const baseTextsOf = ({ heading, submitControls, fields }) =>
  [
    heading,
    ...submitControls.map(({ text }) => text),
    ...fields
      .filter(isShown)
      .flatMap(({ label, hint, options = [] }) => [
        label,
        hint,
        ...options.flatMap((option) => [option.label, option.hint])
      ])
  ]
    .filter((text) => isText(text) && text.trim() !== '')
    .map((text) => text.trim())
