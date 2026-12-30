import { nearestFollowedPageIdOf } from './not-built-yet/follows.js'

const defaultNextOf = ({ next }) => {
  if (typeof next === 'string') return next
  return Array.isArray(next)
    ? next.findLast((rule) => !rule.when)?.goto
    : undefined
}

const withDefaultNext = (page, target) => ({
  ...page,
  next:
    typeof page.next === 'string' || page.next === undefined
      ? target
      : page.next.map((rule) => (rule.when ? rule : { ...rule, goto: target }))
})

const idsOf = (pages) => new Set(pages.map(({ id }) => id))

const pageOf = (pages, pageId) => pages.find(({ id }) => id === pageId)

/**
 * Works out how each page only the designer has joins the new flow. An added
 * page follows the nearest page, walked back from the pages the designer's
 * flow lists, that the new snapshot still has.
 *
 * @param {object} args
 * @param {{ id: string, next?: string | { goto?: string, when?: any }[] }[]} args.base - The `pages` of the recorded `journey.yaml`
 * @param {{ id: string, next?: string | { goto?: string, when?: any }[] }[]} args.next - The `pages` of the new snapshot's `journey.yaml`
 * @param {{ id: string, next?: string | { goto?: string, when?: any }[] }[]} args.mine - The `pages` of the designer's `journey.yaml`
 * @returns {{ pageId: string, followedPageId: string | undefined, isLedToByFollowed: boolean, nextTarget: string | undefined }[]}
 *   One join for each added page, in the designer's order. `isLedToByFollowed`
 *   is true where the designer's followed page leads to the added page by its
 *   default `next`. `nextTarget` is the page the added page's default `next`
 *   takes, set where it led to the page the followed page led to in `base`.
 */
export const addedPageJoinsOf = ({ base, next, mine }) => {
  const [baseIds, nextIds] = [base, next].map(idsOf)
  return mine
    .filter(({ id }) => !baseIds.has(id) && !nextIds.has(id))
    .map((added) => {
      const followedPageId = nearestFollowedPageIdOf({
        pages: mine,
        pageId: added.id,
        isWanted: (pageId) => nextIds.has(pageId)
      })
      const followedInMine = pageOf(mine, followedPageId)
      const followedInBase = pageOf(base, followedPageId)
      const followedInNext = pageOf(next, followedPageId)
      const baseTarget = followedInBase && defaultNextOf(followedInBase)
      const isRetargeted =
        baseTarget !== undefined &&
        defaultNextOf(added) === baseTarget &&
        followedInNext !== undefined &&
        defaultNextOf(followedInNext) !== undefined
      return {
        pageId: added.id,
        followedPageId,
        isLedToByFollowed:
          followedInMine !== undefined &&
          defaultNextOf(followedInMine) === added.id,
        nextTarget: isRetargeted ? defaultNextOf(followedInNext) : undefined
      }
    })
}

/**
 * The designer's pages with each followed page that leads to its added page
 * leading where it led in `base`, so a merge sees its default `next` as
 * unchanged by the designer. A followed page that `base` lacks stays as it is.
 *
 * @param {object} args
 * @param {{ id: string, next?: string | { goto?: string, when?: any }[] }[]} args.mine - The `pages` of the designer's `journey.yaml`
 * @param {{ id: string, next?: string | { goto?: string, when?: any }[] }[]} args.base - The `pages` of the recorded `journey.yaml`
 * @param {ReturnType<typeof addedPageJoinsOf>} args.joins
 * @returns {{ id: string }[]}
 */
export const withFollowedPagesLeadingTo = ({ mine, base, joins }) => {
  const followedIds = joins
    .filter(({ isLedToByFollowed }) => isLedToByFollowed)
    .map(({ followedPageId }) => followedPageId)
  return mine.map((page) => {
    const baseTarget = followedIds.includes(page.id)
      ? defaultNextOf(pageOf(base, page.id) ?? {})
      : undefined
    return baseTarget === undefined ? page : withDefaultNext(page, baseTarget)
  })
}

/**
 * The added pages whose default `next` names a page the joined pages lack.
 *
 * @param {object} args
 * @param {{ id: string, next?: string | { goto?: string, when?: any }[] }[]} args.pages - The joined pages
 * @param {ReturnType<typeof addedPageJoinsOf>} args.joins
 * @returns {{ path: string[], next: string | { goto?: string, when?: any }[] }[]}
 *   The place of each such page's `next` and its value
 */
export const danglingAddedNextsOf = ({ pages, joins }) => {
  const ids = idsOf(pages)
  return joins
    .map(({ pageId }) => pageOf(pages, pageId))
    .filter((page) => {
      const target = page && defaultNextOf(page)
      return target !== undefined && !ids.has(target)
    })
    .map(({ id, next }) => ({ path: ['pages', id, 'next'], next }))
}

/**
 * Puts each added page directly after the page it follows, keeping the
 * designer's order among the pages added after one page, and sets the `next`
 * each join gives. An added page that follows no page stays where it is.
 *
 * @param {object} args
 * @param {{ id: string, next?: string | { goto?: string, when?: any }[] }[]} args.pages - The merged pages
 * @param {ReturnType<typeof addedPageJoinsOf>} args.joins
 * @returns {{ id: string }[]}
 */
export const withAddedPagesJoined = ({ pages: mergedPages, joins }) => {
  const pages = mergedPages.map((page) => {
    const { pageId } =
      joins.find(
        ({ isLedToByFollowed, followedPageId }) =>
          isLedToByFollowed && followedPageId === page.id
      ) ?? {}
    return pageId === undefined ? page : withDefaultNext(page, pageId)
  })
  const retargeted = pages.map((page) => {
    const { nextTarget } = joins.find(({ pageId }) => pageId === page.id) ?? {}
    return nextTarget === undefined ? page : withDefaultNext(page, nextTarget)
  })
  const joinedIds = new Set(
    joins
      .filter(({ followedPageId }) => followedPageId)
      .map(({ pageId }) => pageId)
  )
  const joinedAfter = (followedId) =>
    joins
      .filter(({ followedPageId }) => followedPageId === followedId)
      .map(({ pageId }) => pageOf(retargeted, pageId))
      .filter(Boolean)
  return retargeted
    .filter(({ id }) => !joinedIds.has(id))
    .flatMap((page) => [page, ...joinedAfter(page.id)])
}
