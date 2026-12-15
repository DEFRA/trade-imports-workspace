import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { createPrototypeClient } from '../../clients/prototype-client.js'
import {
  REFUSED_EXPORT_PAGE_ID,
  startPrototypeStandIn
} from '../../test-support/prototype-stand-in.js'
import { matchableOf, readRealPages } from './real-pages.js'

let standIn
let client

beforeAll(async () => {
  standIn = await startPrototypeStandIn()
  client = createPrototypeClient({ baseUrl: standIn.url })
})
afterAll(() => standIn.stop())

const read = (pageIds) =>
  readRealPages({
    client,
    overlayId: 'demo-set',
    inventoryRows: pageIds.map((id) => ({ id, slug: id })),
    isLiveData: (pageId) => pageId === 'dashboard',
    log: () => {}
  })

describe('#readRealPages', () => {
  test('Should export every real page and name each page the prototype refuses with its reason', async () => {
    const { exports, leftOut } = await read([
      'origin',
      'dashboard',
      REFUSED_EXPORT_PAGE_ID
    ])

    expect([...exports.keys()]).toEqual(['origin', 'dashboard'])
    expect(exports.get('dashboard').liveData).toBe(true)
    expect(leftOut).toEqual([
      {
        page: REFUSED_EXPORT_PAGE_ID,
        reason: `Reading page ${REFUSED_EXPORT_PAGE_ID}: the real page does not render for any seeded notification.`
      }
    ])
  })
})

describe('#matchableOf', () => {
  test('Should give the id, the heading and only the fields the page shows', async () => {
    const { exports } = await read(['arrival-status'])

    expect(matchableOf(exports.get('arrival-status'))).toMatchObject({
      id: 'arrival-status',
      heading: 'Has the consignment arrived in Great Britain?',
      fields: [{ name: 'arrivalStatus', kind: 'radios' }]
    })
    expect(
      matchableOf(exports.get('arrival-status')).fields.map(({ name }) => name)
    ).toEqual(['arrivalStatus'])
  })
})
