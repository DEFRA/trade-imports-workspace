import { describe, expect, test } from 'vitest'
import { exportFixturePage } from '../../test-support/words-fixture.js'
import { placeChange } from './place-change.js'

describe('#placeChange', () => {
  test('Should place the heading text of arrival-status on its title leaf', async () => {
    const baseExport = await exportFixturePage('arrival-status')

    expect(
      placeChange({
        baseExport,
        text: 'Has the consignment arrived in Great Britain?'
      })
    ).toEqual({ keyPath: ['title'] })
  })

  test('Should place a leaf in a group with no other leaf on its own', async () => {
    const baseExport = await exportFixturePage('arrival-status')

    expect(
      placeChange({
        baseExport,
        text: 'Select whether the consignment has arrived'
      })
    ).toEqual({ keyPath: ['errors', 'arrivalStatus'] })
  })

  test('Should list a leaf keyed by state when a sibling function leaf was not shown by the page', async () => {
    const baseExport = await exportFixturePage('arrival-status')

    expect(
      placeChange({
        baseExport,
        text: 'You will give the expected date of landing.'
      })
    ).toEqual({ reason: 'keyed-by-state' })
  })

  test('Should place a nested leaf whose siblings the base page showed', async () => {
    const baseExport = await exportFixturePage('arrival-status')
    const exportWhoseButtonShowsTheSibling = {
      ...baseExport,
      words: {
        statusHints: {
          shown: 'The page shows this.',
          alone: 'You will give the expected date of landing.'
        }
      },
      submitControls: [{ text: 'The page shows this.' }]
    }

    expect(
      placeChange({
        baseExport: exportWhoseButtonShowsTheSibling,
        text: 'You will give the expected date of landing.'
      })
    ).toEqual({ keyPath: ['statusHints', 'alone'] })
  })

  test('Should list a text rendered from a template-literal leaf as a function leaf', async () => {
    const baseExport = await exportFixturePage('arrival-status')

    expect(
      placeChange({
        baseExport,
        text: 'You must notify no later than 14 days after arrival.'
      })
    ).toEqual({ reason: 'function-leaf' })
  })

  test('Should list a text that no leaf holds as not in the copy when the page copy has no unread leaf', async () => {
    const baseExport = await exportFixturePage('arrival-status')

    expect(
      placeChange({ baseExport, text: 'Yes, it has already arrived' })
    ).toEqual({ reason: 'not-in-copy' })
  })

  test('Should list a text that no leaf holds as a function leaf when the page copy has an unread leaf', async () => {
    const baseExport = await exportFixturePage('origin')

    expect(placeChange({ baseExport, text: 'Spain' })).toEqual({
      reason: 'function-leaf'
    })
  })

  test('Should list a text held by two leaves as ambiguous', async () => {
    const baseExport = await exportFixturePage('repeated-words')

    expect(
      placeChange({ baseExport, text: 'Tell us about the consignment' })
    ).toEqual({ reason: 'ambiguous' })
  })
})
