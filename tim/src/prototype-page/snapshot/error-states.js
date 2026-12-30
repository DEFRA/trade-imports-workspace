import { copyErrorOfSeenMessage } from '../export/error-keys.js'
import { renderedPageOf } from '../export/rendered-page.js'
import { frameOfLoad } from './frame-window.js'
import { loadsAtPagesOf } from './page-patterns.js'

export const errorMessagesOf = (load) =>
  load.html === null ? [] : renderedPageOf(load.html).errorSummaryMessages

const keyOf = ({ pageId, texts }) => `${pageId}\n${texts.join('\n')}`

const candidatesOf = ({ traces, patterns }) =>
  traces.flatMap((trace) =>
    loadsAtPagesOf({ loads: trace.loads, patterns })
      .map(({ load, pageId }) => ({
        pageId,
        texts: errorMessagesOf(load),
        load,
        trace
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
  const { pageId, texts, load, trace } = candidate
  const frame = frameOfLoad({ load, trace })
  if (!frame) {
    log('Kept an error state without a picture, no frame of its page fits', {
      page: pageId,
      traceFile: trace.file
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
 * @param {Array<{id: string, pattern: RegExp}>} args.patterns - The page patterns `pagePatternsOf` builds
 * @param {Function} args.log
 * @returns {object[]} The exported pages, each with `errorStates` (its messages with their copy keys, and a picture or null) and `rulesNotModelled` extended with each message no copy error holds
 */
export const exportedPagesWithErrorStates = ({
  exportedPages,
  traces,
  patterns,
  log
}) => {
  const candidates = firstSeenOfEach(candidatesOf({ traces, patterns }))
  return exportedPages.map((exported) =>
    withErrorStates({ exported, candidates, log })
  )
}
