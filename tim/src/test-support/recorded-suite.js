import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pageUrlPattern } from '../capture/coverage.js'
import { pathAndQueryOf, traceOf } from '../capture/trace-loads.js'
import { makeZip } from './zip-file.js'

export const SUITE_ORIGIN = 'http://localhost:3053'
export const SUITE_PAGE_PATH = '/demo-set/notifications/{journeyId}/{slug}'
export const SUITE_JOURNEY_ID = 'J-1'

export const pageUrlOf = (slug) =>
  `/demo-set/notifications/${SUITE_JOURNEY_ID}/${slug}`

const requestOf = ({ method = 'GET', path, formBody }) => ({
  method,
  url: `${SUITE_ORIGIN}${path}`,
  ...(formBody !== undefined && { postData: { text: formBody } })
})

const responseOf = ({ status = 200, location, html }, index) => ({
  status,
  headers: location ? [{ name: 'Location', value: location }] : [],
  content: {
    mimeType: location ? 'x-unknown' : 'text/html; charset=utf-8',
    ...(html !== undefined && { _sha1: `page-${index}` })
  }
})

const networkLogOf = (loads) =>
  loads
    .map((load, index) =>
      JSON.stringify({
        snapshot: {
          request: requestOf(load),
          response: responseOf(load, index),
          _monotonicTime: (index + 1) * 100
        }
      })
    )
    .join('\n')

const resourcesOf = (loads) =>
  Object.fromEntries(
    loads
      .map((load, index) => [`resources/page-${index}`, load.html])
      .filter(([, html]) => html !== undefined)
  )

const frameEventsOf = (frames) =>
  frames
    .map(({ timestamp }, index) =>
      JSON.stringify({
        type: 'screencast-frame',
        sha1: `frame-${index}`,
        timestamp
      })
    )
    .join('\n')

const frameResourcesOf = (frames) =>
  Object.fromEntries(
    frames.map(({ image }, index) => [`resources/frame-${index}`, image])
  )

export const zipOfWalk = ({ loads, frames = [] }) =>
  makeZip({
    '0-trace.network': networkLogOf(loads),
    '0-trace.trace': frameEventsOf(frames),
    ...resourcesOf(loads),
    ...frameResourcesOf(frames)
  })

export const walkReaching = (...slugs) => ({
  test: 'walk-one',
  loads: slugs.map((slug) => ({
    path: pageUrlOf(slug),
    html: `<main><h1>${slug}</h1></main>`
  }))
})

/**
 * A stand-in for a frontend's FIT suite, for tests that take a snapshot. Each
 * walk is one test of the suite, recorded as a trace zip of the page loads it
 * made (`path`, optional `method`, `status`, `location`, `formBody` and `html`)
 * and the screencast frames it saw.
 *
 * `runFit` and `readTrace` are the seams `takeSnapshot` passes the capture;
 * `runs()` says how many times the suite ran.
 *
 * @param {object} [options]
 * @param {Array<{test: string, loads: object[], frames?: object[]}>} [options.walks]
 * @param {number} [options.exitCode] - What the suite exits with
 * @returns {{ runFit: Function, readTrace: Function, runs: () => number }}
 */
export const recordedSuite = ({ walks = [], exitCode = 0 } = {}) => {
  let runCount = 0
  return {
    runs: () => runCount,
    runFit: async ({ outputDir }) => {
      runCount += 1
      walks.forEach((walk) => {
        const folder = join(outputDir, walk.test)
        mkdirSync(folder, { recursive: true })
        writeFileSync(join(folder, 'trace.zip'), zipOfWalk(walk))
      })
      return {
        command: 'npm run test:fit:ci',
        exitCode,
        durationMs: 1,
        passed: exitCode === 0
      }
    },
    readTrace: async ({ tracePath, pages, pagePath }) => {
      const paths = traceOf(tracePath)
        .loads.filter(
          ({ method, status }) => method === 'GET' && status === 200
        )
        .map(({ url }) => pathAndQueryOf(url))
      return pages
        .filter(({ slug }) => {
          const pattern = new RegExp(pageUrlPattern({ pagePath, slug }))
          return paths.some((path) => pattern.test(path))
        })
        .map(({ id }) => id)
    }
  }
}
