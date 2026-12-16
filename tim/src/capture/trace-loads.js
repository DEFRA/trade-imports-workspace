import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
import { TimError } from '../errors.js'
import {
  isContextTraceEntry,
  zipEntriesOf,
  zipEntryData
} from '../distil/trace-zip.js'

const NETWORK_LOG = /\.network$/
const DOCUMENT_METHODS = ['GET', 'POST']
const HTML_TYPE = 'text/html'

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

const linesOfEntries = ({ buffer, entries, zipPath, isWanted }) =>
  entries
    .filter(({ name }) => isWanted(name))
    .flatMap((entry) =>
      jsonLinesOf({
        data: zipEntryData(buffer, entry),
        zipPath,
        entryName: entry.name
      })
    )

const resourceOf = ({ buffer, entries, sha1 }) => {
  const entry = entries.find(({ name }) => name === `resources/${sha1}`)
  return entry ? zipEntryData(buffer, entry) : null
}

export const pathAndQueryOf = (url) => {
  const { pathname, search } = new URL(url)
  return `${pathname}${search}`
}

const headerOf = (headers, name) =>
  headers?.find((header) => header.name.toLowerCase() === name)?.value

const isRedirect = ({ headers }) => headerOf(headers, 'location') !== undefined

const isDocumentLoad = ({ request, response }) => {
  if (!request || !response) return false
  if (!DOCUMENT_METHODS.includes(request.method)) return false
  if (isRedirect(response)) return true
  const mimeType = response.content?.mimeType
  return !mimeType || mimeType.startsWith(HTML_TYPE)
}

const requestBodyOf = ({ buffer, entries, postData }) => {
  if (!postData) return null
  if (postData.text !== undefined) return postData.text
  const data = postData._sha1
    ? resourceOf({ buffer, entries, sha1: postData._sha1 })
    : null
  return data ? data.toString('utf8') : null
}

const loadOf = ({ buffer, entries, snapshot }) => {
  const { request, response } = snapshot
  const sha1 = response.content?._sha1
  const body = sha1 ? resourceOf({ buffer, entries, sha1 }) : null
  return {
    url: request.url,
    method: request.method,
    status: response.status,
    location: headerOf(response.headers, 'location') ?? null,
    formBody: requestBodyOf({ buffer, entries, postData: request.postData }),
    html: body ? body.toString('utf8') : null,
    time: snapshot._monotonicTime ?? null,
    page: snapshot.pageref ?? null
  }
}

const frameOf = ({ buffer, entries, event }) => ({
  time: event.timestamp,
  page: event.pageId,
  extension: extname(event.sha1),
  image: resourceOf({ buffer, entries, sha1: event.sha1 })
})

const actionOf = (event) => ({
  time: event.startTime,
  page: event.pageId ?? null,
  className: event.class,
  method: event.method
})

/**
 * Everything a Playwright trace zip recorded about the pages it loaded: each
 * document request, each screencast frame and each action, in the order
 * recorded.
 *
 * A document load is a GET or POST whose response is HTML (or has no type),
 * whatever its status. `formBody` is the URL-encoded form a POST sent, and
 * `location` the address a redirect points at. `html` is null when the trace
 * kept no body. `time` and `page` are null when the trace gave none.
 *
 * A frame is the screen of one page at `time`: `image` holds its bytes
 * (null when the trace kept none) and `extension` its file extension. An
 * action is a call the test made on `page`. Load, frame and action times
 * share one monotonic clock, and `page` names the same page in all three. The
 * test runner's own steps are not actions.
 *
 * @param {string} zipPath
 * @returns {{
 *   loads: Array<{url: string, method: string, status: number, location: string|null, formBody: string|null, html: string|null, time: number|null, page: string|null}>,
 *   frames: Array<{time: number, page: string, extension: string, image: Buffer|null}>,
 *   actions: Array<{time: number, page: string|null, className: string, method: string}>
 * }}
 * @throws {TimError} PARSE when the file is not a zip or a log line is not JSON
 */
export const traceOf = (zipPath) => {
  const buffer = readFileSync(zipPath)
  const entries = entriesOfZip({ buffer, zipPath })
  const linesWhere = (isWanted) =>
    linesOfEntries({ buffer, entries, zipPath, isWanted })
  const contextEvents = linesWhere(isContextTraceEntry)
  const loads = linesWhere((name) => NETWORK_LOG.test(name))
    .map(({ snapshot }) => snapshot)
    .filter((snapshot) => snapshot && isDocumentLoad(snapshot))
    .map((snapshot) => loadOf({ buffer, entries, snapshot }))
  const frames = contextEvents
    .filter(({ type }) => type === 'screencast-frame')
    .map((event) => frameOf({ buffer, entries, event }))
  const actions = contextEvents
    .filter(({ type }) => type === 'before')
    .map(actionOf)
  return { loads, frames, actions }
}
