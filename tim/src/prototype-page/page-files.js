import * as yaml from 'js-yaml'

const OPTION_KINDS = ['radios', 'checkboxes', 'select']
const FIELD_KINDS = [...OPTION_KINDS, 'input', 'textarea']
const DEFAULT_BUTTON = 'Continue'

const shownFieldsOf = (exported) =>
  exported.fields.filter(({ kind }) => kind !== 'not-rendered')

const buttonTextOf = (exported) =>
  exported.submitControls.find(({ text }) => text)?.text ?? DEFAULT_BUTTON

const optionOf = ({ label, value }) => ({ label, value })

const hintOf = ({ hint }) => (hint ? { hint } : {})

const questionFrontmatterOf = (exported, [only]) => {
  const base = { type: exported.kind, button: buttonTextOf(exported) }
  if (exported.kind === 'form') {
    return {
      ...base,
      fields: shownFieldsOf(exported).map(({ name, label }) => ({
        name,
        label
      }))
    }
  }
  const field = { field: only.name, ...hintOf(only) }
  return OPTION_KINDS.includes(exported.kind)
    ? { ...base, ...field, options: only.options.map(optionOf) }
    : { ...base, ...field }
}

const frontmatterOf = (exported) => {
  if (exported.kind === 'content') return { type: 'content' }
  if (exported.kind === 'custom') {
    return { type: 'custom', text: {}, button: buttonTextOf(exported) }
  }
  return questionFrontmatterOf(exported, shownFieldsOf(exported))
}

export const pageMarkdownOf = (exported) =>
  `---\n${yaml.dump(frontmatterOf(exported))}---\n\n# ${exported.heading}\n`

const macroInputOf = (field) => {
  const label = JSON.stringify({ text: field.label })
  const hint = field.hint
    ? `, hint: ${JSON.stringify({ text: field.hint })}`
    : ''
  const items = JSON.stringify(
    (field.options ?? []).map(({ value, label: text }) => ({ value, text }))
  )
  const legend = JSON.stringify({ legend: { text: field.label } })
  const named = `name: "${field.name}"`
  switch (field.kind) {
    case 'radios':
      return `{{ govukRadios({ ${named}, idPrefix: "${field.name}", fieldset: ${legend}, items: ${items}${hint} }) }}`
    case 'checkboxes':
      return `{{ govukCheckboxes({ ${named}, idPrefix: "${field.name}", fieldset: ${legend}, items: ${items}${hint} }) }}`
    case 'select':
      return `{{ govukSelect({ id: "${field.name}", ${named}, label: ${label}, items: ${items}${hint} }) }}`
    case 'date-picker':
      return `{{ mojDatePicker({ id: "${field.name}", ${named}, label: ${label}${hint} }) }}`
    case 'date-parts':
      return `{{ govukDateInput({ id: "${field.name}", namePrefix: "${field.name}", fieldset: ${legend}${hint} }) }}`
    case 'textarea':
      return `{{ govukTextarea({ id: "${field.name}", ${named}, label: ${label}${hint} }) }}`
    default:
      return `{{ govukInput({ id: "${field.name}", ${named}, label: ${label}${hint} }) }}`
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

const hasSubmitForm = (exported) =>
  exported.submitControls.length > 0 || shownFieldsOf(exported).length > 0

const liveDataTemplateOf = (exported) =>
  `{% extends "journey-engine/_page.html" %}
{% block pageBody %}
<h1 class="govuk-heading-l">{{ content.heading }}</h1>
{% for list in liveData.summaryLists %}
{{ govukSummaryList({ rows: list.rows }) }}
{% endfor %}
{{ govukSummaryList({ rows: liveData.answerRows }) }}
${hasSubmitForm(exported) ? formOf(exported) : ''}
{% endblock %}
`

const formTemplateOf = (exported) =>
  `{% extends "journey-engine/_page.html" %}
{% block pageBody %}
${formOf(exported, ['<h1 class="govuk-heading-l">{{ content.heading }}</h1>'])}
{% endblock %}
`

export const customTemplateOf = (exported) =>
  exported.liveData ? liveDataTemplateOf(exported) : formTemplateOf(exported)

export const journeyEntryOf = ({ exported, placeholders }) => {
  const [only] = shownFieldsOf(exported)
  const entry = { id: exported.page.id, type: exported.kind }
  if (FIELD_KINDS.includes(exported.kind)) {
    entry.field = only.name
  }
  if (exported.kind === 'form') {
    entry.sessionKey = `${exported.page.id}Answers`
  }
  if (exported.kind === 'custom') {
    entry.template = `${exported.overlay}/views/${exported.page.id}`
    entry.links = []
  }
  return Object.keys(placeholders).length > 0
    ? { ...entry, placeholders }
    : entry
}
