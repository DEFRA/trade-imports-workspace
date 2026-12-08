import { TimError } from '../errors.js'

const MINUTE_MS = 60_000
const FRIDAY = 5
const SATURDAY = 6
const SUNDAY = 0
const DAYS_LOOKED_BACK = 3
const DAYS_LOOKED_AHEAD = 7

/**
 * The time zone the machine's clock reads in: the `TZ` environment variable
 * when it is set, else the system's own.
 *
 * @returns {string} An IANA zone name, such as `Europe/London`
 */
export const machineTimeZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone

const wallClockOf = (instant, timeZone) => {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
  const parts = Object.fromEntries(
    formatter
      .formatToParts(instant)
      .filter(({ type }) => type !== 'literal')
      .map(({ type, value }) => [type, Number(value)])
  )
  const { year, month, day, hour, minute, second } = parts
  return { year, month, day, hour, minute, second }
}

const utcMillisOfWallClock = ({
  year,
  month,
  day,
  hour = 0,
  minute = 0,
  second = 0
}) => Date.UTC(year, month - 1, day, hour, minute, second)

const offsetMinutesAt = (instantMs, timeZone) =>
  Math.round(
    (utcMillisOfWallClock(wallClockOf(new Date(instantMs), timeZone)) -
      instantMs) /
      MINUTE_MS
  )

const instantOfWallClock = (wallClock, timeZone) => {
  const asIfUtc = utcMillisOfWallClock(wallClock)
  const firstGuess = asIfUtc - offsetMinutesAt(asIfUtc, timeZone) * MINUTE_MS
  return new Date(asIfUtc - offsetMinutesAt(firstGuess, timeZone) * MINUTE_MS)
}

const calendarDayAfter = ({ year, month, day }, days) => {
  const shifted = new Date(Date.UTC(year, month - 1, day + days))
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate()
  }
}

const weekdayOf = (calendarDay) =>
  new Date(utcMillisOfWallClock(calendarDay)).getUTCDay()

const twoDigits = (value) => String(value).padStart(2, '0')

const isoDateOf = ({ year, month, day }) =>
  `${year}-${twoDigits(month)}-${twoDigits(day)}`

const offsetText = (offsetMinutes) => {
  const sign = offsetMinutes < 0 ? '-' : '+'
  const size = Math.abs(offsetMinutes)
  return `${sign}${twoDigits(Math.floor(size / 60))}:${twoDigits(size % 60)}`
}

/**
 * The instant as local time in the zone, with its offset, such as
 * `2026-12-14T07:00:00+00:00`.
 *
 * @param {Date} instant
 * @param {string} timeZone
 * @returns {string}
 */
export const localIsoOf = (instant, timeZone) => {
  const wallClock = wallClockOf(instant, timeZone)
  const { hour, minute, second } = wallClock
  const offset = offsetMinutesAt(instant.getTime(), timeZone)
  return `${isoDateOf(wallClock)}T${twoDigits(hour)}:${twoDigits(minute)}:${twoDigits(second)}${offsetText(offset)}`
}

const LOCAL_ISO_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})?$/

/**
 * The instant an ISO date-time names. One with no offset is read as local
 * time in the zone.
 *
 * @param {string} text - Such as `2026-12-11T21:00` or `2026-12-11T21:00:00+00:00`
 * @param {string} timeZone
 * @returns {Date}
 * @throws {TimError} USAGE when the text is not an ISO date-time
 */
export const parseLocalIso = (text, timeZone) => {
  const match = LOCAL_ISO_PATTERN.exec(text)
  const refuse = () => {
    throw new TimError(
      'USAGE',
      `${text} is not a date and time. Give one such as 2026-12-11T21:00.`
    )
  }
  if (!match) return refuse()
  const [, year, month, day, hour, minute, second = '0', offset] = match
  const calendarDay = {
    year: Number(year),
    month: Number(month),
    day: Number(day)
  }
  const isRealDay =
    isoDateOf(calendarDayAfter(calendarDay, 0)) === isoDateOf(calendarDay)
  const isRealTime =
    Number(hour) <= 23 && Number(minute) <= 59 && Number(second) <= 59
  if (!isRealDay || !isRealTime) return refuse()
  const instant = offset
    ? new Date(text)
    : instantOfWallClock(
        {
          ...calendarDay,
          hour: Number(hour),
          minute: Number(minute),
          second: Number(second)
        },
        timeZone
      )
  return Number.isNaN(instant.getTime()) ? refuse() : instant
}

