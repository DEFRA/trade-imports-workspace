import { describe, expect, test } from 'vitest'
import { traceOf } from '../../capture/trace-loads.js'
import {
  SUITE_PAGE_PATH,
  pageUrlOf,
  zipOfWalk
} from '../../test-support/recorded-suite.js'
import { useTempFiles } from '../../test-support/zip-file.js'
import { exportedPagesWithErrorStates } from './error-states.js'

const writeTempFile = useTempFiles('tim-error-states-')

const OWN_PAGE = 'page@own'
const OTHER_PAGE = 'page@other'

const exportedPage = {
  page: { id: 'origin', slug: 'origin' },
  fieldErrorKeys: [
    {
      field: 'notes',
      situation: 'required',
      message: 'Enter notes',
      copyKey: 'notes'
    }
  ],
  rulesNotModelled: []
}

const errorSummaryOf = (...messages) =>
  `<main><div class="govuk-error-summary"><ul class="govuk-error-summary__list">${messages
    .map((message) => `<li><a href="#notes">${message}</a></li>`)
    .join('')}</ul></div></main>`

const errorLoad = ({ time, messages, page }) => ({
  path: pageUrlOf('origin'),
  method: 'POST',
  html: errorSummaryOf(...messages),
  time,
  page
})

const frame = ({ time, image, page }) => ({ time, image, page })

const tracesOf = (...walks) =>
  walks.map((walk, index) => {
    const file = writeTempFile(`trace-${index}.zip`, zipOfWalk(walk))
    return { file, ...traceOf(file) }
  })

const withErrorStates = ({ traces, log }) =>
  exportedPagesWithErrorStates({
    exportedPages: [exportedPage],
    traces,
    pagePath: SUITE_PAGE_PATH,
    log
  })[0]

describe('exportedPagesWithErrorStates', () => {
  test('keeps one error state for each distinct list of messages, with the last frame before the next action on its page', () => {
    const traces = tracesOf({
      page: OWN_PAGE,
      loads: [
        errorLoad({ time: 10, messages: ['Enter notes'] }),
        errorLoad({ time: 20, messages: ['Enter notes'] }),
        errorLoad({ time: 30, messages: ['Too long for us'] })
      ],
      frames: [
        frame({ time: 11, image: 'first-shows-errors' }),
        frame({ time: 12, image: 'last-before-fill' }),
        frame({ time: 14, image: 'after-fill' }),
        frame({ time: 32, image: 'second-shows-errors' })
      ],
      actions: [{ time: 13, method: 'fill' }]
    })

    const { errorStates, rulesNotModelled } = withErrorStates({ traces })

    expect(errorStates).toEqual([
      {
        messages: [{ text: 'Enter notes', copyKey: 'notes' }],
        picture: {
          fileName: 'origin-1.jpeg',
          image: Buffer.from('last-before-fill')
        }
      },
      {
        messages: [{ text: 'Too long for us', copyKey: null }],
        picture: {
          fileName: 'origin-2.jpeg',
          image: Buffer.from('second-shows-errors')
        }
      }
    ])
    expect(rulesNotModelled).toEqual([
      { copyKey: null, message: 'Too long for us' }
    ])
  })

  test("pictures an error state with its own page's last frame before that page's next action or load, ignoring another page's frames, actions and loads", () => {
    const traces = tracesOf({
      page: OWN_PAGE,
      loads: [
        errorLoad({ time: 10, messages: ['Enter notes'] }),
        {
          path: pageUrlOf('origin'),
          html: '<main></main>',
          time: 14,
          page: OTHER_PAGE
        }
      ],
      frames: [
        frame({ time: 11, image: 'early' }),
        frame({ time: 12, image: 'other-page', page: OTHER_PAGE }),
        frame({ time: 15, image: 'last-before-own-action' }),
        frame({ time: 15.5, image: 'other-page-late', page: OTHER_PAGE }),
        frame({ time: 17, image: 'after-own-action' })
      ],
      actions: [
        { time: 13, method: 'click', page: OTHER_PAGE },
        { time: 16, method: 'fill' }
      ]
    })

    const { errorStates } = withErrorStates({ traces })

    expect(errorStates[0].picture.image).toEqual(
      Buffer.from('last-before-own-action')
    )
  })

  test('keeps a state with no picture, and logs the page and trace file, when no frame of its page fits', () => {
    const traces = tracesOf({
      page: OWN_PAGE,
      loads: [errorLoad({ time: 10, messages: ['Enter notes'] })],
      frames: [frame({ time: 12, image: 'other-page', page: OTHER_PAGE })]
    })
    const logged = []

    const { errorStates } = withErrorStates({
      traces,
      log: (message, details) => logged.push({ message, details })
    })

    expect(errorStates).toEqual([
      {
        messages: [{ text: 'Enter notes', copyKey: 'notes' }],
        picture: null
      }
    ])
    expect(logged).toEqual([
      {
        message:
          'Kept an error state without a picture, no frame of its page fits',
        details: { page: 'origin', traceFile: traces[0].file }
      }
    ])
  })

  test('gives a page the traces show no error summary for no error states and the rules it had', () => {
    const traces = tracesOf({
      page: OWN_PAGE,
      loads: [
        { path: pageUrlOf('origin'), html: '<main><h1>Origin</h1></main>' }
      ]
    })

    expect(withErrorStates({ traces })).toEqual({
      ...exportedPage,
      errorStates: []
    })
  })

  test('matches a template rule to its copy key and adds no second entry for it', () => {
    const templateRule = {
      copyKey: 'countryBlocked',
      message: '{{ country }} cannot be notified from here'
    }
    const traces = tracesOf({
      page: OWN_PAGE,
      loads: [
        errorLoad({
          time: 10,
          messages: ['Spain cannot be notified from here']
        })
      ],
      frames: [frame({ time: 11, image: 'shows-errors' })]
    })

    const page = exportedPagesWithErrorStates({
      exportedPages: [{ ...exportedPage, rulesNotModelled: [templateRule] }],
      traces,
      pagePath: SUITE_PAGE_PATH
    })[0]

    expect(page.errorStates[0].messages).toEqual([
      { text: 'Spain cannot be notified from here', copyKey: 'countryBlocked' }
    ])
    expect(page.rulesNotModelled).toEqual([templateRule])
  })
})
