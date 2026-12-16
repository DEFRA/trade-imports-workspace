import { describe, expect, test } from 'vitest'
import { renderedPageOf } from './rendered-page.js'

describe('renderedPageOf', () => {
  test('gives the main content, leaving out the header and footer around it', () => {
    const { main } = renderedPageOf(
      '<header>Service</header><main id="main-content"><h1>Title</h1></main><footer>Footer</footer>'
    )

    expect(main.html()).toBe('<h1>Title</h1>')
  })

  test('gives the body when the page has no main element', () => {
    const { main } = renderedPageOf('<h1>Title</h1>')

    expect(main.html()).toBe('<h1>Title</h1>')
  })

  test('says whether the page shows an error summary', () => {
    const withSummary = renderedPageOf(
      '<main><div class="govuk-error-summary"><h2>There is a problem</h2></div></main>'
    )
    const withoutSummary = renderedPageOf('<main><h1>Title</h1></main>')

    expect([
      withSummary.hasErrorSummary,
      withoutSummary.hasErrorSummary
    ]).toEqual([true, false])
  })
})
