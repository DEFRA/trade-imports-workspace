import { describe, expect, test } from 'vitest'
import { joinReadFields } from './join-read-fields.js'

describe('#joinReadFields', () => {
  test('Should give a read field with no binding no obligation, not mandatory and not gate-read', () => {
    expect(
      joinReadFields({
        readFields: [{ name: 'extra', kind: 'text' }],
        bound: []
      })
    ).toEqual([
      {
        name: 'extra',
        kind: 'text',
        obligation: null,
        mandatory: false,
        gateRead: false
      }
    ])
  })

  test('Should keep a bound field the template does not show, marked not-rendered', () => {
    expect(
      joinReadFields({
        readFields: [],
        bound: [
          {
            name: 'hidden',
            obligation: 'hidden',
            mandatory: true,
            gateRead: true
          }
        ]
      })
    ).toEqual([
      {
        name: 'hidden',
        obligation: 'hidden',
        mandatory: true,
        gateRead: true,
        kind: 'not-rendered',
        controls: []
      }
    ])
  })
})
