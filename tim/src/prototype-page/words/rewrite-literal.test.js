import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { FIXTURE_CHECKOUT } from '../../test-support/prototype-stand-in.js'
import { rewriteLeaf, rewriteLiteral, welshTextOf } from './rewrite-literal.js'

const FEATURE = join(
  FIXTURE_CHECKOUT,
  'src/server/app/sets/demo-set/journeys/linear/features/arrival-status/copy'
)
const englishSource = readFileSync(join(FEATURE, 'copy.en.js'), 'utf8')
const welshSource = readFileSync(join(FEATURE, 'copy.cy.js'), 'utf8')

const importedCopy = async (source) =>
  (
    await import(
      `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`
    )
  ).copy

describe('#rewriteLiteral', () => {
  test('Should change the literal at the key path and leave every other byte as it was', () => {
    const rewritten = rewriteLiteral({
      source: englishSource,
      keyPath: ['title'],
      text: 'Has it arrived?'
    })

    expect(rewritten).toBe(
      englishSource.replace(
        'Has the consignment arrived in Great Britain?',
        'Has it arrived?'
      )
    )
  })

  test('Should find a nested leaf by its whole key path, not by its last key', () => {
    const source = "export const copy = { a: { title: 'one' }, title: 'two' }\n"

    expect(
      rewriteLiteral({ source, keyPath: ['a', 'title'], text: 'new' })
    ).toBe("export const copy = { a: { title: 'new' }, title: 'two' }\n")
  })

  test('Should find a quoted key and an array item', () => {
    const source = "export const copy = { 'not-yet': ['a', 'b'] }\n"

    expect(
      rewriteLiteral({ source, keyPath: ['not-yet', '1'], text: 'new' })
    ).toBe("export const copy = { 'not-yet': ['a', 'new'] }\n")
  })

  test('Should escape new text that holds the literal’s own quote so the module still gives that text', async () => {
    const rewritten = rewriteLiteral({
      source: englishSource,
      keyPath: ['title'],
      text: "It's a \\ line\nbreak"
    })

    expect((await importedCopy(rewritten)).title).toBe("It's a \\ line\nbreak")
  })

  test('Should escape a template literal’s backtick and substitution marker', async () => {
    const source = 'export const copy = { title: `plain` }\n'

    const text = ['a `b` $', '{c}'].join('')

    const rewritten = rewriteLiteral({ source, keyPath: ['title'], text })

    expect((await importedCopy(rewritten)).title).toBe(text)
  })

  test('Should give null for a leaf that is a function', () => {
    expect(
      rewriteLiteral({
        source: englishSource,
        keyPath: ['statusHints', 'already-arrived'],
        text: 'new'
      })
    ).toBeNull()
  })

  test('Should give null for a key path the source does not have', () => {
    expect(
      rewriteLiteral({
        source: englishSource,
        keyPath: ['missing'],
        text: 'new'
      })
    ).toBeNull()
  })
})

describe('#welshTextOf', () => {
  test('Should put the marker before the English text', () => {
    expect(welshTextOf('Has it arrived?')).toBe(
      '[Welsh needed] Has it arrived?'
    )
  })
})

describe('#rewriteLeaf', () => {
  test('Should set the English leaf to the new text and the Welsh leaf to the marker and the new English text', async () => {
    const rewritten = rewriteLeaf({
      englishSource,
      welshSource,
      keyPath: ['title'],
      text: 'Has it arrived?'
    })

    expect((await importedCopy(rewritten.englishSource)).title).toBe(
      'Has it arrived?'
    )
    expect((await importedCopy(rewritten.welshSource)).title).toBe(
      '[Welsh needed] Has it arrived?'
    )
  })

  test('Should give a reason when the Welsh leaf is a function', () => {
    const functionInWelsh = welshSource.replace(
      /title: '[^']*'/,
      'title: () => `x`'
    )

    expect(
      rewriteLeaf({
        englishSource,
        welshSource: functionInWelsh,
        keyPath: ['title'],
        text: 'new'
      })
    ).toEqual({ reason: 'welsh-not-literal' })
  })

  test('Should give a reason when the English leaf is not a literal', () => {
    const computedInEnglish = englishSource.replace(
      /title: '[^']*'/,
      "title: 'a' + 'b'"
    )

    expect(
      rewriteLeaf({
        englishSource: computedInEnglish,
        welshSource,
        keyPath: ['title'],
        text: 'new'
      })
    ).toEqual({ reason: 'english-not-literal' })
  })
})
