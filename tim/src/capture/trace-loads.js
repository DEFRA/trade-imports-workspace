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

const entryDataOf = ({ buffer, entries, entryName }) => {
  const entry = entries.find(({ name }) => name === entryName)
  return entry ? zipEntryData(buffer, entry) : null
}

const entryNameOf = ({ sha1, file }) => (sha1 ? `resources/${sha1}` : file)

const resourceOf = ({ buffer, entries, stored }) => {
  const entryName = entryNameOf({ sha1: stored?._sha1, file: stored?._file })
  return entryName ? entryDataOf({ buffer, entries, entryName }) : null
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

const formBodyOfParams = (params) =>
  new URLSearchParams(params.map(({ name, value }) => [name, value])).toString()

const requestBodyOf = ({ buffer, entries, postData }) => {
  if (!postData) return null
  if (postData.params?.length > 0) return formBodyOfParams(postData.params)
  if (postData.text !== undefined) return postData.text
  const data = resourceOf({ buffer, entries, stored: postData })
  return data ? data.toString('utf8') : null
}

const loadOf = ({ buffer, entries, snapshot }) => {
  const { request, response } = snapshot
  const body = resourceOf({ buffer, entries, stored: response.content })
  return {
    url: request.url,
    method: request.method,
    status: response.status,
    location: headerOf(response.headers, 'location') ?? null,
    formBody: requestBodyOf({ buffer, entries, postData: request.postData }),
    get html() {
      return body ? body.toString('utf8') : null
    },
    time: snapshot._monotonicTime ?? null,
    page: snapshot.pageref ?? null
  }
}

const isScreencastFrameWithImage = (event) =>
  event.type === 'screencast-frame' && Boolean(entryNameOf(event))

const frameOf = ({ zipPath, entries, event }) => {
  const entryName = entryNameOf(event)
  return {
    time: event.timestamp,
    page: event.pageId,
    extension: extname(entryName),
    get image() {
      return entryDataOf({ buffer: readFileSync(zipPath), entries, entryName })
    }
  }
}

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
    .filter(isScreencastFrameWithImage)
    .map((event) => frameOf({ zipPath, entries, event }))
  const actions = contextEvents
    .filter(({ type }) => type === 'before')
    .map(actionOf)
  return { loads, frames, actions }
}
