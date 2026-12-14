import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createPrototypeClient } from '../clients/prototype-client.js'
import { closeHttpMocks, installHttpMocks } from '../test-support/http-mock.js'
import {
  ARRIVAL_STATUS_FORM,
  ARRIVAL_STATUS_FORM_NEWER,
  FIXTURE_CHECKOUT,
  FIXTURE_CHECKOUT_NEWER,
  FIXTURE_PIN,
  FIXTURE_PIN_NEWER,
  FIXTURE_SET
} from '../test-support/prototype-stand-in.js'
import { exportPage } from './export/index.js'
import { diffExports } from './page-diff.js'

const ORIGIN = 'http://localhost:3000'
let mockPool

beforeEach(() => {
  ;({ mockPool } = installHttpMocks())
})
afterEach(() => closeHttpMocks())

const exportAt = async ({ pin, checkoutDir, form }) => {
  mockPool(ORIGIN)
    .get(`/tools/real-journeys/${FIXTURE_SET}/pages/arrival-status/form.json`)
    .reply(200, {
      set: FIXTURE_SET,
      pin,
      checkoutDir,
      page: { id: 'arrival-status', slug: 'arrival-status' },
      form
    })
  return exportPage({
    client: createPrototypeClient(),
    overlayId: FIXTURE_SET,
    pageId: 'arrival-status'
  })
}

const older = () =>
  exportAt({
    pin: FIXTURE_PIN,
    checkoutDir: FIXTURE_CHECKOUT,
    form: ARRIVAL_STATUS_FORM
  })
const newer = () =>
  exportAt({
    pin: FIXTURE_PIN_NEWER,
    checkoutDir: FIXTURE_CHECKOUT_NEWER,
    form: ARRIVAL_STATUS_FORM_NEWER
  })

describe('#diffExports', () => {
  test('Should list the reworded, added and removed words with was and now', async () => {
    const { words } = diffExports(await older(), await newer())

    expect(words).toEqual([
      {
        key: 'title',
        change: 'reworded',
        was: 'Has the consignment arrived in Great Britain?',
        now: 'Has the consignment reached Great Britain?'
      },
      {
        key: 'closingNote',
        change: 'added',
        now: 'You can change this answer until you submit.'
      },
      {
        key: 'statusHints.not-yet-arrived',
        change: 'removed',
        was: 'You will give the expected date of landing.'
      }
    ])
  })

  test('Should list the heading change, the added option and a changed template', async () => {
    const { shape, templateChanged } = diffExports(await older(), await newer())

    expect(shape).toEqual([
      {
        change: 'heading-changed',
        was: 'Has the consignment arrived in Great Britain?',
        now: 'Has the consignment reached Great Britain?'
      },
      {
        change: 'option-added',
        field: 'arrivalStatus',
        value: 'unknown',
        label: 'I do not know'
      }
    ])
    expect(templateChanged).toBe(true)
  })

  test('Should give an empty diff for equal exports', async () => {
    const base = await older()

    expect(diffExports(base, base)).toEqual({
      words: [],
      shape: [],
      templateChanged: false,
      changesWhatTheRealPageAsks: false
    })
  })

  test('Should say the real page changes what it asks when an option is added', async () => {
    const diff = diffExports(await older(), await newer())

    expect(diff.changesWhatTheRealPageAsks).toBe(true)
  })

  test('Should report a template change when the template hash differs', async () => {
    const base = await older()

    expect(
      diffExports(base, { ...base, templateHash: 'other' }).templateChanged
    ).toBe(true)
  })
})
