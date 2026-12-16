import { describe, expect, test } from 'vitest'
import { pageIdAt, pagePatternsOf } from './page-patterns.js'

const pagePath = '/demo/notifications/{journeyId}/{slug}'
const pages = [
  { id: 'origin', slug: 'origin' },
  { id: 'hub', slug: '' }
]
const pageAddresses = { hub: '/demo/notifications/{journeyId}' }

describe('pageIdAt', () => {
  test('gives the page a URL is served at, with a named address and a slug each matched', () => {
    const patterns = pagePatternsOf({ pages, pagePath, pageAddresses })

    expect(
      pageIdAt({
        url: 'http://localhost:3053/demo/notifications/J-1/origin?x=1',
        patterns
      })
    ).toBe('origin')
    expect(
      pageIdAt({
        url: 'http://localhost:3053/demo/notifications/J-1',
        patterns
      })
    ).toBe('hub')
  })

  test('gives nothing for a URL no page is served at', () => {
    const patterns = pagePatternsOf({ pages, pagePath, pageAddresses })

    expect(
      pageIdAt({ url: 'http://localhost:3053/elsewhere', patterns })
    ).toBeUndefined()
  })
})
