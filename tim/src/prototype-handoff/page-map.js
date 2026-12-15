import { pageUrlPattern } from '../capture/coverage.js'

const pageIdOfFrozenUrl = (frozenUrl) => frozenUrl.split('/').at(-1)

const realPageFor = ({ page, inventory }) =>
  inventory.find(
    (realPage) =>
      realPage.id === page.id ||
      realPage.slug === page.id ||
      realPage.slug === pageIdOfFrozenUrl(page.frozenUrl)
  )

/**
 * Which real page each handed-over page pairs with. A page whose id or URL
 * slug equals a page id or slug in the real app's flow pairs with it; any
 * other page is listed with no real page.
 *
 * @param {object} args
 * @param {{id: string, frozenUrl: string}[]} args.pages - Pages handed over
 * @param {{id: string, slug: string}[]} args.inventory - The real app's pages, from readInventory
 * @param {string} args.pagePath - The real app's page path, ending {slug}
 * @returns {{pageId: string, realPageId: string|null, realUrlPattern: string|null}[]}
 */
export const mapHandedOverPages = ({ pages, inventory, pagePath }) =>
  pages.map((page) => {
    const realPage = realPageFor({ page, inventory })
    return {
      pageId: page.id,
      realPageId: realPage?.id ?? null,
      realUrlPattern: realPage
        ? pageUrlPattern({ pagePath, slug: realPage.slug })
        : null
    }
  })
