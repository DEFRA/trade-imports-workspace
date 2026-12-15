import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import {
  DASHBOARD_FORM,
  FIXTURE_CHECKOUT,
  FIXTURE_PIN,
  FIXTURE_SET,
  ORIGIN_FORM,
  realPageReadOf
} from '../../test-support/export-fixtures.js'
import { hashOf } from './content-hash.js'
import { exportPage } from './index.js'

const exportOf = (pageId, { form, custom } = {}) =>
  exportPage({
    overlayId: FIXTURE_SET,
    realPage: { ...realPageReadOf({ pageId }), ...(form && { form }) },
    custom
  })

describe('#exportPage', () => {
  test('Should export a custom page with no evaluation with no bound fields', async () => {
    const exported = await exportOf('dashboard', { custom: true })

    expect(exported).toMatchObject({
      kind: 'custom',
      fields: [],
      heading: DASHBOARD_FORM.heading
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
    const exported = await exportOf('arrival-status')

    const { pin, heading, words, notRead, fields, submitControls } = exported
    expect(exported.hash).toBe(
      hashOf({ pin, heading, words, notRead, fields, submitControls })
    )
  })

  test('Should name the English copy file relative to the checkout', async () => {
    const { copyFile } = await exportOf('arrival-status')

    expect(copyFile).toBe(
      'src/server/app/sets/demo-set/journeys/linear/features/arrival-status/copy/copy.en.js'
    )
  })

  test('Should join each rendered field to its obligation, mandatory flag and gate read', async () => {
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
    const { notRead, kind } = await exportOf('origin')

    expect(notRead).toEqual(['countryLabel'])
    expect(kind).toBe('select')
  })

  test('Should give the pin, the overlay and a content hash that changes with one option label', async () => {
    const original = await exportOf('origin')
    const [country] = ORIGIN_FORM.fields

    const changed = await exportOf('origin', {
      form: {
        ...ORIGIN_FORM,
        fields: [
          {
            ...country,
            options: [{ ...country.options[0], label: 'Espana' }]
          }
        ]
      }
    })

    expect(original).toMatchObject({ pin: FIXTURE_PIN, overlay: FIXTURE_SET })
    expect(changed.hash).not.toBe(original.hash)
    expect(changed.sourceHash).toBe(original.sourceHash)
  })

  test('Should give a custom page when asked to', async () => {
    expect((await exportOf('origin', { custom: true })).kind).toBe('custom')
  })

  test('Should refuse a page that has no feature folder', async () => {
    await expect(
      exportOf('nowhere', { form: ORIGIN_FORM })
    ).rejects.toMatchObject({
      code: 'NOT_FOUND'
    })
  })
})
