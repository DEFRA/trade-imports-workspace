import { pageUrlPattern } from '../../capture/coverage.js'
import { pathAndQueryOf } from '../../capture/trace-loads.js'

const patternsOf = ({ pages, pagePath }) =>
  pages.map(({ id, slug }) => ({
    id,
    pattern: new RegExp(pageUrlPattern({ pagePath, slug }))
  }))

const pageIdOf = ({ url, patterns }) =>
  patterns.find(({ pattern }) => pattern.test(pathAndQueryOf(url)))?.id

const isChangeDetour = ({ url }) =>
  new URL(url).searchParams.get('change') === 'true'

const stepOf = ({ load, patterns }) => {
  const pageId = pageIdOf({ url: load.url, patterns })
  const nextPageId = pageIdOf({
    url: new URL(load.location, load.url).href,
    patterns
  })
  return pageId && nextPageId
    ? { pageId, formBody: load.formBody ?? '', nextPageId }
    : undefined
}

const isAcceptedSubmission = (load) =>
  load.method === 'POST' && load.location !== null && !isChangeDetour(load)

/**
 * Each submission the traces made to a journey page that the server accepted
 * and redirected to another journey page, in trace order: the page, the form
 * it was posted and the page that came next. A submission made from a Change
 * link is left out, since it returns to the summary whatever the answer.
 *
 * @param {object} args
 * @param {Array<Array<object>>} args.traces - Each trace's document loads, in capture order
 * @param {Array<{id: string, slug: string}>} args.pages
 * @param {string} args.pagePath
 * @returns {Array<{pageId: string, formBody: string, nextPageId: string}>}
 */
export const stepsOf = ({ traces, pages, pagePath }) => {
  const patterns = patternsOf({ pages, pagePath })
  return traces
    .flat()
    .filter(isAcceptedSubmission)
    .map((load) => stepOf({ load, patterns }))
    .filter((step) => step !== undefined)
}
