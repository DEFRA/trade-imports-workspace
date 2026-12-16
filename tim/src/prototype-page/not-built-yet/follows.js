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

const recordedPageFollowedBy = ({ pages, record, pageId }) => {
  const visited = new Set([pageId])
  let followed = followedPageIdOf(pages, pageId)
  while (followed && !record.pages[followed] && !visited.has(followed)) {
    visited.add(followed)
    followed = followedPageIdOf(pages, followed)
  }
  return record.pages[followed] ? followed : undefined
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
    : recordedPageFollowedBy({ pages, record, pageId })
