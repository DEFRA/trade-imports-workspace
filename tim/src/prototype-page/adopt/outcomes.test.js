import { describe, expect, test } from 'vitest'
import { matchPages } from './matching.js'
import { decideRows } from './outcomes.js'

const realField = (name, extra = {}) => ({
  name,
  kind: 'radios',
  mandatory: false,
  gateRead: false,
  options: [],
  ...extra
})

const realPage = (id, heading, fields) => ({
  page: { id, slug: id },
  id,
  heading,
  fields
})

const contentPage = (id, heading, controls, extra = {}) => ({
  id,
  type: 'radios',
  heading,
  controls,
  options: [],
  links: [],
  next: 'somewhere',
  template: null,
  changedSincePort: true,
  entry: { id },
  ...extra
})

const ORIGIN = realPage('origin', 'Where from?', [
  realField('originCountry', { kind: 'select' })
])
const ARRIVAL = realPage('arrival-status', 'Has it arrived?', [
  realField('arrivalStatus', {
    options: [
      { value: 'already-arrived', label: 'Yes' },
      { value: 'not-yet-arrived', label: 'No' }
    ]
  }),
  realField('commodityType', {
    kind: 'not-rendered',
    mandatory: true,
    gateRead: true
  })
])

const rowsFor = ({
  contentPages,
  realPages = [ORIGIN],
  takenIds = [],
  liveData = []
}) => {
  const shown = realPages.map((exported) => ({
    ...exported,
    fields: exported.fields.filter(({ kind }) => kind !== 'not-rendered')
  }))
  return decideRows({
    contentPages,
    matches: matchPages({ contentPages, realPages: shown }),
    realPages: new Map(realPages.map((exported) => [exported.id, exported])),
    takenIds: new Set(takenIds),
    takenIdentifiers: new Set(realPages.map(({ id }) => id)),
    isLiveData: (realId) => liveData.includes(realId)
  })
}

const summaryOf = (rows) =>
  rows.map(({ page, outcome, realPage: real, after }) => [
    page,
    outcome,
    real,
    after
  ])

const originPage = (extra) =>
  contentPage(
    'where',
    'Where from?',
    [{ name: 'origin-country', kind: 'select' }],
    extra
  )
const newPage = (id) =>
  contentPage(id, `About ${id}`, [{ name: id, kind: 'radios' }])

