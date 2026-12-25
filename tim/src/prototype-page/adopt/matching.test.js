import { describe, expect, test } from 'vitest'
import {
  explainMatch,
  headingKey,
  matchPages,
  nameKey,
  pairFields,
  pairOptions
} from './matching.js'

const control = (name, kind = 'radios') => ({ name, kind })
const content = (id, heading, controls = []) => ({ id, heading, controls })
const real = (id, heading, fields = []) => ({ id, heading, fields })
const field = (name, kind = 'radios') => ({ name, kind })

const statusOf = (contentPages, realPages) =>
  matchPages({ contentPages, realPages }).map(
    ({ contentId, status, candidates }) => [contentId, status, candidates]
  )

describe('#headingKey and #nameKey', () => {
  test('Should ignore case, punctuation and extra white space in a heading', () => {
    expect(headingKey('  Where did   the CONSIGNMENT come from?  ')).toBe(
      'where did the consignment come from'
    )
  })

  test('Should ignore case, hyphens and underscores in a name', () => {
    expect([
      nameKey('consignment-kind'),
      nameKey('Consignment_Kind'),
      nameKey('consignmentKind')
    ]).toEqual(['consignmentkind', 'consignmentkind', 'consignmentkind'])
  })
})

describe('#pairFields', () => {
  test('Should pair controls with fields by normalised name', () => {
    const pairs = pairFields({
      controls: [control('origin-country', 'select')],
      realFields: [field('originCountry', 'select')]
    })

    expect(
      pairs.map(({ control: c, real: r, by }) => [c.name, r.name, by])
    ).toEqual([['origin-country', 'originCountry', 'name']])
  })

  test('Should pair a lone control with a lone field of the same family when the names differ', () => {
    const pairs = pairFields({
      controls: [control('what', 'input')],
      realFields: [field('contactName', 'text')]
    })

    expect(pairs.map(({ by }) => by)).toEqual(['family'])
  })

  test('Should not pair a lone control with a lone field of another family', () => {
    const pairs = pairFields({
      controls: [control('what', 'radios')],
      realFields: [field('contactName', 'text')]
    })

    expect(pairs).toEqual([])
  })
})

describe('#pairOptions', () => {
  test('Should pair designer options with real options by value or label and list the rest', () => {
    const result = pairOptions({
      designerOptions: [
        { value: 'Already Arrived', label: 'Arrived' },
        { value: 'later', label: 'No, it has not arrived yet' },
        { value: 'maybe', label: 'Maybe' }
      ],
      realOptions: [
        { value: 'already-arrived', label: 'Yes, it has already arrived' },
        { value: 'not-yet-arrived', label: 'No, it has not arrived yet' }
      ]
    })

    expect(result).toEqual({
      values: {
        'Already Arrived': 'already-arrived',
        later: 'not-yet-arrived'
      },
      unpaired: ['maybe']
    })
  })
})

describe('#matchPages', () => {
  test('Should match a page whose heading is the same up to case and punctuation and whose field pairs by name', () => {
    const result = statusOf(
      [content('a', 'where from?', [control('origin-country', 'select')])],
      [real('origin', 'Where from', [field('originCountry', 'select')])]
    )

    expect(result).toEqual([['a', 'matched', ['origin']]])
  })

  test('Should match a page with a different heading when every field pairs by name', () => {
    const result = statusOf(
      [content('a', 'Country', [control('originCountry', 'select')])],
      [real('origin', 'Where from?', [field('origin_country', 'select')])]
    )

    expect(result).toEqual([['a', 'matched', ['origin']]])
  })

  test('Should not match a page with a different heading that pairs only by control family', () => {
    const result = statusOf(
      [content('a', 'Pick one', [control('pick')])],
      [real('origin', 'Where from?', [field('originCountry')])]
    )

    expect(result).toEqual([['a', 'unmatched', []]])
  })

  test('Should match a page with the same heading and no fields on either side', () => {
    const result = statusOf(
      [content('a', 'Your notifications')],
      [real('dashboard', 'Your notifications')]
    )

    expect(result).toEqual([['a', 'matched', ['dashboard']]])
  })

  test('Should name every candidate of a page that has two', () => {
    const result = statusOf(
      [content('a', 'Details', [control('name', 'input')])],
      [
        real('one', 'Details', [field('name', 'text')]),
        real('two', 'Details', [field('name', 'text')])
      ]
    )

    expect(result).toEqual([['a', 'ambiguous', ['one', 'two']]])
  })

  test('Should mark both pages ambiguous when two content pages have the same only candidate', () => {
    const result = statusOf(
      [
        content('a', 'Details', [control('name', 'input')]),
        content('b', 'Details', [control('name', 'input')])
      ],
      [real('one', 'Details', [field('name', 'text')])]
    )

    expect(result).toEqual([
      ['a', 'ambiguous', ['one']],
      ['b', 'ambiguous', ['one']]
    ])
  })
})

describe('#explainMatch', () => {
  test('Should say the real page, why the headings agree and how each field paired', () => {
    const [{ match }] = matchPages({
      contentPages: [content('a', 'Where from', [control('origin-country')])],
      realPages: [real('origin', 'Where from', [field('originCountry')])]
    })

    expect(explainMatch(match)).toBe(
      'origin: the headings are the same; origin-country pairs with originCountry by name'
    )
  })
})
