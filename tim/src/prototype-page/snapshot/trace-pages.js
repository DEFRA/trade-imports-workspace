import { renderedPageOf } from '../export/rendered-page.js'
import { isLaidOutFromTrace } from '../export/page-kind.js'
import { loadsAtPagesOf, pagePatternsOf } from './page-patterns.js'
import { hubRowPageIdsOf } from './status-cells.js'
import { statusPlanOf } from './status-plan.js'
import { traceTemplateOf } from './trace-template.js'

export const isRenderedPage = (load) =>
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

const statusPlanAndInputsForPageOf = ({
  statusInputs: {
    flowPages,
    sectionPageIds,
    nextRulesByPageId,
    stepsBeforeLoads
  },
  patterns,
  loadsAtPages,
  laidOutLoads,
  renderedOf
}) => {
  const flowPageIds = flowPages.map(({ page }) => page.id)
  const plan = statusPlanOf({
    flowPages,
    rows: laidOutLoads.flatMap((load) =>
      hubRowPageIdsOf({
        renderedPage: renderedOf(load),
        loadUrl: load.url,
        patterns,
        flowPageIds,
        sectionPageIds
      })
    ),
    nextRulesByPageId
  })
  const stepsByLoad = new Map(
    stepsBeforeLoads.map(({ load, steps }) => [load, steps])
  )
  const statusInputsForPage = (pageId, load) => ({
    plan,
    flowPages,
    sectionPageIds,
    observedLoads: loadsAtPages
      .filter((atPage) => atPage.pageId === pageId)
      .filter((atPage) => isRenderedPage(atPage.load))
      .map((atPage) => ({
        load: atPage.load,
        rendered: renderedOf(atPage.load),
        steps: stepsByLoad.get(atPage.load) ?? []
      })),
    laidOutSteps: stepsByLoad.get(load) ?? []
  })
  return { plan, statusInputsForPage }
}

const memoisedRenderedPageOf = () => {
  const renderedByLoad = new Map()
  return (load) => {
    if (!renderedByLoad.has(load)) {
      renderedByLoad.set(load, renderedPageOf(load.html))
    }
    return renderedByLoad.get(load)
  }
}

/**
 * The pages the traces rendered laid out as custom pages. `statusInputs` is
 * what finds a laid-out page's answers and statuses: the flow's pages and
 * sections, the branch rules the walks justify, the session keys each shown
 * answer text was stored under, and the steps made before each load.
 *
 * @param {object} args
 * @param {object[]} args.exportedPages
 * @param {Array<Array<object>>} args.loadsOfEachTrace
 * @param {string} args.pagePath
 * @param {Record<string, string>} [args.pageAddresses]
 * @param {object} [args.statusInputs]
 * @param {Function} [args.log]
 * @returns {{exportedPages: object[], statusPlan: object|undefined}} The pages, and the status plan built from `statusInputs` (none without it)
 */
export const exportedPagesLaidOutFromTraces = ({
  exportedPages,
  loadsOfEachTrace,
  pagePath,
  pageAddresses,
  statusInputs,
  log = () => {}
}) => {
  const patterns = pagePatternsOf({
    pages: exportedPages.map(({ page }) => page),
    pagePath,
    pageAddresses
  })
  const loadsAtPages = loadsAtPagesOf({
    loads: loadsOfEachTrace.flat(),
    patterns
  })
  const reachedPageIds = new Set(loadsAtPages.map(({ pageId }) => pageId))
  const loadsByPageId = lastRenderedLoadByPageId(loadsAtPages)
  const renderedOf = memoisedRenderedPageOf()
  const { plan: statusPlan, statusInputsForPage } = statusInputs
    ? statusPlanAndInputsForPageOf({
        statusInputs,
        patterns,
        loadsAtPages,
        renderedOf,
        laidOutLoads: exportedPages
          .filter(({ kind }) => isLaidOutFromTrace(kind))
          .map(({ page }) => loadsByPageId.get(page.id))
          .filter((load) => load !== undefined)
      })
    : { statusInputsForPage: () => undefined }
  const laidOutPages = exportedPages.map((exported) => {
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
        rendered: renderedOf(load),
        loadUrl: load.url,
        pageId,
        words: exported.words,
        patterns,
        answerKeysByText: statusInputs?.answerKeysByText,
        statuses: statusInputsForPage(pageId, load),
        log
      })
    }
  })
  return { exportedPages: laidOutPages, statusPlan }
}
