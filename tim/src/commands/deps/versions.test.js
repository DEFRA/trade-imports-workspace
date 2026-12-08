import { readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { afterEach, describe, expect, test } from 'vitest'
import { z } from 'zod'
import { createDepsWorkspace } from '../../test-support/deps-workspace.js'
import {
  envelopeOf,
  runTim,
  runTimInWorkspace
} from '../../test-support/tim-cli.js'
import { renderVersionsText } from './versions.js'

const METADATA_PATH =
  '/maven2/org/springdoc/springdoc-openapi-starter-webmvc-ui/maven-metadata.xml'
const fixtureText = (path) =>
  readFileSync(
    new URL(`../../test-support/fixtures/${path}`, import.meta.url),
    'utf8'
  )
const springdocMetadata = fixtureText('maven-central/springdoc-webmvc-ui.xml')
const springdocSearch = fixtureText(
  'maven-central/springdoc-webmvc-ui-search.json'
)

const ONE_DAY_MS = 24 * 60 * 60 * 1000
const daysAgo = (days) => new Date(Date.now() - days * ONE_DAY_MS).toISOString()

const envelopeSchema = z.object({
  ok: z.literal(true),
  schema_version: z.literal(1),
  result: z
    .object({
      package: z.string(),
      ecosystem: z.enum(['npm', 'maven']),
      versions: z.array(z.string()),
      published: z.record(z.string(), z.string()),
      installableBefore: z.string().optional()
    })
    .strict()
})

let registry
let root

afterEach(async () => {
  await registry?.close()
  registry = undefined
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const startRegistry = async () => {
  const answers = {
    [METADATA_PATH]: { type: 'application/xml', body: springdocMetadata },
    '/solrsearch/select': { type: 'application/json', body: springdocSearch },
    '/govuk-frontend': {
      type: 'application/json',
      body: JSON.stringify({ versions: { '6.5.0': {}, '6.6.0': {} } })
    },
    '/cssnano': {
      type: 'application/json',
      body: JSON.stringify({
        versions: { '7.1.0': {}, '10.0.2': {}, '11.0.0-beta.1': {} },
        time: {
          '7.1.0': daysAgo(60),
          '10.0.2': daysAgo(1),
          '11.0.0-beta.1': daysAgo(30)
        }
      })
    }
  }
  const server = createServer((request, response) => {
    const answer = answers[new URL(request.url, 'http://registry').pathname]
    response.writeHead(answer ? 200 : 404, {
      'content-type': answer?.type ?? 'text/plain'
    })
    response.end(answer?.body ?? '')
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const origin = `http://127.0.0.1:${server.address().port}`
  return {
    env: {
      MAVEN_CENTRAL_URL: `${origin}/maven2`,
      MAVEN_CENTRAL_SEARCH_URL: origin,
      npm_config_registry: `${origin}/`
    },
    close: () => new Promise((resolve) => server.close(resolve))
  }
}

describe('tim deps versions', () => {
  test('Should list the Maven Central versions of a groupId:artifactId as JSON, with when each was published', async () => {
    registry = await startRegistry()

    const run = await runTim(
      [
        'deps',
        'versions',
        'org.springdoc:springdoc-openapi-starter-webmvc-ui',
        '--json'
      ],
      { env: registry.env }
    )

    expect({
      exitCode: run.exitCode,
      result: envelopeSchema.parse(envelopeOf(run)).result
    }).toEqual({
      exitCode: 0,
      result: {
        package: 'org.springdoc:springdoc-openapi-starter-webmvc-ui',
        ecosystem: 'maven',
        versions: ['2.8.13', '2.8.14', '3.0.0-RC1', '3.0.0'],
        published: {
          '2.8.13': '2025-09-26T00:00:00.000Z',
          '2.8.14': '2025-10-24T00:00:00.000Z',
          '3.0.0-RC1': '2025-11-03T00:00:00.000Z',
          '3.0.0': '2025-12-06T00:00:00.000Z'
        }
      }
    })
  })

  test('Should print the npm versions of an npm package one a line', async () => {
    registry = await startRegistry()

    const run = await runTim(['deps', 'versions', 'govuk-frontend'], {
      env: registry.env
    })

    expect({ exitCode: run.exitCode, stdout: run.stdout }).toEqual({
      exitCode: 0,
      stdout: '6.5.0\n6.6.0'
    })
  })

  test('Should list only the stable versions older than the cooldown with --installable, and say the cut-off on stderr', async () => {
    registry = await startRegistry()
    root = createDepsWorkspace({ cloned: [] })

    const run = await runTimInWorkspace(
      root,
      ['deps', 'versions', 'cssnano', '--installable'],
      { env: registry.env }
    )

    expect({
      exitCode: run.exitCode,
      stdout: run.stdout,
      stderr: run.stderr
    }).toEqual({
      exitCode: 0,
      stdout: '7.1.0',
      stderr: expect.stringMatching(
        /^Installable: stable versions published before \S+ \(\d{4}-\d\d-\d\d\), 7 days ago, the cooldown in config\/dependency-sets\.json\.$/
      )
    })
  })

  test('Should refuse a coordinate Maven Central does not have, saying so', async () => {
    registry = await startRegistry()

    const run = await runTim(
      ['deps', 'versions', 'org.example:no-such-artifact', '--json'],
      { env: registry.env }
    )

    expect(envelopeOf(run)).toMatchObject({
      ok: false,
      errors: [
        {
          code: 'NOT_FOUND',
          message:
            'publishedVersions(org.example:no-such-artifact): Maven Central has no such groupId:artifactId.'
        }
      ]
    })
  })
})

describe('#renderVersionsText', () => {
  test('Should print one version a line', () => {
    expect(renderVersionsText({ versions: ['2.8.14', '3.0.0'] })).toBe(
      '2.8.14\n3.0.0'
    )
  })
})
