import { describe, expect, test } from 'vitest'
import { pagePatternsOf } from './page-patterns.js'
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
  traceTemplateOf({ html, loadUrl, pageId: 'summary', words, patterns })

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
    expect(template).toContain('<dd>{{ data.sampleView.value1 }}</dd>')
    expect(template).toContain('<dt>{{ data.sampleView.value2 }}</dt>')
    expect(template).toContain(
      '<dd>{{ data.sampleView.value1 }}</dd></div>\n  </dl>'
    )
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
      html: linkHtml,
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
