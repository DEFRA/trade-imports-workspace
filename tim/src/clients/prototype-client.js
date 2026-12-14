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

const getJson = async ({ baseUrl, path, action }) => {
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

/**
 * @param {object} [opts]
 * @param {string} [opts.baseUrl] - Defaults to DEFAULT_URL
 * @returns {{
 *   pageForm: (overlayId: string, pageId: string) => Promise<object>,
 *   inventory: (overlayId: string) => Promise<object[]>,
 *   kitOnlyFields: (overlayId: string) => Promise<Record<string, string[]>>,
 *   status: (overlayId: string) => Promise<{ overlay: string, pin: string, move: ({ to: string, failure?: string } | null) }>
 * }}
 */
export const createPrototypeClient = ({ baseUrl = DEFAULT_URL } = {}) => {
  const overlayPath = (overlayId) =>
    `/tools/real-journeys/${encodeURIComponent(overlayId)}`
  return {
    pageForm: (overlayId, pageId) =>
      getJson({
        baseUrl,
        action: `Reading page ${pageId}`,
        path: `${overlayPath(overlayId)}/pages/${encodeURIComponent(pageId)}/form.json`
      }),
    inventory: (overlayId) =>
      getJson({
        baseUrl,
        action: `Reading the pages of ${overlayId}`,
        path: `${overlayPath(overlayId)}/inventory.json`
      }),
    kitOnlyFields: (overlayId) =>
      getJson({
        baseUrl,
        action: `Reading the Kit-only fields of ${overlayId}`,
        path: `${overlayPath(overlayId)}/kit-only-fields.json`
      }),
    status: (overlayId) =>
      getJson({
        baseUrl,
        action: `Reading the status of ${overlayId}`,
        path: `${overlayPath(overlayId)}/status.json`
      })
  }
}
