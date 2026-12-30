import { describe, expect, test } from 'vitest'
import { frameOfLoad } from './frame-window.js'

const OWN_PAGE = 'page@own'
const OTHER_PAGE = 'page@other'

const load = { time: 10, page: OWN_PAGE }

const frame = ({ time, image, page = OWN_PAGE }) => ({
  time,
  image: Buffer.from(image),
  page
})

describe('frameOfLoad', () => {
  test("gives the page's last frame before its next action, ignoring another page's frames, actions and loads", () => {
    const trace = {
      loads: [load, { time: 14, page: OTHER_PAGE }],
      frames: [
        frame({ time: 11, image: 'early' }),
        frame({ time: 12, image: 'other-page', page: OTHER_PAGE }),
        frame({ time: 15, image: 'last-before-own-action' }),
        frame({ time: 15.5, image: 'other-page-late', page: OTHER_PAGE }),
        frame({ time: 17, image: 'after-own-action' })
      ],
      actions: [
        { time: 13, method: 'click', page: OTHER_PAGE },
        { time: 16, method: 'fill', page: OWN_PAGE }
      ]
    }

    expect(frameOfLoad({ load, trace }).image).toEqual(
      Buffer.from('last-before-own-action')
    )
  })

  test("ends at the page's next load", () => {
    const trace = {
      loads: [load, { time: 20, page: OWN_PAGE }],
      frames: [
        frame({ time: 12, image: 'before-next-load' }),
        frame({ time: 21, image: 'after-next-load' })
      ],
      actions: []
    }

    expect(frameOfLoad({ load, trace }).image).toEqual(
      Buffer.from('before-next-load')
    )
  })

  test('ignores an action that does not change the page', () => {
    const trace = {
      loads: [load],
      frames: [
        frame({ time: 12, image: 'before-hover' }),
        frame({ time: 14, image: 'after-hover' })
      ],
      actions: [{ time: 13, method: 'hover', page: OWN_PAGE }]
    }

    expect(frameOfLoad({ load, trace }).image).toEqual(
      Buffer.from('after-hover')
    )
  })

  test('gives nothing when no frame of the page fits', () => {
    const trace = {
      loads: [load],
      frames: [frame({ time: 12, image: 'other-page', page: OTHER_PAGE })],
      actions: []
    }

    expect(frameOfLoad({ load, trace })).toBeUndefined()
  })

  test('gives nothing for a load with no time or page', () => {
    const trace = {
      loads: [],
      frames: [frame({ time: 12, image: 'any' })],
      actions: []
    }

    expect(
      frameOfLoad({ load: { time: null, page: OWN_PAGE }, trace })
    ).toBeUndefined()
  })
})
