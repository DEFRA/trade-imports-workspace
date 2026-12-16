import { copyErrorOfSeenMessage } from '../export/error-keys.js'
import { renderedPageOf } from '../export/rendered-page.js'
import { loadsAtPagesOf, pagePatternsOf } from './page-patterns.js'

const errorMessagesOf = (load) =>
  load.html === null ? [] : renderedPageOf(load.html).errorSummaryMessages

const hasTimeAndPage = (load) => load.time !== null && load.page !== null

const pictureFrameOf = ({ load, trace }) => {
  if (!hasTimeAndPage(load)) return undefined
  const pageChangingMethods = [
    'goto',
    'goBack',
    'goForward',
    'reload',
    'click',
    'dblclick',
    'tap',
    'fill',
    'type',
    'press',
    'check',
    'uncheck',
    'selectOption',
    'setInputFiles'
  ]
  const isOnLoadsPage = (event) => event.page === load.page
  const isAfterLoad = (event) => event.time > load.time
  const timesOfLaterEvents = (events) =>
    events
      .filter(isOnLoadsPage)
      .filter(isAfterLoad)
      .map(({ time }) => time)
  const windowEnd = Math.min(
    ...timesOfLaterEvents(trace.loads),
    ...timesOfLaterEvents(
      trace.actions.filter(({ method }) => pageChangingMethods.includes(method))
    )
  )
  return trace.frames
    .filter(isOnLoadsPage)
    .filter((frame) => isAfterLoad(frame) && frame.time < windowEnd)
    .findLast(({ image }) => image !== null)
}

const keyOf = ({ pageId, texts }) => `${pageId}\n${texts.join('\n')}`

const candidatesOf = ({ traces, patterns }) =>
  traces.flatMap((trace) =>
    loadsAtPagesOf({ loads: trace.loads, patterns })
      .map(({ load, pageId }) => ({
        pageId,
        texts: errorMessagesOf(load),
        frame: pictureFrameOf({ load, trace }),
        traceFile: trace.file
      }))
      .filter(({ texts }) => texts.length > 0)
  )

const firstSeenOfEach = (candidates) =>
  candidates.filter(
    (candidate, index) =>
      candidates.findIndex((other) => keyOf(other) === keyOf(candidate)) ===
      index
  )

const errorStateOf = ({ exported, candidate, position, log }) => {
  const { pageId, texts, frame, traceFile } = candidate
  if (!frame) {
    log('Kept an error state without a picture, no frame of its page fits', {
      page: pageId,
      traceFile
    })
  }
  return {
    messages: texts.map((text) => ({
      text,
      copyKey:
        copyErrorOfSeenMessage({
          seen: text,
          modelled: exported.fieldErrorKeys,
          notModelled: exported.rulesNotModelled
        })?.copyKey ?? null
    })),
    picture: frame
      ? {
          fileName: `${pageId}-${position}${frame.extension}`,
          image: frame.image
        }
      : null
  }
}

const unmatchedRulesOf = ({ errorStates, page, log }) => {
  const unmatchedTexts = [
    ...new Set(
      errorStates
        .flatMap(({ messages }) => messages)
        .filter(({ copyKey }) => copyKey === null)
        .map(({ text }) => text)
    )
  ]
  unmatchedTexts.forEach((message) =>
    log('Kept a seen message no copy error holds as a real rule not modelled', {
      page,
      message
    })
  )
  return unmatchedTexts.map((message) => ({ copyKey: null, message }))
}

const withErrorStates = ({ exported, candidates, log }) => {
  const pageId = exported.page.id
  const errorStates = candidates
    .filter((candidate) => candidate.pageId === pageId)
    .map((candidate, index) =>
      errorStateOf({ exported, candidate, position: index + 1, log })
    )
  return {
    ...exported,
    errorStates,
    rulesNotModelled: [
      ...exported.rulesNotModelled,
      ...unmatchedRulesOf({ errorStates, page: pageId, log })
    ]
  }
}

/**
 * Adds to each exported page the error states the traces show.
 *
 * @param {object} args
 * @param {object[]} args.exportedPages
 * @param {Array<{file: string, loads: object[], frames: object[], actions: object[]}>} args.traces - Each trace as `traceOf` reads it, with its file
 * @param {string} args.pagePath
 * @param {object} [args.pageAddresses]
 * @param {Function} [args.log]
 * @returns {object[]} The exported pages, each with `errorStates` (its messages with their copy keys, and a picture or null) and `rulesNotModelled` extended with each message no copy error holds
 */
export const exportedPagesWithErrorStates = ({
  exportedPages,
  traces,
  pagePath,
  pageAddresses,
  log = () => {}
}) => {
  const patterns = pagePatternsOf({
    pages: exportedPages.map(({ page }) => page),
    pagePath,
    pageAddresses
  })
  const candidates = firstSeenOfEach(candidatesOf({ traces, patterns }))
  return exportedPages.map((exported) =>
    withErrorStates({ exported, candidates, log })
  )
}
