import { describe, expect, test } from 'vitest'
import { customTemplateOf } from './page-files.js'

const exportedOf = (overrides = {}) => ({
  overlay: 'demo-set',
  page: { id: 'notification-view', slug: 'notification-view' },
  kind: 'custom',
  heading: 'Check your answers',
  fields: [],
  submitControls: [{ name: null, value: null, text: 'Submit' }],
  ...overrides
})

describe('#customTemplateOf', () => {
  test('Should render the heading, each field control and the submit button as a form', () => {
    const template = customTemplateOf(
      exportedOf({
        fields: [
          {
            name: 'status',
            kind: 'input',
            label: 'Status',
            hint: '',
            controls: ['status']
          }
        ]
      })
    )

    expect(template).toContain(
      '<h1 class="govuk-heading-l">{{ content.heading }}</h1>'
    )
    expect(template).toContain(
      '{{ govukInput({ id: "status", name: "status", label: {"text":"Status"} }) }}'
    )
    expect(template).toContain('{{ govukButton({ text: "Submit" }) }}')
  })
})
