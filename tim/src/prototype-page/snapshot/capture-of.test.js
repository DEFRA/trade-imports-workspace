import { describe, expect, test } from 'vitest'
import { refuseMissingCaptureSettings, traceFilesOf } from './capture-of.js'

describe('refuseMissingCaptureSettings', () => {
  test('names each setting the set lacks', () => {
    expect(() =>
      refuseMissingCaptureSettings({
        journey: 'demo-set',
        set: { setId: 'demo-set', fitScript: 'test:fit:ci' }
      })
    ).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message:
          "Can't take demo-set: the design prototype's real frontends file gives the set demo-set no projects, pagePath, which the capture of its test suite needs. Nothing was written."
      })
    )
  })

  test('accepts a set with every setting', () => {
    expect(
      refuseMissingCaptureSettings({
        journey: 'demo-set',
        set: {
          setId: 'demo-set',
          fitScript: 'test:fit:ci',
          projects: ['journeys'],
          pagePath: '/demo-set/notifications/{journeyId}/{slug}'
        }
      })
    ).toBeUndefined()
  })
})

describe('traceFilesOf', () => {
  test('gives the path of each trace in the capture folder', () => {
    expect(
      traceFilesOf({
        captureDir: '/capture',
        traces: [{ file: 'walk-one.zip', test: 'walk-one' }]
      })
    ).toEqual(['/capture/walk-one.zip'])
  })
})
