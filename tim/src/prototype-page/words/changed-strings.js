import { parsePageFile } from '../page-merge.js'
import {
  errorLocation,
  fieldlessOptionLocation,
  fieldPartLocation,
  headingLocation,
  optionLocation,
  pageErrorLocation,
  pageStringLocation,
  textLocation
} from '../snapshot/record.js'
import { fieldNameOf, macroCallsIn } from './macro-calls.js'

const isText = (value) => typeof value === 'string'

const comparisonOf = ({ location, base, now }) => {
  if (!isText(now) || now.trim() === '') return {}
  const to = now.trim()
  if (!isText(base) || base.trim() === '') {
    return { newWords: [{ location, to }] }
  }
  const from = base.trim()
  return from === to ? {} : { changes: [{ location, from, to }] }
}

const mergeComparisons = (comparisons) => ({
  changes: comparisons.flatMap(({ changes = [] }) => changes),
  newWords: comparisons.flatMap(({ newWords = [] }) => newWords)
})

const keyedComparisons = ({ baseItems = [], nowItems = [], locationOf }) =>
  nowItems.map(({ key, label }) =>
    comparisonOf({
      location: locationOf(key),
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

const textComparisons = ({ base, now }) =>
  textEntriesOf(now.front.text).map(([name, value]) =>
    comparisonOf({
      location: textLocation(name),
      base: base.front.text?.[name],
      now: value
    })
  )

const pageErrorComparisons = ({ base, now }) =>
  textEntriesOf(now.front.errors).map(([key, value]) =>
    comparisonOf({
      location: pageErrorLocation(key),
      base: base.front.errors?.[key],
      now: value
    })
  )

const fieldErrorComparisons = ({ base, now }) =>
  (now.front.fields ?? []).flatMap((field) => {
    const baseField = base.front.fields?.find(({ name }) => name === field.name)
    return textEntriesOf(field.errors).map(([situation, value]) =>
      comparisonOf({
        location: errorLocation({ field: field.name, situation }),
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
    location: pageStringLocation('button'),
    base: base.front.button,
    now: now.front.button
  }),
  comparisonOf({
    location: pageStringLocation('hint'),
    base: base.front.hint,
    now: now.front.hint
  })
]

const optionLocationOf = (field) => (value) =>
  field ? optionLocation({ field, value }) : fieldlessOptionLocation(value)

const pageFileComparisons = ({ basePageFile, isCustom, pageFile }) => {
  const base = parsePageFile(basePageFile)
  const now = parsePageFile(pageFile)
  return [
    comparisonOf({
      location: headingLocation,
      base: base.heading,
      now: now.heading
    }),
    ...(isCustom ? [] : questionComparisons({ base, now })),
    ...keyedComparisons({
      baseItems: optionItemsOf(base.front.options),
      nowItems: optionItemsOf(now.front.options),
      locationOf: optionLocationOf(now.front.field)
    }),
    ...keyedComparisons({
      baseItems: fieldItemsOf(base.front.fields),
      nowItems: fieldItemsOf(now.front.fields),
      locationOf: (name) => fieldPartLocation({ field: name, part: 'label' })
    }),
    ...textComparisons({ base, now }),
    ...errorComparisons({ base, now }),
    comparisonOf({
      location: pageStringLocation('body text'),
      base: base.rest,
      now: now.rest
    })
  ]
}

const labelTextOf = (args) => args.label?.text ?? args.fieldset?.legend?.text

const itemsOf = (args) =>
  args.items?.map(({ value, text }) => ({ key: value, label: text }))

const callForField = (calls, name) =>
  calls.find(({ args }) => fieldNameOf(args) === name)

const fieldComparisonOf = ({ name, baseCalls, nowCalls }) => {
  const baseCall = callForField(baseCalls, name)
  const nowCall = callForField(nowCalls, name)
  if (!nowCall) return {}
  return mergeComparisons([
    comparisonOf({
      location: fieldPartLocation({ field: name, part: 'label' }),
      base: labelTextOf(baseCall.args),
      now: labelTextOf(nowCall.args)
    }),
    comparisonOf({
      location: fieldPartLocation({ field: name, part: 'hint' }),
      base: baseCall.args.hint?.text,
      now: nowCall.args.hint?.text
    }),
    ...keyedComparisons({
      baseItems: itemsOf(baseCall.args),
      nowItems: itemsOf(nowCall.args),
      locationOf: (value) => optionLocation({ field: name, value })
    })
  ])
}

const callForButton = (calls) =>
  calls.find(({ macro }) => macro === 'govukButton')

const buttonComparisonOf = ({ baseCalls, nowCalls }) => {
  const nowButton = callForButton(nowCalls)
  return nowButton
    ? comparisonOf({
        location: pageStringLocation('button'),
        base: callForButton(baseCalls)?.args.text,
        now: nowButton.args.text
      })
    : {}
}

const templateComparisons = ({ baseTemplate, template }) => {
  const baseCalls = macroCallsIn(baseTemplate)
  const nowCalls = macroCallsIn(template)
  const fieldNames = [
    ...new Set(baseCalls.map(({ args }) => fieldNameOf(args)).filter(Boolean))
  ]
  return [
    ...fieldNames.map((name) =>
      fieldComparisonOf({ name, baseCalls, nowCalls })
    ),
    ...(callForButton(baseCalls)
      ? [buttonComparisonOf({ baseCalls, nowCalls })]
      : [])
  ]
}

/**
 * The strings a designer changed on a page, against the page file and
 * template the journey was written with.
 *
 * `changes` are strings that had base text, `newWords` are strings with none
 * (an added hint, a `text:` value, body text or an `errors:` entry).
 *
 * @param {object} args
 * @param {string} args.basePageFile - The page file as it was written
 * @param {string} args.pageFile - The designer's page file now
 * @param {string} [args.baseTemplate] - The page's template as it was written, for a custom page
 * @param {string} [args.template] - The designer's template now, for a custom page
 * @returns {{ changes: { location: object, from: string, to: string }[], newWords: { location: object, to: string }[] }}
 */
export const changedStringsOf = ({
  basePageFile,
  pageFile,
  baseTemplate,
  template
}) =>
  mergeComparisons([
    ...pageFileComparisons({
      basePageFile,
      isCustom: baseTemplate !== undefined,
      pageFile
    }),
    ...(baseTemplate !== undefined && template !== undefined
      ? templateComparisons({ baseTemplate, template })
      : [])
  ])
