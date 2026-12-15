import { describe, test, expect } from 'vitest'
import { makeZip, useTempFiles } from '../test-support/zip-file.js'
import { pathAndQueryOf, traceOf } from './trace-loads.js'

const writeTempFile = useTempFiles('tim-trace-loads-')

const lineOf = (value) => `${JSON.stringify(value)}\n`

const networkLogOf = (...snapshots) =>
  snapshots.map((snapshot) => lineOf({ snapshot })).join('')

const htmlResponse = (status, sha1, headers = []) => ({
  status,
  headers,
  content: { mimeType: 'text/html; charset=utf-8', _sha1: sha1 }
})

const zipOf = (files) => writeTempFile('trace.zip', makeZip(files))

describe('traceOf', () => {
  test('lists a GET page load with its status and HTML', () => {
    const zip = zipOf({
      '0-trace.network': networkLogOf({
        request: { method: 'GET', url: 'http://localhost:3000/a/b' },
        response: htmlResponse(200, 'one')
      }),
      'resources/one': '<main>one</main>'
    })

    expect(traceOf(zip).loads).toEqual([
      {
        url: 'http://localhost:3000/a/b',
        method: 'GET',
        status: 200,
        location: null,
        formBody: null,
        html: '<main>one</main>'
      }
    ])
  })

  test('lists a POST with its form body and the redirect it answered with', () => {
    const zip = zipOf({
      '0-trace.network': networkLogOf({
        request: {
          method: 'POST',
          url: 'http://localhost:3000/a/b',
          postData: { text: 'status=new&crumb=x' }
        },
        response: {
          status: 302,
          headers: [{ name: 'Location', value: '/a/c' }],
          content: { mimeType: 'text/plain' }
        }
      })
    })

    expect(traceOf(zip).loads).toEqual([
      expect.objectContaining({
        method: 'POST',
        status: 302,
        location: '/a/c',
        formBody: 'status=new&crumb=x',
        html: null
      })
    ])
  })

  test('lists a POST answered with an error page', () => {
    const zip = zipOf({
      '0-trace.network': networkLogOf({
        request: {
          method: 'POST',
          url: 'http://localhost:3000/a/b',
          postData: { _sha1: 'body' }
        },
        response: htmlResponse(200, 'page')
      }),
      'resources/body': 'status=',
      'resources/page': '<div class="govuk-error-summary"></div>'
    })

    expect(traceOf(zip).loads).toEqual([
      expect.objectContaining({
        formBody: 'status=',
        html: '<div class="govuk-error-summary"></div>'
      })
    ])
  })

  test('leaves out stylesheets and scripts', () => {
    const zip = zipOf({
      '0-trace.network': networkLogOf(
        {
          request: { method: 'GET', url: 'http://localhost:3000/app.css' },
          response: {
            status: 200,
            content: { mimeType: 'text/css', _sha1: 'css' }
          }
        },
        {
          request: { method: 'GET', url: 'http://localhost:3000/app.js' },
          response: {
            status: 200,
            content: { mimeType: 'application/javascript', _sha1: 'script' }
          }
        },
        {
          request: { method: 'GET', url: 'http://localhost:3000/a/b' },
          response: htmlResponse(200, 'one')
        }
      ),
      'resources/css': 'body {}',
      'resources/script': 'console.log(1)',
      'resources/one': '<main></main>'
    })

    expect(traceOf(zip).loads.map(({ url }) => url)).toEqual([
      'http://localhost:3000/a/b'
    ])
  })

  test('keeps a response that has no mime type', () => {
    const zip = zipOf({
      '0-trace.network': networkLogOf({
        request: { method: 'GET', url: 'http://localhost:3000/a/b' },
        response: { status: 200, content: {} }
      })
    })

    expect(traceOf(zip).loads.map(({ url }) => url)).toEqual([
      'http://localhost:3000/a/b'
    ])
  })

  test('leaves out a PUT and a HEAD request', () => {
    const zip = zipOf({
      '0-trace.network': networkLogOf(
        {
          request: { method: 'PUT', url: 'http://localhost:3000/a/put' },
          response: htmlResponse(200, 'one')
        },
        {
          request: { method: 'HEAD', url: 'http://localhost:3000/a/head' },
          response: htmlResponse(200, 'one')
        },
        {
          request: { method: 'GET', url: 'http://localhost:3000/a/b' },
          response: htmlResponse(200, 'one')
        }
      ),
      'resources/one': '<main></main>'
    })

    expect(traceOf(zip).loads.map(({ url }) => url)).toEqual([
      'http://localhost:3000/a/b'
    ])
  })

  test('throws naming the zip and the entry when a log line is not valid JSON', () => {
    const zip = zipOf({ '0-trace.network': '{ not json\n' })

    expect(() => traceOf(zip)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: expect.stringContaining(`0-trace.network in ${zip}`)
      })
    )
  })

  test('throws naming the file when it is not a zip', () => {
    const notAZip = writeTempFile('plain.zip', 'not a zip')

    expect(() => traceOf(notAZip)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: expect.stringContaining(`${notAZip} is not a zip`)
      })
    )
  })
})

describe('pathAndQueryOf', () => {
  test('gives the path and the query of an address', () => {
    expect(pathAndQueryOf('http://localhost:3000/a/b?change=true')).toBe(
      '/a/b?change=true'
    )
  })
})
