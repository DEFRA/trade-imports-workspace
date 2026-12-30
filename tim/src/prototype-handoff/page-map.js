import { pageUrlPattern } from '../capture/coverage.js'
import { recordedPageOf } from '../prototype-page/not-built-yet/follows.js'

const pageIdOfFrozenUrl = (frozenUrl) => frozenUrl.split('/').at(-1)

const realPageByIdOrSlug = ({ page, inventory }) =>
  inventory.find(
    (realPage) =>
      realPage.id === page.id ||
      realPage.slug === page.id ||
      realPage.slug === pageIdOfFrozenUrl(page.frozenUrl)
  )

const realPageOfRecord = ({ page, inventory, record, journeyPages }) => {
  const recordedPageId = recordedPageOf({
    pages: journeyPages,
    record,
    pageId: page.id
  })
  const realPageId = record.pages[recordedPageId]?.realPageId
  return inventory.find((realPage) => realPage.id === realPageId)
}

const realPageFor = ({ page, inventory, record, journeyPages }) =>
  record
    ? realPageOfRecord({ page, inventory, record, journeyPages })
    : realPageByIdOrSlug({ page, inventory })

/**
 * Which real page each handed-over page pairs with. With the journey's record,
 * a page the record lists pairs with the real page the record names, and a page
 * it does not list pairs with the real page of the page it follows in the
 * journey. Without a record, a page whose id or URL slug equals a page id or
 * slug in the real app's flow pairs with it. Any other page is listed with no
 * real page.
 *
 * @param {object} args
 * @param {{id: string, frozenUrl: string}[]} args.pages - Pages handed over
 * @param {{id: string, slug: string}[]} args.inventory - The real app's pages, from readInventory
 * @param {string} args.pagePath - The real app's page path, ending {slug}
 * @param {{pages: Record<string, {realPageId: string}>}} [args.record] - The journey's snapshot record
 * @param {{id: string, next?: string | {goto?: string}[]}[]} [args.journeyPages] - The journey's pages in order, read with a record
 * @returns {{pageId: string, realPageId: string|null, realUrlPattern: string|null}[]}
 */
export const mapHandedOverPages = ({
  pages,
  inventory,
  pagePath,
  record,
  journeyPages = []
}) =>
  pages.map((page) => {
    const realPage = realPageFor({ page, inventory, record, journeyPages })
    return {
      pageId: page.id,
      realPageId: realPage?.id ?? null,
      realUrlPattern: realPage
        ? pageUrlPattern({ pagePath, slug: realPage.slug })
        : null
    }
  })
