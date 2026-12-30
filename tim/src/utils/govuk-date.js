const govukDateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC'
})

/**
 * A calendar date in GOV.UK style, such as 23 December 2026.
 *
 * @param {string} isoDate - A date such as 2026-12-23
 * @returns {string}
 */
export const govukDateOf = (isoDate) => {
  const [year, month, day] = isoDate.split('-').map(Number)
  return govukDateFormat.format(new Date(Date.UTC(year, month - 1, day)))
}
