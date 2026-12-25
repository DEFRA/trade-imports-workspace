import { slugUnderPagePath } from '../../capture/coverage.js'
import { TimError } from '../../errors.js'
import { exportPage, exportPageWithNoCopy } from '../export/index.js'
import { pageIdAt, pagePatternsOf } from './page-patterns.js'
import { isRenderedPage } from './trace-pages.js'

const plainPageIdOf = (slug) =>
  slug
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

const isMissingFeatureFolder = (error) =>
  error instanceof TimError && error.code === 'NOT_FOUND'

const candidatePageOf = ({ load, namedPageIds, patterns, pagePath }) => {
  const { pathname } = new URL(load.url)
  const knownPageId = pageIdAt({ url: load.url, patterns })
  if (knownPageId) {
    return namedPageIds.has(knownPageId)
      ? { page: { id: knownPageId }, pathname }
      : undefined
  }
  const slug = slugUnderPagePath({ pagePath, path: pathname })
  return slug === undefined
    ? undefined
    : { page: { id: plainPageIdOf(slug), slug }, pathname }
}

const withCandidatePage =
  ({ flowPageIds, log }) =>
  (found, { page, pathname }) => {
    const sameId = found.find(({ id }) => id === page.id)
    if (sameId && sameId.slug === page.slug) return found
    if (sameId || flowPageIds.has(page.id)) {
      log('Left out a page whose id is already a page id', {
        page: page.id,
        path: pathname
      })
      return found
    }
    log('Found page outside the flow', { page: page.id, path: pathname })
    return [...found, page]
  }

/**
 * The pages the traces rendered that the flow does not list, in the order the
 * traces first rendered them: a page the set names an address for, and a page
 * served under the page path whose slug no flow page holds. A derived page's
 * id is its slug made a plain page id; one that is already a page id is left
 * out.
 *
 * @param {object} args
 * @param {object[]} args.loads - The page loads of every trace
 * @param {Array<{id: string, slug: string}>} args.flowPages
 * @param {string} args.pagePath - The app's page path, ending {slug}
 * @param {Record<string, string>} [args.pageAddresses] - Page id to the path template it is served at
 * @param {Function} args.log
 * @returns {Array<{id: string, slug?: string}>}
 */
export const pagesOutsideFlowOf = ({
  loads,
  flowPages,
  pagePath,
  pageAddresses = {},
  log
}) => {
  const flowPageIds = new Set(flowPages.map(({ id }) => id))
  const namedPages = Object.keys(pageAddresses)
    .filter((id) => !flowPageIds.has(id))
    .map((id) => ({ id }))
  const patterns = pagePatternsOf({
    pages: [...flowPages, ...namedPages],
    pagePath,
    pageAddresses
  })
  const namedPageIds = new Set(namedPages.map(({ id }) => id))
  return loads
    .filter(isRenderedPage)
    .map((load) => candidatePageOf({ load, namedPageIds, patterns, pagePath }))
    .filter(Boolean)
    .reduce(withCandidatePage({ flowPageIds, log }), [])
}

const exportPageOutsideFlow = async ({
  journey,
  realPage,
  log,
  logExportErrorAndRefuse
}) => {
  try {
    return {
      ...(await exportPage({ journey, realPage, custom: true })),
      outsideFlow: true
    }
  } catch (error) {
    if (!isMissingFeatureFolder(error)) {
      throw logExportErrorAndRefuse({ pageId: realPage.page.id, error })
    }
    log('Exported page with no copy, it has no feature folder', {
      page: realPage.page.id
    })
    return { ...exportPageWithNoCopy({ journey, realPage }), outsideFlow: true }
  }
}

/**
 * Each page outside the flow as a custom page, marked `outsideFlow`: from its
 * feature folder when it has one, with no copy when it has none.
 *
 * @param {object} args
 * @param {string} args.journey
 * @param {object} args.set - The set's registry entry
 * @param {string} args.commit
 * @param {string} args.checkoutDir
 * @param {Array<{id: string, slug?: string}>} args.pages
 * @param {Function} args.log
 * @param {Function} args.logExportErrorAndRefuse - Called with { pageId, error }; returns the error that refuses the take
 * @returns {Promise<object[]>}
 * @throws {TimError} Whatever logExportErrorAndRefuse returns
 */
export const exportPagesOutsideFlow = async ({
  journey,
  set,
  commit,
  checkoutDir,
  pages,
  log,
  logExportErrorAndRefuse
}) => {
  const exportedPages = []
  for (const page of pages) {
    exportedPages.push(
      await exportPageOutsideFlow({
        journey,
        realPage: { set: set.setId, pin: commit, checkoutDir, page },
        log,
        logExportErrorAndRefuse
      })
    )
  }
  return exportedPages
}
