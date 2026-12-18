import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { closeHttpMocks, installHttpMocks } from '../test-support/http-mock.js'
import { createNodejsDistClient } from './nodejs-dist-client.js'

const DIST = 'https://nodejs.org'

const releaseIndex = () =>
  JSON.parse(
    readFileSync(
      new URL(
        '../test-support/fixtures/nodejs-dist/index.json',
        import.meta.url
      ),
      'utf8'
    )
  )

let mockPool

beforeEach(() => {
  ;({ mockPool } = installHttpMocks())
})

afterEach(() => {
  closeHttpMocks()
})

describe('#releases', () => {
  test('Should give each release with its date, bundled npm, LTS name and security flag, leaving out an entry with no version', async () => {
    mockPool(DIST).get('/dist/index.json').reply(200, releaseIndex())

    const releases = await createNodejsDistClient({
      baseUrl: `${DIST}/dist/`
    }).releases()

    expect(releases).toEqual([
      {
        version: '27.1.0',
        date: '2026-12-10',
        npm: '12.1.0',
        lts: false,
        security: false
      },
      {
        version: '26.15.1',
        date: '2026-12-09',
        npm: '11.21.0',
        lts: 'Krypton',
        security: true
      },
      {
        version: '26.13.1',
        date: '2026-11-12',
        npm: '11.19.0',
        lts: 'Krypton',
        security: false
      },
      {
        version: '24.22.3',
        date: '2026-11-05',
        npm: '11.6.2',
        lts: 'Jod',
        security: false
      }
    ])
  })

  test('Should ask the index NODEJS_DIST_URL names when no URL is given', async () => {
    const mirror = 'https://node.mirror.example'
    const before = process.env.NODEJS_DIST_URL
    process.env.NODEJS_DIST_URL = `${mirror}/dist`
    mockPool(mirror).get('/dist/index.json').reply(200, [])

    try {
      expect(await createNodejsDistClient().releases()).toEqual([])
    } finally {
      if (before === undefined) delete process.env.NODEJS_DIST_URL
      else process.env.NODEJS_DIST_URL = before
    }
  })

  test.each([
    [404, 'NOT_FOUND'],
    [429, 'RATE_LIMIT'],
    [503, 'NETWORK']
  ])('Should map a %i from nodejs.org to %s', async (status, code) => {
    mockPool(DIST).get('/dist/index.json').reply(status, {})

    await expect(
      createNodejsDistClient({ baseUrl: `${DIST}/dist` }).releases()
    ).rejects.toMatchObject({ code })
  })

  test('Should refuse an index that is not a list as PARSE', async () => {
    mockPool(DIST).get('/dist/index.json').reply(200, { versions: [] })

    await expect(
      createNodejsDistClient({ baseUrl: `${DIST}/dist` }).releases()
    ).rejects.toMatchObject({
      code: 'PARSE',
      message: 'releases(): the index is not a list.'
    })
  })

  test('Should refuse a body that is not JSON as PARSE', async () => {
    mockPool(DIST).get('/dist/index.json').reply(200, '<html>')

    await expect(
      createNodejsDistClient({ baseUrl: `${DIST}/dist` }).releases()
    ).rejects.toMatchObject({
      code: 'PARSE',
      message: 'releases(): invalid JSON response.'
    })
  })
})
