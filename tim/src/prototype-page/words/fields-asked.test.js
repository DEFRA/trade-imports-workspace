import { describe, expect, test } from 'vitest'
import { exportFixturePage } from '../../test-support/export-fixtures.js'
import { customTemplateOf, pageMarkdownOf } from '../page-files.js'
import { fieldsAskedOf } from './fields-asked.js'

describe('#fieldsAskedOf', () => {
  test('Should read the field of a question page file with its option values', async () => {
    const baseExport = await exportFixturePage('origin')

    expect(fieldsAskedOf({ pageFile: pageMarkdownOf(baseExport) })).toEqual([
      { name: 'originCountry', options: ['ES', 'FR'] }
    ])
  })

  test('Should read each field of a form page file', async () => {
    const baseExport = await exportFixturePage('repeated-words')

    expect(fieldsAskedOf({ pageFile: pageMarkdownOf(baseExport) })).toEqual([
      { name: 'contactName', options: [] },
      { name: 'contactEmail', options: [] }
    ])
  })

  test('Should read the fields and options a custom template asks for through its macro calls, leaving out the button', async () => {
    const baseExport = await exportFixturePage('origin', { custom: true })

    expect(
      fieldsAskedOf({
        pageFile: pageMarkdownOf(baseExport),
        template: customTemplateOf(baseExport)
      })
    ).toEqual([{ name: 'originCountry', options: ['ES', 'FR'] }])
  })

  test('Should read radios, checkboxes and select options from a laid-out template and leave out hidden inputs', async () => {
    const baseExport = await exportFixturePage('origin')
    const template = [
      '<input type="hidden" name="crumb" value="x">',
      '<input type="radio" name="mode" value="road">',
      '<input type="radio" name="mode" value="rail">',
      '<input type="checkbox" name="extras" value="cold">',
      '<select name="port"><option value="">Choose</option><option value="DOV">Dover</option></select>',
      '<input type="text" name="reference">'
    ].join('\n')

    expect(
      fieldsAskedOf({
        pageFile: pageMarkdownOf(baseExport).replace(/field: .*\n/, ''),
        template
      })
    ).toEqual([
      { name: 'mode', options: ['road', 'rail'] },
      { name: 'extras', options: ['cold'] },
      { name: 'port', options: ['DOV'] },
      { name: 'reference', options: [] }
    ])
  })
})
