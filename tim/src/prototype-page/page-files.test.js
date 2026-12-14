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
  test('Should pass each live-data summary list and the unshown answers to govukSummaryList for a live-data export', () => {
    const template = customTemplateOf(exportedOf({ liveData: true }))

    expect(template).toContain(
      '{% for list in liveData.summaryLists %}\n{{ govukSummaryList({ rows: list.rows }) }}'
    )
    expect(template).toContain(
      '{{ govukSummaryList({ rows: liveData.answerRows }) }}'
    )
  })

  test('Should keep the real submit form for a live-data export whose real page has one', () => {
    const template = customTemplateOf(exportedOf({ liveData: true }))

    expect(template).toContain('<form action="{{ page.path }}" method="post"')
    expect(template).toContain('{{ govukButton({ text: "Submit" }) }}')
  })

  test('Should leave the form out of a live-data export whose real page has no submit controls', () => {
    const template = customTemplateOf(
      exportedOf({ liveData: true, submitControls: [] })
    )

    expect(template).not.toContain('<form')
  })

  test('Should keep the form for a live-data export with no submit controls and one field', () => {
    const template = customTemplateOf(
      exportedOf({
        liveData: true,
        submitControls: [],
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

    expect(template).toContain('<form')
    expect(template).toContain('govukInput')
  })

  test('Should render the field form, with no live-data summary lists, for an export that is not live data', () => {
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

    expect(template).toContain('govukInput')
    expect(template).not.toContain('liveData')
  })
})
