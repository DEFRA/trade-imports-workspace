import * as yaml from 'js-yaml'

const OPTION_KINDS = ['radios', 'checkboxes', 'select']
const FIELD_KINDS = [
  ...OPTION_KINDS,
  'input',
  'number',
  'email',
  'textarea',
  'date'
]
const DEFAULT_BUTTON = 'Continue'
export const DATE_COMPONENTS = {
  'date-parts': 'govukDateInput',
  'date-picker': 'mojDatePicker'
}
const FORM_FIELD_TYPES = ['email', 'textarea']

const shownFieldsOf = (exported) =>
  exported.fields.filter(({ kind }) => kind !== 'not-rendered')

const buttonTextOf = (exported) =>
  exported.submitControls.find(({ text }) => text)?.text ??
  exported.laidOutFromTrace?.submitText ??
  DEFAULT_BUTTON

const optionOf = ({ label, value, hint }) => ({
  label,
  value,
  ...(hint && { hint })
})

const hintOf = ({ hint }) => (hint ? { hint } : {})

const errorsOf = (exported, field) => {
  const errors = exported.fieldErrors?.[field.name]
  return errors ? { errors } : {}
}

const isOptional = ({ obligation, mandatory }) =>
  obligation !== null && !mandatory

const formFieldTypeOf = ({ kind, inputType }) =>
  [kind, inputType].find((type) => FORM_FIELD_TYPES.includes(type))

const formFieldOf = (exported) => (field) => ({
  name: field.name,
  label: field.label,
  ...hintOf(field),
  ...(isOptional(field) && { optional: true }),
  ...(formFieldTypeOf(field) && { type: formFieldTypeOf(field) }),
  ...(field.maxLength && { maxLength: field.maxLength }),
  ...errorsOf(exported, field)
})

const dateFrontmatterOf = (field) => ({
  component: DATE_COMPONENTS[field.kind],
  ...(field.earliest && { earliest: field.earliest }),
  ...(field.latest && { latest: field.latest })
})

const answerFrontmatterOf = (exported, field) => ({
  field: field.name,
  ...hintOf(field),
  ...errorsOf(exported, field),
  ...(exported.kind === 'textarea' && {
    ...(field.maxLength && { maxLength: field.maxLength }),
    ...(isOptional(field) && { optional: true })
  }),
  ...(exported.kind === 'date' && dateFrontmatterOf(field)),
  ...(OPTION_KINDS.includes(exported.kind) && {
    options: field.options.map(optionOf)
  })
})

const questionFrontmatterOf = (exported, [only]) => {
  const base = { type: exported.kind, button: buttonTextOf(exported) }
  if (exported.kind === 'form') {
    return {
      ...base,
      fields: shownFieldsOf(exported).map(formFieldOf(exported))
    }
  }
  return { ...base, ...answerFrontmatterOf(exported, only) }
}

const frontmatterOf = (exported) => {
  if (exported.kind === 'content') return { type: 'content' }
  if (exported.kind === 'custom') {
    return {
      type: 'custom',
      text: exported.laidOutFromTrace?.text ?? {},
      button: buttonTextOf(exported)
    }
  }
  return questionFrontmatterOf(exported, shownFieldsOf(exported))
}

export const pageMarkdownOf = (exported) =>
  `---\n${yaml.dump(frontmatterOf(exported))}---\n\n# ${exported.heading}\n`

const macroArgumentOf = (value) =>
  JSON.stringify(value).replace(/"(?:[^"\\]|\\.)*"|\}(?=\})/g, (match) =>
    match === '}' ? '} ' : match
  )