describe('#decideRows', () => {
  test('Should take a matched page that changed since the port, renaming its field', () => {
    const [row] = rowsFor({ contentPages: [originPage()] })

    expect(row).toMatchObject({
      outcome: 'taken',
      realPage: 'origin',
      renames: { 'origin-country': 'originCountry' },
      kitOnly: [],
      placeholders: {}
    })
  })

  test('Should return a matched page with no change since the port to the real page', () => {
    const [row] = rowsFor({
      contentPages: [originPage({ changedSincePort: false })]
    })

    expect(row).toMatchObject({ outcome: 'real', realPage: 'origin' })
  })

  test('Should place an unmatched page after the real page the page before it matched', () => {
    const rows = rowsFor({
      contentPages: [originPage({ changedSincePort: false }), newPage('extra')]
    })

    expect(summaryOf(rows)).toEqual([
      ['where', 'real', 'origin', null],
      ['extra', 'new', null, 'origin']
    ])
  })

  test('Should chain two unmatched pages in a row, the second after the first', () => {
    const rows = rowsFor({
      contentPages: [originPage(), newPage('extra'), newPage('more')]
    })

    expect(summaryOf(rows).slice(1)).toEqual([
      ['extra', 'new', null, 'origin'],
      ['more', 'new', null, 'extra']
    ])
  })

  test('Should list an unmatched first page as needing a person', () => {
    const [row] = rowsFor({ contentPages: [newPage('extra')] })

    expect(row).toMatchObject({
      outcome: 'needs-person',
      reason: 'it is the first page, so there is no real page for it to follow'
    })
  })

  test('Should list an unmatched page after a page that needs a person as needing a person', () => {
    const rows = rowsFor({
      contentPages: [
        contentPage('vague', 'Details', [{ name: 'details', kind: 'input' }]),
        newPage('extra')
      ],
      realPages: [
        realPage('one', 'Details', [realField('details', { kind: 'text' })]),
        realPage('two', 'Details', [realField('details', { kind: 'text' })])
      ]
    })

    expect(rows.map(({ outcome }) => outcome)).toEqual([
      'needs-person',
      'needs-person'
    ])
    expect(rows[0].reason).toBe(
      'it could be one or two, so a person decides which'
    )
    expect(rows[1].reason).toContain(
      'the page before it, vague, needs a person'
    )
  })

  test('Should list a new page whose id is a real page id as needing a person', () => {
    const rows = rowsFor({
      contentPages: [originPage(), newPage('origin')]
    })

    expect(rows[1].outcome).toBe('needs-person')
    expect(rows[1].reason).toContain('is the id or slug of a real page')
  })

  test('Should list a match whose real page is already taken as needing a person', () => {
    const [row] = rowsFor({
      contentPages: [originPage()],
      takenIds: ['origin']
    })

    expect(row.reason).toBe(
      'origin is already taken in this overlay. Let it go first with tim prototype let-go'
    )
  })

  test('Should list a match that drops a field a gate reads as needing a person and carry on', () => {
    const rows = rowsFor({
      contentPages: [
        contentPage('arrived', 'Has it arrived?', [
          { name: 'arrival-status', kind: 'radios' }
        ]),
        originPage()
      ],
      realPages: [ARRIVAL, ORIGIN]
    })

    expect(rows.map(({ outcome }) => outcome)).toEqual([
      'needs-person',
      'taken'
    ])
    expect(rows[0].reason).toBe(
      'needs a person: commodityType is read by an applyTo gate'
    )
  })

  test('Should give a stated placeholder to a dropped required field no gate reads', () => {
    const arrival = realPage('arrival-status', 'Has it arrived?', [
      realField('arrivalStatus'),
      realField('note', { kind: 'text', mandatory: true })
    ])

    const [row] = rowsFor({
      contentPages: [
        contentPage('arrived', 'Has it arrived?', [
          { name: 'arrival-status', kind: 'radios' }
        ])
      ],
      realPages: [arrival]
    })

    expect(row.placeholders).toEqual({ note: 'PLACEHOLDER-VALUE' })
  })

  test('Should list a dropped required field a gate reads as needing a person', () => {
    const arrival = realPage('arrival-status', 'Has it arrived?', [
      realField('arrivalStatus'),
      realField('commodityType', {
        kind: 'text',
        mandatory: true,
        gateRead: true
      })
    ])

    const [row] = rowsFor({
      contentPages: [
        contentPage('arrived', 'Has it arrived?', [
          { name: 'arrival-status', kind: 'radios' }
        ])
      ],
      realPages: [arrival]
    })

    expect(row).toMatchObject({
      outcome: 'needs-person',
      reason: 'needs a person: commodityType is read by an applyTo gate'
    })
  })

  test('Should keep a field with no real pair as a Kit-only answer', () => {
    const [row] = rowsFor({
      contentPages: [
        contentPage('where', 'Where from?', [
          { name: 'origin-country', kind: 'select' },
          { name: 'note', kind: 'input' }
        ])
      ]
    })

    expect(row.kitOnly).toEqual(['note'])
  })

  test('Should list a designer option the real field does not offer', () => {
    const [row] = rowsFor({
      contentPages: [
        originPage({ options: [{ value: 'xx', label: 'Atlantis' }] })
      ]
    })

    expect(row.unpairedOptions).toEqual(['xx'])
  })

  test('Should list a matched custom page whose template needs a real field name as needing a person', () => {
    const [row] = rowsFor({
      contentPages: [
        contentPage(
          'where',
          'Where from?',
          [{ name: 'origin-country', kind: null }],
          { type: 'custom', template: 'app/views/old/where.html' }
        )
      ]
    })

    expect(row.reason).toBe(
      'its template names origin-country, which pairs with the real field originCountry. Change the template to use the real name'
    )
  })

  test('Should list a matched live-data page that is not a custom page as needing a person', () => {
    const dashboard = realPage('dashboard', 'Your notifications', [])

    const [row] = rowsFor({
      contentPages: [
        contentPage('home', 'Your notifications', [], { type: 'content' })
      ],
      realPages: [dashboard],
      liveData: ['dashboard']
    })

    expect(row.reason).toBe(
      "dashboard shows the participant's own answers, so it must be a custom page, and this page is a content page"
    )
  })
})
