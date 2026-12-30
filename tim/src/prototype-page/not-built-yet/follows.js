const targetsOf = ({ next }) => {
  if (!next) return []
  if (typeof next === 'string') return [next]
  return next.map(({ goto }) => goto).filter(Boolean)
}

/**
 * The page a page follows in a journey: the page whose `next` leads to it,
 * else the page listed before it.
 *
 * @param {{ id: string, next?: string | { goto?: string }[] }[]} pages - A journey's pages in order
 * @param {string} pageId
 * @returns {string | undefined}
 */
export const followedPageIdOf = (pages, pageId) => {
  const leadingPage = pages.find(
    ({ id, next }) => id !== pageId && targetsOf({ next }).includes(pageId)
  )
  if (leadingPage) return leadingPage.id
  const index = pages.findIndex(({ id }) => id === pageId)
  return index > 0 ? pages[index - 1].id : undefined
}

/**
 * The nearest page a page follows that `isWanted` accepts, walking back
 * through the pages each one follows.
 *
 * @param {object} args
 * @param {{ id: string, next?: string | { goto?: string }[] }[]} args.pages - A journey's pages in order
 * @param {string} args.pageId
 * @param {(pageId: string) => boolean} args.isWanted
 * @returns {string | undefined}
 */
export const nearestFollowedPageIdOf = ({ pages, pageId, isWanted }) => {
  const visited = new Set([pageId])
  let followed = followedPageIdOf(pages, pageId)
  while (followed && !isWanted(followed) && !visited.has(followed)) {
    visited.add(followed)
    followed = followedPageIdOf(pages, followed)
  }
  return followed && isWanted(followed) ? followed : undefined
}

/**
 * The recorded page a page stands for: the page itself when the record lists
 * it, else the nearest recorded page it follows.
 *
 * @param {object} args
 * @param {{ id: string, next?: string | { goto?: string }[] }[]} args.pages
 * @param {{ pages: Record<string, object> }} args.record
 * @param {string} args.pageId
 * @returns {string | undefined}
 */
export const recordedPageOf = ({ pages, record, pageId }) =>
  record.pages[pageId]
    ? pageId
    : nearestFollowedPageIdOf({
        pages,
        pageId,
        isWanted: (followedId) => Boolean(record.pages[followedId])
      })
