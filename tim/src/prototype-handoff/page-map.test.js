import { describe, test, expect } from 'vitest'
import { mapHandedOverPages } from './page-map.js'

const inventory = [
  { id: 'originCountry', slug: 'origin' },
  { id: 'commodities', slug: 'commodities' }
]
const pagePath = '/notifications/{journeyId}/{slug}'

const mapped = (pages) =>
  mapHandedOverPages({ pages, inventory, pagePath }).map(
    ({ pageId, realPageId }) => ({ pageId, realPageId })
  )

describe('mapHandedOverPages', () => {
  test('pairs a page whose id is a real page id', () => {
    expect(
      mapped([
        { id: 'commodities', frozenUrl: '/handoffs/j/2026-10-23/commodities' }
      ])
    ).toEqual([{ pageId: 'commodities', realPageId: 'commodities' }])
  })

  test('pairs a page whose id is a real page slug', () => {
    expect(
      mapped([{ id: 'origin', frozenUrl: '/handoffs/j/2026-10-23/origin' }])
    ).toEqual([{ pageId: 'origin', realPageId: 'originCountry' }])
  })

  test('pairs a page whose id differs but whose frozen address ends in a real page slug', () => {
    expect(
      mapped([
        { id: 'country-page', frozenUrl: '/handoffs/j/2026-10-23/origin' }
      ])
    ).toEqual([{ pageId: 'country-page', realPageId: 'originCountry' }])
  })

  test('lists a page with no real page, with none', () => {
    expect(
      mapped([
        {
          id: 'years-juggling',
          frozenUrl: '/handoffs/j/2026-10-23/years-juggling'
        }
      ])
    ).toEqual([{ pageId: 'years-juggling', realPageId: null }])
  })

  test('gives the pattern that matches the real page URL and no other', () => {
    const [{ realUrlPattern }] = mapHandedOverPages({
      pages: [{ id: 'origin', frozenUrl: '/handoffs/j/2026-10-23/origin' }],
      inventory,
      pagePath
    })

    expect([
      new RegExp(realUrlPattern).test('/notifications/GBN-1/origin'),
      new RegExp(realUrlPattern).test('/notifications/GBN-1/commodities')
    ]).toEqual([true, false])
  })
})
