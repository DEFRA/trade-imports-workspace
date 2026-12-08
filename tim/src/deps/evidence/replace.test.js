import { describe, expect, test } from 'vitest'
import { TimError } from '../../errors.js'
import {
  evidenceRowIndexOf,
  hitsBeforeKeptFrom,
  replacedRowIndexOf,
  rowsWithEvidenceRow
} from './replace.js'

const ROWS = [
  { item: 'Rename foo', pattern: 'foo', hitsBefore: 3 },
  { item: 'New option', pattern: null, hitsBefore: null },
  { item: 'Rename foo', pattern: 'fooBar', hitsBefore: 1 }
]

describe('#evidenceRowIndexOf', () => {
  test('Should find the first row for the item when no pattern is given', () => {
    expect(evidenceRowIndexOf(ROWS, { item: 'Rename foo' })).toBe(0)
  })

  test('Should find the row with the same item and pattern', () => {
    expect(
      evidenceRowIndexOf(ROWS, { item: 'Rename foo', pattern: 'fooBar' })
    ).toBe(2)
  })

  test('Should match a row with no pattern to a null pattern', () => {
    expect(
      evidenceRowIndexOf(ROWS, { item: 'New option', pattern: null })
    ).toBe(1)
  })

  test('Should give -1 when no row has the item and pattern', () => {
    expect(
      evidenceRowIndexOf(ROWS, { item: 'New option', pattern: 'option' })
    ).toBe(-1)
  })
})

describe('#replacedRowIndexOf', () => {
  test('Should refuse an item no row covers, naming where it looked', () => {
    expect(() => replacedRowIndexOf(ROWS, 'Missing', 'eslint 10.0.0')).toThrow(
      new TimError(
        'NOT_FOUND',
        `Can't find an evidence row for "Missing" in eslint 10.0.0. Give the item exactly as its row has it, or leave out --replace to add a row.`
      )
    )
  })
})

describe('#hitsBeforeKeptFrom', () => {
  test('Should keep the hits before when the pattern is the same', () => {
    expect(hitsBeforeKeptFrom(ROWS[0], 'foo')).toBe(3)
  })

  test('Should keep nothing when the pattern differs', () => {
    expect(hitsBeforeKeptFrom(ROWS[0], 'bar')).toBeUndefined()
  })
})

describe('#rowsWithEvidenceRow', () => {
  test('Should add the row at the end when nothing is replaced', () => {
    expect(rowsWithEvidenceRow([ROWS[0]], ROWS[1], -1)).toEqual([
      ROWS[0],
      ROWS[1]
    ])
  })

  test('Should put the row in place of the one replaced', () => {
    expect(rowsWithEvidenceRow([ROWS[0], ROWS[1]], ROWS[2], 0)).toEqual([
      ROWS[2],
      ROWS[1]
    ])
  })
})
