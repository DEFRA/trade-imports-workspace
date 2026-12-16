import { renderedPageOf } from '../export/rendered-page.js'
import { isLaidOutFromTrace } from '../export/page-kind.js'
import { pageIdAt, pagePatternsOf } from './page-patterns.js'
import { traceTemplateOf } from './trace-template.js'

const loadsAtPagesOf = ({ traces, patterns }) =>
  traces
    .flat()
    .map((load) => ({ load, pageId: pageIdAt({ url: load.url, patterns }) }))
    .filter(({ pageId }) => pageId)

const isRenderedPage = (load) =>
  load.method === 'GET' &&
  load.status === 200 &&
  load.html !== null &&
  !renderedPageOf(load.html).hasErrorSummary

const lastRenderedLoadByPageId = (loadsAtPages) =>
  new Map(
    loadsAtPages
      .filter(({ load }) => isRenderedPage(load))
      .map(({ pageId, load }) => [pageId, load])
  )

export const exportedPagesLaidOutFromTraces = ({
  exportedPages,
  traces,
  pagePath,
  pageAddresses,
  log = () => {}
}) => {
  const patterns = pagePatternsOf({
    pages: exportedPages.map(({ page }) => page),
    pagePath,
    pageAddresses
  })
  const loadsAtPages = loadsAtPagesOf({ traces, patterns })
  const reachedPageIds = new Set(loadsAtPages.map(({ pageId }) => pageId))
  const loadsByPageId = lastRenderedLoadByPageId(loadsAtPages)
  return exportedPages.map((exported) => {
    const pageId = exported.page.id
    const load = loadsByPageId.get(pageId)
    if (!load) {
      if (reachedPageIds.has(pageId)) {
        log(
          'Kept page in source form, the traces rendered it only with errors',
          { page: pageId }
        )
      }
      return exported
    }
    if (!isLaidOutFromTrace(exported.kind)) return exported
    log('Laid out page from trace', { page: pageId })
    return {
      ...exported,
      kind: 'custom',
      laidOutFromTrace: traceTemplateOf({
        html: load.html,
        loadUrl: load.url,
        pageId,
        words: exported.words,
        patterns
      })
    }
  })
}
