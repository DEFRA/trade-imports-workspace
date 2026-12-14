import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import {
  FIXTURE_CHECKOUT,
  FIXTURE_SET
} from '../../test-support/prototype-stand-in.js'
import { boundFieldsOf } from './bound-fields.js'

const setDir = join(FIXTURE_CHECKOUT, 'src/server/app/sets', FIXTURE_SET)
const folderOf = (name) => join(setDir, 'journeys/linear/features', name)

describe('#boundFieldsOf', () => {
  test('Should give each binding its obligation, mandatory flag and gate read', async () => {
    const { fields, unrecognisedGates } = await boundFieldsOf({
      setDir,
      folder: folderOf('arrival-status')
    })

    expect(fields).toEqual([
      {
        name: 'arrivalStatus',
        obligation: 'arrivalStatus',
        mandatory: true,
        gateRead: false
      },
      {
        name: 'commodityType',
        obligation: 'commodityType',
        mandatory: true,
        gateRead: true
      }
    ])
    expect(unrecognisedGates).toEqual([])
  })

  test('Should give an optional obligation as not mandatory', async () => {
    const { fields } = await boundFieldsOf({
      setDir,
      folder: folderOf('origin')
    })

    expect(fields).toEqual([
      {
        name: 'originCountry',
        obligation: 'originCountry',
        mandatory: false,
        gateRead: false
      }
    ])
  })
})

describe('#boundFieldsOf a folder with no evaluation', () => {
  test('Should bind no fields', async () => {
    const result = await boundFieldsOf({
      setDir,
      folder: folderOf('dashboard')
    })

    expect(result).toEqual({ fields: [], unrecognisedGates: [] })
  })
})
