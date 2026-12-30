import { describe, expect, test } from 'vitest'
import { traceOf } from '../../capture/trace-loads.js'
import {
  SUITE_PAGE_PATH,
  pageUrlOf,
  zipOfWalk
} from '../../test-support/recorded-suite.js'
import { useTempFiles } from '../../test-support/zip-file.js'
import { pagePatternsOf } from './page-patterns.js'
import { exportedPagesWithPictures } from './page-pictures.js'

const writeTempFile = useTempFiles('tim-page-pictures-')

const OWN_PAGE = 'page@own'
const OTHER_PAGE = 'page@other'

const exportedPage = { page: { id: 'origin', slug: 'origin' } }

const load = ({ time, html = '<main><h1>Origin</h1></main>' }) => ({
  path: pageUrlOf('origin'),
  html,
  time,
  page: OWN_PAGE
})

const errorLoad = ({ time }) =>
  load({
    time,
    html: '<main><div class="govuk-error-summary"><ul class="govuk-error-summary__list"><li><a href="#notes">Enter notes</a></li></ul></div></main>'
  })

const frame = ({ time, image, page }) => ({ time, image, page })

const tracesOf = (walk) => {
  const file = writeTempFile(
    'trace-0.zip',
    zipOfWalk({ page: OWN_PAGE, ...walk })
  )
  return [{ file, ...traceOf(file) }]
}

const withPictures = ({ traces, log = () => {} }) =>
  exportedPagesWithPictures({
    exportedPages: [exportedPage],
    traces,
    patterns: pagePatternsOf({
      pages: [exportedPage.page],
      pagePath: SUITE_PAGE_PATH,
      pageAddresses: {}
    }),
    log
  })[0]

describe('exportedPagesWithPictures', () => {
  test('keeps the frame of the last load with no error summary, ignoring a load that shows one', () => {
    const traces = tracesOf({
      loads: [
        load({ time: 10 }),
        errorLoad({ time: 20 }),
        load({ time: 30 }),
        errorLoad({ time: 40 })
      ],
      frames: [
        frame({ time: 11, image: 'first-clean' }),
        frame({ time: 21, image: 'shows-errors' }),
        frame({ time: 31, image: 'last-clean' }),
        frame({ time: 41, image: 'last-shows-errors' })
      ]
    })

    const { picture } = withPictures({ traces })

    expect(picture).toEqual({
      fileName: 'origin-page.jpeg',
      image: Buffer.from('last-clean')
    })
  })

  const expectNoPictureLogged = ({ loads, frames }) => {
    const traces = tracesOf({ loads, frames })
    const logged = []

    const { picture } = withPictures({
      traces,
      log: (message, details) => logged.push({ message, details })
    })

    expect({ picture, logged }).toEqual({
      picture: null,
      logged: [
        {
          message: 'Kept a page without a picture, no frame of its page fits',
          details: { page: 'origin', traceFile: traces[0].file }
        }
      ]
    })
  }

  test('keeps no picture, and logs the page and trace file, when no frame of a clean load fits', () => {
    expectNoPictureLogged({
      loads: [load({ time: 10 })],
      frames: [frame({ time: 12, image: 'other-page', page: OTHER_PAGE })]
    })
  })

  test('keeps no picture, and logs the page and trace file, when its last clean load has no frame though an earlier one has', () => {
    expectNoPictureLogged({
      loads: [load({ time: 10 }), load({ time: 30 })],
      frames: [
        frame({ time: 11, image: 'earlier-clean' }),
        frame({ time: 32, image: 'other-page', page: OTHER_PAGE })
      ]
    })
  })

  test('keeps no picture, and logs nothing, for a page the tests never rendered', () => {
    const traces = tracesOf({ loads: [errorLoad({ time: 10 })] })
    const logged = []

    const { picture } = withPictures({
      traces,
      log: (message) => logged.push(message)
    })

    expect(picture).toBeNull()
    expect(logged).toEqual([])
  })
})
