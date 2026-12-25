import { describe, expect, test } from 'vitest'
import { renderedPageOf } from '../export/rendered-page.js'
import { pagePatternsOf } from './page-patterns.js'
import { statusPlanOf } from './status-plan.js'
import { traceTemplateOf } from './trace-template.js'

const pagePath = '/demo/notifications/{journeyId}/{slug}'
const patterns = pagePatternsOf({
  pagePath,
  pages: [
    { id: 'summary', slug: 'summary' },
    { id: 'origin', slug: 'origin' }
  ]
})
const loadUrl = 'http://localhost:3053/demo/notifications/J-1/summary'

const html = `<header>Service name</header>
<main id="main-content">
  <h1 class="govuk-heading-l">Check your answers</h1>
  <dl class="govuk-summary-list">
    <div><dt>Reference</dt><dd>CHEDP.GB.2026.0001234</dd></div>
    <div><dt>Status</dt><dd>CHEDP.GB.2026.0001234</dd></div>
  </dl>
  <script>window.track()</script>
  <a class="govuk-link" href="/demo/notifications/J-1/origin?change=true">Change</a>
  <a class="govuk-link" href="https://www.gov.uk/guidance">Read the guidance</a>
  <form method="post" action="/demo/notifications/J-1/summary">
    <input type="hidden" name="crumb" value="abc">
    <button class="govuk-button">Continue</button>
  </form>
</main>`

const words = {
  title: 'Check your answers',
  rows: { reference: 'Reference' },
  continue: 'Continue'
}

const laidOut = () =>
  traceTemplateOf({
    rendered: renderedPageOf(html),
    loadUrl,
    pageId: 'summary',
    words,
    patterns
  })

describe('traceTemplateOf', () => {
  test('writes the main content as a custom page with each copy string a reference to the page file text', () => {
    const { template, text, strings } = laidOut()

    expect(template).toContain(
      '<h1 class="govuk-heading-l">{{ content.text.title }}</h1>'
    )
    expect(template).toContain('<dt>{{ content.text.rowsReference }}</dt>')
    expect(text).toEqual({
      title: 'Check your answers',
      rowsReference: 'Reference',
      continue: 'Continue'
    })
    expect(strings).toEqual([
      { name: 'title', copyKey: 'title' },
      { name: 'rowsReference', copyKey: 'rows.reference' },
      { name: 'continue', copyKey: 'continue' }
    ])
  })

  test('takes every other text from the sample view data, one entry for a repeated text', () => {
    const { template, sampleView } = laidOut()

    expect(sampleView).toEqual({
      value1: 'CHEDP.GB.2026.0001234',
      value2: 'Status',
      value3: 'Change',
      value4: 'Read the guidance'
    })
    expect(template).toContain('<dd>{{ data.snapshotView.value1 }}</dd>')
    expect(template).toContain('<dt>{{ data.snapshotView.value2 }}</dt>')
    expect(template).toContain(
      '<dd>{{ data.snapshotView.value1 }}</dd></div>\n  </dl>'
    )
  })

  test('names the text of the first submit button the page shows, ignoring a hidden duplicate', () => {
    const rendered = renderedPageOf(
      '<main><form><button aria-hidden="true">Hidden save</button><button type="button">Remove</button><button class="govuk-button">Save and continue</button></form></main>'
    )

    const { submitText } = traceTemplateOf({
      rendered,
      loadUrl,
      pageId: 'summary',
      words,
      patterns
    })

    expect(submitText).toBe('Save and continue')
  })

  test('posts a button that names its own form action to the page itself', () => {
    const rendered = renderedPageOf(
      '<main><form action="/demo/upload/1"><button formaction="/demo/upload/1">Continue</button></form></main>'
    )

    const { template } = traceTemplateOf({
      rendered,
      loadUrl,
      pageId: 'summary',
      words,
      patterns
    })

    expect(template).not.toContain('formaction')
    expect(template).toContain('action="{{ page.path }}"')
  })

  test('leaves out the header, the scripts and the crumb field', () => {
    const { template } = laidOut()

    expect(template).not.toContain('Service name')
    expect(template).not.toContain('window.track')
    expect(template).not.toContain('crumb')
  })

  test('points a link to a journey page at that page, any other link at #, and each form at the page itself', () => {
    const { template, links } = laidOut()

    expect(template).toContain('href="{{ journey.basePath }}/origin"')
    expect(template).toContain('href="#"')
    expect(template).toContain('action="{{ page.path }}"')
    expect(links).toEqual([{ goto: 'origin', text: 'Change' }])
  })

  test('lists one link for each other journey page, and none for the page itself or an in-page link', () => {
    const linkHtml = `<main id="main-content">
  <h1>Check your answers</h1>
  <a href="/demo/notifications/J-1/summary">Back to summary</a>
  <a href="#main-content">Skip to content</a>
  <a href="/demo/notifications/J-1/origin">Origin</a>
  <a href="/demo/notifications/J-1/origin?again=1">Origin again</a>
</main>`

    const { template, links, text } = traceTemplateOf({
      rendered: renderedPageOf(linkHtml),
      loadUrl,
      pageId: 'summary',
      words: { title: 'Check your answers' },
      patterns
    })

    expect(links).toEqual([{ goto: 'origin', text: 'Origin' }])
    expect(template).toContain('href="#main-content"')
    expect(template).toContain('href="{{ journey.basePath }}/summary"')
    expect(
      template.match(/href="\{\{ journey\.basePath \}\}\/origin"/g)
    ).toHaveLength(2)
    expect(text).toEqual({ title: 'Check your answers' })
  })

  test('wraps the content in the engine page block', () => {
    const { template } = laidOut()

    expect(
      template.startsWith(
        '{% extends "journey-engine/_page.html" %}\n{% block pageBody %}\n'
      )
    ).toBe(true)
    expect(template.endsWith('\n{% endblock %}\n')).toBe(true)
  })
})

