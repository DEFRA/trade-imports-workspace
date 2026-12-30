import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { traceOf } from '../capture/trace-loads.js'
import {
  pageIdAt,
  pagePatternsOf
} from '../prototype-page/snapshot/page-patterns.js'
import { makeZip } from './zip-file.js'

export const SUITE_ORIGIN = 'http://localhost:3053'
export const SUITE_PAGE_PATH = '/demo-set/notifications/{journeyId}/{slug}'
export const SUITE_JOURNEY_ID = 'J-1'
export const SUITE_DASHBOARD_PATH = '/demo-set'

export const pageUrlOf = (slug) =>
  `/demo-set/notifications/${SUITE_JOURNEY_ID}/${slug}`

const postDataOf = ({ formBody, formParams }) => {
  if (formParams) return { postData: { text: '', params: formParams } }
  return formBody === undefined ? {} : { postData: { text: formBody } }
}

const requestOf = ({ method = 'GET', path, formBody, formParams }) => ({
  method,
  url: `${SUITE_ORIGIN}${path}`,
  ...postDataOf({ formBody, formParams })
})

const responseOf = ({ status = 200, location, html }, index) => ({
  status,
  headers: location ? [{ name: 'Location', value: location }] : [],
  content: {
    mimeType: location ? 'x-unknown' : 'text/html; charset=utf-8',
    ...(html !== undefined && { _sha1: `page-${index}` })
  }
})

const jsonLinesOf = (values) =>
  values.map((value) => `${JSON.stringify(value)}\n`).join('')

const entryOf = (name, events) =>
  events.length > 0 ? { [name]: jsonLinesOf(events) } : {}

/**
 * A trace zip built from its parts, laid out as Playwright lays out a trace.
 *
 * `network` holds the resource snapshots of the network log, `contextEvents`
 * the context trace's events and `testEvents` the test runner's own steps (its
 * `test.trace`). `resources` maps each resource's name to its text or bytes.
 * `networkLog` replaces the network log with raw text, for a log that is not
 * valid.
 *
 * @param {object} [parts]
 * @param {object[]} [parts.network]
 * @param {string} [parts.networkLog]
 * @param {object[]} [parts.contextEvents]
 * @param {object[]} [parts.testEvents]
 * @param {Record<string, string | Buffer>} [parts.resources]
 * @returns {Buffer}
 */
export const traceZipOf = ({
  network = [],
  networkLog,
  contextEvents = [],
  testEvents = [],
  resources = {},
  extraEntries = {}
} = {}) =>
  makeZip({
    ...extraEntries,
    '0-trace.network':
      networkLog ?? jsonLinesOf(network.map((snapshot) => ({ snapshot }))),
    ...entryOf('0-trace.trace', contextEvents),
    ...entryOf('test.trace', testEvents),
    ...Object.fromEntries(
      Object.entries(resources).map(([name, content]) => [
        `resources/${name}`,
        content
      ])
    )
  })

const WALK_PAGE = 'page@walk'
const FRAME_EXTENSION = '.jpeg'

const snapshotOfLoad = ({ load, index, page }) => ({
  request: requestOf(load),
  response: responseOf(load, index),
  _monotonicTime: load.time,
  pageref: load.page ?? page
})

const frameName = (index, { extension = FRAME_EXTENSION }) =>
  `frame-${index}${extension}`

const frameEventOf = ({ frame, index, page }) => ({
  type: 'screencast-frame',
  pageId: frame.page ?? page,
  sha1: frameName(index, frame),
  timestamp: frame.time
})

const actionEventOf = ({ action, page }) => ({
  type: 'before',
  startTime: action.time,
  class: action.className ?? 'Frame',
  method: action.method,
  pageId: action.page ?? page
})

const stepEventOf = ({ time, title }) => ({
  type: 'before',
  startTime: time,
  class: 'Test',
  method: 'step',
  title
})

const resourcesOfWalk = ({ loads, frames }) => ({
  ...Object.fromEntries(
    loads
      .map((load, index) => [`page-${index}`, load.html])
      .filter(([, html]) => html !== undefined)
  ),
  ...Object.fromEntries(
    frames.map((frame, index) => [frameName(index, frame), frame.image])
  )
})

export const zipOfWalk = ({
  loads,
  page = WALK_PAGE,
  frames = [],
  actions = [],
  steps = []
}) =>
  traceZipOf({
    network: loads.map((load, index) => snapshotOfLoad({ load, index, page })),
    contextEvents: [
      ...frames.map((frame, index) => frameEventOf({ frame, index, page })),
      ...actions.map((action) => actionEventOf({ action, page }))
    ],
    testEvents: steps.map(stepEventOf),
    resources: resourcesOfWalk({ loads, frames })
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
 * made (`path`, optional `method`, `status`, `location`, `formBody` or
 * `formParams` (the name and value pairs of a form recorded with no text), `html`,
 * `time` and `page`). A walk may also hold the screencast `frames` it shows
 * (`time`, `image` as text or bytes, optional `page` and `extension`), the
 * `actions` the test made (`time`, `method`, optional `page` and
 * `className`) and the test runner's `steps` (`time`, `title`). Every load,
 * frame and action without a page of its own is on the walk's `page`.
 *
 * `runFit` and `readTrace` are the seams `takeSnapshot` passes the capture;
 * `runs()` says how many times the suite ran.
 *
 * @param {object} [options]
 * @param {Array<{test: string, loads: object[]}>} [options.walks]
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
    readTrace: async ({ tracePath, pages, pagePath, pageAddresses }) => {
      const patterns = pagePatternsOf({ pages, pagePath, pageAddresses })
      const reachedIds = new Set(
        traceOf(tracePath)
          .loads.filter(
            ({ method, status }) => method === 'GET' && status === 200
          )
          .map(({ url }) => pageIdAt({ url, patterns }))
      )
      return pages.map(({ id }) => id).filter((id) => reachedIds.has(id))
    }
  }
}

/**
 * A walk that reaches the arrival status page and then the origin page, with
 * the screencast `frames` given.
 *
 * @param {Array<{ time: number, image: string | Buffer }>} frames
 * @returns {{ test: string, loads: object[], frames: object[], actions: object[] }}
 */
export const walkWithFrames = (frames) => ({
  test: 'walk-pictures',
  loads: [
    {
      path: pageUrlOf('arrival-status'),
      html: '<main><h1>a</h1></main>',
      time: 1
    },
    { path: pageUrlOf('origin'), html: '<main><h1>o</h1></main>', time: 20 }
  ],
  frames,
  actions: [{ time: 19, method: 'click' }]
})

/**
 * A stand-in suite whose walk pictures the arrival status page and the origin
 * page, each as the image name starting with `images`.
 *
 * @param {string} images - The start of each picture's image name
 * @returns {{ runFit: Function, readTrace: Function, runs: () => number }}
 */
export const picturedSuite = (images) =>
  recordedSuite({
    walks: [
      walkWithFrames([
        { time: 2, image: `${images}-arrival` },
        { time: 21, image: `${images}-origin` }
      ])
    ]
  })
