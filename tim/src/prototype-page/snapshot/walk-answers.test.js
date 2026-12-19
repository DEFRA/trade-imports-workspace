import { describe, expect, test } from 'vitest'
import { walkAnswersOf } from './walk-answers.js'

const radiosPage = (id, name) => ({
  page: { id, slug: id },
  kind: 'radios',
  fields: [{ name, kind: 'radios', options: [] }]
})

const datePage = {
  page: { id: 'arrival-date', slug: 'arrival-date' },
  kind: 'date',
  fields: [{ name: 'arrival-date', kind: 'date' }]
}

const step = (pageId, formBody, nextPageId) => ({
  pageId,
  formBody,
  nextPageId
})

describe('walkAnswersOf', () => {
  test('gives each page the last answer a walk gave it, under the page session key', () => {
    const { sampleAnswers } = walkAnswersOf({
      exportedPages: [radiosPage('arrival-status', 'arrival-status'), datePage],
      steps: [
        step('arrival-status', 'arrival-status=arrived', 'arrival-date'),
        step('arrival-status', 'arrival-status=not-arrived', 'arrival-date'),
        step(
          'arrival-date',
          'arrival-date-day=5&arrival-date-month=1&arrival-date-year=2027',
          'origin'
        )
      ]
    })

    expect(sampleAnswers).toEqual({
      arrivalStatus: 'not-arrived',
      arrivalDate: '2027-01-05'
    })
  })

  test('writes next rules for a page whose answer decided where the walks went', () => {
    const { nextRulesByPageId, undecidedPages } = walkAnswersOf({
      exportedPages: [radiosPage('arrival-status', 'arrival-status')],
      steps: [
        step('arrival-status', 'arrival-status=arrived', 'origin'),
        step('arrival-status', 'arrival-status=not-arrived', 'arrival-date')
      ]
    })

    expect({ nextRulesByPageId, undecidedPages }).toEqual({
      nextRulesByPageId: {
        'arrival-status': [
          {
            when: { key: 'arrivalStatus', equals: 'arrived' },
            goto: 'origin'
          },
          {
            when: { key: 'arrivalStatus', equals: 'not-arrived' },
            goto: 'arrival-date'
          }
        ]
      },
      undecidedPages: []
    })
  })

  test('names a page whose walks split with no single answer deciding it', () => {
    const { nextRulesByPageId, undecidedPages } = walkAnswersOf({
      exportedPages: [radiosPage('arrival-status', 'arrival-status')],
      steps: [
        step('arrival-status', 'arrival-status=arrived', 'origin'),
        step('arrival-status', 'arrival-status=arrived', 'arrival-date')
      ]
    })

    expect({ nextRulesByPageId, undecidedPages }).toEqual({
      nextRulesByPageId: {},
      undecidedPages: [
        { pageId: 'arrival-status', between: ['origin', 'arrival-date'] }
      ]
    })
  })

  test('leaves out a submission that held no answer', () => {
    const { sampleAnswers } = walkAnswersOf({
      exportedPages: [radiosPage('arrival-status', 'arrival-status')],
      steps: [step('arrival-status', 'crumb=x', 'origin')]
    })

    expect(sampleAnswers).toEqual({})
  })
})
