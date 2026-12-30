import { pageUrlPatternOf } from '../../capture/coverage.js'
import { pathAndQueryOf } from '../../capture/trace-loads.js'

export const pagePatternsOf = ({ pages, pagePath, pageAddresses }) =>
  pages.map((page) => ({
    id: page.id,
    pattern: new RegExp(pageUrlPatternOf({ pagePath, pageAddresses, page }))
  }))

export const pageIdAt = ({ url, patterns }) =>
  patterns.find(({ pattern }) => pattern.test(pathAndQueryOf(url)))?.id

export const loadsAtPagesOf = ({ loads, patterns }) =>
  loads
    .map((load) => ({ load, pageId: pageIdAt({ url: load.url, patterns }) }))
    .filter(({ pageId }) => pageId)

export const pageIdsRenderedBy = ({ loads, patterns }) => [
  ...new Set(loadsAtPagesOf({ loads, patterns }).map(({ pageId }) => pageId))
]
