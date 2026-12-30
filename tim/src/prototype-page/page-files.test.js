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

  test('Should keep two closing braces of a nested argument apart so the template tag does not end early', () => {
    const template = customTemplateOf(
      exportedOf({
        fields: [
          {
            name: 'requirement',
            kind: 'radios',
            label: 'Is there a code?',
            hint: '',
            options: [{ value: 'yes', label: 'Yes' }],
            controls: ['requirement']
          }
        ]
      })
    )

    expect(template).toContain(
      'fieldset: {"legend":{"text":"Is there a code?"} }, items: [{"value":"yes","text":"Yes"}] }) }}'
    )
  })

  test('Should leave two closing braces inside a label unchanged', () => {
    const template = customTemplateOf(
      exportedOf({
        fields: [
          {
            name: 'status',
            kind: 'input',
            label: 'a}}b',
            hint: '',
            controls: ['status']
          }
        ]
      })
    )

    expect(template).toContain(
      '{{ govukInput({ id: "status", name: "status", label: {"text":"a}}b"} }) }}'
    )
  })
})

describe('#pageMarkdownOf button', () => {
  test('Should take the button text from the rendered page when the source names none', () => {
    const markdown = pageMarkdownOf(
      exportedOf({
        submitControls: [],
        laidOutFromTrace: { submitText: 'Save and continue' }
      })
    )

    expect(yaml.load(markdown.split('---\n')[1]).button).toBe(
      'Save and continue'
    )
  })
})

describe('#pageMarkdownOf', () => {
  test('Should write a type only for an email field', () => {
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
      { name: 'quantity', label: 'Quantity' },
      { name: 'contactEmail', label: 'Email address', type: 'email' }
    ])
  })
})
