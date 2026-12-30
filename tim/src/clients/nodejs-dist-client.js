import { TimError } from '../errors.js'

const DEFAULT_NODEJS_DIST_URL = 'https://nodejs.org/dist'

const mapStatus = (status, action) => {
  if (status === 404) {
    return new TimError(
      'NOT_FOUND',
      `${action}: nodejs.org has no release index there. Check NODEJS_DIST_URL.`
    )
  }
  if (status === 429) {
    return new TimError(
      'RATE_LIMIT',
      `${action}: nodejs.org is limiting requests. Try again in a few minutes.`
    )
  }
  if (status >= 400) {
    return new TimError('NETWORK', `${action}: nodejs.org returned ${status}.`)
  }
  return null
}

const isRelease = (entry) =>
  typeof entry?.version === 'string' && /^v\d+\.\d+\.\d+$/.test(entry.version)

const releaseOf = ({ version, date, npm, lts, security }) => ({
  version: version.slice(1),
  date,
  npm: npm ?? null,
  lts: typeof lts === 'string' ? lts : false,
  security: security === true
})

/**
 * Create a client for the Node.js release index. The index is
 * `NODEJS_DIST_URL` when set, else https://nodejs.org/dist.
 *
 * @param {object} [opts]
 * @param {string} [opts.baseUrl]
 * @returns {{releases: () => Promise<{version: string, date: string, npm: string|null, lts: string|false, security: boolean}[]>}}
 */
export const createNodejsDistClient = ({
  baseUrl = process.env.NODEJS_DIST_URL || DEFAULT_NODEJS_DIST_URL
} = {}) => {
  const root = baseUrl.replace(/\/+$/, '')

  return {
    /**
     * Every Node.js release, newest first as the index gives them: its
     * version with no leading v, its release date, the npm it bundles,
     * its LTS name (false when it is not LTS) and whether nodejs.org marks
     * it as a security release. An entry with no x.y.z version is left
     * out.
     *
     * @returns {Promise<{version: string, date: string, npm: string|null, lts: string|false, security: boolean}[]>}
     * @throws {TimError} NOT_FOUND, RATE_LIMIT, NETWORK or PARSE
     */
    releases: async () => {
      const action = 'releases()'
      let response
      try {
        response = await fetch(`${root}/index.json`, {
          headers: { Accept: 'application/json' }
        })
      } catch (error) {
        throw new TimError('NETWORK', `${action}: ${error.message}`, error)
      }
      const mapped = mapStatus(response.status, action)
      if (mapped) throw mapped
      let body
      try {
        body = await response.json()
      } catch (error) {
        throw new TimError('PARSE', `${action}: invalid JSON response.`, error)
      }
      if (!Array.isArray(body)) {
        throw new TimError('PARSE', `${action}: the index is not a list.`)
      }
      return body.filter(isRelease).map(releaseOf)
    }
  }
}
