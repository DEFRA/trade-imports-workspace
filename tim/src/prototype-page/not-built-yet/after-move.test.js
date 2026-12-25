import { describe, expect, test } from 'vitest'
import { builtDifferentlyOf, builtItemsOf } from './after-move.js'

const recordWith = (pages) => ({
  pages: Object.fromEntries(
    Object.entries(pages).map(([page, requirements]) => [
      page,
      { requirements }
    ])
  )
})

const originRequirement = { id: 'REQ-1', title: 'Origin' }
const crossingRequirement = { id: 'REQ-2', title: 'Crossing' }

const headingChange = {
  kind: 'changed-string',
  page: 'origin',
  where: 'heading',
  from: 'Old',
  to: 'Mine',
  requirements: [originRequirement]
}

const bothPages = recordWith({
  origin: [originRequirement],
  crossing: [crossingRequirement]
})

describe('#builtItemsOf', () => {
  test('gives an item the new list no longer holds, on a page both snapshots have', () => {
    expect(
      builtItemsOf({
        oldItems: [headingChange],
        newItems: [],
        newRecord: bothPages
      })
    ).toEqual([headingChange])
  })

  test('gives nothing for an item still listed with different real words', () => {
    expect(
      builtItemsOf({
        oldItems: [headingChange],
        newItems: [{ ...headingChange, from: 'Newer' }],
        newRecord: bothPages
      })
    ).toEqual([])
  })

  test('treats items that differ only in copy key or requirements as the same item', () => {
    expect(
      builtItemsOf({
        oldItems: [headingChange],
        newItems: [{ ...headingChange, copyKey: 'title', requirements: [] }],
        newRecord: bothPages
      })
    ).toEqual([])
  })

  test.each([
    ['kind', { kind: 'new-field' }],
    ['page', { page: 'crossing' }],
    ['field', { field: 'region' }],
    ['option', { option: 'kg' }],
    ['place', { where: 'hint' }]
  ])('treats an item that differs in its %s as another item', (_, change) => {
    expect(
      builtItemsOf({
        oldItems: [headingChange],
        newItems: [{ ...headingChange, ...change }],
        newRecord: bothPages
      })
    ).toEqual([headingChange])
  })

  test('gives nothing for items on a page the new snapshot has not got, whatever the new list holds for it', () => {
    const oldItems = [
      { ...headingChange, page: 'crossing' },
      { kind: 'new-field', page: 'crossing', field: 'mode' },
      { kind: 'new-option', page: 'crossing', field: 'mode', option: 'road' }
    ]

    expect(
      builtItemsOf({
        oldItems,
        newItems: [{ kind: 'new-page', page: 'crossing', requirements: [] }],
        newRecord: recordWith({ origin: [originRequirement] })
      })
    ).toEqual([])
  })

  test('gives a removed page only when the new snapshot has removed it too', () => {
    const removedPage = { kind: 'removed-page', page: 'crossing' }

    expect(
      builtItemsOf({
        oldItems: [removedPage],
        newItems: [],
        newRecord: recordWith({ origin: [] })
      })
    ).toEqual([removedPage])
    expect(
      builtItemsOf({
        oldItems: [removedPage],
        newItems: [],
        newRecord: bothPages
      })
    ).toEqual([])
  })

  test('gives an option item only when the new list does not name its whole field as new', () => {
    const options = [
      { kind: 'new-option', page: 'origin', field: 'unit', option: 'kg' },
      { kind: 'removed-option', page: 'origin', field: 'unit', option: 'lb' }
    ]

    expect(
      builtItemsOf({
        oldItems: options,
        newItems: [{ kind: 'new-field', page: 'origin', field: 'unit' }],
        newRecord: bothPages
      })
    ).toEqual([])
    expect(
      builtItemsOf({ oldItems: options, newItems: [], newRecord: bothPages })
    ).toEqual(options)
  })
})

describe('#builtDifferentlyOf', () => {
  test('gives a clash on a page the new snapshot has with its requirements from the new record', () => {
    expect(
      builtDifferentlyOf({
        clashes: [{ pageId: 'origin', where: 'heading', kind: 'bothChanged' }],
        oldRecord: recordWith({ origin: [{ id: 'OLD', title: 'Old' }] }),
        newRecord: bothPages
      })
    ).toEqual([
      {
        page: 'origin',
        where: 'heading',
        kind: 'bothChanged',
        requirements: [originRequirement]
      }
    ])
  })

  test('gives a gone page clash with its requirements from the old record', () => {
    expect(
      builtDifferentlyOf({
        clashes: [{ pageId: 'crossing', where: 'page', kind: 'gone' }],
        oldRecord: bothPages,
        newRecord: recordWith({ origin: [originRequirement] })
      })
    ).toEqual([
      {
        page: 'crossing',
        where: 'page',
        kind: 'gone',
        requirements: [crossingRequirement]
      }
    ])
  })

  test('gives a journey.yaml clash with no page and no requirements', () => {
    expect(
      builtDifferentlyOf({
        clashes: [{ where: 'pages', kind: 'bothChanged' }],
        oldRecord: bothPages,
        newRecord: bothPages
      })
    ).toEqual([{ where: 'pages', kind: 'bothChanged', requirements: [] }])
  })
})
