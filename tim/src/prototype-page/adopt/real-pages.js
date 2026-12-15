import { TimError } from '../../errors.js'
import { exportPage } from '../export/index.js'

const NOT_RENDERED = 'not-rendered'

/** The page as matching reads it: its id, heading and the fields it shows. */
export const matchableOf = (exported) => ({
  id: exported.page.id,
  heading: exported.heading,
  fields: exported.fields.filter(({ kind }) => kind !== NOT_RENDERED)
})

const exportOrReason = async ({ client, overlayId, row, isLiveData, log }) => {
  try {
    return {
      exported: await exportPage({
        client,
        overlayId,
        pageId: row.id,
        liveData: isLiveData(row.id)
      })
    }
  } catch (error) {
    if (!(error instanceof TimError)) throw error
    log('A real page could not be read for matching', {
      overlayId,
      pageId: row.id,
      err: error
    })
    return { leftOut: { page: row.id, reason: error.message } }
  }
}

/**
 * Every real page of the overlay's journey, exported for matching. A page
 * the prototype refuses or fails to read is left out and named with the
 * reason, so a content page that would have matched it shows as a new page.
 *
 * @returns {Promise<{ exports: Map<string, object>, leftOut: { page: string, reason: string }[] }>}
 */
export const readRealPages = async ({
  client,
  overlayId,
  inventoryRows,
  isLiveData,
  log
}) => {
  const results = await Promise.all(
    inventoryRows.map((row) =>
      exportOrReason({ client, overlayId, row, isLiveData, log })
    )
  )
  return {
    exports: new Map(
      results
        .filter(({ exported }) => exported)
        .map(({ exported }) => [exported.page.id, exported])
    ),
    leftOut: results.flatMap(({ leftOut }) => leftOut ?? [])
  }
}
