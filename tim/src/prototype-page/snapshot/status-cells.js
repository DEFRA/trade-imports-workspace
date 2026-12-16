import {
  STATES,
  answerKeysByShownTextOf,
  normalisedText,
  soleAnswerKeyOf,
  stateOfKeys
} from './answer-forms.js'
import { pageIdAt } from './page-patterns.js'
import { doneKeysOf } from './status-plan.js'

const TASK_ITEM = '.govuk-task-list__item'
const TASK_STATUS = '.govuk-task-list__status'
const TAG = '.govuk-tag'
const ANSWER_CONTAINER = 'tr, .govuk-summary-list__row, .govuk-summary-card'

const statusElementOf = (status) => {
  const tag = status.find(TAG).first()
  return tag.length > 0 ? tag : status
}

const linkPageIdOf = ({ item, loadUrl, patterns }) => {
  const href = item.find('a[href]').first().attr('href')
  return href && !href.startsWith('#')
    ? pageIdAt({ url: new URL(href, loadUrl).href, patterns })
    : undefined
}

const taskRowsOf = ({ $, main, loadUrl, patterns, flowPageIds }) =>
  main
    .find(TASK_ITEM)
    .toArray()
    .map((element) => $(element))
    .map((item) => ({
      linkPageId: linkPageIdOf({ item, loadUrl, patterns }),
      statusElement: statusElementOf(item.find(TASK_STATUS).first())
    }))
    .filter(
      ({ linkPageId, statusElement }) =>
        flowPageIds.includes(linkPageId) && statusElement.length > 0
    )

const sectionEndOf = ({ linkPageId, flowPageIds, sectionPageIds }) => {
  const section = sectionPageIds.find((pageIds) => pageIds.includes(linkPageId))
  return flowPageIds.indexOf(section.at(-1)) + 1
}

/**
 * The hub's rows in a rendered load: each task-list row that links to a flow
 * page and has a status, with the flow pages that make it up. A row's pages
 * run from the page its link names up to, not including, the next page any
 * row links to, and never past the end of the section holding the link page.
 *
 * @param {object} args
 * @param {Function} args.$ - The load's cheerio function
 * @param {object} args.main - The load's main element
 * @param {string} args.loadUrl
 * @param {object[]} args.patterns
 * @param {string[]} args.flowPageIds
 * @param {string[][]} args.sectionPageIds
 * @returns {Array<{linkPageId: string, partPageIds: string[], statusElement: object}>}
 */
export const hubRowsOf = ({
  $,
  main,
  loadUrl,
  patterns,
  flowPageIds,
  sectionPageIds
}) => {
  const rows = taskRowsOf({ $, main, loadUrl, patterns, flowPageIds })
  const linkIndexes = rows.map(({ linkPageId }) =>
    flowPageIds.indexOf(linkPageId)
  )
  return rows.map((row, position) => {
    const start = linkIndexes[position]
    const nextRowStart = Math.min(
      Infinity,
      ...linkIndexes.filter((index) => index > start)
    )
    const sectionEnd = sectionEndOf({
      linkPageId: row.linkPageId,
      flowPageIds,
      sectionPageIds
    })
    return {
      ...row,
      partPageIds: flowPageIds.slice(start, Math.min(nextRowStart, sectionEnd))
    }
  })
}

export const hubRowPageIdsOf = ({
  renderedPage: { $, main },
  loadUrl,
  patterns,
  flowPageIds,
  sectionPageIds
}) =>
  hubRowsOf({
    $,
    main,
    loadUrl,
    patterns,
    flowPageIds,
    sectionPageIds
  }).map(({ partPageIds }) => partPageIds)

const textsOf = (container) =>
  container
    .find('*')
    .addBack()
    .contents()
    .filter((_, node) => node.type === 'text')
    .toArray()
    .map((node) => normalisedText(node.data))
    .filter((text) => text !== '')

const tagsInRowsHolding = ({ $, main, isWanted }) =>
  [
    ...new Set(
      main
        .find(ANSWER_CONTAINER)
        .toArray()
        .map((element) => $(element))
        .filter((container) => textsOf(container).some(isWanted))
        .map((container) => container.find(TAG).first())
        .filter((tag) => tag.length > 0 && tag.closest(TASK_ITEM).length === 0)
        .map((tag) => tag[0])
    )
  ].map((element) => $(element))

const wordOf = (element) => ({
  text: normalisedText(element.text()),
  classes: element.attr('class') ?? ''
})

const sameWord = (word, other) =>
  word.text === other.text && word.classes === other.classes

const wordsOfEachStateOf = (observations) =>
  Object.fromEntries(
    STATES.map((state) => [
      state,
      observations
        .filter((observation) => observation.state === state)
        .map(({ word }) => word)
        .reduce(
          (words, word) =>
            words.some((seen) => sameWord(seen, word))
              ? words
              : [...words, word],
          []
        )
    ])
  )

