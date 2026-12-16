import { describe, test, expect } from 'vitest'
import { JOURNEY_TRACE_ZIP, useTempFiles } from '../test-support/zip-file.js'
import { traceZipOf, zipOfWalk } from '../test-support/recorded-suite.js'
import { pathAndQueryOf, traceOf } from './trace-loads.js'

const writeTempFile = useTempFiles('tim-trace-loads-')

const htmlResponse = (status, sha1, headers = []) => ({
  status,
  headers,
  content: { mimeType: 'text/html; charset=utf-8', _sha1: sha1 }
})

const zipOf = (parts) => writeTempFile('trace.zip', traceZipOf(parts))

const FIXTURE_PAGE = 'page@69bb88633a21c1ae8b9daad8c60010b4'

describe('traceOf', () => {
  test('lists a GET page load with its status, HTML, time and page', () => {
    const zip = zipOf({
      network: [
        {
          request: { method: 'GET', url: 'http://localhost:3000/a/b' },
          response: htmlResponse(200, 'one'),
          _monotonicTime: 1105.5,
          pageref: 'page@one'
        }
      ],
      resources: { one: '<main>one</main>' }
    })

    expect(traceOf(zip).loads).toEqual([
      {
        url: 'http://localhost:3000/a/b',
        method: 'GET',
        status: 200,
        location: null,
        formBody: null,
        html: '<main>one</main>',
        time: 1105.5,
        page: 'page@one'
      }
    ])
  })

  test('lists a POST with its form body and the redirect it answered with', () => {
    const zip = zipOf({
      network: [
        {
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
        }
      ]
    })

    expect(traceOf(zip).loads).toEqual([
      expect.objectContaining({
        method: 'POST',
        status: 302,
        location: '/a/c',
        formBody: 'status=new&crumb=x',
        html: null,
        time: null,
        page: null
      })
    ])
  })

  test('lists a POST answered with an error page', () => {
    const zip = zipOf({
      network: [
        {
          request: {
            method: 'POST',
            url: 'http://localhost:3000/a/b',
            postData: { _sha1: 'body' }
          },
          response: htmlResponse(200, 'page')
        }
      ],
      resources: {
        body: 'status=',
        page: '<div class="govuk-error-summary"></div>'
      }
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
      network: [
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
      ],
      resources: {
        css: 'body {}',
        script: 'console.log(1)',
        one: '<main></main>'
      }
    })

    expect(traceOf(zip).loads.map(({ url }) => url)).toEqual([
      'http://localhost:3000/a/b'
    ])
  })

  test('keeps a response that has no mime type', () => {
    const zip = zipOf({
      network: [
        {
          request: { method: 'GET', url: 'http://localhost:3000/a/b' },
          response: { status: 200, content: {} }
        }
      ]
    })

    expect(traceOf(zip).loads.map(({ url }) => url)).toEqual([
      'http://localhost:3000/a/b'
    ])
  })

  test('leaves out a PUT and a HEAD request', () => {
    const zip = zipOf({
      network: [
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
      ],
      resources: { one: '<main></main>' }
    })

    expect(traceOf(zip).loads.map(({ url }) => url)).toEqual([
      'http://localhost:3000/a/b'
    ])
  })

  test('throws naming the zip and the entry when a log line is not valid JSON', () => {
    const zip = zipOf({ networkLog: '{ not json\n' })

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

describe('traceOf over a recorded trace', () => {
  test('gives each load its time and page', () => {
    const { loads } = traceOf(JOURNEY_TRACE_ZIP)

    expect(loads.map(({ time, page }) => ({ time, page }))).toEqual([
      { time: 1105.102, page: FIXTURE_PAGE },
      { time: 1137.251, page: FIXTURE_PAGE },
      { time: 1150.367, page: FIXTURE_PAGE },
      { time: 1162.479, page: FIXTURE_PAGE }
    ])
  })

  test('gives each screencast frame its time, page, extension and image bytes', () => {
    const { frames } = traceOf(JOURNEY_TRACE_ZIP)

    expect(
      frames.map(({ time, page, extension, image }) => ({
        time,
        page,
        extension,
        byteLength: image.length
      }))
    ).toEqual([
      {
        time: 1130.631,
        page: FIXTURE_PAGE,
        extension: '.jpeg',
        byteLength: 6580
      },
      {
        time: 1143.791,
        page: FIXTURE_PAGE,
        extension: '.jpeg',
        byteLength: 7339
      },
      {
        time: 1158.846,
        page: FIXTURE_PAGE,
        extension: '.jpeg',
        byteLength: 7937
      },
      {
        time: 1169.02,
        page: FIXTURE_PAGE,
        extension: '.jpeg',
        byteLength: 9464
      }
    ])
  })

  test('gives the goto actions with their start times and page', () => {
    const { actions } = traceOf(JOURNEY_TRACE_ZIP)

    expect(
      actions
        .filter(({ method }) => method === 'goto')
        .map(({ time, page, className }) => ({ time, page, className }))
    ).toEqual([
      { time: 1099.446, page: FIXTURE_PAGE, className: 'Frame' },
      { time: 1136.337, page: FIXTURE_PAGE, className: 'Frame' },
      { time: 1149.529, page: FIXTURE_PAGE, className: 'Frame' },
      { time: 1161.806, page: FIXTURE_PAGE, className: 'Frame' }
    ])
  })

  test('leaves the test runner steps out of the actions', () => {
    const zip = writeTempFile(
      'steps.zip',
      zipOfWalk({
        loads: [],
        actions: [{ time: 5, method: 'click', page: 'page@one' }],
        steps: [{ time: 2, title: 'Before Hooks' }]
      })
    )

    expect(traceOf(zip).actions).toEqual([
      { time: 5, page: 'page@one', className: 'Frame', method: 'click' }
    ])
  })
})

describe('pathAndQueryOf', () => {
  test('gives the path and the query of an address', () => {
    expect(pathAndQueryOf('http://localhost:3000/a/b?change=true')).toBe(
      '/a/b?change=true'
    )
  })
})
