import { describe, expect, test } from 'vitest'
import { joinRendered } from './join-rendered.js'

describe('#joinRendered', () => {
  test('Should give a rendered field with no binding no obligation, not mandatory and not gate-read', () => {
    expect(
      joinRendered({ rendered: [{ name: 'extra', kind: 'text' }], bound: [] })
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

  test('Should keep a bound field the form does not render, marked not-rendered', () => {
    expect(
      joinRendered({
        rendered: [],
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
