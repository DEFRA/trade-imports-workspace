import { describe, expect, test } from 'vitest'
import {
  TEST_IMAGE_FILE,
  TEST_SOURCE_FILE,
  stackImageMismatchesIn,
  testImageLiteralsIn
} from './stack-images.js'

const STACK = [
  {
    file: 'docker/stack/infrastructure.compose.yml',
    text: [
      'services:',
      '  floci:',
      '    image: floci/floci:2.7.0',
      '  sqlserver:',
      '    image: mcr.microsoft.com/mssql/server:2022-CU14-ubuntu-22.04',
      '  backend:',
      `    image: defradigital/trade-imports-animals-backend:\${TAG:-latest}`,
      ''
    ].join('\n')
  }
]

const testImage = (name, reference) => ({
  file: `src/test/resources/containers/${name}.Dockerfile`,
  text: `FROM ${reference}\n`
})

describe('#stackImageMismatchesIn', () => {
  test('Should name a test image whose tag differs from the one the stack runs, with both places', () => {
    const findings = stackImageMismatchesIn(
      [
        testImage('floci', 'floci/floci:2.8.0'),
        testImage('sqlserver', 'mcr.microsoft.com/mssql/server:2022-latest')
      ],
      STACK
    )

    expect(findings).toEqual([
      {
        check: 'stack-images',
        file: 'src/test/resources/containers/floci.Dockerfile',
        line: 1,
        text: 'FROM floci/floci:2.8.0',
        message:
          'The tests run floci/floci:2.8.0, but the workspace stack runs floci/floci:2.7.0 (docker/stack/infrastructure.compose.yml:3). Move both to one version.'
      },
      {
        check: 'stack-images',
        file: 'src/test/resources/containers/sqlserver.Dockerfile',
        line: 1,
        text: 'FROM mcr.microsoft.com/mssql/server:2022-latest',
        message:
          'The tests run mcr.microsoft.com/mssql/server:2022-latest, but the workspace stack runs mcr.microsoft.com/mssql/server:2022-CU14-ubuntu-22.04 (docker/stack/infrastructure.compose.yml:5). Move both to one version.'
      }
    ])
  })

  test('Should accept a test image on the stack tag, and leave out an image the stack does not run', () => {
    const findings = stackImageMismatchesIn(
      [
        testImage('floci', 'floci/floci:2.7.0'),
        testImage('mongo', 'mongo:7.0.50')
      ],
      STACK
    )

    expect(findings).toEqual([])
  })

  test('Should name a Node test helper Dockerfile whose tag differs from the one the stack runs', () => {
    const stackWithRedis = [
      {
        file: 'docker/stack/infrastructure.compose.yml',
        text: 'services:\n  redis:\n    image: redis:7.2.3-alpine3.18\n'
      }
    ]

    const findings = stackImageMismatchesIn(
      [
        {
          file: 'src/server/common/test-helpers/redis-cluster-tls/redis.Dockerfile',
          text: 'FROM redis:7.4.1-alpine3.20\n'
        }
      ],
      stackWithRedis
    )

    expect(findings).toEqual([
      {
        check: 'stack-images',
        file: 'src/server/common/test-helpers/redis-cluster-tls/redis.Dockerfile',
        line: 1,
        text: 'FROM redis:7.4.1-alpine3.20',
        message:
          'The tests run redis:7.4.1-alpine3.20, but the workspace stack runs redis:7.2.3-alpine3.18 (docker/stack/infrastructure.compose.yml:3). Move both to one version.'
      }
    ])
  })

  test('Should name a test image on a patch release when the stack names only its minor line', () => {
    const stackOnMinorLine = [
      {
        file: 'docker/stack/database.compose.yml',
        text: 'services:\n  mongodb:\n    image: mongo:7.0\n'
      }
    ]

    const findings = stackImageMismatchesIn(
      [testImage('mongo', 'mongo:7.0.50')],
      stackOnMinorLine
    )

    expect(findings.map(({ message }) => message)).toEqual([
      'The tests run mongo:7.0.50, but the workspace stack runs mongo:7.0 (docker/stack/database.compose.yml:3). Move both to one version.'
    ])
  })
})

const testSource = (file, ...lines) => ({ file, text: `${lines.join('\n')}\n` })

