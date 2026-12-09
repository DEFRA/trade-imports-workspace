import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { execa } from 'execa'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createMavenCentralClient } from '../clients/maven-central-client.js'
import {
  SPRINGDOC_HOLD,
  createDepsWorkspace,
  fixtureDependencySetsHolding
} from '../test-support/deps-workspace.js'
import { closeHttpMocks, installHttpMocks } from '../test-support/http-mock.js'
import { cachedPublishedVersions, mavenDependencyDrift } from './drift-maven.js'

const BACKEND = 'trade-imports-animals-backend'
const CENTRAL = 'https://repo1.maven.org'

const POM = `<project>
  <parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.5.16</version>
  </parent>
  <properties>
    <testcontainers.version>1.21.4</testcontainers.version>
    <sonar-maven-plugin.version>5.9.0.7382</sonar-maven-plugin.version>
  </properties>
  <dependencies>
    <dependency>
      <groupId>org.springdoc</groupId>
      <artifactId>springdoc-openapi-starter-webmvc-ui</artifactId>
      <version>2.10.1</version>
    </dependency>
    <dependency>
      <groupId>uk.gov.defra</groupId>
      <artifactId>internal-only</artifactId>
      <version>1.0.0</version>
    </dependency>
  </dependencies>
  <build>
    <plugins>
      <plugin>
        <groupId>org.sonarsource.scanner.maven</groupId>
        <artifactId>sonar-maven-plugin</artifactId>
        <version>\${sonar-maven-plugin.version}</version>
      </plugin>
    </plugins>
  </build>
</project>
`

const metadataOf = (versions) =>
  `<metadata><versioning><versions>${versions.map((version) => `<version>${version}</version>`).join('')}</versions></versioning></metadata>`

const metadataPath = (coordinate) => {
  const [groupId, artifactId] = coordinate.split(':')
  return `/maven2/${groupId.replaceAll('.', '/')}/${artifactId}/maven-metadata.xml`
}

const PUBLISHED = {
  'org.springframework.boot:spring-boot-starter-parent': [
    '3.5.16',
    '4.0.0',
    '4.2.0'
  ],
  'org.testcontainers:testcontainers-bom': ['1.21.4', '2.0.5', '2.1.0-RC1'],
  'org.springdoc:springdoc-openapi-starter-webmvc-ui': [
    '2.10.1',
    '3.0.0-RC1',
    '3.0.0'
  ],
  'org.sonarsource.scanner.maven:sonar-maven-plugin': [
    '5.9.0.7382',
    '5.9.0.7390'
  ]
}

let root
let mockPool

beforeEach(() => {
  ;({ mockPool } = installHttpMocks())
})

afterEach(() => {
  closeHttpMocks()
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const serveCentral = () => {
  const central = mockPool(CENTRAL)
  for (const [coordinate, versions] of Object.entries(PUBLISHED)) {
    central.get(metadataPath(coordinate)).reply(200, metadataOf(versions))
  }
  central.get(metadataPath('uk.gov.defra:internal-only')).reply(404, '')
}

const stageBackend = async () => {
  root = createDepsWorkspace({
    dependencySets: fixtureDependencySetsHolding([SPRINGDOC_HOLD]),
    cloned: []
  })
  const folder = join(root, 'repos', BACKEND)
  mkdirSync(folder, { recursive: true })
  writeFileSync(join(folder, 'pom.xml'), POM)
  const git = (...args) => execa('git', args, { cwd: folder })
  await git('init', '--quiet', '-b', 'main')
  await git('add', 'pom.xml')
  await git(
    '-c',
    'user.name=Test',
    '-c',
    'user.email=test@example.com',
    'commit',
    '--quiet',
    '-m',
    'Add pom'
  )
}

const drift = (options = {}) =>
  mavenDependencyDrift({
    workspaceRoot: root,
    ref: 'main',
    maven: createMavenCentralClient({ repository: `${CENTRAL}/maven2` }),
    ...options
  })

describe('#mavenDependencyDrift', () => {
  test('Should list each Maven package a Java service could move, with its jump, policy and where the POM sets it', async () => {
    await stageBackend()
    serveCentral()

    const { repos } = await drift()

    expect(repos).toEqual([
      {
        repo: BACKEND,
        read: true,
        packages: [
          {
            package: 'org.sonarsource.scanner.maven:sonar-maven-plugin',
            current: '5.9.0.7382',
            proposed: '5.9.0.7390',
            jump: 'patch',
            policy: 'ci-is-enough',
            held: false,
            source: {
              kind: 'plugin',
              property: 'sonar-maven-plugin.version',
              line: 9
            }
          },
          {
            package: 'org.springdoc:springdoc-openapi-starter-webmvc-ui',
            current: '2.10.1',
            proposed: '3.0.0',
            jump: 'major',
            policy: 'held',
            held: true,
            source: { kind: 'dependency', line: 15 }
          },
          {
            package: 'org.springframework.boot:spring-boot-starter-parent',
            current: '3.5.16',
            proposed: '4.2.0',
            jump: 'major',
            policy: 'changelog-driven',
            held: false,
            source: { kind: 'parent', line: 5 }
          },
          {
            package: 'org.testcontainers:testcontainers-bom',
            current: '1.21.4',
            proposed: '2.0.5',
            jump: 'major',
            policy: 'changelog-driven',
            held: false,
            source: {
              kind: 'managed-override',
              property: 'testcontainers.version',
              line: 8
            }
          }
        ],
        notChecked: [
          {
            package: 'uk.gov.defra:internal-only',
            current: '1.0.0',
            reason:
              'publishedVersions(uk.gov.defra:internal-only): Maven Central has no such groupId:artifactId.'
          }
        ],
        counts: { major: 3, minor: 0, patch: 1 }
      }
    ])
  })

  test('Should mark a repo with no pom.xml at the ref as not read', async () => {
    await stageBackend()

    const { repos } = await drift({ ref: 'no-such-ref' })

    expect(repos).toEqual([
      {
        repo: BACKEND,
        read: false,
        packages: [],
        notChecked: [],
        counts: { major: 0, minor: 0, patch: 0 }
      }
    ])
  })

  test('Should refuse a repo that is not in scope for Maven updates', async () => {
    await stageBackend()

    await expect(
      drift({ repos: ['trade-imports-animals-frontend'] })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message: `trade-imports-animals-frontend is not in scope for Maven updates. Repos in scope: ${BACKEND}.`
    })
  })
})

describe('#cachedPublishedVersions', () => {
  test('Should ask Maven Central about a coordinate once however often it is asked', async () => {
    mockPool(CENTRAL)
      .get(metadataPath('org.testcontainers:testcontainers-bom'))
      .once()
      .reply(200, metadataOf(['2.0.5']))
    const versionsOf = cachedPublishedVersions(
      createMavenCentralClient({ repository: `${CENTRAL}/maven2` })
    )

    const answers = [
      await versionsOf('org.testcontainers:testcontainers-bom'),
      await versionsOf('org.testcontainers:testcontainers-bom')
    ]

    expect(answers).toEqual([['2.0.5'], ['2.0.5']])
  })
})
