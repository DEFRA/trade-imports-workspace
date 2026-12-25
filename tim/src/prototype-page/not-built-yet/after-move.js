import { requirementsOf } from './compare-journey.js'

const identityOf = ({ kind, page, field, option, where }) =>
  JSON.stringify([kind, page, field, option, where])

const fieldKeyOf = ({ page, field }) => JSON.stringify([page, field])

const isOptionItem = ({ kind }) =>
  kind === 'new-option' || kind === 'removed-option'

/**
 * The items of the list before a move that the new snapshot now has: each one
 * the list after the move no longer holds, where the new snapshot still has
 * the page it sits on, and the field of an option. A removed page counts when
 * the new snapshot has removed it too.
 *
 * @param {object} args
 * @param {object[]} args.oldItems - The list before the move
 * @param {object[]} args.newItems - The list after the move
 * @param {{ pages: Record<string, object> }} args.newRecord - The record of the new snapshot
 * @returns {object[]} The built items, each as it was on the old list
 */
export const builtItemsOf = ({ oldItems, newItems, newRecord }) => {
  const stillListed = new Set(newItems.map(identityOf))
  const fieldsNowNew = new Set(
    newItems.filter(({ kind }) => kind === 'new-field').map(fieldKeyOf)
  )
  const hasPlace = (item) => {
    const snapshotHasPage = Boolean(newRecord.pages[item.page])
    if (item.kind === 'removed-page') return !snapshotHasPage
    if (isOptionItem(item) && fieldsNowNew.has(fieldKeyOf(item))) return false
    return snapshotHasPage
  }
  return oldItems.filter(
    (item) => !stillListed.has(identityOf(item)) && hasPlace(item)
  )
}

/**
 * One entry for each clash of a move: its page, its place, its kind and the
 * requirements of its page, read from the new record when it has the page and
 * from the old record otherwise.
 *
 * @param {object} args
 * @param {{ pageId?: string, where: string, kind: string }[]} args.clashes
 * @param {{ pages: Record<string, object> }} args.oldRecord
 * @param {{ pages: Record<string, object> }} args.newRecord
 * @returns {{ page?: string, where: string, kind: string, requirements: object[] }[]}
 */
export const builtDifferentlyOf = ({ clashes, oldRecord, newRecord }) =>
  clashes.map(({ pageId, where, kind }) => {
    const record = newRecord.pages[pageId] ? newRecord : oldRecord
    return {
      ...(pageId && { page: pageId }),
      where,
      kind,
      requirements: pageId ? requirementsOf(record, pageId) : []
    }
  })
