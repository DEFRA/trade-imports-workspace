import { TimError } from '../errors.js'

const DEFAULT_REPOSITORY = 'https://repo1.maven.org/maven2'
const DEFAULT_SEARCH = 'https://search.maven.org'
const SEARCH_PAGE_SIZE = 200

const mapStatus = (status, action, missing) => {
  if (status === 401 || status === 403) {
    return new TimError(
      'AUTH',
      `${action}: Maven Central refused the request. Check the address in MAVEN_CENTRAL_URL or MAVEN_CENTRAL_SEARCH_URL.`
    )
  }
  if (status === 404) {
    return new TimError(
      'NOT_FOUND',
      `${action}: Maven Central has no ${missing}.`
    )
  }
  if (status === 429) {
    return new TimError('RATE_LIMIT', `${action}: Maven Central is busy.`)
  }
  if (status >= 400) {
    return new TimError(
      'NETWORK',
      `${action}: Maven Central returned ${status}.`
    )
  }
  return null
}

const NO_SUCH_COORDINATE = 'such groupId:artifactId'

const coordinatePartsOf = (coordinate) => {
  const [groupId, artifactId] = coordinate.split(':')
  return { groupId, artifactId }
}

const artifactPathOf = ({ groupId, artifactId }) =>
  `${groupId.replaceAll('.', '/')}/${artifactId}`

const versionsIn = (metadata) =>
  [...metadata.matchAll(/<version>\s*([^<\s]+)\s*<\/version>/g)].map(
    ([, version]) => version
  )

const fetchOrRefuse = async (url, action, missing) => {
  let response
  try {
    response = await fetch(url)
  } catch (error) {
    throw new TimError('NETWORK', `${action}: ${error.message}`, error)
  }
  const mapped = mapStatus(response.status, action, missing)
  if (mapped) throw mapped
  return response
}

const searchPageUrl = (searchRoot, { groupId, artifactId }, start) => {
  const query = new URLSearchParams({
    q: `g:${groupId} AND a:${artifactId}`,
    core: 'gav',
    rows: String(SEARCH_PAGE_SIZE),
    start: String(start),
    wt: 'json'
  })
  return `${searchRoot}/solrsearch/select?${query}`
}

const searchPage = async (url, action) => {
  const response = await fetchOrRefuse(url, action, NO_SUCH_COORDINATE)
  try {
    const { response: page } = await response.json()
    return { found: page.numFound, docs: page.docs }
  } catch (error) {
    throw new TimError(
      'PARSE',
      `${action}: Maven Central search gave an answer tim cannot read.`,
      error
    )
  }
}

const publishTimeEntries = (docs) =>
  docs
    .filter(({ v, timestamp }) => v && Number.isFinite(timestamp))
    .map(({ v, timestamp }) => [v, new Date(timestamp).toISOString()])

/**
 * Create a Maven Central client. The repository is `MAVEN_CENTRAL_URL`
 * when set, else Maven Central itself. Publish times come from Maven
 * Central search: `MAVEN_CENTRAL_SEARCH_URL` when set, else
 * https://search.maven.org.
 *
 * @param {object} [opts]
 * @param {string} [opts.repository]
 * @param {string} [opts.search]
 * @returns {{publishedVersions: (coordinate: string) => Promise<string[]>, publishTimes: (coordinate: string) => Promise<Record<string, string>>, pom: (groupId: string, artifactId: string, version: string) => Promise<string>}}
 */
export const createMavenCentralClient = ({
  repository = process.env.MAVEN_CENTRAL_URL || DEFAULT_REPOSITORY,
  search = process.env.MAVEN_CENTRAL_SEARCH_URL || DEFAULT_SEARCH
} = {}) => {
  const root = repository.replace(/\/+$/, '')
  const searchRoot = search.replace(/\/+$/, '')

  const pomUrl = ({ groupId, artifactId }, version) =>
    `${root}/${artifactPathOf({ groupId, artifactId })}/${version}/${artifactId}-${version}.pom`

  const publishedVersions = async (coordinate) => {
    const action = `publishedVersions(${coordinate})`
    const response = await fetchOrRefuse(
      `${root}/${artifactPathOf(coordinatePartsOf(coordinate))}/maven-metadata.xml`,
      action,
      NO_SUCH_COORDINATE
    )
    const versions = versionsIn(await response.text())
    if (versions.length === 0) {
      throw new TimError(
        'PARSE',
        `${action}: the maven-metadata.xml lists no versions.`
      )
    }
    return versions
  }

  const pomUploadTime = async (parts, version, action) => {
    let response
    try {
      response = await fetch(pomUrl(parts, version), { method: 'HEAD' })
    } catch (error) {
      throw new TimError('NETWORK', `${action}: ${error.message}`, error)
    }
    if (response.status === 404) return null
    const mapped = mapStatus(response.status, action, 'POM for that version')
    if (mapped) throw mapped
    const lastModified = Date.parse(response.headers.get('last-modified') ?? '')
    return Number.isNaN(lastModified)
      ? null
      : new Date(lastModified).toISOString()
  }

  return {
    /**
     * Every version of a `groupId:artifactId` its `maven-metadata.xml`
     * lists, prereleases included, oldest first as Maven Central orders
     * them.
     *
     * @param {string} coordinate
     * @returns {Promise<string[]>}
     * @throws {TimError} PARSE when the metadata lists no versions
     */
    publishedVersions,

    /**
     * When each version of a `groupId:artifactId` was published: as Maven
     * Central search records it, else, for a version the
     * `maven-metadata.xml` lists that search has not indexed yet, when its
     * POM was uploaded (the POM's Last-Modified). A version with neither
     * is left out.
     *
     * @param {string} coordinate
     * @returns {Promise<Record<string, string>>} ISO 8601 time by version
     * @throws {TimError} PARSE when search answers with something tim cannot read
     */
    publishTimes: async (coordinate) => {
      const action = `publishTimes(${coordinate})`
      const parts = coordinatePartsOf(coordinate)
      const entries = []
      let found = Infinity
      while (entries.length < found) {
        const page = await searchPage(
          searchPageUrl(searchRoot, parts, entries.length),
          action
        )
        found = page.found
        if (page.docs.length === 0) break
        entries.push(...page.docs)
      }
      const searched = Object.fromEntries(publishTimeEntries(entries))
      const listed = await publishedVersions(coordinate)
      const unindexed = listed.filter((version) => !searched[version])
      const uploaded = await Promise.all(
        unindexed.map(async (version) => [
          version,
          await pomUploadTime(parts, version, action)
        ])
      )
      return {
        ...searched,
        ...Object.fromEntries(uploaded.filter(([, time]) => time !== null))
      }
    },

    /**
     * The text of one version's POM.
     *
     * @param {string} groupId
     * @param {string} artifactId
     * @param {string} version
     * @returns {Promise<string>}
     * @throws {TimError} NOT_FOUND when Maven Central has no POM for that version
     */
    pom: async (groupId, artifactId, version) => {
      const response = await fetchOrRefuse(
        pomUrl({ groupId, artifactId }, version),
        `pom(${groupId}:${artifactId}:${version})`,
        'POM for that version'
      )
      return response.text()
    }
  }
}
