import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { createPrototypeClient } from '../../clients/prototype-client.js'
import {
  closeHttpMocks,
  installHttpMocks
} from '../../test-support/http-mock.js'
import {
  ARRIVAL_STATUS_FORM,
  DASHBOARD_FORM,
  FIXTURE_CHECKOUT,
  FIXTURE_PIN,
  FIXTURE_SET,
  ORIGIN_FORM
} from '../../test-support/prototype-stand-in.js'
import { hashOf } from './content-hash.js'
import { exportPage } from './index.js'

const ORIGIN = 'http://localhost:3000'
let mockPool

beforeEach(() => {
  ;({ mockPool } = installHttpMocks())
})
afterEach(() => closeHttpMocks())

const serveForm = (pageId, form) =>
  mockPool(ORIGIN)
    .get(`/tools/real-journeys/${FIXTURE_SET}/pages/${pageId}/form.json`)
    .reply(200, {
      set: FIXTURE_SET,
      pin: FIXTURE_PIN,
      checkoutDir: FIXTURE_CHECKOUT,
      page: { id: pageId, slug: pageId },
      form
    })

const exportOf = (pageId, options = {}) =>
  exportPage({
    client: createPrototypeClient(),
    overlayId: FIXTURE_SET,
    pageId,
    ...options
  })

describe('#exportPage', () => {
  test('Should export a live-data page with no evaluation as a custom page carrying the live-data mark and no bound fields', async () => {
    serveForm('dashboard', DASHBOARD_FORM)

    const exported = await exportOf('dashboard', { liveData: true })

    expect(exported).toMatchObject({
      kind: 'custom',
      liveData: true,
      fields: [],
      heading: 'Your notifications'
    })
    const dashboardFolder = join(
      FIXTURE_CHECKOUT,
      'src/server/app/sets',
      FIXTURE_SET,
      'journeys/linear/features/dashboard'
    )
    expect(exported.sourceHash).toBe(
      hashOf([
        readFileSync(join(dashboardFolder, 'page.js'), 'utf8'),
        readFileSync(join(dashboardFolder, 'copy', 'copy.en.js'), 'utf8')
      ])
    )
  })

  test('Should hash the pin, heading, words, unread copy paths, fields and submit controls, leaving the copy file path out', async () => {
    serveForm('arrival-status', ARRIVAL_STATUS_FORM)

    const exported = await exportOf('arrival-status')

    const { pin, heading, words, notRead, fields, submitControls } = exported
    expect(exported.hash).toBe(
      hashOf({ pin, heading, words, notRead, fields, submitControls })
    )
  })

  test('Should name the English copy file relative to the checkout', async () => {
    serveForm('arrival-status', ARRIVAL_STATUS_FORM)

    const { copyFile } = await exportOf('arrival-status')

    expect(copyFile).toBe(
      'src/server/app/sets/demo-set/journeys/linear/features/arrival-status/copy/copy.en.js'
    )
  })

  test('Should leave the live-data mark off an export taken without it', async () => {
    serveForm('dashboard', DASHBOARD_FORM)

    expect(await exportOf('dashboard')).not.toHaveProperty('liveData')
  })

  test('Should join each rendered field to its obligation, mandatory flag and gate read', async () => {
    serveForm('arrival-status', ARRIVAL_STATUS_FORM)

    const { fields } = await exportOf('arrival-status')

    expect(
      fields.map(
        ({ name, obligation, mandatory, gateRead, kind, options }) => ({
          name,
          obligation,
          mandatory,
          gateRead,
          kind,
          values: options?.map(({ value }) => value)
        })
      )
    ).toEqual([
      {
        name: 'arrivalStatus',
        obligation: 'arrivalStatus',
        mandatory: true,
        gateRead: false,
        kind: 'radios',
        values: ['already-arrived', 'not-yet-arrived']
      },
      {
        name: 'commodityType',
        obligation: 'commodityType',
        mandatory: true,
        gateRead: true,
        kind: 'not-rendered',
        values: undefined
      }
    ])
  })

  test('Should give the words as data with a template-literal leaf as a Nunjucks string', async () => {
    serveForm('arrival-status', ARRIVAL_STATUS_FORM)

    const { words, notRead, errors } = await exportOf('arrival-status')

    expect(words.statusHints['already-arrived']).toEqual({
      nunjucks: 'You must notify no later than {{ days }} days after arrival.',
      args: ['days']
    })
    expect(notRead).toEqual([])
    expect(errors).toEqual({
      arrivalStatus: 'Select whether the consignment has arrived'
    })
  })

  test('Should list a logic leaf as not read, with its key path', async () => {
    serveForm('origin', ORIGIN_FORM)

    const { notRead, kind } = await exportOf('origin')

    expect(notRead).toEqual(['countryLabel'])
    expect(kind).toBe('select')
  })

  test('Should give the pin, the overlay and a content hash that changes with one option label', async () => {
    serveForm('origin', ORIGIN_FORM)
    const original = await exportOf('origin')
    const [country] = ORIGIN_FORM.fields
    serveForm('origin', {
      ...ORIGIN_FORM,
      fields: [
        {
          ...country,
          options: [{ ...country.options[0], label: 'Espana' }]
        }
      ]
    })

    const changed = await exportOf('origin')

    expect(original).toMatchObject({ pin: FIXTURE_PIN, overlay: FIXTURE_SET })
    expect(changed.hash).not.toBe(original.hash)
    expect(changed.sourceHash).toBe(original.sourceHash)
  })

  test('Should give a custom page when asked to', async () => {
    serveForm('origin', ORIGIN_FORM)

    expect((await exportOf('origin', { custom: true })).kind).toBe('custom')
  })

  test('Should refuse a page that has no feature folder', async () => {
    serveForm('nowhere', ORIGIN_FORM)

    await expect(exportOf('nowhere')).rejects.toMatchObject({
      code: 'NOT_FOUND'
    })
  })
})
