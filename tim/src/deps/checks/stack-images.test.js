import { describe, expect, test } from 'vitest'
import { TEST_SOURCE_FILE, testImageLiteralsIn } from './stack-images.js'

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

const testSource = (file, ...lines) => ({ file, text: `${lines.join('\n')}\n` })

describe('#testImageLiteralsIn', () => {
  test('Should name an image written as a string in Java test code, with the Dockerfile to write it in', () => {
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
          'The tests write the image floci/floci:latest as a string, so Dependabot cannot move it. Write it in src/test/resources/containers/floci.Dockerfile and read it from there.'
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

describe('#TEST_SOURCE_FILE', () => {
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
