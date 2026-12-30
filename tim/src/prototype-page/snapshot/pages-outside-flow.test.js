import { describe, expect, test } from 'vitest'
import {
  pageUrlOf,
  SUITE_DASHBOARD_PATH,
  SUITE_ORIGIN,
  SUITE_PAGE_PATH
} from '../../test-support/recorded-suite.js'
import { pagesOutsideFlowOf } from './pages-outside-flow.js'

const flowPages = [
  { id: 'arrival-status', slug: 'arrival-status' },
  { id: 'origin', slug: 'origin' }
]
const pageAddresses = { dashboard: SUITE_DASHBOARD_PATH }
const WITH_NO_ERRORS = '<main><h1>A page</h1></main>'
const WITH_ERROR_SUMMARY =
  '<main><div class="govuk-error-summary">Select one</div></main>'

const loadAt = (
  path,
  { method = 'GET', status = 200, html = WITH_NO_ERRORS } = {}
) => ({
  url: `${SUITE_ORIGIN}${path}`,
  method,
  status,
  location: null,
  formBody: null,
  html
})

const outsideFlowOf = (loads, addresses = pageAddresses) => {
  const logged = []
  const pages = pagesOutsideFlowOf({
    loads,
    flowPages,
    pagePath: SUITE_PAGE_PATH,
    pageAddresses: addresses,
    log: (message, details) => logged.push([message, details])
  })
  return { pages, logged }
}

describe('#pagesOutsideFlowOf', () => {
  test('gives the named page and the page under the page path that the traces rendered, once each, in trace order', () => {
    const { pages } = outsideFlowOf([
      loadAt(SUITE_DASHBOARD_PATH),
      loadAt(pageUrlOf('origin')),
      loadAt(pageUrlOf('consignor-edit')),
      loadAt(pageUrlOf('consignor-edit')),
      loadAt(pageUrlOf('contact-edit'), { html: WITH_ERROR_SUMMARY }),
      loadAt(pageUrlOf('missing'), { status: 404 }),
      loadAt(pageUrlOf('posted-only'), { method: 'POST' }),
      loadAt('/sign-in')
    ])

    expect(pages).toEqual([
      { id: 'dashboard' },
      { id: 'consignor-edit', slug: 'consignor-edit' }
    ])
  })

  test('gives one page, named by its address template, for two loads of it at different record ids', () => {
    const { pages } = outsideFlowOf(
      [
        loadAt(pageUrlOf('documents/record-1/delete')),
        loadAt(pageUrlOf('documents/record-2/delete'))
      ],
      {
        ...pageAddresses,
        'documents-delete':
          '/demo-set/notifications/{journeyId}/documents/{recordId}/delete'
      }
    )

    expect(pages).toEqual([{ id: 'documents-delete' }])
  })

  test('makes a page id from a slug by lower-casing it and turning every run of other characters into a hyphen', () => {
    const { pages } = outsideFlowOf([loadAt(pageUrlOf('Consignor_Edit/2'))])

    expect(pages).toEqual([
      { id: 'consignor-edit-2', slug: 'Consignor_Edit/2' }
    ])
  })

  test('leaves out a page whose derived id is already a flow page id, and logs it with its path', () => {
    const { pages, logged } = outsideFlowOf([loadAt(pageUrlOf('Origin'))])

    expect({ pages, logged }).toEqual({
      pages: [],
      logged: [
        [
          'Left out a page whose id is already a page id',
          { page: 'origin', path: pageUrlOf('Origin') }
        ]
      ]
    })
  })
})
