import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { closeHttpMocks, installHttpMocks } from '../test-support/http-mock.js'
import { createMavenCentralClient } from './maven-central-client.js'

const CENTRAL = 'https://repo1.maven.org'
const METADATA_PATH =
  '/maven2/org/springdoc/springdoc-openapi-starter-webmvc-ui/maven-metadata.xml'
const COORDINATE = 'org.springdoc:springdoc-openapi-starter-webmvc-ui'
const metadata = readFileSync(
  new URL(
    '../test-support/fixtures/maven-central/springdoc-webmvc-ui.xml',
    import.meta.url
  ),
  'utf8'
)

let mockPool

beforeEach(() => {
  ;({ mockPool } = installHttpMocks())
})

afterEach(() => {
  closeHttpMocks()
})

describe('#publishedVersions', () => {
  test('Should give every version the maven-metadata.xml lists, in its order', async () => {
    mockPool(CENTRAL).get(METADATA_PATH).reply(200, metadata)

    const versions =
      await createMavenCentralClient().publishedVersions(COORDINATE)

    expect(versions).toEqual(['2.8.13', '2.8.14', '3.0.0-RC1', '3.0.0'])
  })

  test('Should ask the repository MAVEN_CENTRAL_URL names when no repository is given', async () => {
    const mirror = 'https://maven.mirror.example'
    const before = process.env.MAVEN_CENTRAL_URL
    process.env.MAVEN_CENTRAL_URL = `${mirror}/releases/`
    mockPool(mirror)
      .get(
        '/releases/org/springdoc/springdoc-openapi-starter-webmvc-ui/maven-metadata.xml'
      )
      .reply(200, metadata)

    try {
      const versions =
        await createMavenCentralClient().publishedVersions(COORDINATE)

      expect(versions.at(-1)).toBe('3.0.0')
    } finally {
      if (before === undefined) delete process.env.MAVEN_CENTRAL_URL
      else process.env.MAVEN_CENTRAL_URL = before
    }
  })

  test('Should refuse metadata that lists no versions as PARSE', async () => {
    mockPool(CENTRAL).get(METADATA_PATH).reply(200, '<metadata></metadata>')

    await expect(
      createMavenCentralClient().publishedVersions(COORDINATE)
    ).rejects.toMatchObject({
      code: 'PARSE',
      message: `publishedVersions(${COORDINATE}): the maven-metadata.xml lists no versions.`
    })
  })

  test.each([
    [401, 'AUTH'],
    [403, 'AUTH'],
    [404, 'NOT_FOUND'],
    [429, 'RATE_LIMIT'],
    [500, 'NETWORK']
  ])('Should map a %i from Maven Central to %s', async (status, code) => {
    mockPool(CENTRAL).get(METADATA_PATH).reply(status, '')

    await expect(
      createMavenCentralClient().publishedVersions(COORDINATE)
    ).rejects.toMatchObject({ code })
  })

  test('Should refuse a connection that fails as NETWORK', async () => {
    mockPool(CENTRAL).get(METADATA_PATH).replyWithError('connect ECONNREFUSED')

    await expect(
      createMavenCentralClient().publishedVersions(COORDINATE)
    ).rejects.toMatchObject({
      code: 'NETWORK',
      message: expect.stringContaining(`publishedVersions(${COORDINATE}):`)
    })
  })
})

const SEARCH = 'https://search.maven.org'
const searchAnswer = JSON.parse(
  readFileSync(
    new URL(
      '../test-support/fixtures/maven-central/springdoc-webmvc-ui-search.json',
      import.meta.url
    ),
    'utf8'
  )
)

const searchQuery = (start) => ({
  q: 'g:org.springdoc AND a:springdoc-openapi-starter-webmvc-ui',
  core: 'gav',
  rows: '200',
  start: String(start),
  wt: 'json'
})

