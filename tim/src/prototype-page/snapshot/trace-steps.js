import { pageIdAt, pagePatternsOf } from './page-patterns.js'

const isChangeDetour = ({ url }) =>
  new URL(url).searchParams.get('change') === 'true'

const stepOf = ({ load, patterns }) => {
  const pageId = pageIdAt({ url: load.url, patterns })
  const nextPageId = pageIdAt({
    url: new URL(load.location, load.url).href,
    patterns
  })
  return pageId && nextPageId
    ? { pageId, formBody: load.formBody ?? '', nextPageId }
    : undefined
}

const isAcceptedSubmission = (load) =>
  load.method === 'POST' && load.location !== null

const stepsOfSubmissions = ({ loads, patterns }) =>
  loads
    .filter(isAcceptedSubmission)
    .map((load) => stepOf({ load, patterns }))
    .filter((step) => step !== undefined)

/**
 * Each submission the traces made to a journey page that the server accepted
 * and redirected to another journey page, in trace order: the page, the form
 * it was posted and the page that came next. A submission made from a Change
 * link is left out, since it returns to the summary whatever the answer.
 *
 * @param {object} args
 * @param {Array<Array<object>>} args.loadsOfEachTrace - Each trace's document loads, in capture order
 * @param {Array<{id: string, slug: string}>} args.pages
 * @param {string} args.pagePath
 * @param {Record<string, string>} [args.pageAddresses] - Page id to the path template it is served at
 * @returns {Array<{pageId: string, formBody: string, nextPageId: string}>}
 */
export const stepsOf = ({ loadsOfEachTrace, pages, pagePath, pageAddresses }) =>
  stepsOfSubmissions({
    loads: loadsOfEachTrace.flat().filter((load) => !isChangeDetour(load)),
    patterns: pagePatternsOf({ pages, pagePath, pageAddresses })
  })

/**
 * Each document load of every trace with the steps that trace had made
 * before it, in capture order. A submission made from a Change link counts,
 * since it still stores its answer.
 *
 * @param {object} args
 * @param {Array<Array<object>>} args.loadsOfEachTrace - Each trace's document loads, in capture order
 * @param {Array<{id: string, slug: string}>} args.pages
 * @param {string} args.pagePath
 * @param {Record<string, string>} [args.pageAddresses] - Page id to the path template it is served at
 * @returns {Array<{load: object, steps: Array<{pageId: string, formBody: string, nextPageId: string}>}>}
 */
export const stepsBeforeEachLoadOf = ({
  loadsOfEachTrace,
  pages,
  pagePath,
  pageAddresses
}) => {
  const patterns = pagePatternsOf({ pages, pagePath, pageAddresses })
  return loadsOfEachTrace.flatMap((loads) =>
    loads.map((load, index) => ({
      load,
      steps: stepsOfSubmissions({ loads: loads.slice(0, index), patterns })
    }))
  )
}
