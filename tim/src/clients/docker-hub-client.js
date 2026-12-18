import { TimError } from '../errors.js'

const DEFAULT_DOCKER_HUB_URL = 'https://hub.docker.com'

const mapStatus = (status, action) => {
  if (status === 401 || status === 403) {
    return new TimError(
      'AUTH',
      `${action}: Docker Hub refused the request. Check DOCKER_HUB_URL.`
    )
  }
  if (status === 404) {
    return new TimError('NOT_FOUND', `${action}: Docker Hub has no such image.`)
  }
  if (status === 429) {
    return new TimError(
      'RATE_LIMIT',
      `${action}: Docker Hub is limiting requests. Try again in a few minutes.`
    )
  }
  if (status >= 400) {
    return new TimError('NETWORK', `${action}: Docker Hub returned ${status}.`)
  }
  return null
}

const tagOf = ({
  name,
  tag_last_pushed: lastPushed,
  last_updated: updated
}) => ({
  name,
  pushedAt: lastPushed ?? updated ?? null
})

/**
 * Create a Docker Hub client for public images. Docker Hub is
 * `DOCKER_HUB_URL` when set, else https://hub.docker.com.
 *
 * @param {object} [opts]
 * @param {string} [opts.baseUrl]
 * @returns {{tags: (namespace: string, repository: string) => Promise<{name: string, pushedAt: string|null}[]>}}
 */
export const createDockerHubClient = ({
  baseUrl = process.env.DOCKER_HUB_URL || DEFAULT_DOCKER_HUB_URL
} = {}) => {
  const root = baseUrl.replace(/\/+$/, '')

  const onRoot = (nextUrl) => {
    const { pathname, search } = new URL(nextUrl)
    return `${root}${pathname}${search}`
  }

  const page = async (url, action) => {
    let response
    try {
      response = await fetch(url, { headers: { Accept: 'application/json' } })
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
    if (!Array.isArray(body?.results)) {
      throw new TimError('PARSE', `${action}: the response has no results.`)
    }
    return body
  }

  return {
    /**
     * Every tag of a public image, newest page first as Docker Hub gives
     * them, each with when it was last pushed. Each later page is asked of
     * the same base URL as the first, whatever host Docker Hub's `next`
     * link names.
     *
     * @param {string} namespace - Such as `defradigital`
     * @param {string} repository - Such as `node`
     * @returns {Promise<{name: string, pushedAt: string|null}[]>}
     * @throws {TimError} NOT_FOUND, RATE_LIMIT, NETWORK or PARSE
     */
    tags: async (namespace, repository) => {
      const action = `tags(${namespace}/${repository})`
      const tags = []
      let next = `${root}/v2/namespaces/${namespace}/repositories/${repository}/tags?page_size=100`
      while (next) {
        const body = await page(next, action)
        tags.push(...body.results.map(tagOf))
        next = body.next ? onRoot(body.next) : null
      }
      return tags
    }
  }
}