const wordShownByHubRowIn = ({
  cell,
  observed: { load, rendered },
  patterns,
  flowPageIds
}) => {
  const row = taskRowsOf({
    ...rendered,
    loadUrl: load.url,
    patterns,
    flowPageIds
  }).find(({ linkPageId }) => linkPageId === cell.linkPageId)
  return row && wordOf(row.statusElement)
}

const wordShownByDashboardCellIn = ({
  observed: { rendered, steps },
  flowPages
}) => {
  const answerTexts = new Set(
    answerKeysByShownTextOf({ exportedPages: flowPages, steps }).keys()
  )
  const [tag] = tagsInRowsHolding({
    ...rendered,
    isWanted: (text) => answerTexts.has(text)
  })
  return tag && wordOf(tag)
}

const wordShownByCellIn = ({ cell, observed, reading }) =>
  cell.kind === 'hubRow'
    ? wordShownByHubRowIn({ cell, observed, ...reading })
    : wordShownByDashboardCellIn({ observed, ...reading })

const observationsOf = ({ cell, observedLoads, reading, doneKeysAt }) =>
  observedLoads
    .map((observed) => ({
      word: wordShownByCellIn({ cell, observed, reading }),
      state: stateOfKeys({
        keys: cell.keys,
        doneKeys: doneKeysAt(observed.steps)
      })
    }))
    .filter(({ word }) => word !== undefined)

const learnedWordsOf = ({ cell, observedLoads, reading, doneKeysAt }) => {
  const wordsOfEachState = wordsOfEachStateOf(
    observationsOf({ cell, observedLoads, reading, doneKeysAt })
  )
  return {
    words: Object.fromEntries(
      STATES.filter((state) => wordsOfEachState[state].length === 1).map(
        (state) => [state, wordsOfEachState[state][0]]
      )
    ),
    statesNotWorkedOut: STATES.filter(
      (state) => wordsOfEachState[state].length !== 1
    )
  }
}

const hubCellsOf = ({
  rendered: { $, main },
  loadUrl,
  patterns,
  flowPageIds,
  sectionPageIds,
  plan
}) =>
  hubRowsOf({
    $,
    main,
    loadUrl,
    patterns,
    flowPageIds,
    sectionPageIds
  }).map(({ linkPageId, partPageIds, statusElement }) => ({
    kind: 'hubRow',
    linkPageId,
    partPageIds,
    keys: partPageIds.map((pageId) => plan.statusKeyByPageId[pageId]?.key),
    statusElements: [statusElement]
  }))

const dashboardCellsOf = ({
  rendered: { $, main },
  answerKeysByText,
  plan
}) => {
  const participantTags = tagsInRowsHolding({
    $,
    main,
    isWanted: (text) => soleAnswerKeyOf(answerKeysByText, text) !== undefined
  })
  return participantTags.length > 0
    ? [
        {
          kind: 'dashboard',
          keys: Object.values(plan.statusKeyByPageId).map(({ key }) => key),
          statusElements: participantTags
        }
      ]
    : []
}

/**
 * The status cells of a rendered page: each hub row's status, and the
 * participant's status tag on a page that lists answers. Each cell carries
 * its keys, the word it showed for each state across every rendered load of
 * the page (a state seen with no word or with two is left out), the state
 * the laid-out load showed, and the elements to rewrite.
 *
 * @param {object} args
 * @param {{$: Function, main: object}} args.rendered - The laid-out load, parsed
 * @param {string} args.loadUrl
 * @param {object[]} args.patterns
 * @param {object} args.plan - From `statusPlanOf`
 * @param {object[]} args.flowPages
 * @param {string[][]} args.sectionPageIds
 * @param {Map<string, Set<string>>} args.answerKeysByText
 * @param {Array<{load: object, rendered: object, steps: object[]}>} args.observedLoads - Every rendered load of the page, parsed, with the steps made before it
 * @param {Array<object>} args.laidOutSteps - The steps made before the laid-out load
 * @returns {Array<object>}
 */
export const statusCellsOf = ({
  rendered,
  loadUrl,
  patterns,
  plan,
  flowPages,
  sectionPageIds,
  answerKeysByText,
  observedLoads,
  laidOutSteps
}) => {
  const flowPageIds = flowPages.map(({ page }) => page.id)
  const doneKeysAt = (steps) => doneKeysOf({ plan, flowPages, steps })
  const hubCells = hubCellsOf({
    rendered,
    loadUrl,
    patterns,
    flowPageIds,
    sectionPageIds,
    plan
  })
  const dashboardCells = dashboardCellsOf({ rendered, answerKeysByText, plan })
  const reading = { patterns, flowPageIds, flowPages }
  return [...hubCells, ...dashboardCells].map((cell, index) => ({
    ...cell,
    name: `status${index + 1}`,
    sampleState: stateOfKeys({
      keys: cell.keys,
      doneKeys: doneKeysAt(laidOutSteps)
    }),
    ...learnedWordsOf({ cell, observedLoads, reading, doneKeysAt })
  }))
}
