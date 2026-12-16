import { describe, expect, test } from 'vitest'
import { exportFixturePage } from '../../test-support/export-fixtures.js'
import { customTemplateOf, pageMarkdownOf } from '../page-files.js'
import {
  errorLocation,
  headingLocation,
  optionLocation
} from '../snapshot/record.js'
import { pageDifferencesOf } from './page-differences.js'

const noRealText = () => undefined

const originFiles = async () => {
  const exported = await exportFixturePage('origin')
  return { pageFile: pageMarkdownOf(exported) }
}

const formFiles = async () => {
  const exported = await exportFixturePage('repeated-words')
  return { pageFile: pageMarkdownOf(exported) }
}

const customOriginFiles = async () => {
  const exported = await exportFixturePage('origin', { custom: true })
  return {
    pageFile: pageMarkdownOf(exported),
    template: customTemplateOf(exported)
  }
}

const withPageFile = (files, transform) => ({
  ...files,
  pageFile: transform(files.pageFile)
})

const originWithChangedHeading = async () => {
  const baseline = await originFiles()
  return {
    baseline,
    now: withPageFile(baseline, (text) =>
      text.replace('# Where did', '# From where did')
    )
  }
}

const withTemplate = (files, transform) => ({
  ...files,
  template: transform(files.template)
})

const differences = ({
  baseline,
  now,
  strings = [],
  realTextOf = noRealText
}) => pageDifferencesOf({ baseline, now, strings, realTextOf })

describe('#pageDifferencesOf', () => {
  test('Should find nothing on a page equal to what tim wrote', async () => {
    const baseline = await originFiles()

    expect(differences({ baseline, now: baseline })).toEqual([])
  })

  test('Should list a field the page now asks for as a new field', async () => {
    const baseline = await formFiles()
    const now = withPageFile(baseline, (text) =>
      text.replace(
        'fields:\n',
        'fields:\n  - name: contactPhone\n    label: Phone\n'
      )
    )

    expect(differences({ baseline, now })).toEqual([
      { kind: 'new-field', field: 'contactPhone' },
      { kind: 'changed-string', where: 'contactPhone label', to: 'Phone' }
    ])
  })

  test('Should list a field the page no longer asks for as removed, for a person to check', async () => {
    const baseline = await formFiles()
    const now = withPageFile(baseline, (text) =>
      text.replace(/ {2}- name: contactEmail\n( {4}.*\n)*/, '')
    )

    expect(differences({ baseline, now })).toEqual([
      { kind: 'removed-field', field: 'contactEmail', needsCheck: true }
    ])
  })

  test('Should list an option added to a field as a new option', async () => {
    const baseline = await originFiles()
    const now = withPageFile(baseline, (text) =>
      text.replace('---\n\n#', '  - label: Italy\n    value: IT\n---\n\n#')
    )

    expect(differences({ baseline, now })).toEqual([
      { kind: 'new-option', field: 'originCountry', option: 'IT' },
      { kind: 'changed-string', where: 'originCountry option IT', to: 'Italy' }
    ])
  })

  test('Should list an option taken from a field as a removed option', async () => {
    const baseline = await originFiles()
    const now = withPageFile(baseline, (text) =>
      text.replace(/ {2}- label: France\n {4}value: FR\n/, '')
    )

    expect(differences({ baseline, now })).toEqual([
      { kind: 'removed-option', field: 'originCountry', option: 'FR' }
    ])
  })

  test('Should list a changed heading with its copy key and the text tim wrote as its base when the copy leaf is a function', async () => {
    const { baseline, now } = await originWithChangedHeading()

    expect(
      differences({
        baseline,
        now,
        strings: [{ location: headingLocation, copyKey: 'title' }]
      })
    ).toEqual([
      {
        kind: 'changed-string',
        where: 'heading',
        copyKey: 'title',
        from: 'Where did the consignment come from?',
        to: 'From where did the consignment come from?'
      }
    ])
  })

  test('Should take the real copy literal as the base of a changed string, not the page file text', async () => {
    const { baseline, now } = await originWithChangedHeading()

    expect(
      differences({
        baseline,
        now,
        strings: [{ location: headingLocation, copyKey: 'title' }],
        realTextOf: (copyKey) =>
          copyKey === 'title' ? 'Where is the consignment from?' : undefined
      })
    ).toEqual([
      {
        kind: 'changed-string',
        where: 'heading',
        copyKey: 'title',
        from: 'Where is the consignment from?',
        to: 'From where did the consignment come from?'
      }
    ])
  })

  test('Should list a changed error message under the errors copy key', async () => {
    const exported = await exportFixturePage('repeated-words')
    const baseline = {
      pageFile: pageMarkdownOf({
        ...exported,
        fieldErrors: { contactEmail: { required: 'Enter your email address' } }
      })
    }
    const now = withPageFile(baseline, (text) =>
      text.replace('Enter your email address', 'Enter an email address')
    )

    expect(
      differences({
        baseline,
        now,
        strings: [
          {
            location: errorLocation({
              field: 'contactEmail',
              situation: 'required'
            }),
            copyKey: 'contactEmail'
          }
        ]
      })
    ).toEqual([
      {
        kind: 'changed-string',
        where: 'contactEmail error required',
        copyKey: 'errors.contactEmail',
        from: 'Enter your email address',
        to: 'Enter an email address'
      }
    ])
  })

  test('Should list a changed option label with the option location the record holds', async () => {
    const baseline = await originFiles()
    const now = withPageFile(baseline, (text) =>
      text.replace('label: Spain', 'label: Espana')
    )

    expect(
      differences({
        baseline,
        now,
        strings: [
          {
            location: optionLocation({ field: 'originCountry', value: 'ES' }),
            copyKey: 'countries.ES'
          }
        ],
        realTextOf: () => 'Spain'
      })
    ).toEqual([
      {
        kind: 'changed-string',
        where: 'originCountry option ES',
        copyKey: 'countries.ES',
        from: 'Spain',
        to: 'Espana'
      }
    ])
  })

  test('Should list a view whose words changed while its fields did not as a changed view', async () => {
    const baseline = await customOriginFiles()
    const now = withTemplate(baseline, (text) =>
      text.concat('\n<p>Words a designer typed</p>\n')
    )

    expect(differences({ baseline, now })).toEqual([
      { kind: 'template-changed' }
    ])
  })

  test('Should leave out the changed view when the page has a new field', async () => {
    const baseline = await customOriginFiles()
    const now = {
      pageFile: baseline.pageFile,
      template: baseline.template.concat(
        '\n<input type="text" name="extraNote">\n'
      )
    }

    expect(differences({ baseline, now })).toEqual([
      { kind: 'new-field', field: 'extraNote' }
    ])
  })
})
