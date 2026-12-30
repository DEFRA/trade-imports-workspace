import { describe, test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  compareVersions,
  isContextTraceEntry,
  isReadableTraceZip,
  recordedPlaywrightVersionOf
} from './trace-zip.js'
import {
  JOURNEY_TRACE_ZIP,
  makeZip,
  useTempFiles
} from '../test-support/zip-file.js'

const writeTempFile = useTempFiles('tim-trace-zip-')

const zipOf = (files) => writeTempFile('trace.zip', makeZip(files))

const contextOptions = (playwrightVersion) =>
  `${JSON.stringify({ version: 9, type: 'context-options', playwrightVersion })}\n{"type":"before"}\n`

describe('isReadableTraceZip', () => {
  test('accepts a real recorded trace', () => {
    expect(isReadableTraceZip(JOURNEY_TRACE_ZIP)).toBe(true)
  })

  test('refuses a file that is not a zip', () => {
    const path = writeTempFile('trace.zip', 'not a zip')

    expect(isReadableTraceZip(path)).toBe(false)
  })

  test('refuses a zip with no context trace entry', () => {
    const path = zipOf({ 'notes.txt': 'hello' })

    expect(isReadableTraceZip(path)).toBe(false)
  })

  test('refuses a truncated copy of a real trace', () => {
    const path = writeTempFile(
      'trace.zip',
      readFileSync(JOURNEY_TRACE_ZIP).subarray(0, 200)
    )

    expect(isReadableTraceZip(path)).toBe(false)
  })
})

describe('recordedPlaywrightVersionOf', () => {
  test('reads the version a real recorded trace names in its first event', () => {
    expect(recordedPlaywrightVersionOf(JOURNEY_TRACE_ZIP)).toBe('1.62.1')
  })

  test('reads the first context trace of a trace with several', () => {
    const path = zipOf({
      'test.trace': '{"type":"before"}\n',
      '1-trace.trace': contextOptions('1.61.0'),
      '0-trace.trace': contextOptions('1.63.0')
    })

    expect(recordedPlaywrightVersionOf(path)).toBe('1.63.0')
  })

  test('gives null for a trace that records no version', () => {
    const path = zipOf({ 'trace.trace': '{"type":"context-options"}\n' })

    expect(recordedPlaywrightVersionOf(path)).toBeNull()
  })

  test('gives null for a file that is not a zip', () => {
    const path = writeTempFile(
      'not-a-zip.zip',
      'plain text, long enough to search for an end record'
    )

    expect(recordedPlaywrightVersionOf(path)).toBeNull()
  })

  test('gives null for a file that does not exist', () => {
    expect(recordedPlaywrightVersionOf('/no/such/trace.zip')).toBeNull()
  })
})

describe('compareVersions', () => {
  test.each([
    ['1.62.1', '1.63.0', -1],
    ['1.63.0', '1.63.0', 0],
    ['1.63.1', '1.63.0', 1],
    ['2.0.0', '1.99.9', 1]
  ])('compares %s with %s', (left, right, sign) => {
    expect(Math.sign(compareVersions(left, right))).toBe(sign)
  })
})

describe('isContextTraceEntry', () => {
  test('accepts the context trace entries Playwright writes', () => {
    expect(isContextTraceEntry('trace.trace')).toBe(true)
    expect(isContextTraceEntry('1-trace.trace')).toBe(true)
  })

  test('refuses a name that only ends the same way and a network log', () => {
    expect(isContextTraceEntry('foo-trace.trace')).toBe(false)
    expect(isContextTraceEntry('0-trace.network')).toBe(false)
  })
})
