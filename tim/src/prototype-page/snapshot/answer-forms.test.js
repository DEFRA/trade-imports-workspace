import { describe, expect, test } from 'vitest'
import {
  answerKeysByShownTextOf,
  asksOneQuestion,
  lastPostedValuesOf,
  normalisedText,
  sessionKeyOf,
  shownTextOf,
  soleAnswerKeyOf,
  stateOfKeys,
  storedAnswerOf
} from './answer-forms.js'

const pageOf = (kind, name = 'arrival-status') => ({
  kind,
  fields: [{ name, kind, options: [] }]
})

describe('asksOneQuestion', () => {
  test('is true for a page with one question field', () => {
    expect(asksOneQuestion(pageOf('radios'))).toBe(true)
  })

  test('is false for a content page, a form page and a page whose field was not rendered', () => {
    expect([
      asksOneQuestion({ kind: 'content', fields: [] }),
      asksOneQuestion({ ...pageOf('form'), kind: 'form' }),
      asksOneQuestion({
        kind: 'radios',
        fields: [{ name: 'x', kind: 'not-rendered' }]
      })
    ]).toEqual([false, false, false])
  })
})

describe('sessionKeyOf', () => {
  test('is the camel case of the field name, as the content engine makes it', () => {
    expect(sessionKeyOf(pageOf('radios', 'arrival-status'))).toBe(
      'arrivalStatus'
    )
  })
})

describe('storedAnswerOf', () => {
  test('gives the chosen value of a radios page', () => {
    expect(
      storedAnswerOf({
        exported: pageOf('radios'),
        formBody: 'crumb=x&arrival-status=arrived'
      })
    ).toBe('arrived')
  })

  test('gives a list for one ticked box and for several', () => {
    const exported = pageOf('checkboxes', 'modes')

    expect([
      storedAnswerOf({ exported, formBody: 'modes=road' }),
      storedAnswerOf({ exported, formBody: 'modes=road&modes=air' })
    ]).toEqual([['road'], ['road', 'air']])
  })

  test('gives one ISO date from the day, month and year boxes', () => {
    expect(
      storedAnswerOf({
        exported: pageOf('date', 'arrival-date'),
        formBody:
          'arrival-date-day=5&arrival-date-month=1&arrival-date-year=2027'
      })
    ).toBe('2027-01-05')
  })

  test('gives typed text trimmed', () => {
    expect(
      storedAnswerOf({
        exported: pageOf('input', 'reference'),
        formBody: 'reference=%20AB%2012%20'
      })
    ).toBe('AB 12')
  })

  test('gives nothing when the form held no answer', () => {
    expect([
      storedAnswerOf({ exported: pageOf('radios'), formBody: 'crumb=x' }),
      storedAnswerOf({
        exported: pageOf('checkboxes', 'modes'),
        formBody: 'crumb=x'
      }),
      storedAnswerOf({
        exported: pageOf('date', 'arrival-date'),
        formBody: 'arrival-date-day=5'
      }),
      storedAnswerOf({
        exported: pageOf('input', 'reference'),
        formBody: 'reference=%20'
      })
    ]).toEqual([undefined, undefined, undefined, undefined])
  })
})

const optionsPageOf = (kind, name) => ({
  kind,
  fields: [
    {
      name,
      kind,
      options: [
        { value: 'arrived', label: 'Has arrived' },
        { value: 'road', label: 'Road' },
        { value: 'air', label: 'Air' }
      ]
    }
  ]
})

describe('shownTextOf', () => {
  test('gives the option label of a radios and a select answer', () => {
    expect([
      shownTextOf({
        exported: optionsPageOf('radios', 'arrival-status'),
        answer: 'arrived'
      }),
      shownTextOf({
        exported: optionsPageOf('select', 'arrival-status'),
        answer: 'arrived'
      })
    ]).toEqual(['Has arrived', 'Has arrived'])
  })

  test('gives the chosen labels of a checkboxes answer joined by a comma and a space', () => {
    expect(
      shownTextOf({
        exported: optionsPageOf('checkboxes', 'modes'),
        answer: ['road', 'air']
      })
    ).toBe('Road, Air')
  })

  test('gives a date as the long GOV.UK date', () => {
    expect(
      shownTextOf({
        exported: pageOf('date', 'arrival-date'),
        answer: '2027-01-20'
      })
    ).toBe('20 January 2027')
  })

  test('gives any other answer as it was typed', () => {
    expect(
      shownTextOf({ exported: pageOf('input', 'reference'), answer: 'AB 12' })
    ).toBe('AB 12')
  })
})

