import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { closeHttpMocks, installHttpMocks } from '../test-support/http-mock.js'
import { createMavenCentralClient } from '../clients/maven-central-client.js'
import { createNpmRegistryClient } from '../clients/npm-registry-client.js'
import { installableCutoff, publishedVersionsOf } from './versions.js'

const fixture = (path) =>
  readFileSync(
    new URL(`../test-support/fixtures/${path}`, import.meta.url),
    'utf8'
  )

const registries = () => ({
  npm: createNpmRegistryClient({ registry: 'https://registry.npmjs.org' }),
  maven: createMavenCentralClient({
    repository: 'https://repo1.maven.org/maven2'
  })
})

let mockPool

beforeEach(() => {
  ;({ mockPool } = installHttpMocks())
})

afterEach(() => {
  closeHttpMocks()
})

describe('#publishedVersionsOf', () => {
  test('Should read a groupId:artifactId from Maven Central', async () => {
    mockPool('https://repo1.maven.org')
      .get(
        '/maven2/org/springdoc/springdoc-openapi-starter-webmvc-ui/maven-metadata.xml'
      )
      .reply(200, fixture('maven-central/springdoc-webmvc-ui.xml'))

    const result = await publishedVersionsOf(
      'org.springdoc:springdoc-openapi-starter-webmvc-ui',
      registries()
    )

    expect(result).toEqual({
      package: 'org.springdoc:springdoc-openapi-starter-webmvc-ui',
      ecosystem: 'maven',
      versions: ['2.8.13', '2.8.14', '3.0.0-RC1', '3.0.0']
    })
  })

  test('Should refuse a name that is neither an npm package nor a groupId:artifactId as USAGE, asking no registry', async () => {
    await expect(
      publishedVersionsOf('@axe-core/*', registries())
    ).rejects.toMatchObject({
      code: 'USAGE',
      message:
        'Give an npm package name, such as govuk-frontend, or a Maven groupId:artifactId, such as org.springdoc:springdoc-openapi-starter-webmvc-ui. "@axe-core/*" is neither.'
    })
  })

  test('Should read an npm package from the npm registry', async () => {
    const document = JSON.parse(fixture('npm-registry/govuk-frontend.json'))
    mockPool('https://registry.npmjs.org')
      .get('/govuk-frontend')
      .reply(200, document)

    const result = await publishedVersionsOf('govuk-frontend', registries())

    expect(result).toEqual({
      package: 'govuk-frontend',
      ecosystem: 'npm',
      versions: Object.keys(document.versions)
    })
  })
})

const SPRINGDOC = 'org.springdoc:springdoc-openapi-starter-webmvc-ui'

const serveSpringdoc = () => {
  mockPool('https://repo1.maven.org')
    .get(
      '/maven2/org/springdoc/springdoc-openapi-starter-webmvc-ui/maven-metadata.xml'
    )
    .times(2)
    .reply(200, fixture('maven-central/springdoc-webmvc-ui.xml'))
  mockPool('https://search.maven.org')
    .get('/solrsearch/select')
    .query(true)
    .reply(200, fixture('maven-central/springdoc-webmvc-ui-search.json'))
}

describe('#publishedVersionsOf with publish times', () => {
  test('Should give when each Maven version was published', async () => {
    serveSpringdoc()

    const result = await publishedVersionsOf(SPRINGDOC, registries(), {
      publishTimes: true
    })

    expect(result.published).toEqual({
      '2.8.13': '2025-09-26T00:00:00.000Z',
      '2.8.14': '2025-10-24T00:00:00.000Z',
      '3.0.0-RC1': '2025-11-03T00:00:00.000Z',
      '3.0.0': '2025-12-06T00:00:00.000Z'
    })
  })

  test('Should keep only the stable versions published before the cut-off', async () => {
    serveSpringdoc()

    const result = await publishedVersionsOf(SPRINGDOC, registries(), {
      cutoff: installableCutoff(new Date('2025-12-10T00:00:00Z'), 7)
    })

    expect(result).toEqual({
      package: SPRINGDOC,
      ecosystem: 'maven',
      versions: ['2.8.13', '2.8.14'],
      published: {
        '2.8.13': '2025-09-26T00:00:00.000Z',
        '2.8.14': '2025-10-24T00:00:00.000Z'
      },
      installableBefore: '2025-12-03T00:00:00.000Z'
    })
  })

  test('Should leave out an npm version the registry gives no publish time for', async () => {
    mockPool('https://registry.npmjs.org')
      .get('/cssnano')
      .times(2)
      .reply(200, {
        versions: { '9.0.0': {}, '10.0.1': {}, '10.0.2': {} },
        time: {
          '9.0.0': '2026-06-01T10:00:00.000Z',
          '10.0.1': '2026-11-20T10:00:00.000Z'
        }
      })

    const result = await publishedVersionsOf('cssnano', registries(), {
      cutoff: installableCutoff(new Date('2026-12-08T10:00:00Z'), 7)
    })

    expect(result.versions).toEqual(['9.0.0', '10.0.1'])
  })
})

describe('#installableCutoff', () => {
  test('Should give the moment the cooldown days before now', () => {
    expect(
      installableCutoff(new Date('2026-12-08T10:00:00Z'), 7).toISOString()
    ).toBe('2026-12-01T10:00:00.000Z')
  })
})
