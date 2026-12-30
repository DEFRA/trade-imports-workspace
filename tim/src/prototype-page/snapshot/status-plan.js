import {
  asksOneQuestion,
  sessionKeyOf,
  storedAnswerOf
} from './answer-forms.js'
import { formStorageKeyOf } from '../page-files.js'

export const doneKeyOf = (pageId) =>
  `snapshotDone_${pageId.replace(/[^A-Za-z0-9]/g, '_')}`

const skippedPageIdsOf = ({ row, position, goto, flowPageIds }) => {
  const gotoIndex = flowPageIds.indexOf(goto)
  return row
    .slice(position + 1)
    .filter((pageId) => flowPageIds.indexOf(pageId) < gotoIndex)
}

const skipsOf = ({ rows, flowPageIds, nextRulesByPageId }) =>
  rows
    .flatMap((row) =>
      row.flatMap((pageId, position) =>
        (nextRulesByPageId[pageId] ?? []).map(({ goto }, ruleIndex) => ({
          fromPageId: pageId,
          ruleIndex,
          goto,
          skippedPageIds: skippedPageIdsOf({ row, position, goto, flowPageIds })
        }))
      )
    )
    .filter(({ skippedPageIds }) => skippedPageIds.length > 0)

const statusKeyOf = ({ exported, isPart, isSkipped }) => {
  const doneKey = doneKeyOf(exported.page.id)
  if (isSkipped) return { key: doneKey, setBy: 'done' }
  if (asksOneQuestion(exported)) {
    return { key: sessionKeyOf(exported), setBy: 'answer' }
  }
  if (exported.kind === 'form') {
    return { key: formStorageKeyOf(exported), setBy: 'form' }
  }
  return isPart ? { key: doneKey, setBy: 'done' } : undefined
}

/**
 * The key each flow page's status is counted through, and the writes that
 * keep the keys of a hub row's parts set: a part that stores nothing, and a
 * part a written branch rule skips, is counted through a done key its own
 * submit sets, and a rule that skips parts sets their done keys.
 *
 * @param {object} args
 * @param {object[]} args.flowPages - The flow pages' exports, in flow order
 * @param {string[][]} args.rows - The page ids of each hub row's parts, in flow order
 * @param {Record<string, Array<{goto: string}>>} args.nextRulesByPageId - The branch rules the walks justify
 * @returns {{
 *   statusKeyByPageId: Record<string, {key: string, setBy: 'answer'|'form'|'done'}>,
 *   doneKeyByPageId: Record<string, string>,
 *   skips: Array<{fromPageId: string, ruleIndex: number, goto: string, skippedPageIds: string[]}>
 * }}
 */
export const statusPlanOf = ({ flowPages, rows, nextRulesByPageId }) => {
  const flowPageIds = flowPages.map(({ page }) => page.id)
  const skips = skipsOf({ rows, flowPageIds, nextRulesByPageId })
  const partPageIds = new Set(rows.flat())
  const skippedPageIds = new Set(skips.flatMap((skip) => skip.skippedPageIds))
  const statusKeyByPageId = Object.fromEntries(
    flowPages
      .map((exported) => [
        exported.page.id,
        statusKeyOf({
          exported,
          isPart: partPageIds.has(exported.page.id),
          isSkipped: skippedPageIds.has(exported.page.id)
        })
      ])
      .filter(([, statusKey]) => statusKey !== undefined)
  )
  return {
    statusKeyByPageId,
    doneKeyByPageId: Object.fromEntries(
      Object.entries(statusKeyByPageId)
        .filter(([, { setBy }]) => setBy === 'done')
        .map(([pageId, { key }]) => [pageId, key])
    ),
    skips
  }
}

export const rulesSkippingPartsOf = ({ plan, pageId, rules = [] }) =>
  rules.map((rule, ruleIndex) => {
    const skipped = plan.skips
      .filter(
        (skip) => skip.fromPageId === pageId && skip.ruleIndex === ruleIndex
      )
      .flatMap((skip) => skip.skippedPageIds)
    return skipped.length > 0
      ? {
          ...rule,
          set: Object.fromEntries(
            skipped.map((skippedPageId) => [doneKeyOf(skippedPageId), true])
          )
        }
      : rule
  })

const isDoneBySubmission = ({ exported, setBy, formBody }) =>
  setBy !== 'answer' || storedAnswerOf({ exported, formBody }) !== undefined

/**
 * The status keys the participant's submissions had set, as the engine sets
 * them: a page's own key when its submit stores or sets it, and the done key
 * of every part a rule on the submitted page skips.
 *
 * @param {object} args
 * @param {object} args.plan - From `statusPlanOf`
 * @param {object[]} args.flowPages
 * @param {Array<{pageId: string, formBody: string, nextPageId: string}>} args.steps
 * @returns {Set<string>}
 */
export const doneKeysOf = ({ plan, flowPages, steps }) =>
  new Set(
    steps.flatMap(({ pageId, formBody, nextPageId }) => {
      const exported = flowPages.find(({ page }) => page.id === pageId)
      const statusKey = plan.statusKeyByPageId[pageId]
      const own =
        exported &&
        statusKey &&
        isDoneBySubmission({ exported, setBy: statusKey.setBy, formBody })
          ? [statusKey.key]
          : []
      const skipped = plan.skips
        .filter(
          (skip) => skip.fromPageId === pageId && skip.goto === nextPageId
        )
        .flatMap((skip) => skip.skippedPageIds.map(doneKeyOf))
      return [...own, ...skipped]
    })
  )