describe('stateOfKeys', () => {
  const keys = ['arrivalStatus', 'arrivalDate']

  test('is notStarted when no key is done', () => {
    expect(stateOfKeys({ keys, doneKeys: new Set(['other']) })).toBe(
      'notStarted'
    )
  })

  test('is inProgress when some keys are done', () => {
    expect(stateOfKeys({ keys, doneKeys: new Set(['arrivalDate']) })).toBe(
      'inProgress'
    )
  })

  test('is complete when every key is done', () => {
    expect(stateOfKeys({ keys, doneKeys: new Set(keys) })).toBe('complete')
  })
})

describe('answerKeysByShownTextOf', () => {
  test('gives the session keys each shown answer text was stored under', () => {
    const exportedPages = [
      optionsPageOf('radios', 'arrival-status'),
      optionsPageOf('radios', 'transport')
    ].map((exported, index) => ({
      ...exported,
      page: { id: ['arrival-status', 'transport'][index] }
    }))

    const keysByText = answerKeysByShownTextOf({
      exportedPages,
      steps: [
        { pageId: 'arrival-status', formBody: 'arrival-status=arrived' },
        { pageId: 'transport', formBody: 'transport=arrived' }
      ]
    })

    expect(keysByText).toEqual(
      new Map([['Has arrived', new Set(['arrivalStatus', 'transport'])]])
    )
  })
})

describe('soleAnswerKeyOf', () => {
  const answerKeysByText = new Map([
    ['Has arrived', new Set(['arrivalStatus'])],
    ['Same text', new Set(['firstQuestion', 'secondQuestion'])]
  ])

  test('gives the key of a shown text that is the answer to one question', () => {
    expect(soleAnswerKeyOf(answerKeysByText, 'Has arrived')).toBe(
      'arrivalStatus'
    )
  })

  test('gives nothing for a shown text that is the answer to two questions', () => {
    expect(soleAnswerKeyOf(answerKeysByText, 'Same text')).toBeUndefined()
  })

  test('gives nothing for a text no stored answer shows as', () => {
    expect(soleAnswerKeyOf(answerKeysByText, 'Not an answer')).toBeUndefined()
  })
})

describe('normalisedText', () => {
  test('collapses runs of whitespace and newlines to single spaces and trims', () => {
    expect(normalisedText('  Has \n\n  arrived\t today  ')).toBe(
      'Has arrived today'
    )
  })
})

describe('list-backed fields', () => {
  const lists = {
    countries: [
      { code: 'FR', name: 'France' },
      { code: 'ES', name: 'Spain' }
    ]
  }
  const listBackedFields = [
    {
      pageId: 'country',
      field: 'country-of-origin',
      answerKey: 'countryOfOrigin',
      list: 'countries',
      valueProperty: 'code',
      labelProperty: 'name'
    }
  ]
  const steps = [
    { pageId: 'country', formBody: 'country-of-origin=FR' },
    { pageId: 'country', formBody: 'country-of-origin=ES' },
    { pageId: 'other', formBody: 'country-of-origin=DE' }
  ]

  test('answerKeysByShownTextOf maps the label of each posted entry to the field answer key, beside a question page answering the same text', () => {
    const question = {
      ...optionsPageOf('radios', 'arrival-status'),
      page: { id: 'arrival-status' }
    }

    const keysByText = answerKeysByShownTextOf({
      exportedPages: [question],
      steps: [
        ...steps,
        { pageId: 'arrival-status', formBody: 'arrival-status=arrived' }
      ],
      listBackedFields,
      lists
    })

    expect(keysByText).toEqual(
      new Map([
        ['France', new Set(['countryOfOrigin'])],
        ['Spain', new Set(['countryOfOrigin'])],
        ['Has arrived', new Set(['arrivalStatus'])]
      ])
    )
  })

  test('lastPostedValuesOf gives the value last posted to each field on its own page', () => {
    expect(lastPostedValuesOf({ listBackedFields, steps })).toEqual({
      countryOfOrigin: 'ES'
    })
  })

  test('answerKeysByShownTextOf maps a nested label of an entry holding a numeric value to the field answer key', () => {
    const keysByText = answerKeysByShownTextOf({
      exportedPages: [],
      steps: [{ pageId: 'country', formBody: 'country-of-origin=2' }],
      listBackedFields: [
        {
          ...listBackedFields[0],
          valueProperty: 'id',
          labelProperty: 'name.en'
        }
      ],
      lists: {
        countries: [
          { id: 1, name: { en: 'France' } },
          { id: 2, name: { en: 'Spain' } }
        ]
      }
    })

    expect(keysByText).toEqual(
      new Map([['Spain', new Set(['countryOfOrigin'])]])
    )
  })
})
