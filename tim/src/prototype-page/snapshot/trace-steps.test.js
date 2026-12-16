import { describe, expect, test } from 'vitest'
import { stepsOf } from './trace-steps.js'

const pagePath = '/demo/notifications/{journeyId}/{slug}'
const pages = [
  { id: 'arrival-status', slug: 'arrival-status' },
  { id: 'origin', slug: 'origin' },
  { id: 'arrival-date', slug: 'arrival-date' }
]
const urlOf = (slug, query = '') =>
  `http://localhost:3053/demo/notifications/J-1/${slug}${query}`

const submission = ({ slug, formBody, location, query }) => ({
  url: urlOf(slug, query),
  method: 'POST',
  status: 302,
  location,
  formBody,
  html: null
})

const acceptedSubmission = submission({
  slug: 'arrival-status',
  formBody: 'arrival-status=arrived',
  location: '/demo/notifications/J-1/origin'
})
const acceptedStep = {
  pageId: 'arrival-status',
  formBody: 'arrival-status=arrived',
  nextPageId: 'origin'
}

describe('stepsOf', () => {
  test('gives the page, form and next page of each accepted submission, across traces in order', () => {
    const steps = stepsOf({
      pages,
      pagePath,
      loadsOfEachTrace: [
        [
          submission({
            slug: 'arrival-status',
            formBody: 'arrival-status=arrived',
            location: '/demo/notifications/J-1/origin'
          })
        ],
        [
          submission({
            slug: 'arrival-status',
            formBody: 'arrival-status=not-arrived',
            location: '/demo/notifications/J-1/arrival-date'
          })
        ]
      ]
    })

    expect(steps).toEqual([
      {
        pageId: 'arrival-status',
        formBody: 'arrival-status=arrived',
        nextPageId: 'origin'
      },
      {
        pageId: 'arrival-status',
        formBody: 'arrival-status=not-arrived',
        nextPageId: 'arrival-date'
      }
    ])
  })

  test('gives the next page at a named page address', () => {
    const steps = stepsOf({
      pages: [...pages, { id: 'hub', slug: 'hub' }],
      pagePath,
      pageAddresses: { hub: '/demo/notifications/{journeyId}' },
      loadsOfEachTrace: [
        [
          submission({
            slug: 'arrival-status',
            formBody: 'arrival-status=arrived',
            location: '/demo/notifications/J-1'
          })
        ]
      ]
    })

    expect(steps).toEqual([
      {
        pageId: 'arrival-status',
        formBody: 'arrival-status=arrived',
        nextPageId: 'hub'
      }
    ])
  })

  test('leaves out a submission the server answered with the page again', () => {
    const steps = stepsOf({
      pages,
      pagePath,
      loadsOfEachTrace: [
        [
          {
            ...submission({
              slug: 'origin',
              formBody: 'country=',
              location: null
            }),
            status: 200,
            html: '<main></main>'
          }
        ]
      ]
    })

    expect(steps).toEqual([])
  })

  test('keeps only the accepted submission when the trace also holds a Change link submission', () => {
    const steps = stepsOf({
      pages,
      pagePath,
      loadsOfEachTrace: [
        [
          submission({
            slug: 'origin',
            query: '?change=true',
            formBody: 'country=ES',
            location: '/demo/notifications/J-1/arrival-status'
          }),
          acceptedSubmission
        ]
      ]
    })

    expect(steps).toEqual([acceptedStep])
  })

  test('keeps only the accepted submission when the trace also holds one that left the journey', () => {
    const steps = stepsOf({
      pages,
      pagePath,
      loadsOfEachTrace: [
        [
          submission({
            slug: 'origin',
            formBody: 'country=ES',
            location: '/somewhere-else'
          }),
          acceptedSubmission
        ]
      ]
    })

    expect(steps).toEqual([acceptedStep])
  })
})
