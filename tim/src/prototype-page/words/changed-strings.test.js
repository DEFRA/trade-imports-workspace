import { describe, expect, test } from 'vitest'
import { exportFixturePage } from '../../test-support/export-fixtures.js'
import { customTemplateOf, pageMarkdownOf } from '../page-files.js'
import { changedStringsOf } from './changed-strings.js'

const NONE = { changes: [], newWords: [] }

describe('#changedStringsOf a page file', () => {
  test('Should find nothing on a page file equal to the baseline', async () => {
    const baseExport = await exportFixturePage('origin')
    const basePageFile = pageMarkdownOf(baseExport)

    const found = changedStringsOf({ basePageFile, pageFile: basePageFile })

    expect(found).toEqual(NONE)
  })

  test('Should find a changed heading, button, hint and option label, the option matched by its value', async () => {
    const baseExport = await exportFixturePage('origin')
    const basePageFile = pageMarkdownOf(baseExport)
    const pageFile = basePageFile
      .replace('# Where did', '# From where did')
      .replace('button: Save and continue', 'button: Continue')
      .replace('hint: Start typing a country name', 'hint: Type a country')
      .replace('label: Spain', 'label: Espana')

    const { changes } = changedStringsOf({ basePageFile, pageFile })

    expect(changes).toEqual([
      {
        location: { kind: 'heading' },
        from: 'Where did the consignment come from?',
        to: 'From where did the consignment come from?'
      },
      {
        location: { kind: 'page', name: 'button' },
        from: 'Save and continue',
        to: 'Continue'
      },
      {
        location: { kind: 'page', name: 'hint' },
        from: 'Start typing a country name',
        to: 'Type a country'
      },
      {
        location: { kind: 'option', field: 'originCountry', value: 'ES' },
        from: 'Spain',
        to: 'Espana'
      }
    ])
  })

  test('Should find a changed form field label, matched by field name', async () => {
    const baseExport = await exportFixturePage('repeated-words')
    const basePageFile = pageMarkdownOf(baseExport)
    const pageFile = basePageFile.replace(
      'label: Your email address',
      'label: Email'
    )

    const { changes } = changedStringsOf({ basePageFile, pageFile })

    expect(changes).toEqual([
      {
        location: { kind: 'part', field: 'contactEmail', part: 'label' },
        from: 'Your email address',
        to: 'Email'
      }
    ])
  })

  test('Should find a changed form field error message, matched by field name and situation', async () => {
    const exported = await exportFixturePage('repeated-words')
    const withError = {
      ...exported,
      fieldErrors: { contactEmail: { required: 'Enter your email address' } }
    }
    const basePageFile = pageMarkdownOf(withError)
    const pageFile = basePageFile.replace(
      'Enter your email address',
      'Enter an email address'
    )

    const { changes, newWords } = changedStringsOf({ basePageFile, pageFile })

    expect(changes).toEqual([
      {
        location: {
          kind: 'error',
          field: 'contactEmail',
          situation: 'required'
        },
        from: 'Enter your email address',
        to: 'Enter an email address'
      }
    ])
    expect(newWords).toEqual([])
  })

  test('Should list a form field error message the baseline did not have as a new word', async () => {
    const baseExport = await exportFixturePage('repeated-words')
    const withError = {
      ...baseExport,
      fieldErrors: { contactEmail: { required: 'Enter an email address' } }
    }

    const { changes, newWords } = changedStringsOf({
      basePageFile: pageMarkdownOf(baseExport),
      pageFile: pageMarkdownOf(withError)
    })

    expect(changes).toEqual([])
    expect(newWords).toEqual([
      {
        location: {
          kind: 'error',
          field: 'contactEmail',
          situation: 'required'
        },
        to: 'Enter an email address'
      }
    ])
  })

  test('Should list an added text value, body paragraph and errors entry as new words', async () => {
    const baseExport = await exportFixturePage('origin')
    const basePageFile = pageMarkdownOf(baseExport)
    const pageFile = basePageFile
      .replace(
        '---\n\n#',
        'text:\n  intro: Some words\nerrors:\n  originCountry: Choose one\n---\n\n#'
      )
      .concat('\nA paragraph below the heading.\n')

    const { changes, newWords } = changedStringsOf({ basePageFile, pageFile })

    expect(changes).toEqual([])
    expect(newWords).toEqual([
      { location: { kind: 'text', name: 'intro' }, to: 'Some words' },
      {
        location: { kind: 'pageError', key: 'originCountry' },
        to: 'Choose one'
      },
      {
        location: { kind: 'page', name: 'body text' },
        to: 'A paragraph below the heading.'
      }
    ])
  })

  test('Should find a changed text value against the baseline text entry', async () => {
    const baseExport = await exportFixturePage('origin')
    const withText = pageMarkdownOf(baseExport).replace(
      '---\n\n#',
      'text:\n  intro: Some words\n---\n\n#'
    )

    const { changes } = changedStringsOf({
      basePageFile: withText,
      pageFile: withText.replace('Some words', 'Other words')
    })

    expect(changes).toEqual([
      {
        location: { kind: 'text', name: 'intro' },
        from: 'Some words',
        to: 'Other words'
      }
    ])
  })
})

describe('#changedStringsOf a custom template', () => {
  test('Should find a changed label, hint, option text and button in the designer template, matched by field name and option value', async () => {
    const baseExport = await exportFixturePage('origin', { custom: true })
    const baseTemplate = customTemplateOf(baseExport)
    const template = baseTemplate
      .replace('"text":"Country"', '"text":"Nation"')
      .replace('"text":"Start typing a country name"', '"text":"Type a nation"')
      .replace('"text":"Spain"', '"text":"Espana"')
      .replace('text: "Save and continue"', 'text: "Send"')

    const found = changedStringsOf({
      basePageFile: pageMarkdownOf(baseExport),
      pageFile: pageMarkdownOf(baseExport),
      baseTemplate,
      template
    })

    expect(found).toEqual({
      changes: [
        {
          location: { kind: 'part', field: 'originCountry', part: 'label' },
          from: 'Country',
          to: 'Nation'
        },
        {
          location: { kind: 'part', field: 'originCountry', part: 'hint' },
          from: 'Start typing a country name',
          to: 'Type a nation'
        },
        {
          location: { kind: 'option', field: 'originCountry', value: 'ES' },
          from: 'Spain',
          to: 'Espana'
        },
        {
          location: { kind: 'page', name: 'button' },
          from: 'Save and continue',
          to: 'Send'
        }
      ],
      newWords: []
    })
  })

  test('Should list nothing for a field whose macro is gone from the designer template', async () => {
    const baseExport = await exportFixturePage('origin', { custom: true })
    const baseTemplate = customTemplateOf(baseExport)
    const template = baseTemplate.replace(
      /\{\{ govukSelect[^\n]*\}\}/,
      '<select name="originCountry"></select>'
    )

    const found = changedStringsOf({
      basePageFile: pageMarkdownOf(baseExport),
      pageFile: pageMarkdownOf(baseExport),
      baseTemplate,
      template
    })

    expect(found).toEqual(NONE)
  })
})
