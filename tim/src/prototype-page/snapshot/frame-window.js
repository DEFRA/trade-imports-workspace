const hasTimeAndPage = (load) => load.time !== null && load.page !== null

/**
 * The last frame that shows a load: the last frame of the load's page after
 * the load and before the page's next load or page-changing action.
 *
 * @param {object} args
 * @param {{ time: number|null, page: string|null }} args.load
 * @param {{ loads: object[], actions: object[], frames: object[] }} args.trace
 * @returns {object | undefined} The frame, or undefined when no frame of the page fits
 */
export const frameOfLoad = ({ load, trace }) => {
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
