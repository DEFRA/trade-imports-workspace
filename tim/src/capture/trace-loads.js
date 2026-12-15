import { readFileSync } from 'node:fs'
import { TimError } from '../errors.js'
import { zipEntriesOf, zipEntryData } from '../distil/trace-zip.js'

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

const linesOfEntries = ({ buffer, entries, zipPath, matching }) =>
  entries
    .filter(({ name }) => matching.test(name))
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
    html: body ? body.toString('utf8') : null
  }
}

/**
 * Everything a Playwright trace zip recorded about the pages it loaded: each
 * document request in the order it was made.
 *
 * A document load is a GET or POST whose response is HTML (or has no type),
 * whatever its status. `formBody` is the URL-encoded form a POST sent, and
 * `location` the address a redirect points at. `html` is null when the trace
 * kept no body.
 *
 * @param {string} zipPath
 * @returns {{
 *   loads: Array<{url: string, method: string, status: number, location: string|null, formBody: string|null, html: string|null}>
 * }}
 * @throws {TimError} PARSE when the file is not a zip or a log line is not JSON
 */
export const traceOf = (zipPath) => {
  const buffer = readFileSync(zipPath)
  const entries = entriesOfZip({ buffer, zipPath })
  const loads = linesOfEntries({
    buffer,
    entries,
    zipPath,
    matching: NETWORK_LOG
  })
    .map(({ snapshot }) => snapshot)
    .filter((snapshot) => snapshot && isDocumentLoad(snapshot))
    .map((snapshot) => loadOf({ buffer, entries, snapshot }))
  return { loads }
}
