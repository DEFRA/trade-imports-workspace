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

  describe('with the journey record', () => {
    const record = {
      pages: {
        'country-page': { realPageId: 'originCountry' },
        commodities: { realPageId: 'commodities' }
      }
    }
    const journeyPages = [
      { id: 'country-page', next: 'years-juggling' },
      { id: 'years-juggling', next: 'commodities' },
      { id: 'commodities' }
    ]
    const mappedWithRecord = (pages) =>
      mapHandedOverPages({
        pages,
        inventory,
        pagePath,
        record,
        journeyPages
      }).map(({ pageId, realPageId, realUrlPattern }) => ({
        pageId,
        realPageId,
        realUrlPattern
      }))

    test('pairs a recorded page whose id differs from its real page id with the real page the record names, with its address pattern', () => {
      const [pair] = mappedWithRecord([
        { id: 'country-page', frozenUrl: '/handoffs/j/2026-10-23/country-page' }
      ])

      expect(pair.realPageId).toBe('originCountry')
      expect(
        new RegExp(pair.realUrlPattern).test('/notifications/GBN-1/origin')
      ).toBe(true)
    })

    test('pairs a page the record does not list with the real page of the page it follows', () => {
      expect(
        mappedWithRecord([
          {
            id: 'years-juggling',
            frozenUrl: '/handoffs/j/2026-10-23/years-juggling'
          }
        ]).map(({ pageId, realPageId }) => ({ pageId, realPageId }))
      ).toEqual([{ pageId: 'years-juggling', realPageId: 'originCountry' }])
    })

    test('pairs a page after a chain of unrecorded pages with the real page of the nearest recorded page', () => {
      const chainedPages = [
        { id: 'country-page', next: 'first-new' },
        { id: 'first-new', next: 'second-new' },
        { id: 'second-new' }
      ]

      const [pair] = mapHandedOverPages({
        pages: [
          { id: 'second-new', frozenUrl: '/handoffs/j/2026-10-23/second-new' }
        ],
        inventory,
        pagePath,
        record,
        journeyPages: chainedPages
      })

      expect({
        realPageId: pair.realPageId,
        matchesOriginUrl: new RegExp(pair.realUrlPattern).test(
          '/notifications/GBN-1/origin'
        )
      }).toEqual({ realPageId: 'originCountry', matchesOriginUrl: true })
    })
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
