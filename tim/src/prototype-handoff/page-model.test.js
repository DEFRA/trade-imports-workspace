import { describe, test, expect, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { exactPathPattern } from '../capture/coverage.js'
import { makeZip } from '../test-support/zip-file.js'
import { mainSnapshotOf, pageLoadOf, withBrowser } from './page-model.js'

const here = dirname(fileURLToPath(import.meta.url))
const journeyTrace = join(
  here,
  '..',
  'capture',
  '__fixtures__',
  'journey-trace.zip'
)

let folder

afterEach(() => {
  if (folder) rmSync(folder, { recursive: true, force: true })
  folder = undefined
})

const traceZipFile = ({ name, networkLog, html }) => {
  folder = folder ?? mkdtempSync(join(tmpdir(), 'tim-page-model-'))
  const file = join(folder, name)
  writeFileSync(
    file,
    makeZip({ '0-trace.network': networkLog, 'resources/page': html })
  )
  return file
}

const networkLogOf = (url) =>
  `${JSON.stringify({
    snapshot: {
      request: { method: 'GET', url },
      response: { status: 200, content: { _sha1: 'page' } }
    }
  })}\n`

describe('pageLoadOf', () => {
  test('gives the HTML a trace loaded for a page it reached', () => {
    const load = pageLoadOf({
      zipPaths: [journeyTrace],
      pattern: exactPathPattern('/notifications/GBN-AG-26-FIXTURE/commodities')
    })

    expect(load.html).toContain(
      '<h1>/notifications/GBN-AG-26-FIXTURE/commodities</h1>'
    )
  })

  test('gives nothing for a URL the trace never reached', () => {
    expect(
      pageLoadOf({
        zipPaths: [journeyTrace],
        pattern: exactPathPattern('/notifications/GBN-AG-26-FIXTURE/never')
      })
    ).toBeNull()
  })

  test('gives the later load when two traces loaded the same page', () => {
    const url = 'http://localhost:3000/a/b'
    const earlier = traceZipFile({
      name: 'earlier.zip',
      networkLog: networkLogOf(url),
      html: '<main>earlier</main>'
    })
    const later = traceZipFile({
      name: 'later.zip',
      networkLog: networkLogOf(url),
      html: '<main>later</main>'
    })

    const load = pageLoadOf({
      zipPaths: [earlier, later],
      pattern: exactPathPattern('/a/b')
    })

    expect(load.html).toBe('<main>later</main>')
  })

  test('throws naming the zip and the entry when a network log line is not valid JSON', () => {
    const zip = traceZipFile({
      name: 'broken.zip',
      networkLog: '{ not json\n',
      html: '<main></main>'
    })

    expect(() =>
      pageLoadOf({ zipPaths: [zip], pattern: exactPathPattern('/a/b') })
    ).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: expect.stringContaining(`0-trace.network in ${zip}`),
        cause: expect.any(SyntaxError)
      })
    )
  })

  test('throws naming the file when it is not a zip', () => {
    folder = mkdtempSync(join(tmpdir(), 'tim-page-model-'))
    const notAZip = join(folder, 'plain.zip')
    writeFileSync(notAZip, 'not a zip')

    expect(() =>
      pageLoadOf({ zipPaths: [notAZip], pattern: exactPathPattern('/a/b') })
    ).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: expect.stringContaining(`${notAZip} is not a zip`)
      })
    )
  })
})

describe('exactPathPattern', () => {
  const matches = (path, candidate) =>
    new RegExp(exactPathPattern(path)).test(candidate)

  test.each([
    ['the same path', '/a/b'],
    ['the path with a trailing slash', '/a/b/'],
    ['the path with a query', '/a/b?x=1']
  ])('matches %s', (_, candidate) => {
    expect(matches('/a/b', candidate)).toBe(true)
  })

  test('does not match a longer path that starts with it', () => {
    expect(matches('/a/b', '/a/bc')).toBe(false)
  })

  test('does not read a dot in the path as any character', () => {
    expect({
      literal: matches('/a.b', '/a.b'),
      lookalike: matches('/a.b', '/aXb')
    }).toEqual({ literal: true, lookalike: false })
  })
})

describe('mainSnapshotOf', () => {
  test('holds the heading of the page', async () => {
    const { html } = pageLoadOf({
      zipPaths: [journeyTrace],
      pattern: exactPathPattern('/notifications/GBN-AG-26-FIXTURE/commodities')
    })

    const snapshot = await withBrowser((browser) =>
      mainSnapshotOf(browser, html)
    )

    expect(snapshot).toContain(
      'heading "/notifications/GBN-AG-26-FIXTURE/commodities"'
    )
  }, 60_000)

  test('holds the body when the page has no main element', async () => {
    const snapshot = await withBrowser((browser) =>
      mainSnapshotOf(browser, '<html><body><h1>No main here</h1></body></html>')
    )

    expect(snapshot).toContain('heading "No main here"')
  }, 60_000)
})
