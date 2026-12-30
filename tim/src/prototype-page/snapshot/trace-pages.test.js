import { describe, expect, test } from 'vitest'
import { exportedPagesLaidOutFromTraces } from './trace-pages.js'

const pagePath = '/demo/notifications/{journeyId}/{slug}'
const urlOf = (slug) => `http://localhost:3053/demo/notifications/J-1/${slug}`

const exportedPage = ({ id, kind }) => ({
  page: { id, slug: id },
  kind,
  words: { title: 'Where from' }
})

const renderedLoad = ({ slug, html, status = 200, method = 'GET' }) => ({
  url: urlOf(slug),
  method,
  status,
  location: null,
  formBody: null,
  html
})

const laidOut = (exportedPages, loads) =>
  exportedPagesLaidOutFromTraces({
    exportedPages,
    loadsOfEachTrace: [loads],
    pagePath
  }).exportedPages

const expectUnchanged = ([page], original) => {
  expect(page).toEqual(original)
  expect(page.kind).toBe('content')
  expect(page).not.toHaveProperty('laidOutFromTrace')
}

describe('exportedPagesLaidOutFromTraces', () => {
  test('lays out a content page the traces rendered as a custom page', () => {
    const [page] = laidOut(
      [exportedPage({ id: 'intro', kind: 'content' })],
      [
        renderedLoad({
          slug: 'intro',
          html: '<main><h1>Where from</h1></main>'
        })
      ]
    )

    expect(page.kind).toBe('custom')
    expect(page.laidOutFromTrace.text).toEqual({ title: 'Where from' })
  })

  test('leaves a question page and a page the traces never rendered as they were', () => {
    const question = exportedPage({ id: 'origin', kind: 'radios' })
    const unseen = exportedPage({ id: 'intro', kind: 'content' })

    const pages = laidOut(
      [question, unseen],
      [
        renderedLoad({
          slug: 'origin',
          html: '<main><h1>Where from</h1></main>'
        })
      ]
    )

    expect(pages).toEqual([question, unseen])
  })

  test('lays a page out from its last load that shows no error summary', () => {
    const [page] = laidOut(
      [exportedPage({ id: 'intro', kind: 'custom' })],
      [
        renderedLoad({ slug: 'intro', html: '<main><p>Earlier</p></main>' }),
        renderedLoad({ slug: 'intro', html: '<main><p>Later</p></main>' }),
        renderedLoad({
          slug: 'intro',
          html: '<main><div class="govuk-error-summary">Problem</div></main>'
        })
      ]
    )

    expect(page.laidOutFromTrace.sampleView).toEqual({ value1: 'Later' })
  })

  test('ignores a load that answered 404', () => {
    const intro = exportedPage({ id: 'intro', kind: 'content' })

    const pages = laidOut(
      [intro],
      [
        renderedLoad({
          slug: 'intro',
          html: '<main><p>Gone</p></main>',
          status: 404
        })
      ]
    )

    expectUnchanged(pages, intro)
  })

  test('ignores a POST load that answered 200 with HTML', () => {
    const intro = exportedPage({ id: 'intro', kind: 'content' })

    const pages = laidOut(
      [intro],
      [
        renderedLoad({
          slug: 'intro',
          html: '<main><p>Posted</p></main>',
          method: 'POST'
        })
      ]
    )

    expectUnchanged(pages, intro)
  })

  test('ignores a GET load that answered 200 and kept no HTML', () => {
    const intro = exportedPage({ id: 'intro', kind: 'content' })

    const pages = laidOut(
      [intro],
      [renderedLoad({ slug: 'intro', html: null })]
    )

    expectUnchanged(pages, intro)
  })
})

describe('exportedPagesLaidOutFromTraces with reference lists', () => {
  const lists = {
    countries: [
      { code: 'FR', name: 'France' },
      { code: 'ES', name: 'Spain' }
    ]
  }
  const pickerPage = {
    ...exportedPage({ id: 'country', kind: 'custom' }),
    fields: []
  }
  const summaryPage = exportedPage({ id: 'summary', kind: 'content' })
  const pickerLoad = renderedLoad({
    slug: 'country',
    html: '<main><select name="country-of-origin"><option value="">Choose a country</option><option value="FR">France</option><option value="ES">Spain</option></select></main>'
  })
  const summaryLoad = renderedLoad({
    slug: 'summary',
    html: '<main><dl><dd>Spain</dd></dl></main>'
  })
  const steps = [{ pageId: 'country', formBody: 'country-of-origin=ES' }]

  const laidOutWithLists = () =>
    exportedPagesLaidOutFromTraces({
      exportedPages: [pickerPage, summaryPage],
      loadsOfEachTrace: [[pickerLoad, summaryLoad]],
      pagePath,
      lists,
      statusInputs: {
        flowPages: [pickerPage, summaryPage],
        sectionPageIds: [['country', 'summary']],
        nextRulesByPageId: {},
        stepsBeforeLoads: [{ load: summaryLoad, steps }]
      }
    })

  test('writes a summary text equal to a picker label as a reference to the picker answer', () => {
    const { exportedPages } = laidOutWithLists()

    expect(exportedPages[1].laidOutFromTrace.template).toBe(
      '{% extends "journey-engine/_page.html" %}\n{% block pageBody %}\n<dl><dd>{{ data.snapshotView.answers.countryOfOrigin }}</dd></dl>\n{% endblock %}\n'
    )
  })

  test('writes the picker as a loop over the journey list and gives its list-backed field', () => {
    const { exportedPages } = laidOutWithLists()

    expect(exportedPages[0].laidOutFromTrace.template).toBe(
      `{% extends "journey-engine/_page.html" %}\n{% block pageBody %}\n<select name="country-of-origin"><option value="">{{ data.snapshotView.value1 }}</option>{% for entry in journey.id | snapshotList('countries') %}<option value="{{ entry.code }}">{{ entry.name }}</option>{% endfor %}</select>\n{% endblock %}\n`
    )
    expect(exportedPages[0].laidOutFromTrace.listBackedFields).toEqual([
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

  test('gives the value last posted to each list-backed field as its sample answer', () => {
    expect(laidOutWithLists().listBackedSampleAnswers).toEqual({
      countryOfOrigin: 'ES'
    })
  })
})
