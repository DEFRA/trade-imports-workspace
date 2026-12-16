import { errorMessagesOf } from './error-states.js'
import { frameOfLoad } from './frame-window.js'
import { loadsAtPagesOf } from './page-patterns.js'

const isRenderedWithoutErrors = (load) =>
  load.html !== null && errorMessagesOf(load).length === 0

const cleanLoadsOf = ({ traces, patterns }) =>
  traces.flatMap((trace) =>
    loadsAtPagesOf({ loads: trace.loads, patterns })
      .filter(({ load }) => isRenderedWithoutErrors(load))
      .map(({ load, pageId }) => ({ pageId, load, trace }))
  )

const pictureOf = ({ pageId, cleanLoads, log }) => {
  const lastCleanLoad = cleanLoads.findLast((clean) => clean.pageId === pageId)
  if (lastCleanLoad === undefined) return null
  const { load, trace } = lastCleanLoad
  const frame = frameOfLoad({ load, trace })
  if (!frame) {
    log('Kept a page without a picture, no frame of its page fits', {
      page: pageId,
      traceFile: trace.file
    })
    return null
  }
  return { fileName: `${pageId}-page${frame.extension}`, image: frame.image }
}

/**
 * Adds to each exported page the picture the traces hold of it: the frame of
 * its last load that shows no error summary.
 *
 * @param {object} args
 * @param {object[]} args.exportedPages
 * @param {Array<{file: string, loads: object[], frames: object[], actions: object[]}>} args.traces - Each trace as `traceOf` reads it, with its file
 * @param {Array<{id: string, pattern: RegExp}>} args.patterns - The page patterns `pagePatternsOf` builds
 * @param {Function} args.log
 * @returns {object[]} The exported pages, each with `picture`: `{ fileName, image }`, or null when the tests rendered no such load or its frame does not fit
 */
export const exportedPagesWithPictures = ({
  exportedPages,
  traces,
  patterns,
  log
}) => {
  const cleanLoads = cleanLoadsOf({ traces, patterns })
  return exportedPages.map((exported) => ({
    ...exported,
    picture: pictureOf({ pageId: exported.page.id, cleanLoads, log })
  }))
}
