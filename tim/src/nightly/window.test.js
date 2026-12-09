import { describe, test, expect } from 'vitest'
import { nightlyWindow } from '../test-support/nightly-workspace.js'
import { localIsoOf, nightlyWindowAt, parseLocalIso } from './window.js'

const LONDON = 'Europe/London'

const windowAt = (localTime, { window = nightlyWindow(), margin } = {}) =>
  nightlyWindowAt({
    window,
    now: parseLocalIso(localTime, LONDON),
    timeZone: LONDON,
    margin
  })

const stateOf = ({ open, opensAt, closesAt, minutesLeft, digestDate }) => ({
  open,
  opensAt,
  closesAt,
  minutesLeft,
  digestDate
})

describe('#nightlyWindowAt', () => {
  describe('on a weekday', () => {
    test('Should be open late on Tuesday evening, closing at 07:00 on Wednesday', () => {
      expect(stateOf(windowAt('2026-12-08T23:15'))).toEqual({
        open: true,
        opensAt: null,
        closesAt: '2026-12-09T07:00:00+00:00',
        minutesLeft: 465,
        digestDate: '2026-12-09'
      })
    })

    test('Should be open from 21:00 exactly', () => {
      expect(stateOf(windowAt('2026-12-08T21:00'))).toEqual({
        open: true,
        opensAt: null,
        closesAt: '2026-12-09T07:00:00+00:00',
        minutesLeft: 600,
        digestDate: '2026-12-09'
      })
    })

    test('Should be closed on Tuesday afternoon, opening at 21:00 that day, with the digest dated Wednesday', () => {
      expect(stateOf(windowAt('2026-12-08T14:00'))).toEqual({
        open: false,
        opensAt: '2026-12-08T21:00:00+00:00',
        closesAt: '2026-12-09T07:00:00+00:00',
        minutesLeft: 0,
        digestDate: '2026-12-09'
      })
    })

    test('Should say the window open on Wednesday morning opened at 21:00 on Tuesday', () => {
      expect(windowAt('2026-12-09T00:30').openedAt).toBe(
        '2026-12-08T21:00:00+00:00'
      )
    })

    test('Should give no opening time when the window is closed', () => {
      expect(windowAt('2026-12-08T14:00').openedAt).toBeNull()
    })

    test('Should date the digest today when closed on Tuesday morning before midday', () => {
      expect(windowAt('2026-12-08T11:59').digestDate).toBe('2026-12-08')
    })

    test('Should date the digest for the next window from midday on Tuesday', () => {
      expect(windowAt('2026-12-08T12:00').digestDate).toBe('2026-12-09')
    })

    test('Should stay open across midnight into Wednesday morning', () => {
      expect(stateOf(windowAt('2026-12-09T00:30'))).toEqual({
        open: true,
        opensAt: null,
        closesAt: '2026-12-09T07:00:00+00:00',
        minutesLeft: 390,
        digestDate: '2026-12-09'
      })
    })

    test('Should close at 07:00 on Friday after Thursday night', () => {
      expect(stateOf(windowAt('2026-12-11T07:00'))).toEqual({
        open: false,
        opensAt: '2026-12-11T21:00:00+00:00',
        closesAt: '2026-12-14T07:00:00+00:00',
        minutesLeft: 0,
        digestDate: '2026-12-11'
      })
    })
  })

  describe('at the weekend', () => {
    test('Should be closed at 20:59 on Friday, opening at 21:00 until Monday, with the digest dated Monday', () => {
      expect(stateOf(windowAt('2026-12-11T20:59'))).toEqual({
        open: false,
        opensAt: '2026-12-11T21:00:00+00:00',
        closesAt: '2026-12-14T07:00:00+00:00',
        minutesLeft: 0,
        digestDate: '2026-12-14'
      })
    })

    test('Should stay open from Friday evening to 07:00 on Monday', () => {
      expect(stateOf(windowAt('2026-12-11T21:00'))).toEqual({
        open: true,
        opensAt: null,
        closesAt: '2026-12-14T07:00:00+00:00',
        minutesLeft: 3480,
        digestDate: '2026-12-14'
      })
    })

    test('Should be open at midday on Saturday', () => {
      expect(stateOf(windowAt('2026-12-12T12:00'))).toEqual({
        open: true,
        opensAt: null,
        closesAt: '2026-12-14T07:00:00+00:00',
        minutesLeft: 2580,
        digestDate: '2026-12-14'
      })
    })

    test('Should say the window open on Saturday opened at 21:00 on Friday', () => {
      expect(windowAt('2026-12-12T12:00').openedAt).toBe(
        '2026-12-11T21:00:00+00:00'
      )
    })

    test('Should be open late on Sunday night', () => {
      expect(stateOf(windowAt('2026-12-13T23:00'))).toEqual({
        open: true,
        opensAt: null,
        closesAt: '2026-12-14T07:00:00+00:00',
        minutesLeft: 480,
        digestDate: '2026-12-14'
      })
    })

    test('Should be open at 06:59 on Monday with one minute left', () => {
      expect(stateOf(windowAt('2026-12-14T06:59'))).toEqual({
        open: true,
        opensAt: null,
        closesAt: '2026-12-14T07:00:00+00:00',
        minutesLeft: 1,
        digestDate: '2026-12-14'
      })
    })

    test('Should be closed at 07:00 on Monday until 21:00 that day', () => {
      expect(stateOf(windowAt('2026-12-14T07:00'))).toEqual({
        open: false,
        opensAt: '2026-12-14T21:00:00+00:00',
        closesAt: '2026-12-15T07:00:00+00:00',
        minutesLeft: 0,
        digestDate: '2026-12-14'
      })
    })

    test('Should be closed at midday on Saturday when the window does not cover weekends', () => {
      const window = nightlyWindow({ weekends: false })

      expect(stateOf(windowAt('2026-12-12T12:00', { window }))).toEqual({
        open: false,
        opensAt: '2026-12-12T21:00:00+00:00',
        closesAt: '2026-12-13T07:00:00+00:00',
        minutesLeft: 0,
        digestDate: '2026-12-13'
      })
    })
  })

  describe('with a margin', () => {
    test('Should have the margin when exactly that many minutes are left', () => {
      const result = windowAt('2026-12-14T06:20', { margin: 40 })

      expect([result.minutesLeft, result.margin, result.hasMargin]).toEqual([
        40,
        40,
        true
      ])
    })

    test('Should not have the margin when fewer minutes are left', () => {
      const result = windowAt('2026-12-14T06:21', { margin: 40 })

      expect([result.minutesLeft, result.margin, result.hasMargin]).toEqual([
        39,
        40,
        false
      ])
    })

    test('Should not have even a zero margin when the window is closed', () => {
      const result = windowAt('2026-12-14T12:00', { margin: 0 })

      expect(result.hasMargin).toBe(false)
    })

    test('Should give no margin answer when no margin is asked for', () => {
      const result = windowAt('2026-12-14T06:20')

      expect([result.margin, result.hasMargin]).toEqual([null, null])
    })
  })

  describe('across a clock change', () => {
    test('Should count the real minutes to Monday when the clocks go forward on Sunday', () => {
      expect(stateOf(windowAt('2026-03-29T00:30'))).toEqual({
        open: true,
        opensAt: null,
        closesAt: '2026-03-30T07:00:00+01:00',
        minutesLeft: 1770,
        digestDate: '2026-03-30'
      })
    })

    test('Should close at 07:00 summer time after a night the clocks go forward', () => {
      const window = nightlyWindow({ weekends: false })

      expect(stateOf(windowAt('2026-03-28T21:00', { window }))).toEqual({
        open: true,
        opensAt: null,
        closesAt: '2026-03-29T07:00:00+01:00',
        minutesLeft: 540,
        digestDate: '2026-03-29'
      })
    })

    test('Should close at 07:00 winter time after a night the clocks go back', () => {
      const window = nightlyWindow({ weekends: false })

      expect(stateOf(windowAt('2026-10-24T21:00', { window }))).toEqual({
        open: true,
        opensAt: null,
        closesAt: '2026-10-25T07:00:00+00:00',
        minutesLeft: 660,
        digestDate: '2026-10-25'
      })
    })
  })

  test('Should give the time now in local time with its offset', () => {
    const result = windowAt('2026-07-08T22:05')

    expect(result.now).toBe('2026-07-08T22:05:00+01:00')
  })
})

describe('#parseLocalIso', () => {
  test('Should read a time with no offset as local time in the zone', () => {
    expect(parseLocalIso('2026-07-08T22:05', LONDON).toISOString()).toBe(
      '2026-07-08T21:05:00.000Z'
    )
  })

  test('Should read a time with an offset as that instant', () => {
    expect(
      parseLocalIso('2026-07-08T22:05:30+02:00', LONDON).toISOString()
    ).toBe('2026-07-08T20:05:30.000Z')
  })

  test('Should refuse text that is not a date and time', () => {
    expect(() => parseLocalIso('tonight', LONDON)).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message:
          'tonight is not a date and time. Give one such as 2026-12-11T21:00.'
      })
    )
  })

  test('Should refuse a day that does not exist', () => {
    expect(() => parseLocalIso('2026-02-31T21:00', LONDON)).toThrow(
      expect.objectContaining({ code: 'USAGE' })
    )
  })
})

describe('#localIsoOf', () => {
  test('Should give a winter instant with a zero offset', () => {
    expect(localIsoOf(new Date('2026-12-14T07:00:00Z'), LONDON)).toBe(
      '2026-12-14T07:00:00+00:00'
    )
  })
})
