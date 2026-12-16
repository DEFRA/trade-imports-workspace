const ONE_DAY_MS = 24 * 60 * 60 * 1000

/**
 * The moment a number of whole days after another; before it when `days`
 * is negative.
 *
 * @param {Date|string} moment - A Date, or a timestamp `new Date` reads
 * @param {number} days
 * @returns {Date}
 */
export const daysAfter = (moment, days) =>
  new Date(new Date(moment).getTime() + days * ONE_DAY_MS)

/**
 * How many whole days have passed from one moment to a later one.
 *
 * @param {Date} from
 * @param {Date} to
 * @returns {number}
 */
export const wholeDaysBetween = (from, to) =>
  Math.floor((to.getTime() - from.getTime()) / ONE_DAY_MS)