describe('traceTemplateOf answers', () => {
  const answersHtml = `<main id="main-content">
  <h1>Check your answers</h1>
  <dl class="govuk-summary-list">
    <div><dt>Reference</dt><dd>Has arrived</dd></div>
    <div><dt>Date</dt><dd>20 January 2027</dd></div>
    <div><dt>Note</dt><dd>AB 12</dd></div>
    <div><dt>Other</dt><dd>Same text</dd></div>
    <div><dt>Continue</dt><dd>Continue</dd></div>
  </dl>
</main>`

  const answerKeysByText = new Map([
    ['Has arrived', new Set(['arrivalStatus'])],
    ['20 January 2027', new Set(['arrivalDate'])],
    ['AB 12', new Set(['note'])],
    ['Same text', new Set(['firstQuestion', 'secondQuestion'])],
    ['Continue', new Set(['arrivalStatus'])]
  ])

  test('writes each text equal to the answer to one question as a reference to that answer, and a text shared by two questions as sample view data', () => {
    const { template, sampleView } = traceTemplateOf({
      rendered: renderedPageOf(answersHtml),
      loadUrl,
      pageId: 'summary',
      words,
      patterns,
      answerKeysByText
    })

    expect(template).toContain(
      '<dd>{{ data.snapshotView.answers.arrivalStatus }}</dd>'
    )
    expect(template).toContain(
      '<dd>{{ data.snapshotView.answers.arrivalDate }}</dd>'
    )
    expect(template).toContain('<dd>{{ data.snapshotView.answers.note }}</dd>')
    expect(template).toContain('<dd>{{ data.snapshotView.value4 }}</dd>')
    expect(sampleView).toEqual({
      value1: 'Date',
      value2: 'Note',
      value3: 'Other',
      value4: 'Same text'
    })
  })

  test('keeps a copy string that is also an answer as the copy word', () => {
    const { template, text } = traceTemplateOf({
      rendered: renderedPageOf(answersHtml),
      loadUrl,
      pageId: 'summary',
      words,
      patterns,
      answerKeysByText
    })

    expect(template).toContain('<dt>{{ content.text.continue }}</dt>')
    expect(template).toContain('<dd>{{ content.text.continue }}</dd>')
    expect(text.continue).toBe('Continue')
  })

  test('logs the keys of an answer text two questions share', () => {
    const logged = []

    traceTemplateOf({
      rendered: renderedPageOf(answersHtml),
      loadUrl,
      pageId: 'summary',
      words,
      patterns,
      answerKeysByText,
      log: (message, details) => logged.push([message, details])
    })

    expect(logged).toEqual([
      [
        'Kept an answer as sample view data, it shows the answers of two questions',
        { page: 'summary', keys: ['firstQuestion', 'secondQuestion'] }
      ]
    ])
  })
})

describe('traceTemplateOf the status of a hub row', () => {
  const hubHtml = `<main id="main-content">
  <ul class="govuk-task-list">
    <li class="govuk-task-list__item">
      <div class="govuk-task-list__name-and-hint"><a href="/demo/notifications/J-1/origin">Origin</a></div>
      <div class="govuk-task-list__status"><strong class="govuk-tag govuk-tag--grey">Not started</strong></div>
    </li>
  </ul>
</main>`
  const flowPages = [
    {
      page: { id: 'origin', slug: 'origin' },
      kind: 'radios',
      fields: [{ name: 'origin', kind: 'radios', options: [] }]
    }
  ]
  const sectionPageIds = [['origin']]
  const statuses = {
    plan: statusPlanOf({
      flowPages,
      rows: [['origin']],
      nextRulesByPageId: {}
    }),
    flowPages,
    sectionPageIds,
    observedLoads: [
      { load: { url: loadUrl }, rendered: renderedPageOf(hubHtml), steps: [] }
    ],
    laidOutSteps: []
  }
  const hubTemplateOf = ({ wordsOfPage }) => {
    const logged = []
    const result = traceTemplateOf({
      rendered: renderedPageOf(hubHtml),
      loadUrl,
      pageId: 'summary',
      words: wordsOfPage,
      patterns,
      statuses,
      log: (message, details) => logged.push([message, details])
    })
    return { ...result, logged }
  }

  test('keeps the status as sample view data when the word it showed is not a copy string', () => {
    const { template, statusCells, logged } = hubTemplateOf({
      wordsOfPage: { title: 'Origin' }
    })

    expect(statusCells.map(({ referenced }) => referenced)).toEqual([false])
    expect(template).toContain(
      '<strong class="govuk-tag govuk-tag--grey">{{ data.snapshotView.value1 }}</strong>'
    )
    expect(logged).toEqual([
      [
        'Kept a status cell as sample view data, its words could not be worked out',
        { page: 'summary', cell: 'status1', state: 'notStarted' }
      ]
    ])
  })

  test('logs the states of a status cell that showed no word', () => {
    const { template, statusCells, logged } = hubTemplateOf({
      wordsOfPage: { statusNotStarted: 'Not started' }
    })

    expect(statusCells[0].referenced).toBe(true)
    expect(template).toContain(
      '<strong class="{{ data.snapshotView.statuses.status1.classes }}">{{ data.snapshotView.statuses.status1.text }}</strong>'
    )
    expect(logged).toEqual([
      [
        'Left states of a status cell with no word',
        {
          page: 'summary',
          cell: 'status1',
          states: ['inProgress', 'complete']
        }
      ]
    ])
  })
})
