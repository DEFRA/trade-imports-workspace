import { pathAndQueryOf, traceOf } from '../capture/trace-loads.js'

const isRenderedPageLoad = ({ method, status, html, url }, pattern) =>
  method === 'GET' &&
  status === 200 &&
  html !== null &&
  new RegExp(pattern).test(pathAndQueryOf(url))

/**
 * The last page load a set of traces made of a URL: the address and the
 * server's HTML. The URL is matched by a pattern over its path and query.
 *
 * @param {object} args
 * @param {string[]} args.zipPaths
 * @param {string} args.pattern - A regular expression source
 * @returns {{url: string, html: string}|null} Nothing when no trace reached the URL
 */
export const pageLoadOf = ({ zipPaths, pattern }) => {
  const load = zipPaths
    .flatMap((zipPath) => traceOf(zipPath).loads)
    .filter((candidate) => isRenderedPageLoad(candidate, pattern))
    .at(-1)
  return load ? { url: load.url, html: load.html } : null
}

/**
 * Runs `work` with a headless Chromium and closes it afterwards.
 *
 * @param {(browser: object) => Promise<any>} work
 * @returns {Promise<any>}
 */
export const withBrowser = async (work) => {
  const { chromium } = await import('playwright')
  const browser = await chromium.launch()
  try {
    return await work(browser)
  } finally {
    await browser.close()
  }
}

/**
 * The accessibility snapshot of a page's main content, from its HTML loaded
 * with JavaScript off.
 *
 * @param {object} browser - A Playwright browser
 * @param {string} html
 * @returns {Promise<string>}
 */
export const mainSnapshotOf = async (browser, html) => {
  const context = await browser.newContext({ javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    await page.setContent(html)
    const main = page.locator('main')
    const region =
      (await main.count()) > 0 ? main.first() : page.locator('body')
    return await region.ariaSnapshot()
  } finally {
    await context.close()
  }
}
