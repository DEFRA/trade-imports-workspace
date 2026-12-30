import { describe, expect, test } from 'vitest'
import {
  doneKeyOf,
  doneKeysOf,
  rulesSkippingPartsOf,
  statusPlanOf
} from './status-plan.js'

const questionOf = (id, kind = 'radios') => ({
  page: { id },
  kind,
  fields: [{ name: id, kind, options: [] }]
})

const flowPages = [
  questionOf('a'),
  questionOf('b', 'input'),
  { page: { id: 'c' }, kind: 'form', fields: [] },
  { page: { id: 'd' }, kind: 'custom', fields: [] },
  questionOf('e')
]
const rows = [['a', 'b', 'c'], ['d'], ['e']]
const nextRulesByPageId = {
  a: [
    { when: { key: 'a', equals: 'yes' }, goto: 'b' },
    { when: { key: 'a', equals: 'no' }, goto: 'c' }
  ]
}

const plan = () => statusPlanOf({ flowPages, rows, nextRulesByPageId })

describe('statusPlanOf', () => {
  test('keys a part by its answer, its form, or a done key when it stores nothing or a rule skips it', () => {
    expect(plan().statusKeyByPageId).toEqual({
      a: { key: 'a', setBy: 'answer' },
      b: { key: doneKeyOf('b'), setBy: 'done' },
      c: { key: 'cAnswers', setBy: 'form' },
      d: { key: doneKeyOf('d'), setBy: 'done' },
      e: { key: 'e', setBy: 'answer' }
    })
  })

  test('lists the done key each part that stores nothing or is skipped sets on its own submit', () => {
    expect(plan().doneKeyByPageId).toEqual({
      b: 'snapshotDone_b',
      d: 'snapshotDone_d'
    })
  })

  test('says a rule skips the parts of its row that come before where it goes', () => {
    expect(plan().skips).toEqual([
      { fromPageId: 'a', ruleIndex: 1, goto: 'c', skippedPageIds: ['b'] }
    ])
  })

  test('skips every later part of the row when a rule goes outside the row', () => {
    const outside = statusPlanOf({
      flowPages,
      rows,
      nextRulesByPageId: {
        a: [{ when: { key: 'a', equals: 'no' }, goto: 'e' }]
      }
    })

    expect(outside.skips[0].skippedPageIds).toEqual(['b', 'c'])
  })
})

describe('rulesSkippingPartsOf', () => {
  test('sets the done keys of the skipped parts on the rule that skips them and nowhere else', () => {
    const rules = rulesSkippingPartsOf({
      plan: plan(),
      pageId: 'a',
      rules: nextRulesByPageId.a
    })

    expect(rules).toEqual([
      nextRulesByPageId.a[0],
      { ...nextRulesByPageId.a[1], set: { snapshotDone_b: true } }
    ])
  })
})

describe('doneKeysOf', () => {
  test('counts a submitted answer, a submitted form, and the parts a rule skipped', () => {
    const doneKeys = doneKeysOf({
      plan: plan(),
      flowPages,
      steps: [
        { pageId: 'a', formBody: 'a=no', nextPageId: 'c' },
        { pageId: 'c', formBody: 'x=1', nextPageId: 'd' },
        { pageId: 'd', formBody: '', nextPageId: 'e' }
      ]
    })

    expect(doneKeys).toEqual(
      new Set(['a', 'snapshotDone_b', 'cAnswers', 'snapshotDone_d'])
    )
  })

  test('does not count a question page whose submission held no answer', () => {
    const doneKeys = doneKeysOf({
      plan: plan(),
      flowPages,
      steps: [{ pageId: 'e', formBody: 'crumb=x', nextPageId: 'a' }]
    })

    expect(doneKeys).toEqual(new Set())
  })
})
