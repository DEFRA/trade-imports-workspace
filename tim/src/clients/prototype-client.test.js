import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { closeHttpMocks, installHttpMocks } from '../test-support/http-mock.js'
import { createPrototypeClient } from './prototype-client.js'

const ORIGIN = 'http://localhost:3000'
const PATH = '/tools/real-journeys/plants/pages/arrival/form.json'
let mockPool

beforeEach(() => {
  ;({ mockPool } = installHttpMocks())
})
afterEach(() => closeHttpMocks())

describe('#pageForm', () => {
  test('Should give the form the prototype read from the real page', async () => {
    const body = {
      page: { id: 'arrival', slug: 'arrival' },
      form: { fields: [] }
    }
    mockPool(ORIGIN).get(PATH).reply(200, body)

    expect(await createPrototypeClient().pageForm('plants', 'arrival')).toEqual(
      body
    )
  })

  test('Should refuse with the REFUSED code when the real page does not render', async () => {
    mockPool(ORIGIN).get(PATH).reply(422, { status: 422 })

    await expect(
      createPrototypeClient().pageForm('plants', 'arrival')
    ).rejects.toMatchObject({
      code: 'REFUSED',
      message:
        'Reading page arrival: the real page does not render for any seeded notification.'
    })
  })

  test('Should refuse with the NOT_FOUND code when the prototype has no such page', async () => {
    mockPool(ORIGIN).get(PATH).reply(404, {})

    await expect(
      createPrototypeClient().pageForm('plants', 'arrival')
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  test('Should refuse with the NETWORK code and the status when the prototype fails', async () => {
    mockPool(ORIGIN).get(PATH).reply(500, {})

    await expect(
      createPrototypeClient().pageForm('plants', 'arrival')
    ).rejects.toMatchObject({
      code: 'NETWORK',
      message: 'Reading page arrival: the prototype returned 500.'
    })
  })

  test('Should refuse with the NETWORK code and no git history message when a page read gets 503', async () => {
    mockPool(ORIGIN).get(PATH).reply(503, {})

    await expect(
      createPrototypeClient().pageForm('plants', 'arrival')
    ).rejects.toMatchObject({
      code: 'NETWORK',
      message: 'Reading page arrival: the prototype returned 503.'
    })
  })

  test('Should encode the overlay and page names in the request path', async () => {
    mockPool(ORIGIN)
      .get('/tools/real-journeys/a%2Fb/pages/c%20d/form.json')
      .reply(200, { page: {} })

    expect(await createPrototypeClient().pageForm('a/b', 'c d')).toEqual({
      page: {}
    })
  })

  test('Should say to run npm run dev when nothing answers', async () => {
    mockPool(ORIGIN).get(PATH).replyWithError('connect ECONNREFUSED')

    await expect(
      createPrototypeClient().pageForm('plants', 'arrival')
    ).rejects.toMatchObject({
      code: 'NETWORK',
      message: expect.stringContaining('npm run dev')
    })
  })
})

describe('#inventory', () => {
  const INVENTORY_PATH = '/tools/real-journeys/plants/inventory.json'

  test('Should give the pages of the real journey', async () => {
    const rows = [{ id: 'arrival', slug: 'arrival' }]
    mockPool(ORIGIN).get(INVENTORY_PATH).reply(200, rows)

    expect(await createPrototypeClient().inventory('plants')).toEqual(rows)
  })

  test('Should refuse with the NOT_FOUND code when the overlay is not running', async () => {
    mockPool(ORIGIN).get(INVENTORY_PATH).reply(404, {})

    await expect(
      createPrototypeClient().inventory('plants')
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  test('Should say to run npm run dev when nothing answers', async () => {
    mockPool(ORIGIN).get(INVENTORY_PATH).replyWithError('connect ECONNREFUSED')

    await expect(
      createPrototypeClient().inventory('plants')
    ).rejects.toMatchObject({
      code: 'NETWORK',
      message: expect.stringContaining('npm run dev')
    })
  })
})

describe('#status', () => {
  const STATUS_PATH = '/tools/real-journeys/plants/status.json'

  test('Should give the running pin and the move', async () => {
    const body = { overlay: 'plants', pin: 'a'.repeat(40), move: null }
    mockPool(ORIGIN).get(STATUS_PATH).reply(200, body)

    expect(await createPrototypeClient().status('plants')).toEqual(body)
  })

  test('Should refuse with the NOT_FOUND code when the overlay is not running', async () => {
    mockPool(ORIGIN).get(STATUS_PATH).reply(404, {})

    await expect(
      createPrototypeClient().status('plants')
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})

describe('#kitOnlyFields', () => {
  const KIT_ONLY_PATH = '/tools/real-journeys/plants/kit-only-fields.json'

  test('Should give the Kit-only names of each taken page', async () => {
    const body = { arrival: ['note'], origin: [] }
    mockPool(ORIGIN).get(KIT_ONLY_PATH).reply(200, body)

    expect(await createPrototypeClient().kitOnlyFields('plants')).toEqual(body)
  })

  test('Should refuse with the NOT_FOUND code when the overlay is not running', async () => {
    mockPool(ORIGIN).get(KIT_ONLY_PATH).reply(404, {})

    await expect(
      createPrototypeClient().kitOnlyFields('plants')
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})

describe('#contentJourney', () => {
  const ADOPT_PATH = '/tools/real-journeys/plants/adopt/old-journey.json'

  test('Should give the content journey the prototype read', async () => {
    const body = { journey: 'old-journey', pages: [] }
    mockPool(ORIGIN).get(ADOPT_PATH).reply(200, body)

    expect(
      await createPrototypeClient().contentJourney('plants', 'old-journey')
    ).toEqual(body)
  })

  test('Should refuse with NOT_FOUND naming the content journey when the prototype has none', async () => {
    mockPool(ORIGIN).get(ADOPT_PATH).reply(404, {})

    await expect(
      createPrototypeClient().contentJourney('plants', 'old-journey')
    ).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message:
        'Reading the content journey old-journey: the prototype has no such overlay or content journey.'
    })
  })

  test('Should refuse with REFUSED when the prototype cannot read its git history', async () => {
    mockPool(ORIGIN).get(ADOPT_PATH).reply(503, 'no history')

    await expect(
      createPrototypeClient().contentJourney('plants', 'old-journey')
    ).rejects.toMatchObject({
      code: 'REFUSED',
      message:
        'Reading the content journey old-journey: the prototype cannot read its git history. Run adopt from a full git checkout of the prototype.'
    })
  })

  test('Should refuse with NETWORK and say to run npm run dev when nothing answers', async () => {
    await expect(
      createPrototypeClient({ baseUrl: 'http://127.0.0.1:1' }).contentJourney(
        'plants',
        'old-journey'
      )
    ).rejects.toMatchObject({
      code: 'NETWORK',
      message: expect.stringContaining('npm run dev')
    })
  })
})
