import { describe, expect, test } from 'vitest'
import { renderedPageOf } from '../export/rendered-page.js'
import { pagePatternsOf } from './page-patterns.js'
import { hubRowPageIdsOf, hubRowsOf, statusCellsOf } from './status-cells.js'
import { statusPlanOf } from './status-plan.js'

const pagePath = '/demo/notifications/{journeyId}/{slug}'
const questionOf = (id, kind = 'radios') => ({
  page: { id, slug: id },
  kind,
  fields: [{ name: id, kind, options: [] }]
})
const flowPages = [
  questionOf('a'),
  questionOf('b', 'input'),
  { page: { id: 'c', slug: 'c' }, kind: 'form', fields: [] },
  { page: { id: 'd', slug: 'd' }, kind: 'custom', fields: [] },
  questionOf('e')
]
const sectionPageIds = [['a', 'b', 'c', 'd'], ['e']]
const nextRulesByPageId = {
  a: [
    { when: { key: 'a', equals: 'yes' }, goto: 'b' },
    { when: { key: 'a', equals: 'no' }, goto: 'c' }
  ]
}
const patterns = pagePatternsOf({
  pagePath,
  pages: [
    ...flowPages.map(({ page }) => page),
    { id: 'hub', slug: 'hub' },
    { id: 'dashboard', slug: 'dashboard' }
  ]
})
const urlOf = (slug) => `http://localhost:3053/demo/notifications/J-1/${slug}`
const plan = statusPlanOf({
  flowPages,
  rows: [['a', 'b', 'c'], ['d'], ['e']],
  nextRulesByPageId
})

const tag = (colour, text) =>
  `<strong class="govuk-tag govuk-tag--${colour}">${text}</strong>`

const hubHtmlOf = (firstRowStatus) => `<main>
  <ul class="govuk-task-list">
    <li class="govuk-task-list__item">
      <div class="govuk-task-list__name-and-hint"><a href="/demo/notifications/J-1/a">One</a></div>
      <div class="govuk-task-list__status">${firstRowStatus}</div>
    </li>
    <li class="govuk-task-list__item">
      <div class="govuk-task-list__name-and-hint"><a href="/demo/notifications/J-1/d">Two</a></div>
      <div class="govuk-task-list__status">Not started</div>
    </li>
    <li class="govuk-task-list__item">
      <div class="govuk-task-list__name-and-hint"><a href="/demo/notifications/J-1/e">Three</a></div>
      <div class="govuk-task-list__status">Not started</div>
    </li>
    <li class="govuk-task-list__item">
      <div class="govuk-task-list__name-and-hint">Four</div>
      <div class="govuk-task-list__status">Cannot start yet</div>
    </li>
  </ul>
</main>`

const loadOf = (slug, html) => ({
  method: 'GET',
  status: 200,
  url: urlOf(slug),
  html
})

const answeredA = [{ pageId: 'a', formBody: 'a=yes', nextPageId: 'b' }]
const throughB = [
  ...answeredA,
  { pageId: 'b', formBody: 'b=x', nextPageId: 'c' },
  { pageId: 'c', formBody: 'x=1', nextPageId: 'd' }
]
const skippingB = [
  { pageId: 'a', formBody: 'a=no', nextPageId: 'c' },
  { pageId: 'c', formBody: 'x=1', nextPageId: 'd' }
]

const cellsOf = ({ html, loadUrl, observedLoads, answerKeysByText }) =>
  statusCellsOf({
    rendered: renderedPageOf(html),
    loadUrl,
    patterns,
    plan,
    flowPages,
    sectionPageIds,
    answerKeysByText: answerKeysByText ?? new Map(),
    observedLoads: observedLoads.map((observed) => ({
      ...observed,
      rendered: renderedPageOf(observed.load.html)
    })),
    laidOutSteps: observedLoads.at(-1).steps
  })

const hubCells = (observations) =>
  cellsOf({
    html: hubHtmlOf(observations.at(-1).status),
    loadUrl: urlOf('hub'),
    observedLoads: observations.map(({ status, steps }) => ({
      load: loadOf('hub', hubHtmlOf(status)),
      steps
    }))
  })

const NOT_STARTED = tag('grey', 'Not started')
const IN_PROGRESS = tag('blue', 'In progress')
const COMPLETED = tag('green', 'Completed')

