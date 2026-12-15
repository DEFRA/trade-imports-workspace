import { readFileSync } from 'node:fs'
import { TimError } from '../errors.js'
import { zipEntriesOf, zipEntryData } from '../distil/trace-zip.js'

const NETWORK_LOG = /\.network$/

const parsedLine = ({ line, zipPath, entryName }) => {
  try {
    return JSON.parse(line)
  } catch (error) {
    throw new TimError(
      'PARSE',
      `${entryName} in ${zipPath} has a line that is not valid JSON: ${error.message}`,
      error
    )
  }
}

const jsonLinesOf = ({ data, zipPath, entryName }) =>
  data
    .toString('utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => parsedLine({ line, zipPath, entryName }))

const entriesOfZip = ({ buffer, zipPath }) => {
  const entries = zipEntriesOf(buffer)
  if (!entries) {
    throw new TimError(
      'PARSE',
      `${zipPath} is not a zip tim can read, so no page can be read from it.`
    )
  }
  return entries
}

const pathAndQueryOf = (url) => {
  const { pathname, search } = new URL(url)
  return `${pathname}${search}`
}

const isPageLoad = ({ request, response }, pattern) =>
  request?.method === 'GET' &&
  response?.status === 200 &&
  response.content?._sha1 &&
  new RegExp(pattern).test(pathAndQueryOf(request.url))

const pageLoadsIn = ({ zipPath, pattern }) => {
  const buffer = readFileSync(zipPath)
  const entries = entriesOfZip({ buffer, zipPath })
  const loads = entries
    .filter(({ name }) => NETWORK_LOG.test(name))
    .flatMap((log) =>
      jsonLinesOf({
        data: zipEntryData(buffer, log),
        zipPath,
        entryName: log.name
      })
    )
    .map(({ snapshot }) => snapshot)
    .filter((snapshot) => snapshot && isPageLoad(snapshot, pattern))
  return loads.map((load) => {
    const body = entries.find(
      ({ name }) => name === `resources/${load.response.content._sha1}`
    )
    return {
      url: load.request.url,
      html: body ? zipEntryData(buffer, body).toString('utf8') : null
    }
  })
}

/**
 * The last page load a set of traces made of a URL: the address and the
 * server's HTML. The URL is matched by a pattern over its path and query.
 *
 * @param {object} args
 * @param {string[]} args.zipPaths
 * @param {string} args.pattern - A regular expression source
 * @returns {{url: string, html: string}|null} Nothing when no trace reached the URL
 */
export const pageLoadOf = ({ zipPaths, pattern }) =>
  zipPaths
    .flatMap((zipPath) => pageLoadsIn({ zipPath, pattern }))
    .filter(({ html }) => html !== null)
    .at(-1) ?? null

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
