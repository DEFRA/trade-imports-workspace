import { describe, expect, test } from 'vitest'
import { verboseLogOf } from './design-prototype.js'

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
