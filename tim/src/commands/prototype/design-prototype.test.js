import { z } from 'zod'
import { describe, expect, test } from 'vitest'
import {
  journeyNameSchema,
  parseOptions,
  verboseLogOf
} from './design-prototype.js'

const stderrLinesFrom = (run) => {
  const lines = []
  const original = process.stderr.write
  process.stderr.write = (line) => lines.push(line)
  try {
    run()
  } finally {
    process.stderr.write = original
  }
  return lines
}

describe('#verboseLogOf', () => {
  test('Should write one JSON line to stderr per message when verbose', () => {
    const lines = stderrLinesFrom(() =>
      verboseLogOf({ verbose: true })('Listed', { pageId: 'origin' })
    )

    expect(lines).toEqual(['{"message":"Listed","pageId":"origin"}\n'])
  })

  test('Should write nothing when not verbose', () => {
    const lines = stderrLinesFrom(() =>
      verboseLogOf({ verbose: false })('Listed', { pageId: 'origin' })
    )

    expect(lines).toEqual([])
  })
})

describe('#parseOptions', () => {
  const schema = z.object({
    journey: journeyNameSchema('Name the journey, such as high-risk-plants.')
  })

  test('Should give the trimmed options when they are valid', () => {
    expect(parseOptions(schema, { journey: ' high-risk-plants ' })).toEqual({
      journey: 'high-risk-plants'
    })
  })

  test('Should throw a USAGE error with the schema message for an invalid journey name', () => {
    expect(() => parseOptions(schema, { journey: 'High Risk' })).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message: 'Name the journey, such as high-risk-plants.'
      })
    )
  })
})
