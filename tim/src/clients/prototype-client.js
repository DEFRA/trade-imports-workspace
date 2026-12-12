import { TimError } from '../errors.js'

export const DEFAULT_URL = 'http://localhost:3000'

const refusalFor = (status, action) => {
  if (status === 404) {
    return new TimError(
      'NOT_FOUND',
      `${action}: the prototype has no such overlay or page.`
    )
  }
  if (status === 422) {
    return new TimError(
      'REFUSED',
      `${action}: the real page does not render for any seeded notification.`
    )
  }
  return new TimError('NETWORK', `${action}: the prototype returned ${status}.`)
}

/**
 * A client for the running design prototype's tools routes.
 *
 * @param {object} [opts]
 * @param {string} [opts.baseUrl] - Defaults to DEFAULT_URL
 * @returns {{ pageForm: (overlayId: string, pageId: string) => Promise<object> }}
 */
export const createPrototypeClient = ({ baseUrl = DEFAULT_URL } = {}) => ({
  pageForm: async (overlayId, pageId) => {
    const action = `Reading page ${pageId}`
    const path = `/tools/real-journeys/${encodeURIComponent(overlayId)}/pages/${encodeURIComponent(pageId)}/form.json`
    let response
    try {
      response = await fetch(`${baseUrl}${path}`)
    } catch (error) {
      throw new TimError(
        'NETWORK',
        `${action}: nothing answers at ${baseUrl}. Run npm run dev in the prototype first.`,
        error
      )
    }
    if (!response.ok) throw refusalFor(response.status, action)
    return response.json()
  }
})