describe('hubRowsOf', () => {
  const rowLinkingTo = (slug) => `<li class="govuk-task-list__item">
      <div class="govuk-task-list__name-and-hint"><a href="/demo/notifications/J-1/${slug}">Row</a></div>
      <div class="govuk-task-list__status">Not started</div>
    </li>`
  const hubLinkingTo = (...slugs) =>
    renderedPageOf(
      `<main><ul class="govuk-task-list">${slugs.map(rowLinkingTo).join('')}</ul></main>`
    )
  const rowsOfSectionsEndingBeforeALinkedPage = () =>
    hubRowsOf({
      ...hubLinkingTo('a', 'e'),
      loadUrl: urlOf('hub'),
      patterns,
      flowPageIds: ['a', 'b', 'c', 'd', 'e'],
      sectionPageIds: [
        ['a', 'b', 'c'],
        ['d', 'e']
      ]
    })

  test('stops a row at the end of its section when the next page is in a section no row links to', () => {
    expect(
      rowsOfSectionsEndingBeforeALinkedPage().map(
        ({ linkPageId, partPageIds }) => [linkPageId, partPageIds]
      )
    ).toEqual([
      ['a', ['a', 'b', 'c']],
      ['e', ['e']]
    ])
  })

  test('gives the part page ids of each row of a rendered load', () => {
    expect(
      hubRowPageIdsOf({
        renderedPage: hubLinkingTo('a', 'e'),
        loadUrl: urlOf('hub'),
        patterns,
        flowPageIds: ['a', 'b', 'c', 'd', 'e'],
        sectionPageIds: [
          ['a', 'b', 'c'],
          ['d', 'e']
        ]
      })
    ).toEqual([['a', 'b', 'c'], ['e']])
  })
})

describe('statusCellsOf the hub', () => {
  const cells = () =>
    hubCells([
      { status: NOT_STARTED, steps: [] },
      { status: IN_PROGRESS, steps: answeredA },
      { status: COMPLETED, steps: throughB },
      { status: COMPLETED, steps: skippingB }
    ])

  test('makes one cell of each row that links to a flow page and none of the row with no link', () => {
    expect(
      cells().map(({ kind, linkPageId, partPageIds }) => [
        kind,
        linkPageId,
        partPageIds
      ])
    ).toEqual([
      ['hubRow', 'a', ['a', 'b', 'c']],
      ['hubRow', 'd', ['d']],
      ['hubRow', 'e', ['e']]
    ])
  })

  test('keys each row by the status key of every part, a branch, form and custom part included', () => {
    expect(cells().map(({ keys }) => keys)).toEqual([
      ['a', 'snapshotDone_b', 'cAnswers'],
      ['snapshotDone_d'],
      ['e']
    ])
  })

  test('learns the word and classes of each state from every load, the branch that skips a part included', () => {
    const [firstRow] = cells()

    expect(firstRow.words).toEqual({
      notStarted: { text: 'Not started', classes: 'govuk-tag govuk-tag--grey' },
      inProgress: { text: 'In progress', classes: 'govuk-tag govuk-tag--blue' },
      complete: { text: 'Completed', classes: 'govuk-tag govuk-tag--green' }
    })
    expect(firstRow.statesNotWorkedOut).toEqual([])
  })

  test('takes the state of the laid-out load as the sample state', () => {
    expect(cells().map(({ sampleState }) => sampleState)).toEqual([
      'complete',
      'notStarted',
      'notStarted'
    ])
  })

  test('leaves out a state seen with two different words', () => {
    const [firstRow] = hubCells([
      { status: NOT_STARTED, steps: [] },
      { status: IN_PROGRESS, steps: answeredA },
      { status: tag('yellow', 'Started'), steps: answeredA }
    ])

    expect(Object.keys(firstRow.words)).toEqual(['notStarted'])
    expect(firstRow.statesNotWorkedOut).toEqual(['inProgress', 'complete'])
  })
})

describe('statusCellsOf the dashboard', () => {
  const dashboardHtmlOf = (participantStatus) => `<main>
  <table class="govuk-table"><tbody>
    <tr><td>CHEDP.1</td><td>${tag('grey', 'Other')}</td></tr>
    <tr><td>yes</td><td>${participantStatus}</td></tr>
  </tbody></table>
</main>`
  const everyStep = [
    ...throughB,
    { pageId: 'd', formBody: '', nextPageId: 'e' },
    { pageId: 'e', formBody: 'e=x', nextPageId: 'a' }
  ]

  const cells = () =>
    cellsOf({
      html: dashboardHtmlOf(COMPLETED),
      loadUrl: urlOf('dashboard'),
      answerKeysByText: new Map([['yes', new Set(['a'])]]),
      observedLoads: [
        { load: loadOf('dashboard', dashboardHtmlOf(NOT_STARTED)), steps: [] },
        {
          load: loadOf('dashboard', dashboardHtmlOf(IN_PROGRESS)),
          steps: answeredA
        },
        {
          load: loadOf('dashboard', dashboardHtmlOf(COMPLETED)),
          steps: everyStep
        }
      ]
    })

  test('makes one cell of the tag in the row that shows an answer and leaves the other row to the sample', () => {
    const [cell, ...others] = cells()

    expect(others).toEqual([])
    expect(cell.statusElements.map((element) => element.text())).toEqual([
      'Completed'
    ])
    expect(cell.kind).toBe('dashboard')
  })

  test('keys the cell by the status key of every question, form and part', () => {
    expect(cells()[0].keys).toEqual([
      'a',
      'snapshotDone_b',
      'cAnswers',
      'snapshotDone_d',
      'e'
    ])
  })

  test('learns the words of the states the participant row showed and leaves out the one it never showed', () => {
    const [cell] = cells()

    expect(Object.keys(cell.words)).toEqual(['inProgress', 'complete'])
    expect(cell.statesNotWorkedOut).toEqual(['notStarted'])
    expect(cell.sampleState).toBe('complete')
  })
})
