import { describe, expect, test } from 'vitest'
import { exportFixturePage } from '../../test-support/words-fixture.js'
import { customTemplateOf, pageMarkdownOf } from '../page-files.js'
import { fieldNamesOf, splitAndMergedPagesOf } from './split-merged.js'

describe('#fieldNamesOf', () => {
  test('Should read the field of a question page file', async () => {
    const baseExport = await exportFixturePage('origin')

    expect(fieldNamesOf({ pageFile: pageMarkdownOf(baseExport) })).toEqual([
      'originCountry'
    ])
  })

  test('Should read each field of a form page file', async () => {
    const baseExport = await exportFixturePage('repeated-words')

    expect(fieldNamesOf({ pageFile: pageMarkdownOf(baseExport) })).toEqual([
      'contactName',
      'contactEmail'
    ])
  })

  test('Should read the fields a custom template asks for, leaving out the button', async () => {
    const baseExport = await exportFixturePage('origin', { custom: true })

    expect(
      fieldNamesOf({
        pageFile: pageMarkdownOf(baseExport),
        template: customTemplateOf(baseExport)
      })
    ).toEqual(['originCountry'])
  })
})

describe('#splitAndMergedPagesOf', () => {
  const takenPage = (pageId, baseFields, nowFields = baseFields) => ({
    pageId,
    baseFields,
    nowFields
  })

  test('Should list a taken page as split when it dropped a field that a new page asks for', () => {
    const entries = splitAndMergedPagesOf({
      takenPages: [
        takenPage('contact', ['contactName', 'contactEmail'], ['contactName'])
      ],
      newPages: [{ pageId: 'email-page', fields: ['contactEmail'] }]
    })

    expect(entries).toEqual([
      {
        page: 'contact',
        reason: 'split',
        field: 'contactEmail',
        otherPage: 'email-page'
      }
    ])
  })

  test('Should not list a taken page as split when no new page asks for the field it dropped', () => {
    const entries = splitAndMergedPagesOf({
      takenPages: [
        takenPage('contact', ['contactName', 'contactEmail'], ['contactName'])
      ],
      newPages: [{ pageId: 'other', fields: ['unrelated'] }]
    })

    expect(entries).toEqual([])
  })

  test('Should list a taken page as merged when it asks for a field that another taken page has in its base', () => {
    const entries = splitAndMergedPagesOf({
      takenPages: [
        takenPage('contact', ['contactName'], ['contactName', 'originCountry']),
        takenPage('origin', ['originCountry'])
      ],
      newPages: []
    })

    expect(entries).toEqual([
      {
        page: 'contact',
        reason: 'merged',
        field: 'originCountry',
        otherPage: 'origin'
      }
    ])
  })

  test('Should list neither for a page with an extra field of its own', () => {
    const entries = splitAndMergedPagesOf({
      takenPages: [
        takenPage('contact', ['contactName'], ['contactName', 'phone']),
        takenPage('origin', ['originCountry'])
      ],
      newPages: [{ pageId: 'other', fields: ['unrelated'] }]
    })

    expect(entries).toEqual([])
  })
})
