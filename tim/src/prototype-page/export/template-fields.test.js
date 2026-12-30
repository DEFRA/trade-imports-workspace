import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { DATE_KINDS, templateFieldsOf } from './template-fields.js'

let folder

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'tim-template-fields-'))
})
afterEach(() => rmSync(folder, { recursive: true, force: true }))

const readTemplate = (template, words = {}) => {
  writeFileSync(join(folder, 'template.njk'), template)
  return templateFieldsOf({ folder, words })
}

describe('#templateFieldsOf', () => {
  test('Should read each field with its label, copy keys and options, and the button', () => {
    const { fields, submitControls } = readTemplate(
      `{{ govukRadios({
  name: "status",
  fieldset: { legend: { text: copy.question } },
  hint: { text: copy.statusHint },
  items: [
    { value: "yes", text: copy.options.yes },
    { value: "no", text: "No" }
  ]
}) }}
{{ govukButton({ text: copy.continue }) }}`,
      {
        question: 'Is it here?',
        statusHint: 'Pick one',
        options: { yes: 'Yes' },
        continue: 'Save'
      }
    )

    expect(fields).toEqual([
      {
        name: 'status',
        kind: 'radios',
        label: 'Is it here?',
        hint: 'Pick one',
        options: [
          {
            label: 'Yes',
            value: 'yes',
            hint: '',
            checked: false,
            copyKeys: { label: 'options.yes' }
          },
          {
            label: 'No',
            value: 'no',
            hint: '',
            checked: false,
            copyKeys: { label: undefined }
          }
        ],
        controls: ['status'],
        copyKeys: { label: 'question', hint: 'statusHint' },
        notRead: []
      }
    ])
    expect(submitControls).toEqual([{ name: null, value: null, text: 'Save' }])
  })

  test('Should read the rules a macro states: maximum length, email and number input, and date bounds', () => {
    const { fields } =
      readTemplate(`{{ govukTextarea({ name: "notes", label: { text: "Notes" }, maxlength: 200 }) }}
{{ govukInput({ name: "email", type: "email", label: { text: "Email" } }) }}
{{ govukInput({ name: "count", inputmode: "numeric", label: { text: "Count" } }) }}
{{ mojDatePicker({ name: "when", label: { text: "When" }, minDate: "2026-01-01", maxDate: "today" }) }}`)

    expect(
      fields.map(({ name, kind, maxLength, inputType, earliest, latest }) => ({
        name,
        kind,
        maxLength,
        inputType,
        earliest,
        latest
      }))
    ).toEqual([
      { name: 'notes', kind: 'textarea', maxLength: 200 },
      { name: 'email', kind: 'text', inputType: 'email' },
      { name: 'count', kind: 'text', inputType: 'number' },
      {
        name: 'when',
        kind: 'date-picker',
        earliest: '2026-01-01',
        latest: 'today'
      }
    ])
  })

  test('Should mark a field whose name, label and options are built in code as not read', () => {
    const { fields } = readTemplate(
      `{{ govukSelect({ name: fieldName, label: { text: labelText }, items: builtItems }) }}`
    )

    expect(fields).toEqual([
      {
        name: null,
        kind: 'select',
        label: '',
        hint: '',
        controls: [],
        copyKeys: {},
        notRead: ['name', 'label', 'items']
      }
    ])
  })

  test('Should name the field kinds that are dates', () => {
    expect(DATE_KINDS).toEqual(['date-parts', 'date-picker'])
  })
})
