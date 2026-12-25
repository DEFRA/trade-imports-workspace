import { entryHoldsValue, entryValueAt } from './reference-entries.js'

const QUESTION_KINDS = [
  'radios',
  'checkboxes',
  'select',
  'input',
  'number',
  'email',
  'textarea',
  'date'
]
const DATE_PARTS = ['year', 'month', 'day']
const ISO_MONTH_DAY_WIDTH = 2
const ISO_YEAR_WIDTH = 4

const shownFieldOf = (exported) =>
  exported.fields.find(({ kind }) => kind !== 'not-rendered')

export const answerKeyOf = (name) =>
  name.replace(/-([a-z0-9])/g, (_, letter) => letter.toUpperCase())

const isoDateOf = (formFields, fieldName) => {
  const [year, month, day] = DATE_PARTS.map((part) =>
    (formFields.get(`${fieldName}-${part}`) ?? '').trim()
  )
  if (!year || !month || !day) return undefined
  return [
    year.padStart(ISO_YEAR_WIDTH, '0'),
    month.padStart(ISO_MONTH_DAY_WIDTH, '0'),
    day.padStart(ISO_MONTH_DAY_WIDTH, '0')
  ].join('-')
}

export const asksOneQuestion = (exported) =>
  QUESTION_KINDS.includes(exported.kind) && shownFieldOf(exported) !== undefined

export const sessionKeyOf = (exported) =>
  answerKeyOf(shownFieldOf(exported).name)

const postedValueOf = ({ formFields, name }) => {
  const value = (formFields.get(name) ?? '').trim()
  return value === '' ? undefined : value
}

export const storedAnswerOf = ({ exported, formBody }) => {
  const { name } = shownFieldOf(exported)
  const formFields = new URLSearchParams(formBody)
  if (exported.kind === 'date') return isoDateOf(formFields, name)
  if (exported.kind === 'checkboxes') {
    const values = formFields.getAll(name)
    return values.length > 0 ? values : undefined
  }
  return postedValueOf({ formFields, name })
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
]

export const normalisedText = (text) => text.replace(/\s+/g, ' ').trim()

const longDateOf = (isoDate) => {
  const [year, month, day] = isoDate.split('-').map(Number)
  return `${day} ${MONTH_NAMES[month - 1]} ${year}`
}

const optionLabelOf = (exported, value) =>
  shownFieldOf(exported).options?.find((option) => option.value === value)
    ?.label ?? value

/**
 * The text the real page shows for a stored answer: an option's label, the
 * labels of a checkboxes answer joined by a comma and a space, a date as the
 * long GOV.UK date, any other answer as it was typed.
 *
 * @param {object} args
 * @param {object} args.exported - The question page's export
 * @param {string|string[]} args.answer - The answer `storedAnswerOf` gives
 * @returns {string}
 */
export const shownTextOf = ({ exported, answer }) => {
  if (exported.kind === 'date') return longDateOf(answer)
  if (exported.kind === 'checkboxes') {
    return answer.map((value) => optionLabelOf(exported, value)).join(', ')
  }
  if (exported.kind === 'radios' || exported.kind === 'select') {
    return optionLabelOf(exported, answer)
  }
  return answer
}

export const STATES = ['notStarted', 'inProgress', 'complete']

/**
 * The engine's status of a set of keys: complete when every key is done, in
 * progress when some are, not started when none are.
 *
 * @param {object} args
 * @param {string[]} args.keys
 * @param {Set<string>} args.doneKeys
 * @returns {'notStarted'|'inProgress'|'complete'}
 */
export const stateOfKeys = ({ keys, doneKeys }) => {
  const done = keys.filter((key) => doneKeys.has(key))
  if (keys.length > 0 && done.length === keys.length) return 'complete'
  return done.length > 0 ? 'inProgress' : 'notStarted'
}

const postedValuesOf = ({ field, steps }) =>
  steps
    .filter(({ pageId }) => pageId === field.pageId)
    .map(({ formBody }) =>
      postedValueOf({
        formFields: new URLSearchParams(formBody),
        name: field.field
      })
    )
    .filter((value) => value !== undefined)

const listBackedLabelEntriesOf = ({ field, steps, lists }) =>
  postedValuesOf({ field, steps })
    .map((value) =>
      lists[field.list].find((entry) =>
        entryHoldsValue(entry, field.valueProperty, value)
      )
    )
    .filter((entry) => entry !== undefined)
    .map((entry) => [
      normalisedText(String(entryValueAt(entry, field.labelProperty))),
      field.answerKey
    ])

/**
 * The value each list-backed field last had posted to it, by answer key.
 *
 * @param {object} args
 * @param {Array<{pageId: string, field: string, answerKey: string}>} args.listBackedFields
 * @param {Array<{pageId: string, formBody: string}>} args.steps
 * @returns {Record<string, string>}
 */
export const lastPostedValuesOf = ({ listBackedFields, steps }) =>
  Object.fromEntries(
    listBackedFields
      .map((field) => [
        field.answerKey,
        postedValuesOf({ field, steps }).at(-1)
      ])
      .filter(([, value]) => value !== undefined)
  )

export const answerKeysByShownTextOf = ({
  exportedPages,
  steps,
  listBackedFields = [],
  lists = {}
}) =>
  [
    ...exportedPages.filter(asksOneQuestion).flatMap((exported) =>
      steps
        .filter(({ pageId }) => pageId === exported.page.id)
        .map(({ formBody }) => storedAnswerOf({ exported, formBody }))
        .filter((answer) => answer !== undefined)
        .map((answer) => [
          normalisedText(shownTextOf({ exported, answer })),
          sessionKeyOf(exported)
        ])
    ),
    ...listBackedFields.flatMap((field) =>
      listBackedLabelEntriesOf({ field, steps, lists })
    )
  ].reduce(
    (keysByText, [text, key]) =>
      keysByText.set(text, new Set([...(keysByText.get(text) ?? []), key])),
    new Map()
  )

/**
 * The one answer key a shown text is the answer to. Nothing when no stored
 * answer shows as that text, and nothing when answers to two questions do.
 *
 * @param {Map<string, Set<string>>} answerKeysByText - From `answerKeysByShownTextOf`
 * @param {string} shown - The normalised text
 * @returns {string|undefined}
 */
export const soleAnswerKeyOf = (answerKeysByText, shown) => {
  const keys = answerKeysByText.get(shown)
  return keys?.size === 1 ? [...keys][0] : undefined
}
