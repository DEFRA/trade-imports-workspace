import { createServer } from 'node:http'
import { afterEach, describe, expect, test } from 'vitest'
import { z } from 'zod'
import { envelopeOf, runTim } from '../../test-support/tim-cli.js'
import { renderSourceText } from './source.js'

const sourceEnvelope = z.object({
  ok: z.literal(true),
  schema_version: z.literal(1),
  result: z
    .object({
      package: z.string(),
      version: z.string(),
      repository: z.string().nullable(),
      github: z.string().nullable(),
      changelogFiles: z.array(z.string())
    })
    .strict()
})

const SPRING_POM_PATH =
  '/maven2/org/springdoc/springdoc-openapi-starter-webmvc-ui/2.8.14/springdoc-openapi-starter-webmvc-ui-2.8.14.pom'

let registry

afterEach(async () => {
  await registry?.close()
  registry = undefined
})

const startRegistry = async () => {
  const answers = {
    [SPRING_POM_PATH]:
      '<project><scm><url>https://github.com/springdoc/springdoc-openapi</url></scm></project>'
  }
  const server = createServer((request, response) => {
    const answer = answers[request.url]
    response.writeHead(answer ? 200 : 404, { 'content-type': 'text/xml' })
    response.end(answer ?? '')
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  return {
    env: { MAVEN_CENTRAL_URL: `${origin}/maven2` },
    close: () => new Promise((resolve) => server.close(resolve))
  }
}

describe('tim deps source', () => {
  test('Should name the GitHub repository of a Maven version as JSON', async () => {
    registry = await startRegistry()

    const run = await runTim(
      [
        'deps',
        'source',
        'org.springdoc:springdoc-openapi-starter-webmvc-ui',
        '--release',
        '2.8.14',
        '--json'
      ],
      { env: registry.env }
    )

    expect({
      exitCode: run.exitCode,
      result: sourceEnvelope.parse(envelopeOf(run)).result
    }).toEqual({
      exitCode: 0,
      result: {
        package: 'org.springdoc:springdoc-openapi-starter-webmvc-ui',
        version: '2.8.14',
        repository: 'https://github.com/springdoc/springdoc-openapi',
        github: 'springdoc/springdoc-openapi',
        changelogFiles: [
          'CHANGELOG.md',
          'CHANGES.md',
          'RELEASE_NOTES.md',
          'HISTORY.md'
        ]
      }
    })
  })

  test('Should refuse a version with no POM as NOT_FOUND', async () => {
    registry = await startRegistry()

    const run = await runTim(
      [
        'deps',
        'source',
        'org.springdoc:springdoc-openapi-starter-webmvc-ui',
        '--release',
        '9.9.9',
        '--json'
      ],
      { env: registry.env }
    )

    expect({
      exitCode: run.exitCode,
      code: envelopeOf(run).errors[0].code
    }).toEqual({ exitCode: 2, code: 'NOT_FOUND' })
  })
})

describe('#renderSourceText', () => {
  test('Should say none found when no repository is named', () => {
    expect(
      renderSourceText({
        package: 'org.example:lonely',
        version: '1.0.0',
        repository: null,
        github: null,
        changelogFiles: ['CHANGELOG.md']
      })
    ).toBe(
      [
        'org.example:lonely 1.0.0',
        'Repository: none found',
        'GitHub: none found',
        'Changelog files to look for: CHANGELOG.md'
      ].join('\n')
    )
  })
})
