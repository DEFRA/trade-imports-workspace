import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import {
  FIXTURE_CHECKOUT,
  FIXTURE_PIN,
  FIXTURE_PIN_NEWER,
  FIXTURE_SET,
  realPageReadOf
} from '../../test-support/export-fixtures.js'
import { hashOf } from './content-hash.js'
import { exportPage, exportPageWithNoCopy } from './index.js'

const exportOf = (pageId, { custom, pin } = {}) =>
  exportPage({
    journey: FIXTURE_SET,
    realPage: realPageReadOf({ pageId, pin }),
    custom
  })

describe('#exportPage', () => {
  test('Should export a custom page with no evaluation with no bound fields', async () => {
    const exported = await exportOf('dashboard', { custom: true })

    expect(exported).toMatchObject({
      kind: 'custom',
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

  test('Should read a field through an errorMessage expression and join it to its obligation, mandatory flag and gate read', async () => {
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

  test('Should read the heading from the copy title and the option labels from the template', async () => {
    const { heading, fields } = await exportOf('arrival-status')

    expect(heading).toBe('Has the consignment arrived in Great Britain?')
    expect(fields[0].options.map(({ label }) => label)).toEqual([
      'Yes, it has already arrived',
      'No, it has not arrived yet'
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

  test('Should read the select label, hint, options and button from the template', async () => {
    const { fields, submitControls } = await exportOf('origin')

    expect(fields[0]).toMatchObject({
      name: 'originCountry',
      label: 'Country',
      hint: 'Start typing a country name',
      mandatory: false
    })
    expect(fields[0].options.map(({ value }) => value)).toEqual(['ES', 'FR'])
    expect(submitControls).toEqual([
      { name: null, value: null, text: 'Save and continue' }
    ])
  })

  test('Should give the pin, the journey and a content hash that changes with the pin and its options', async () => {
    const original = await exportOf('origin')

    const newer = await exportOf('origin', { pin: FIXTURE_PIN_NEWER })

    expect(original).toMatchObject({ pin: FIXTURE_PIN, journey: FIXTURE_SET })
    expect(newer.fields[0].options.map(({ value }) => value)).toEqual([
      'ES',
      'FR',
      'IT'
    ])
    expect(newer.hash).not.toBe(original.hash)
  })

  test('Should give a custom page when asked to', async () => {
    expect((await exportOf('origin', { custom: true })).kind).toBe('custom')
  })

  test('Should refuse a page that has no feature folder', async () => {
    await expect(exportOf('nowhere')).rejects.toMatchObject({
      code: 'NOT_FOUND'
    })
  })

  describe('a field whose options a controller builds', () => {
    test('Should write a page whose items are a variable as a custom page that keeps the name and legend and marks the items and the conditional hint not read', async () => {
      const exported = await exportOf('transport-mode')

      expect(exported.kind).toBe('custom')
      expect(exported.fields[0]).toMatchObject({
        name: 'transportMode',
        label: 'How did the consignment travel?'
      })
      expect(exported.fieldsNotRead).toEqual([
        { field: 'transportMode', parts: ['items', 'hint'] }
      ])
    })

    test('Should take the options from the copy key named after the field, keeping each copy key', async () => {
      const exported = await exportOf('crossing')

      expect(exported.kind).toBe('radios')
      expect(exported.fields[0].options).toEqual([
        {
          label: 'By road',
          value: 'road',
          hint: '',
          checked: false,
          copyKeys: { label: 'crossing.road' }
        },
        {
          label: 'By rail',
          value: 'rail',
          hint: '',
          checked: false,
          copyKeys: { label: 'crossing.rail' }
        }
      ])
      expect(exported.fieldsNotRead).toEqual([])
    })
  })

  describe('copy error keys', () => {
    test('Should write a date field its required and invalid messages and keep the range key and the key naming no field as not modelled', async () => {
      const exported = await exportOf('arrival-date')

      expect(exported.kind).toBe('date')
      expect(exported.fields[0]).toMatchObject({
        name: 'arrivalDate',
        label: 'When did the consignment arrive?',
        hint: 'For example, 27 3 2026',
        copyKeys: { label: 'legend', hint: 'hint' }
      })
      expect(exported.fieldErrors).toEqual({
        arrivalDate: {
          required: 'Enter the arrival date',
          invalid: 'The arrival date must be a real date'
        }
      })
      expect(exported.rulesNotModelled).toEqual([
        {
          copyKey: 'arrivalDate.inFuture',
          message: 'The arrival date must not be in the future'
        },
        {
          copyKey: 'placeOfLandingNoLongerAvailable',
          message: 'Choose another place of landing'
        }
      ])
      expect(exported.fieldErrorKeys).toEqual([
        {
          field: 'arrivalDate',
          situation: 'required',
          message: 'Enter the arrival date',
          copyKey: 'arrivalDate.required'
        },
        {
          field: 'arrivalDate',
          situation: 'invalid',
          message: 'The arrival date must be a real date',
          copyKey: 'arrivalDate.invalid'
        }
      ])
    })

    test('Should write a form page its flat required message, its email format message and its character count limit', async () => {
      const exported = await exportOf('contact-details')

      expect(exported.kind).toBe('form')
      expect(exported.fieldErrors).toEqual({
        contactName: { required: 'Enter your name' },
        contactEmail: {
          required: 'Enter your email address',
          format: 'Enter an email address in the right format'
        },
        notes: { tooLong: 'Notes must be 200 characters or fewer' }
      })
      expect(
        exported.fields.map(({ name, inputType, maxLength }) => ({
          name,
          inputType,
          maxLength
        }))
      ).toEqual([
        { name: 'contactName', inputType: undefined, maxLength: undefined },
        { name: 'contactEmail', inputType: 'email', maxLength: undefined },
        { name: 'notes', inputType: undefined, maxLength: 200 }
      ])
      expect(exported.rulesNotModelled).toEqual([])
    })

    test('Should mark the field of an optional obligation as not mandatory', async () => {
      const { fields } = await exportOf('contact-details')

      expect(fields.map(({ name, mandatory }) => [name, mandatory])).toEqual([
        ['contactName', true],
        ['contactEmail', true],
        ['notes', false]
      ])
    })
  })
})

describe('#exportPageWithNoCopy', () => {
  test('Should export a page with no feature folder as a custom page with no words, fields, errors or copy file', () => {
    const exported = exportPageWithNoCopy({
      journey: FIXTURE_SET,
      realPage: {
        set: FIXTURE_SET,
        pin: FIXTURE_PIN,
        page: { id: 'consignor-edit', slug: 'consignor-edit' }
      }
    })

    expect(exported).toEqual({
      journey: FIXTURE_SET,
      set: FIXTURE_SET,
      page: { id: 'consignor-edit', slug: 'consignor-edit' },
      kind: 'custom',
      title: 'consignor-edit',
      heading: 'consignor-edit',
      pin: FIXTURE_PIN,
      words: {},
      notRead: [],
      fields: [],
      submitControls: [],
      errors: {},
      fieldErrors: {},
      fieldErrorKeys: [],
      rulesNotModelled: [],
      fieldsNotRead: [],
      unrecognisedGates: [],
      sourceHash: hashOf([]),
      templateHash: hashOf([]),
      hash: hashOf({
        pin: FIXTURE_PIN,
        heading: 'consignor-edit',
        words: {},
        notRead: [],
        fields: [],
        submitControls: []
      })
    })
  })
})