describe('#testImageLiteralsIn', () => {
  test('Should name an image written as a string in Java test code, with the stack tag when it differs', () => {
    const findings = testImageLiteralsIn(
      [
        testSource(
          'src/test/java/uk/gov/defra/IntegrationBase.java',
          'class IntegrationBase {',
          '  static final GenericContainer<?> FLOCI = new GenericContainer<>(',
          '      DockerImageName.parse("floci/floci:latest"));',
          '}'
        )
      ],
      STACK
    )

    expect(findings).toEqual([
      {
        check: 'stack-images',
        file: 'src/test/java/uk/gov/defra/IntegrationBase.java',
        line: 3,
        text: 'DockerImageName.parse("floci/floci:latest"));',
        message:
          'The tests write the image floci/floci:latest as a string, so Dependabot cannot move it. Write it in src/test/resources/containers/floci.Dockerfile and read it from there. The workspace stack runs floci/floci:2.7.0 (docker/stack/infrastructure.compose.yml:3).'
      }
    ])
  })

  test('Should name an image the stack does not run, passed straight to a container in TypeScript or a static parse in Java', () => {
    const findings = testImageLiteralsIn(
      [
        testSource(
          'src/test/integration/redis.test.ts',
          "const redis = await new GenericContainer('redis:7.2.3').start()"
        ),
        testSource(
          'src/test/java/uk/gov/defra/Squid.java',
          'var squid = new GenericContainer<>(parse("ubuntu/squid:latest"));'
        )
      ],
      STACK
    )

    expect(
      findings.map(({ file, line, message }) => [file, line, message])
    ).toEqual([
      [
        'src/test/integration/redis.test.ts',
        1,
        'The tests write the image redis:7.2.3 as a string, so Dependabot cannot move it. Write it in src/test/resources/containers/redis.Dockerfile and read it from there.'
      ],
      [
        'src/test/java/uk/gov/defra/Squid.java',
        1,
        'The tests write the image ubuntu/squid:latest as a string, so Dependabot cannot move it. Write it in src/test/resources/containers/squid.Dockerfile and read it from there.'
      ]
    ])
  })

  test('Should name an image a Node test helper writes as a string, with the test-helpers Dockerfile to write it in', () => {
    const findings = testImageLiteralsIn(
      [
        testSource(
          'src/server/common/test-helpers/redis-cluster-tls/redis-cluster-tls.js',
          "  const container = await new GenericContainer('redis:7.2.3-alpine3.18')"
        )
      ],
      STACK
    )

    expect(findings).toEqual([
      {
        check: 'stack-images',
        file: 'src/server/common/test-helpers/redis-cluster-tls/redis-cluster-tls.js',
        line: 1,
        text: "const container = await new GenericContainer('redis:7.2.3-alpine3.18')",
        message:
          "The tests write the image redis:7.2.3-alpine3.18 as a string, so Dependabot cannot move it. Write it in containers/redis.Dockerfile in the repo's test-helpers folder and read it from there."
      }
    ])
  })

  test('Should leave out a string that is no image passed to a container, and a parse on another class', () => {
    const findings = testImageLiteralsIn(
      [
        testSource(
          'src/test/java/uk/gov/defra/ProxyConfigTest.java',
          'assertThat(address).isEqualTo("proxy.example:3128");',
          'var time = LocalTime.parse("12:30");',
          'var image = DockerImageName.parse(imageFrom("floci"));'
        )
      ],
      STACK
    )

    expect(findings).toEqual([])
  })
})

describe('#testImageLiteralsIn for a string that names a stack image', () => {
  test('Should name an image the stack runs written in a constant under a top-level test folder, once on a line that also passes it to a container', () => {
    const findings = testImageLiteralsIn(
      [
        testSource(
          'test/support/redis.js',
          "  const floci = 'floci/floci:2.7.0'",
          "  const sql = new GenericContainer('mcr.microsoft.com/mssql/server:2022-CU14-ubuntu-22.04')"
        )
      ],
      STACK
    )

    expect(findings.map(({ file, line }) => `${file}:${line}`)).toEqual([
      'test/support/redis.js:1',
      'test/support/redis.js:2'
    ])
  })

  test('Should leave out a host and port that look like a stack image, a string naming an image the stack does not run, and a stack image named in a comment or a template literal', () => {
    const findings = testImageLiteralsIn(
      [
        testSource(
          'test/support/endpoints.js',
          "  const endpoint = 'floci/floci:4566'",
          "  const other = 'ubuntu/squid:6.6-24.04_beta'",
          " * @returns {string} the image, such as 'floci/floci:2.7.0'",
          "// the stack runs 'floci/floci:2.7.0'",
          '  const example = `floci/floci:2.7.0`'
        )
      ],
      STACK
    )

    expect(findings).toEqual([])
  })
})

describe('#TEST_IMAGE_FILE and #TEST_SOURCE_FILE', () => {
  test('Should match test Dockerfiles in the Java resources, a test-helpers folder and a top-level test folder, and nothing else', () => {
    const paths = [
      'src/test/resources/containers/floci.Dockerfile',
      'src/server/common/test-helpers/containers/redis.Dockerfile',
      'test/test-helpers/containers/redis.Dockerfile',
      'test/containers/redis.Dockerfile',
      'Dockerfile',
      'docker/app.Dockerfile'
    ]

    expect(paths.filter((path) => TEST_IMAGE_FILE.test(path))).toEqual(
      paths.slice(0, 4)
    )
  })

  test('Should match test code in src/test, test files, a test-helpers folder and a top-level test folder, and leave out application code', () => {
    const paths = [
      'src/test/java/IntegrationBase.java',
      'src/server/cache.test.js',
      'src/server/cache.test.mjs',
      'src/server/common/test-helpers/redis.js',
      'test/support/redis.js',
      'test/integration/s3.test.ts',
      'src/server/cache.js',
      'src/server/config.ts'
    ]

    expect(paths.filter((path) => TEST_SOURCE_FILE.test(path))).toEqual(
      paths.slice(0, 6)
    )
  })
})
