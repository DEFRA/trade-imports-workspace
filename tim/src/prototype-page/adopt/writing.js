import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { exportPage } from '../export/index.js'
import { writeRequirements } from '../requirements.js'
import { overlayPinOf, writeNewPage, writeTakenPage } from '../take-files.js'
import { adoptedPageFile, newEntryOf, takenEntryOf } from './designer-page.js'

const readIn = (prototypeRoot, file) =>
  readFileSync(join(prototypeRoot, file), 'utf8')

const exportOfTakenPage = ({ row, page, context }) =>
  page.type === 'custom'
    ? exportPage({
        client: context.client,
        overlayId: context.overlayId,
        pageId: row.realPage,
        custom: true,
        liveData: context.isLiveData(row.realPage)
      })
    : context.realExports.get(row.realPage)

const writeTakenRow = async ({ row, page, context }) => {
  const { prototypeRoot, overlayDir, overlayId } = context
  const exported = await exportOfTakenPage({ row, page, context })
  const [onlyControl] = page.controls
  return writeTakenPage({
    overlayDir,
    exported,
    pin: overlayPinOf({ overlayDir, exported }),
    pageFile: adoptedPageFile({
      text: readIn(prototypeRoot, page.pageFile),
      renames: row.renames,
      optionValues: row.optionValues
    }),
    template: page.template ? readIn(prototypeRoot, page.template) : undefined,
    entry: takenEntryOf({
      page,
      realId: row.realPage,
      overlayId,
      realFieldName: row.renames[onlyControl?.name],
      placeholders: row.placeholders,
      writtenPageIds: context.newPageIds
    })
  })
}

const writeNewRow = ({ row, page, context }) => {
  const { prototypeRoot, overlayDir, overlayId } = context
  return writeNewPage({
    overlayDir,
    overlayId,
    pageId: page.id,
    pageFile: readIn(prototypeRoot, page.pageFile),
    template: page.template ? readIn(prototypeRoot, page.template) : undefined,
    entry: newEntryOf({
      page,
      overlayId,
      after: row.after,
      writtenPageIds: context.newPageIds
    })
  })
}

const writeRow = ({ row, page, context }) => {
  if (row.outcome === 'taken') return writeTakenRow({ row, page, context })
  if (row.outcome === 'new') return writeNewRow({ row, page, context })
  return []
}

const filesRemovedFor = ({ journeyId, rows }) => [
  join('content', journeyId),
  ...rows
    .filter(({ outcome }) => outcome === 'taken' || outcome === 'new')
    .map(({ template }) => template)
    .filter(Boolean)
]

/**
 * Writes every taken and new page of a confirmed list into the overlay,
 * rewrites `requirements.json`, then removes the content journey's folder
 * and each template it moved. Hooks and views that are not page templates
 * stay.
 *
 * @returns {Promise<{ written: string[], removed: string[] }>}
 */
export const writeAdoption = async ({
  prototypeRoot,
  overlayDir,
  overlayId,
  workspaceRoot,
  specPrefix,
  journeyId,
  rows,
  contentPages,
  realExports,
  inventoryRows,
  client,
  isLiveData
}) => {
  const context = {
    prototypeRoot,
    overlayDir,
    overlayId,
    client,
    realExports,
    isLiveData,
    newPageIds: rows
      .filter(({ outcome }) => outcome === 'new')
      .map(({ page }) => page)
  }
  const written = []
  for (const row of rows) {
    const page = contentPages.find(({ id }) => id === row.page)
    written.push(...(await writeRow({ row, page, context })))
  }
  written.push(
    writeRequirements({ workspaceRoot, overlayDir, specPrefix, inventoryRows })
  )
  const removed = filesRemovedFor({ journeyId, rows })
  removed.forEach((file) =>
    rmSync(join(prototypeRoot, file), { recursive: true, force: true })
  )
  return { written: [...new Set(written)], removed }
}