const clockTimeOf = (text) => {
  const [hour, minute] = text.split(':').map(Number)
  return { hour, minute }
}

const daysUntilClose = (weekday, { start, end, weekends }) => {
  const daysFromFridayToMonday = 3
  if (weekends && weekday === FRIDAY) return daysFromFridayToMonday
  return end <= start ? 1 : 0
}

const opensOn = (weekday, { weekends }) =>
  !(weekends && (weekday === SATURDAY || weekday === SUNDAY))

const openingStartingOn = (calendarDay, window, timeZone) => {
  const weekday = weekdayOf(calendarDay)
  if (!opensOn(weekday, window)) return null
  const closingDay = calendarDayAfter(
    calendarDay,
    daysUntilClose(weekday, window)
  )
  return {
    opensAt: instantOfWallClock(
      { ...calendarDay, ...clockTimeOf(window.start) },
      timeZone
    ),
    closesAt: instantOfWallClock(
      { ...closingDay, ...clockTimeOf(window.end) },
      timeZone
    )
  }
}

const openingsAround = (now, window, timeZone) => {
  const today = wallClockOf(now, timeZone)
  return Array.from(
    { length: DAYS_LOOKED_BACK + DAYS_LOOKED_AHEAD + 1 },
    (_, index) => calendarDayAfter(today, index - DAYS_LOOKED_BACK)
  )
    .map((calendarDay) => openingStartingOn(calendarDay, window, timeZone))
    .filter((opening) => opening !== null)
}

const contains = ({ opensAt, closesAt }, now) =>
  opensAt <= now && now < closesAt

const digestDateWhenClosed = (now, next, timeZone) => {
  const midday = 12
  const today = wallClockOf(now, timeZone)
  const digestDay =
    today.hour < midday ? today : wallClockOf(next.closesAt, timeZone)
  return isoDateOf(digestDay)
}

const hasMarginOf = (minutesLeft, margin) =>
  margin === null ? null : minutesLeft >= margin

/**
 * Where `now` falls in the nightly window. Outside the weekend the window
 * opens each day at `start` and closes at `end`, the next morning when `end`
 * is earlier than `start`. With `weekends`, Friday's window runs on to
 * Monday at `end`, so Saturday and Sunday have none of their own.
 * `digestDate` is the morning a run's digest is dated for: the day the open
 * window closes. When the window is closed it is today before midday, and
 * from midday the day the next window closes.
 *
 * @param {object} args
 * @param {{start: string, end: string, weekends: boolean}} args.window - Times as `HH:MM`
 * @param {Date} args.now
 * @param {string} args.timeZone - An IANA zone name
 * @param {number|null} [args.margin] - Minutes the caller needs left
 * @returns {{open: boolean, now: string, openedAt: string|null, opensAt: string|null, closesAt: string, minutesLeft: number, margin: number|null, hasMargin: boolean|null, digestDate: string, timeZone: string, window: object}}
 */
export const nightlyWindowAt = ({ window, now, timeZone, margin = null }) => {
  const openings = openingsAround(now, window, timeZone)
  const current = openings.find((opening) => contains(opening, now))
  const shared = {
    now: localIsoOf(now, timeZone),
    margin,
    timeZone,
    window
  }
  if (current) {
    const minutesLeft = Math.floor((current.closesAt - now) / MINUTE_MS)
    return {
      open: true,
      ...shared,
      openedAt: localIsoOf(current.opensAt, timeZone),
      opensAt: null,
      closesAt: localIsoOf(current.closesAt, timeZone),
      minutesLeft,
      hasMargin: hasMarginOf(minutesLeft, margin),
      digestDate: isoDateOf(wallClockOf(current.closesAt, timeZone))
    }
  }
  const next = openings.find(({ opensAt }) => opensAt > now)
  return {
    open: false,
    ...shared,
    openedAt: null,
    opensAt: localIsoOf(next.opensAt, timeZone),
    closesAt: localIsoOf(next.closesAt, timeZone),
    minutesLeft: 0,
    hasMargin: margin === null ? null : false,
    digestDate: digestDateWhenClosed(now, next, timeZone)
  }
}
