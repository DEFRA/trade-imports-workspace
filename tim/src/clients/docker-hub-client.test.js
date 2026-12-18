import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { closeHttpMocks, installHttpMocks } from '../test-support/http-mock.js'
import { createDockerHubClient } from './docker-hub-client.js'

const HUB = 'https://hub.docker.com'
const TAGS_PATH = '/v2/namespaces/defradigital/repositories/node/tags'

const fixture = (name) =>
  JSON.parse(
    readFileSync(
      new URL(`../test-support/fixtures/docker-hub/${name}`, import.meta.url),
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

describe('#tags', () => {
  test('Should give every tag across the pages, with when each was last pushed', async () => {
    mockPool(HUB)
      .get(TAGS_PATH)
      .query({ page_size: '100' })
      .reply(200, fixture('node-tags-page-1.json'))
      .get(TAGS_PATH)
      .query({ page: '2', page_size: '100' })
      .reply(200, fixture('node-tags-page-2.json'))

    const tags = await createDockerHubClient({ baseUrl: HUB }).tags(
      'defradigital',
      'node'
    )

    expect(tags).toEqual([
      { name: '3.2.13-node26.15.1', pushedAt: '2026-12-12T09:14:03.000000Z' },
      { name: '3.2.8-node26.13.1', pushedAt: '2026-11-20T08:00:00.000000Z' },
      { name: 'latest', pushedAt: '2026-10-01T08:00:00.000000Z' }
    ])
  })

  test('Should ask the base URL given for every later page when Docker Hub links them on its own host', async () => {
    const mirror = 'https://hub.mirror.example'
    mockPool(mirror)
      .get(TAGS_PATH)
      .query({ page_size: '100' })
      .reply(200, fixture('node-tags-page-1.json'))
      .get(TAGS_PATH)
      .query({ page: '2', page_size: '100' })
      .reply(200, fixture('node-tags-page-2.json'))

    const tags = await createDockerHubClient({ baseUrl: mirror }).tags(
      'defradigital',
      'node'
    )

    expect(tags.map(({ name }) => name)).toEqual([
      '3.2.13-node26.15.1',
      '3.2.8-node26.13.1',
      'latest'
    ])
  })

  test('Should ask the Docker Hub DOCKER_HUB_URL names when no URL is given', async () => {
    const mirror = 'https://hub.mirror.example'
    const before = process.env.DOCKER_HUB_URL
    process.env.DOCKER_HUB_URL = mirror
    mockPool(mirror)
      .get(TAGS_PATH)
      .query({ page_size: '100' })
      .reply(200, fixture('node-tags-page-2.json'))

    try {
      const tags = await createDockerHubClient().tags('defradigital', 'node')

      expect(tags.map(({ name }) => name)).toEqual(['latest'])
    } finally {
      if (before === undefined) delete process.env.DOCKER_HUB_URL
      else process.env.DOCKER_HUB_URL = before
    }
  })

  test.each([
    [401, 'AUTH'],
    [404, 'NOT_FOUND'],
    [429, 'RATE_LIMIT'],
    [500, 'NETWORK']
  ])('Should map a %i from Docker Hub to %s', async (status, code) => {
    mockPool(HUB).get(TAGS_PATH).query(true).reply(status, {})

    await expect(
      createDockerHubClient({ baseUrl: HUB }).tags('defradigital', 'node')
    ).rejects.toMatchObject({ code })
  })

  test('Should refuse a body that is not JSON as PARSE', async () => {
    mockPool(HUB).get(TAGS_PATH).query(true).reply(200, 'not json')

    await expect(
      createDockerHubClient({ baseUrl: HUB }).tags('defradigital', 'node')
    ).rejects.toMatchObject({
      code: 'PARSE',
      message: 'tags(defradigital/node): invalid JSON response.'
    })
  })

  test('Should refuse a body with no results as PARSE', async () => {
    mockPool(HUB).get(TAGS_PATH).query(true).reply(200, { count: 0 })

    await expect(
      createDockerHubClient({ baseUrl: HUB }).tags('defradigital', 'node')
    ).rejects.toMatchObject({
      code: 'PARSE',
      message: 'tags(defradigital/node): the response has no results.'
    })
  })
})
