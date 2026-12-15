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

const camelCase = (name) =>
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

export const sessionKeyOf = (exported) => camelCase(shownFieldOf(exported).name)

export const storedAnswerOf = ({ exported, formBody }) => {
  const { name } = shownFieldOf(exported)
  const formFields = new URLSearchParams(formBody)
  if (exported.kind === 'date') return isoDateOf(formFields, name)
  if (exported.kind === 'checkboxes') {
    const values = formFields.getAll(name)
    return values.length > 0 ? values : undefined
  }
  const value = (formFields.get(name) ?? '').trim()
  return value === '' ? undefined : value
}
