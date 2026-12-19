import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { exportPage } from '../prototype-page/export/index.js'

const here = dirname(fileURLToPath(import.meta.url))

const fixtureCheckout = (name) =>
  join(here, '..', 'prototype-page', 'export', '__fixtures__', name)

export const FIXTURE_CHECKOUT = fixtureCheckout('frontend')

export const FIXTURE_SET = 'demo-set'
export const FIXTURE_PIN = 'a'.repeat(40)

export const FIXTURE_CHECKOUT_NEWER = fixtureCheckout('frontend-newer')
export const FIXTURE_PIN_NEWER = 'c'.repeat(40)

const CHECKOUT_AT_PIN = {
  [FIXTURE_PIN]: FIXTURE_CHECKOUT,
  [FIXTURE_PIN_NEWER]: FIXTURE_CHECKOUT_NEWER
}

/**
 * A real export of a fixture page, read from the fixture frontend.
 *
 * @param {string} pageId
 * @param {{ custom?: boolean }} [options]
 * @returns {Promise<object>}
 */
export const exportFixturePage = (pageId, { custom } = {}) =>
  exportPage({
    journey: FIXTURE_SET,
    realPage: realPageReadOf({ pageId }),
    custom
  })

export const realPageReadOf = ({ pin = FIXTURE_PIN, pageId }) => {
  const checkoutDir = CHECKOUT_AT_PIN[pin]
  if (!checkoutDir) {
    throw new Error(`No fixture pin named ${pin}`)
  }
  return {
    set: FIXTURE_SET,
    pin,
    checkoutDir,
    page: { id: pageId, slug: pageId }
  }
}
