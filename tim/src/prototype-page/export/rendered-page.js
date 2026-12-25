import { load } from 'cheerio'

export const renderedPageOf = (html) => {
  const $ = load(html)
  const main = $('main').first()
  return {
    $,
    main: main.length > 0 ? main : $('body'),
    hasErrorSummary: $('.govuk-error-summary').length > 0,
    errorSummaryMessages: $('.govuk-error-summary__list li')
      .map((_, item) => $(item).text().trim())
      .get()
  }
}
