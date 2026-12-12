import { describe, expect, test } from 'vitest'
import { placeholdersFor } from './placeholders.js'

const dropped = (name, gateRead) => ({
  name,
  kind: 'not-rendered',
  mandatory: true,
  gateRead
})

describe('#placeholdersFor', () => {
  test('Should state a placeholder for each mandatory field the page does not ask for', () => {
    expect(placeholdersFor([dropped('country', false)])).toEqual({
      country: 'PLACEHOLDER-VALUE'
    })
  })

  test('Should state none for a field the page asks for or one that is optional', () => {
    expect(
      placeholdersFor([
        { name: 'shown', kind: 'radios', mandatory: true, gateRead: false },
        { ...dropped('optional', false), mandatory: false }
      ])
    ).toEqual({})
  })

  test('Should refuse when an applyTo gate reads a dropped field', () => {
    expect(() => placeholdersFor([dropped('commodityType', true)])).toThrow(
      'needs a person: commodityType is read by an applyTo gate'
    )
  })
})
