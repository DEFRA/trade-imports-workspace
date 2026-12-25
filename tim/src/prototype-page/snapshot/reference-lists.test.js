import { describe, expect, test } from 'vitest'
import { renderedPageOf } from '../export/rendered-page.js'
import {
  listBackedFieldsOf,
  referenceListGroupsOf,
  rewriteListGroups
} from './reference-lists.js'

const lists = {
  countries: [
    { code: 'FR', name: 'France' },
    { code: 'ES', name: 'Spain' }
  ],
  transporters: [
    { id: 't-1', name: 'Haulier', address: { town: 'Hull' } },
    { id: 't-2', name: 'Carrier', address: { town: 'Leeds' } }
  ],
  modes: [
    { value: 'road', label: 'Road' },
    { value: 'air', label: 'Air' },
    { value: 'sea', label: 'Sea' }
  ]
}

const SELECT = `<main><select name="country-of-origin"><option value="">Choose a country</option><option value="FR">France</option><option value="ES">Spain</option></select></main>`
const TABLE = `<main><table><tbody><tr><td>Haulier</td><td>Hull</td></tr><tr><td>Carrier</td><td>Leeds</td></tr></tbody></table></main>`
const PARTIAL_RADIOS = `<main><div class="govuk-radios"><div class="govuk-radios__item"><input type="radio" name="mode" value="road"><label>Road</label></div><div class="govuk-radios__item"><input type="radio" name="mode" value="air"><label>Air</label></div></div></main>`

const groupsOf = (html) =>
  referenceListGroupsOf({ rendered: renderedPageOf(html), lists })

const rewrittenOf = (html) => {
  const rendered = renderedPageOf(html)
  const { matched } = referenceListGroupsOf({ rendered, lists })
  rewriteListGroups({ $: rendered.$, matched })
  return rendered.main.html()
}

describe('#referenceListGroupsOf', () => {
  test('finds a select that shows every entry of a list after a placeholder, as a list-backed field', () => {
    const { matched, partial } = groupsOf(SELECT)

    expect(partial).toEqual([])
    expect(listBackedFieldsOf(matched, 'country')).toEqual([
      {
        pageId: 'country',
        field: 'country-of-origin',
        answerKey: 'countryOfOrigin',
        list: 'countries',
        valueProperty: 'code',
        labelProperty: 'name'
      }
    ])
  })

  test('finds a table whose rows show an entry name and a nested property, which is no list-backed field', () => {
    const { matched } = groupsOf(TABLE)

    expect(
      matched.map(({ listName, textPaths }) => [listName, textPaths])
    ).toEqual([['transporters', ['name', 'address.town']]])
    expect(listBackedFieldsOf(matched, 'transporters')).toEqual([])
  })

  test('keeps a radios group that shows two of three entries as a part of the list', () => {
    const { matched, partial } = groupsOf(PARTIAL_RADIOS)

    expect({ matched, partial }).toEqual({
      matched: [],
      partial: [{ listName: 'modes' }]
    })
  })
})

describe('#referenceListGroupsOf items with attributes of their own', () => {
  const radioItemOf = ({ id, value, label }) =>
    `<div class="govuk-radios__item"><input type="radio" id="${id}" name="mode" value="${value}"><label for="${id}">${label}</label></div>`
  const WHOLE_LIST_RADIOS = `<main><div class="govuk-radios">${radioItemOf({ id: 'mode', value: 'road', label: 'Road' })}${radioItemOf({ id: 'mode-2', value: 'air', label: 'Air' })}${radioItemOf({ id: 'mode-3', value: 'sea', label: 'Sea' })}</div></main>`

  test('keeps a GOV.UK radios group showing every entry as sample view data when each item has its own id', () => {
    const { matched, partial } = groupsOf(WHOLE_LIST_RADIOS)

    expect({ matched, partial }).toEqual({
      matched: [],
      partial: [{ listName: 'modes' }]
    })
    expect(rewrittenOf(WHOLE_LIST_RADIOS).match(/id="[^"]+"/g)).toEqual([
      'id="mode"',
      'id="mode-2"',
      'id="mode-3"'
    ])
  })

  test('still matches a group whose items differ only in list-backed attributes', () => {
    const { matched, partial } = groupsOf(
      `<main><ul><li data-code="FR">France</li><li data-code="ES">Spain</li></ul></main>`
    )

    expect(partial).toEqual([])
    expect(matched.map(({ listName }) => listName)).toEqual(['countries'])
  })
})

describe('#rewriteListGroups', () => {
  test('writes a select as the placeholder and one option looped over the journey list', () => {
    expect(rewrittenOf(SELECT)).toBe(
      `<select name="country-of-origin"><option value="">Choose a country</option>{% for entry in journey.id | snapshotList('countries') %}<option value="{{ entry.code }}">{{ entry.name }}</option>{% endfor %}</select>`
    )
  })

  test('writes table rows as one row looped over the journey list', () => {
    expect(rewrittenOf(TABLE)).toBe(
      `<table><tbody>{% for entry in journey.id | snapshotList('transporters') %}<tr><td>{{ entry.name }}</td><td>{{ entry.address.town }}</td></tr>{% endfor %}</tbody></table>`
    )
  })

  test('leaves a part of a list as it was rendered', () => {
    expect(rewrittenOf(PARTIAL_RADIOS)).toBe(
      PARTIAL_RADIOS.replace('<main>', '').replace('</main>', '')
    )
  })
})