const macroInputOf = (field) => {
  const label = macroArgumentOf({ text: field.label })
  const hint = field.hint
    ? `, hint: ${macroArgumentOf({ text: field.hint })}`
    : ''
  const items = macroArgumentOf(
    (field.options ?? []).map(({ value, label: text }) => ({ value, text }))
  )
  const legend = macroArgumentOf({ legend: { text: field.label } })
  const fieldName = field.name ?? 'unread-field'
  const named = `name: "${fieldName}"`
  switch (field.kind) {
    case 'radios':
      return `{{ govukRadios({ ${named}, idPrefix: "${fieldName}", fieldset: ${legend}, items: ${items}${hint} }) }}`
    case 'checkboxes':
      return `{{ govukCheckboxes({ ${named}, idPrefix: "${fieldName}", fieldset: ${legend}, items: ${items}${hint} }) }}`
    case 'select':
      return `{{ govukSelect({ id: "${fieldName}", ${named}, label: ${label}, items: ${items}${hint} }) }}`
    case 'date-picker':
      return `{{ mojDatePicker({ id: "${fieldName}", ${named}, label: ${label}${hint} }) }}`
    case 'date-parts':
      return `{{ govukDateInput({ id: "${fieldName}", namePrefix: "${fieldName}", fieldset: ${legend}${hint} }) }}`
    case 'textarea':
      return `{{ govukTextarea({ id: "${fieldName}", ${named}, label: ${label}${hint} }) }}`
    default:
      return `{{ govukInput({ id: "${fieldName}", ${named}, label: ${label}${hint} }) }}`
  }
}

const formOf = (exported, leading = []) => {
  const controls = [
    ...leading,
    ...shownFieldsOf(exported).map(macroInputOf),
    `{{ govukButton({ text: ${JSON.stringify(buttonTextOf(exported))} }) }}`
  ]
  return `<form action="{{ page.path }}" method="post" novalidate>
  {% include "journey-engine/_error-summary.html" %}
  ${controls.join('\n  ')}
</form>`
}

export const customTemplateOf = (exported) =>
  exported.laidOutFromTrace?.template ??
  `{% extends "journey-engine/_page.html" %}
{% block pageBody %}
${formOf(exported, ['<h1 class="govuk-heading-l">{{ content.heading }}</h1>'])}
{% endblock %}
`

const customLinksOf = (exported, nextPageId) => {
  if (exported.laidOutFromTrace) return exported.laidOutFromTrace.links
  return nextPageId ? [{ goto: nextPageId, text: buttonTextOf(exported) }] : []
}

export const formStorageKeyOf = (exported) => `${exported.page.id}Answers`

/**
 * The page's entry in a content journey's `journey.yaml`. `nextPageId` is the
 * page after it in the journey's order; the last page has none. `nextRules`
 * are the rules the real walks justify: they go ahead of the next page, which
 * becomes the unconditional last rule. `doneKey` is a key the page's own
 * submit sets to true. A page laid out from a trace lists every journey page
 * its template links to and carries its sample view data as its own preview
 * data.
 *
 * @param {object} exported - The page's export
 * @param {{ nextPageId?: string, nextRules?: object[], doneKey?: string }} [options]
 * @returns {object}
 */
export const journeyEntryOf = (
  exported,
  { nextPageId, nextRules = [], doneKey } = {}
) => {
  const [only] = shownFieldsOf(exported)
  const entry = { id: exported.page.id, type: exported.kind }
  if (FIELD_KINDS.includes(exported.kind)) {
    entry.field = only.name
  }
  if (exported.kind === 'form') {
    entry.sessionKey = formStorageKeyOf(exported)
  }
  if (doneKey) {
    entry.set = { [doneKey]: true }
  }
  if (exported.kind === 'custom') {
    entry.template = `${exported.journey}/${exported.page.id}`
    entry.links = customLinksOf(exported, nextPageId)
    if (exported.laidOutFromTrace) {
      entry.preview = {
        data: { sampleView: exported.laidOutFromTrace.sampleView }
      }
    }
  }
  if (!nextPageId) return entry
  return {
    ...entry,
    next:
      nextRules.length > 0 ? [...nextRules, { goto: nextPageId }] : nextPageId
  }
}
