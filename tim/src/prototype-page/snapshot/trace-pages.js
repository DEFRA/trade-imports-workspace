import { renderedPageOf } from '../export/rendered-page.js'
import { isLaidOutFromTrace } from '../export/page-kind.js'
import { loadsAtPagesOf, pagePatternsOf } from './page-patterns.js'
import { hubRowPageIdsOf } from './status-cells.js'
import { statusPlanOf } from './status-plan.js'
import { traceTemplateOf } from './trace-template.js'
import { answerKeysByShownTextOf, lastPostedValuesOf } from './answer-forms.js'
import { listBackedFieldsOf, referenceListGroupsOf } from './reference-lists.js'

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
  const mostRecentLoadsKept = 1500
  const renderedByLoad = new Map()
  return (load) => {
    if (!renderedByLoad.has(load)) {
      if (renderedByLoad.size >= mostRecentLoadsKept) {
        renderedByLoad.delete(renderedByLoad.keys().next().value)
      }
      renderedByLoad.set(load, renderedPageOf(load.html))
    }
    return renderedByLoad.get(load)
  }
}

const laidOutLoadOf = ({ exported, loadsByPageId }) =>
  isLaidOutFromTrace(exported.kind)
    ? loadsByPageId.get(exported.page.id)
    : undefined

const listGroupsByPageIdOf = ({
  exportedPages,
  loadsByPageId,
  renderedOf,
  lists
}) =>
  new Map(
    exportedPages
      .map((exported) => [
        exported.page.id,
        laidOutLoadOf({ exported, loadsByPageId })
      ])
      .filter(([, load]) => load !== undefined)
      .map(([pageId, load]) => [
        pageId,
        referenceListGroupsOf({ rendered: renderedOf(load), lists })
      ])
  )

const logListGroups = ({ groupsByPageId, log }) =>
  groupsByPageId.forEach(({ matched, partial }, pageId) => {
    matched.forEach(({ listName }) =>
      log('Wrote a list loop', { page: pageId, list: listName })
    )
    partial.forEach(({ listName }) =>
      log('Kept a group as sample view data, it shows part of a list', {
        page: pageId,
        list: listName
      })
    )
  })

const answerKeysAndSampleAnswersOf = ({
  statusInputs,
  listBackedFields,
  lists
}) => {
  if (!statusInputs) {
    return { answerKeysByText: undefined, listBackedSampleAnswers: {} }
  }
  const steps = statusInputs.stepsBeforeLoads.flatMap(
    ({ steps: before }) => before
  )
  return {
    answerKeysByText: answerKeysByShownTextOf({
      exportedPages: statusInputs.flowPages,
      steps,
      listBackedFields,
      lists
    }),
    listBackedSampleAnswers: lastPostedValuesOf({ listBackedFields, steps })
  }
}

/**
 * The pages the traces rendered laid out as custom pages. `statusInputs` is
 * what finds a laid-out page's answers and statuses: the flow's pages and
 * sections, the branch rules the walks justify, and the steps made before
 * each load. `lists` are the journey's reference lists: a group of a page
 * that shows a whole list becomes a loop over it, and a text equal to the
 * label of a list-backed field's answer becomes a reference to that answer.
 *
 * @param {object} args
 * @param {object[]} args.exportedPages
 * @param {Array<Array<object>>} args.loadsOfEachTrace
 * @param {string} args.pagePath
 * @param {Record<string, string>} [args.pageAddresses]
 * @param {object} [args.statusInputs]
 * @param {Record<string, object[]>} [args.lists]
 * @param {Function} [args.log]
 * @returns {{exportedPages: object[], statusPlan: object|undefined, listBackedSampleAnswers: Record<string, string>, listsKeptAsSample: Array<{page: string, list: string}>}} The pages, the status plan built from `statusInputs` (none without it), the value last posted to each list-backed field, by answer key, and each group kept as sample view data with the list it shows part of
 */
export const exportedPagesLaidOutFromTraces = ({
  exportedPages,
  loadsOfEachTrace,
  pagePath,
  pageAddresses,
  statusInputs,
  lists = {},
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
  const groupsByPageId = listGroupsByPageIdOf({
    exportedPages,
    loadsByPageId,
    renderedOf,
    lists
  })
  logListGroups({ groupsByPageId, log })
  const listBackedFieldsByPageId = new Map(
    [...groupsByPageId].map(([pageId, { matched }]) => [
      pageId,
      listBackedFieldsOf(matched, pageId)
    ])
  )
  const listBackedFields = [...listBackedFieldsByPageId.values()].flat()
  const listsKeptAsSample = [...groupsByPageId].flatMap(
    ([pageId, { partial }]) =>
      partial.map(({ listName }) => ({ page: pageId, list: listName }))
  )
  const { answerKeysByText, listBackedSampleAnswers } =
    answerKeysAndSampleAnswersOf({
      statusInputs,
      listBackedFields,
      lists
    })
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
      laidOutFromTrace: {
        ...traceTemplateOf({
          rendered: renderedOf(load),
          loadUrl: load.url,
          pageId,
          words: exported.words,
          patterns,
          answerKeysByText,
          listGroups: groupsByPageId.get(pageId).matched,
          statuses: statusInputsForPage(pageId, load),
          log
        }),
        listBackedFields: listBackedFieldsByPageId.get(pageId)
      }
    }
  })
  return {
    exportedPages: laidOutPages,
    statusPlan,
    listBackedSampleAnswers,
    listsKeptAsSample
  }
}
