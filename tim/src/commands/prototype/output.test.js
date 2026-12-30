import { afterEach, describe, expect, test } from 'vitest'
import { TimError } from '../../errors.js'
import { reportFailure } from './output.js'

const originalStdoutWrite = process.stdout.write
const originalStderrWrite = process.stderr.write

afterEach(() => {
  process.stdout.write = originalStdoutWrite
  process.stderr.write = originalStderrWrite
})

const capturedFailure = (error, options) => {
  const captured = { stdout: '', stderr: '' }
  process.stdout.write = (text) => {
    captured.stdout += text
    return true
  }
  process.stderr.write = (text) => {
    captured.stderr += text
    return true
  }
  const exitCode = reportFailure(error, options)
  return { ...captured, exitCode }
}

describe('#reportFailure', () => {
  test('Should write the error envelope to stdout with --json, nothing to stderr, and give the exit code', () => {
    const { stdout, stderr, exitCode } = capturedFailure(
      new TimError('NOT_FOUND', "Can't find the overlay."),
      { json: true, timVersion: '1.2.3' }
    )

    expect(JSON.parse(stdout)).toMatchObject({
      ok: false,
      tim_version: '1.2.3',
      errors: [{ code: 'NOT_FOUND', message: "Can't find the overlay." }]
    })
    expect({ stderr, exitCode }).toEqual({ stderr: '', exitCode: 2 })
  })

  test('Should write the message to stderr without --json, nothing to stdout, and give the exit code', () => {
    const { stdout, stderr, exitCode } = capturedFailure(
      new TimError('USAGE', 'Name the overlay.'),
      { json: false, timVersion: '1.2.3' }
    )

    expect({ stdout, stderr, exitCode }).toEqual({
      stdout: '',
      stderr: 'Name the overlay.\n',
      exitCode: 2
    })
  })

  test('Should write an error that is not a TimError as UNKNOWN with --json', () => {
    const { stdout } = capturedFailure(new Error('boom'), {
      json: true,
      timVersion: '1.2.3'
    })

    expect(JSON.parse(stdout).errors).toEqual([
      { code: 'UNKNOWN', message: 'boom' }
    ])
  })
})
