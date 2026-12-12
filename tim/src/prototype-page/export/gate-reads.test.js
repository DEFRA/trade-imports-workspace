import { describe, expect, test } from 'vitest'
import { gateReadsOf } from './gate-reads.js'

const gateWith = (metadata) => Object.assign(() => ({}), { metadata })

describe('#gateReadsOf', () => {
  test('Should mark the obligation an equalsGate and an includesGate read', () => {
    const { readIds, unrecognised } = gateReadsOf([
      {
        id: 'a',
        name: 'a',
        applyTo: gateWith({ gateType: 'equalsGate', obligationId: 'x' })
      },
      {
        id: 'b',
        name: 'b',
        applyTo: gateWith({ gateType: 'includesGate', obligationId: 'y' })
      }
    ])

    expect([...readIds]).toEqual(['x', 'y'])
    expect(unrecognised).toEqual([])
  })

  test('Should find an obligation named in a nested decision', () => {
    const { readIds } = gateReadsOf([
      {
        id: 'a',
        name: 'a',
        applyTo: gateWith({
          gateType: 'equalsGate',
          obligationId: 'x',
          whenTrue: { inScope: true, then: [{ obligationId: 'deep' }] }
        })
      }
    ])

    expect([...readIds]).toEqual(['x', 'deep'])
  })

  test('Should mark the gated obligation itself when the gate has no recognised metadata, and say so', () => {
    const { readIds, unrecognised } = gateReadsOf([
      { id: 'a', name: 'oddGated', applyTo: () => ({}) },
      {
        id: 'b',
        name: 'strange',
        applyTo: gateWith({ gateType: 'newGate', obligationId: 'z' })
      }
    ])

    expect([...readIds].sort()).toEqual(['a', 'b', 'z'])
    expect(unrecognised).toEqual(['oddGated', 'strange'])
  })

  test('Should read nothing from an obligation with no gate', () => {
    expect(gateReadsOf([{ id: 'a', name: 'a' }]).readIds.size).toBe(0)
  })
})
