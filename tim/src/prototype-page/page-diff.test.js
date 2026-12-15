import { describe, expect, test } from 'vitest'
import {
  FIXTURE_PIN,
  FIXTURE_PIN_NEWER,
  FIXTURE_SET,
  realPageReadOf
} from '../test-support/export-fixtures.js'
import { exportPage } from './export/index.js'
import { diffExports } from './page-diff.js'

const exportAt = (pin) =>
  exportPage({
    overlayId: FIXTURE_SET,
    realPage: realPageReadOf({ pin, pageId: 'arrival-status' })
  })

const older = () => exportAt(FIXTURE_PIN)
const newer = () => exportAt(FIXTURE_PIN_NEWER)

describe('#diffExports', () => {
  test('Should list the reworded, added and removed words with was and now', async () => {
    const { words } = diffExports(await older(), await newer())

    expect(words).toEqual([
      {
        key: 'title',
        change: 'reworded',
        was: 'Has the consignment arrived in Great Britain?',
        now: 'Has the consignment reached Great Britain?'
      },
      {
        key: 'closingNote',
        change: 'added',
        now: 'You can change this answer until you submit.'
      },
      {
        key: 'statusHints.not-yet-arrived',
        change: 'removed',
        was: 'You will give the expected date of landing.'
      }
    ])
  })

  test('Should list the heading change, the added option and a changed template', async () => {
    const { shape, templateChanged } = diffExports(await older(), await newer())

    expect(shape).toEqual([
      {
        change: 'heading-changed',
        was: 'Has the consignment arrived in Great Britain?',
        now: 'Has the consignment reached Great Britain?'
      },
      {
        change: 'option-added',
        field: 'arrivalStatus',
        value: 'unknown',
        label: 'I do not know'
      }
    ])
    expect(templateChanged).toBe(true)
  })

  test('Should give an empty diff for equal exports', async () => {
    const base = await older()

    expect(diffExports(base, base)).toEqual({
      words: [],
      shape: [],
      templateChanged: false,
      changesWhatTheRealPageAsks: false
    })
  })

  test('Should say the real page changes what it asks when an option is added', async () => {
    const diff = diffExports(await older(), await newer())

    expect(diff.changesWhatTheRealPageAsks).toBe(true)
  })

  test('Should report a template change when the template hash differs', async () => {
    const base = await older()

    expect(
      diffExports(base, { ...base, templateHash: 'other' }).templateChanged
    ).toBe(true)
  })
})