describe('#publishTimes', () => {
  test('Should give when each version was published, from Maven Central search', async () => {
    mockPool(SEARCH)
      .get('/solrsearch/select')
      .query(searchQuery(0))
      .reply(200, searchAnswer)
    mockPool(CENTRAL).get(METADATA_PATH).reply(200, metadata)

    const times = await createMavenCentralClient().publishTimes(COORDINATE)

    expect(times).toEqual({
      '3.0.0': '2025-12-06T00:00:00.000Z',
      '3.0.0-RC1': '2025-11-03T00:00:00.000Z',
      '2.8.14': '2025-10-24T00:00:00.000Z',
      '2.8.13': '2025-09-26T00:00:00.000Z'
    })
  })

  test('Should read every page when search finds more versions than one page holds', async () => {
    const [first, ...rest] = searchAnswer.response.docs
    const page = (docs, start) => ({
      response: { numFound: 4, start, docs }
    })
    mockPool(SEARCH)
      .get('/solrsearch/select')
      .query(searchQuery(0))
      .reply(200, page([first], 0))
      .get('/solrsearch/select')
      .query(searchQuery(1))
      .reply(200, page(rest, 1))
    mockPool(CENTRAL).get(METADATA_PATH).reply(200, metadata)

    const times = await createMavenCentralClient().publishTimes(COORDINATE)

    expect(Object.keys(times)).toEqual([
      '3.0.0',
      '3.0.0-RC1',
      '2.8.14',
      '2.8.13'
    ])
  })

  test('Should take a version search has not indexed yet from when its POM was uploaded, and leave out one with no POM', async () => {
    const [newest, ...indexed] = searchAnswer.response.docs
    mockPool(SEARCH)
      .get('/solrsearch/select')
      .query(searchQuery(0))
      .reply(200, {
        response: { numFound: 2, start: 0, docs: indexed.slice(1) }
      })
    mockPool(CENTRAL)
      .get(METADATA_PATH)
      .reply(200, metadata)
      .head(
        `/maven2/org/springdoc/springdoc-openapi-starter-webmvc-ui/${newest.v}/springdoc-openapi-starter-webmvc-ui-${newest.v}.pom`
      )
      .reply(200, '', { 'Last-Modified': 'Sat, 06 Dec 2025 09:30:00 GMT' })
      .head(
        '/maven2/org/springdoc/springdoc-openapi-starter-webmvc-ui/3.0.0-RC1/springdoc-openapi-starter-webmvc-ui-3.0.0-RC1.pom'
      )
      .reply(404, '')

    const times = await createMavenCentralClient().publishTimes(COORDINATE)

    expect(times).toEqual({
      '2.8.14': '2025-10-24T00:00:00.000Z',
      '2.8.13': '2025-09-26T00:00:00.000Z',
      '3.0.0': '2025-12-06T09:30:00.000Z'
    })
  })

  test('Should refuse an answer that is not a search result as PARSE', async () => {
    mockPool(SEARCH)
      .get('/solrsearch/select')
      .query(searchQuery(0))
      .reply(200, '<html>Maintenance</html>')

    await expect(
      createMavenCentralClient().publishTimes(COORDINATE)
    ).rejects.toMatchObject({
      code: 'PARSE',
      message: `publishTimes(${COORDINATE}): Maven Central search gave an answer tim cannot read.`
    })
  })

  test('Should map a 429 from search to RATE_LIMIT', async () => {
    mockPool(SEARCH).get('/solrsearch/select').query(true).reply(429, '')

    await expect(
      createMavenCentralClient().publishTimes(COORDINATE)
    ).rejects.toMatchObject({ code: 'RATE_LIMIT' })
  })
})

describe('#pom', () => {
  test("Should give the text of one version's POM", async () => {
    const pomText =
      '<project><artifactId>mockserver-netty</artifactId></project>'
    mockPool(CENTRAL)
      .get(
        '/maven2/org/mock-server/mockserver-netty/5.15.0/mockserver-netty-5.15.0.pom'
      )
      .reply(200, pomText)

    const pom = await createMavenCentralClient().pom(
      'org.mock-server',
      'mockserver-netty',
      '5.15.0'
    )

    expect(pom).toBe(pomText)
  })

  test('Should refuse a version with no POM as NOT_FOUND', async () => {
    mockPool(CENTRAL)
      .get(
        '/maven2/org/mock-server/mockserver-netty/9.9.9/mockserver-netty-9.9.9.pom'
      )
      .reply(404, '')

    await expect(
      createMavenCentralClient().pom(
        'org.mock-server',
        'mockserver-netty',
        '9.9.9'
      )
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message:
        'pom(org.mock-server:mockserver-netty:9.9.9): Maven Central has no POM for that version.'
    })
  })
})
