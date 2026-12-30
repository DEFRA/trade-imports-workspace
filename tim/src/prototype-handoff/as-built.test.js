import { describe, test, expect } from 'vitest'
import { asBuiltDifferences } from './as-built.js'

const snapshot = (...lines) => lines.join('\n')

const designed = snapshot(
  '- heading "Begin" [level=1]',
  '- paragraph: Enter your name.',
  '- button "Continue"'
)

describe('asBuiltDifferences', () => {
  test('gives no entries for equal pages', () => {
    expect(asBuiltDifferences({ built: designed, designed })).toEqual([])
  })

  test('gives one entry with built and designed text for a changed heading', () => {
    const built = snapshot(
      '- heading "Start now" [level=1]',
      '- paragraph: Enter your name.',
      '- button "Continue"'
    )

    expect(asBuiltDifferences({ built, designed })).toEqual([
      { what: 'heading', built: 'Start now', designed: 'Begin' }
    ])
  })

  test('gives one entry for a button only the built page has', () => {
    const built = snapshot(designed, '- button "Cancel"')

    expect(asBuiltDifferences({ built, designed })).toEqual([
      { what: 'button', built: 'Cancel', designed: 'Not on the page' }
    ])
  })

  test('gives one only-on-the-built-page entry for a paragraph inserted before two equal paragraphs', () => {
    const twoParagraphs = snapshot(
      '- paragraph: First line.',
      '- paragraph: Second line.'
    )
    const built = snapshot(
      '- paragraph: Inserted line.',
      '- paragraph: First line.',
      '- paragraph: Second line.'
    )

    expect(asBuiltDifferences({ built, designed: twoParagraphs })).toEqual([
      {
        what: 'paragraph',
        built: 'Inserted line.',
        designed: 'Not on the page'
      }
    ])
  })

  test('gives two text-differs entries for two paragraphs both changed in place', () => {
    const built = snapshot(
      '- paragraph: First line, reworded.',
      '- paragraph: Second line, reworded.'
    )
    const twoParagraphs = snapshot(
      '- paragraph: First line.',
      '- paragraph: Second line.'
    )

    expect(asBuiltDifferences({ built, designed: twoParagraphs })).toEqual([
      {
        what: 'paragraph',
        built: 'First line, reworded.',
        designed: 'First line.'
      },
      {
        what: 'paragraph',
        built: 'Second line, reworded.',
        designed: 'Second line.'
      }
    ])
  })

  test('gives one entry for a hint only the designed page has', () => {
    const built = snapshot('- heading "Begin" [level=1]', '- button "Continue"')

    expect(asBuiltDifferences({ built, designed })).toEqual([
      {
        what: 'paragraph',
        built: 'Not on the page',
        designed: 'Enter your name.'
      }
    ])
  })
})
