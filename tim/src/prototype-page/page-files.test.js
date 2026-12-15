import { describe, expect, test } from 'vitest'
import * as yaml from 'js-yaml'
import { DATE_KINDS } from './export/template-fields.js'
import {
  DATE_COMPONENTS,
  customTemplateOf,
  pageMarkdownOf
} from './page-files.js'

describe('DATE_COMPONENTS', () => {
  test('Should name a component for exactly each date kind', () => {
    expect(Object.keys(DATE_COMPONENTS)).toEqual(DATE_KINDS)
  })
})

const exportedOf = (overrides = {}) => ({
  journey: 'demo-set',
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

describe('#pageMarkdownOf', () => {
  test('Should write a number field as type number and an email field as type email', () => {
    const markdown = pageMarkdownOf(
      exportedOf({
        kind: 'form',
        fields: [
          {
            name: 'quantity',
            kind: 'text',
            inputType: 'number',
            label: 'Quantity',
            hint: '',
            obligation: null
          },
          {
            name: 'contactEmail',
            kind: 'text',
            inputType: 'email',
            label: 'Email address',
            hint: '',
            obligation: null
          }
        ]
      })
    )

    const { fields } = yaml.load(markdown.split('---\n')[1])
    expect(fields).toEqual([
      { name: 'quantity', label: 'Quantity', type: 'number' },
      { name: 'contactEmail', label: 'Email address', type: 'email' }
    ])
  })
})
