import { describe, expect, test } from 'vitest'
import { exportFixturePage } from '../../test-support/words-fixture.js'
import { customTemplateOf, pageMarkdownOf } from '../page-files.js'
import { baseTextsOf, changedStringsOf } from './changed-strings.js'

const NONE = { changes: [], newWords: [], restructured: [] }

describe('#changedStringsOf a page file', () => {
  test('Should find nothing on a page file equal to the one written from the base export', async () => {
    const baseExport = await exportFixturePage('origin')

    const found = changedStringsOf({
      baseExport,
      pageFile: pageMarkdownOf(baseExport)
    })

    expect(found).toEqual(NONE)
  })

  test('Should find a changed heading, button, hint and option label, the option matched by its value', async () => {
    const baseExport = await exportFixturePage('origin')
    const pageFile = pageMarkdownOf(baseExport)
      .replace('# Where did', '# From where did')
      .replace('button: Save and continue', 'button: Continue')
      .replace('hint: Start typing a country name', 'hint: Type a country')
      .replace('label: Spain', 'label: Espana')

    const { changes } = changedStringsOf({ baseExport, pageFile })

    expect(changes).toEqual([
      {
        where: 'heading',
        from: 'Where did the consignment come from?',
        to: 'From where did the consignment come from?'
      },
      { where: 'button', from: 'Save and continue', to: 'Continue' },
      {
        where: 'hint',
        from: 'Start typing a country name',
        to: 'Type a country'
      },
      { where: 'option ES', from: 'Spain', to: 'Espana' }
    ])
  })

  test('Should find a changed form field label, matched by field name', async () => {
    const baseExport = await exportFixturePage('repeated-words')
    const pageFile = pageMarkdownOf(baseExport).replace(
      'label: Your email address',
      'label: Email'
    )

    const { changes } = changedStringsOf({ baseExport, pageFile })

    expect(changes).toEqual([
      {
        where: 'label of contactEmail',
        from: 'Your email address',
        to: 'Email'
      }
    ])
  })

  test('Should find a changed form field error message, matched by field name and situation', async () => {
    const exported = await exportFixturePage('repeated-words')
    const baseExport = {
      ...exported,
      fieldErrors: { contactEmail: { required: 'Enter your email address' } }
    }
    const pageFile = pageMarkdownOf(baseExport).replace(
      'Enter your email address',
      'Enter an email address'
    )

    const { changes, newWords } = changedStringsOf({ baseExport, pageFile })

    expect(changes).toEqual([
      {
        where: 'error required of contactEmail',
        from: 'Enter your email address',
        to: 'Enter an email address'
      }
    ])
    expect(newWords).toEqual([])
  })

  test('Should list a form field error message the base page did not have as a new word', async () => {
    const baseExport = await exportFixturePage('repeated-words')
    const withError = {
      ...baseExport,
      fieldErrors: { contactEmail: { required: 'Enter an email address' } }
    }
    const pageFile = pageMarkdownOf(withError)

    const { changes, newWords } = changedStringsOf({ baseExport, pageFile })

    expect(changes).toEqual([])
    expect(newWords).toEqual([
      { where: 'error required of contactEmail', to: 'Enter an email address' }
    ])
  })

  test('Should list an added text value, body paragraph and errors entry as new words', async () => {
    const baseExport = await exportFixturePage('origin')
    const pageFile = pageMarkdownOf(baseExport)
      .replace(
        '---\n\n#',
        'text:\n  intro: Some words\nerrors:\n  originCountry: Choose one\n---\n\n#'
      )
      .concat('\nA paragraph below the heading.\n')

    const { changes, newWords } = changedStringsOf({ baseExport, pageFile })

    expect(changes).toEqual([])
    expect(newWords).toEqual([
      { where: 'text intro', to: 'Some words' },
      { where: 'error originCountry', to: 'Choose one' },
      { where: 'body text', to: 'A paragraph below the heading.' }
    ])
  })
})

describe('#changedStringsOf a custom template', () => {
  test('Should find a changed label, hint, option text and button in the designer template, matched by field name and option value', async () => {
    const baseExport = await exportFixturePage('origin', { custom: true })
    const template = customTemplateOf(baseExport)
      .replace('"text":"Country"', '"text":"Nation"')
      .replace('"text":"Start typing a country name"', '"text":"Type a nation"')
      .replace('"text":"Spain"', '"text":"Espana"')
      .replace('text: "Save and continue"', 'text: "Send"')

    const found = changedStringsOf({
      baseExport,
      pageFile: pageMarkdownOf(baseExport),
      template
    })

    expect(found).toEqual({
      changes: [
        { where: 'label of originCountry', from: 'Country', to: 'Nation' },
        {
          where: 'hint of originCountry',
          from: 'Start typing a country name',
          to: 'Type a nation'
        },
        { where: 'option ES of originCountry', from: 'Spain', to: 'Espana' },
        { where: 'button', from: 'Save and continue', to: 'Send' }
      ],
      newWords: [],
      restructured: []
    })
  })

  test('Should name a field whose macro is gone from the designer template as restructured', async () => {
    const baseExport = await exportFixturePage('origin', { custom: true })
    const template = customTemplateOf(baseExport).replace(
      /\{\{ govukSelect[^\n]*\}\}/,
      '<select name="originCountry"></select>'
    )

    const { restructured } = changedStringsOf({
      baseExport,
      pageFile: pageMarkdownOf(baseExport),
      template
    })

    expect(restructured).toEqual(['originCountry'])
  })
})

describe('#baseTextsOf', () => {
  test('Should give the heading, button, and each field label, hint and option label the base page showed', async () => {
    const baseExport = await exportFixturePage('origin')

    expect(baseTextsOf(baseExport)).toEqual([
      'Where did the consignment come from?',
      'Save and continue',
      'Country',
      'Start typing a country name',
      'Spain',
      'France'
    ])
  })
})
