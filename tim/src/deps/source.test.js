import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createMavenCentralClient } from '../clients/maven-central-client.js'
import { createNpmRegistryClient } from '../clients/npm-registry-client.js'
import { closeHttpMocks, installHttpMocks } from '../test-support/http-mock.js'
import { changelogSourceOf, githubOwnerAndName } from './source.js'

const CENTRAL = 'https://repo1.maven.org'
const NPM = 'https://registry.npmjs.org'
const CHANGELOG_FILES = [
  'CHANGELOG.md',
  'CHANGES.md',
  'RELEASE_NOTES.md',
  'HISTORY.md'
]

const registries = () => ({
  npm: createNpmRegistryClient({ registry: NPM }),
  maven: createMavenCentralClient({ repository: `${CENTRAL}/maven2` })
})

let mockPool

beforeEach(() => {
  ;({ mockPool } = installHttpMocks())
})

afterEach(() => {
  closeHttpMocks()
})

const mockserverPom = `<?xml version="1.0" encoding="UTF-8"?>
<project>
  <parent>
    <groupId>org.mock-server</groupId>
    <artifactId>mockserver</artifactId>
    <version>5.15.0</version>
  </parent>
  <artifactId>mockserver-netty</artifactId>
  <dependencies>
    <dependency><groupId>io.netty</groupId><artifactId>netty</artifactId></dependency>
  </dependencies>
</project>
`

const mockserverParentPom = `<?xml version="1.0" encoding="UTF-8"?>
<project>
  <groupId>org.mock-server</groupId>
  <artifactId>mockserver</artifactId>
  <version>5.15.0</version>
  <licenses>
    <license><url>http://www.apache.org/licenses/LICENSE-2.0.txt</url></license>
  </licenses>
  <scm>
    <connection>scm:git:https://github.com/mock-server/mockserver.git</connection>
    <url>https://github.com/mock-server/mockserver</url>
  </scm>
</project>
`

const pomPath = (group, artifact, version) =>
  `/maven2/${group.replaceAll('.', '/')}/${artifact}/${version}/${artifact}-${version}.pom`

describe('#changelogSourceOf for Maven', () => {
  test('Should walk up to the parent POM when the POM names no repository', async () => {
    mockPool(CENTRAL)
      .get(pomPath('org.mock-server', 'mockserver-netty', '5.15.0'))
      .reply(200, mockserverPom)
      .get(pomPath('org.mock-server', 'mockserver', '5.15.0'))
      .reply(200, mockserverParentPom)

    const source = await changelogSourceOf(
      'org.mock-server:mockserver-netty',
      registries(),
      { version: '5.15.0' }
    )

    expect(source).toEqual({
      package: 'org.mock-server:mockserver-netty',
      version: '5.15.0',
      repository: 'https://github.com/mock-server/mockserver',
      github: 'mock-server/mockserver',
      changelogFiles: CHANGELOG_FILES
    })
  })

  test('Should take the newest stable release when no version is given, and the project url when there is no scm', async () => {
    mockPool(CENTRAL)
      .get('/maven2/org/testcontainers/testcontainers/maven-metadata.xml')
      .reply(
        200,
        '<metadata><versioning><versions><version>1.21.4</version><version>2.0.5</version><version>2.1.0-RC1</version></versions></versioning></metadata>'
      )
      .get(pomPath('org.testcontainers', 'testcontainers', '2.0.5'))
      .reply(
        200,
        '<project><artifactId>testcontainers</artifactId><url>https://java.testcontainers.org</url><developers><developer><url>https://github.com/rnorth</url></developer></developers></project>'
      )

    const source = await changelogSourceOf(
      'org.testcontainers:testcontainers',
      registries()
    )

    expect({
      version: source.version,
      repository: source.repository,
      github: source.github
    }).toEqual({
      version: '2.0.5',
      repository: 'https://java.testcontainers.org',
      github: null
    })
  })

  test('Should give no repository when no POM up the chain names one', async () => {
    mockPool(CENTRAL)
      .get(pomPath('org.example', 'lonely', '1.0.0'))
      .reply(200, '<project><artifactId>lonely</artifactId></project>')

    const source = await changelogSourceOf('org.example:lonely', registries(), {
      version: '1.0.0'
    })

    expect({ repository: source.repository, github: source.github }).toEqual({
      repository: null,
      github: null
    })
  })

  test('Should refuse a version with no POM as NOT_FOUND', async () => {
    mockPool(CENTRAL)
      .get(pomPath('org.example', 'lonely', '9.0.0'))
      .reply(404, '')

    await expect(
      changelogSourceOf('org.example:lonely', registries(), {
        version: '9.0.0'
      })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})

describe('#changelogSourceOf for npm', () => {
  test('Should read the repository of the version asked for, from the registry record', async () => {
    mockPool(NPM)
      .get('/cssnano')
      .reply(200, {
        'dist-tags': { latest: '10.0.2' },
        repository: { url: 'git+https://github.com/cssnano/old.git' },
        versions: {
          '10.0.2': {
            repository: {
              type: 'git',
              url: 'git+https://github.com/cssnano/cssnano.git',
              directory: 'packages/cssnano'
            }
          }
        }
      })

    const source = await changelogSourceOf('cssnano', registries())

    expect(source).toEqual({
      package: 'cssnano',
      version: '10.0.2',
      repository: 'git+https://github.com/cssnano/cssnano.git',
      github: 'cssnano/cssnano',
      changelogFiles: CHANGELOG_FILES
    })
  })

  test('Should read a repository given as GitHub shorthand', async () => {
    mockPool(NPM)
      .get('/tiny')
      .reply(200, {
        'dist-tags': { latest: '1.0.0' },
        versions: { '1.0.0': { repository: 'github:someone/tiny' } }
      })

    expect((await changelogSourceOf('tiny', registries())).github).toBe(
      'someone/tiny'
    )
  })

  test('Should refuse a version the registry does not have as NOT_FOUND', async () => {
    mockPool(NPM)
      .get('/tiny')
      .reply(200, {
        'dist-tags': { latest: '1.0.0' },
        versions: { '1.0.0': {} }
      })

    await expect(
      changelogSourceOf('tiny', registries(), { version: '2.0.0' })
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: 'The npm registry has no tiny 2.0.0.'
    })
  })
})

describe('#githubOwnerAndName', () => {
  test.each([
    [
      'https://github.com/mock-server/mockserver/mockserver-netty',
      'mock-server/mockserver'
    ],
    [
      'git@github.com:spring-projects/spring-boot.git',
      'spring-projects/spring-boot'
    ],
    ['https://gitlab.com/someone/thing', null],
    [null, null]
  ])('Should read %s as %s', (url, expected) => {
    expect(githubOwnerAndName(url)).toBe(expected)
  })
})
