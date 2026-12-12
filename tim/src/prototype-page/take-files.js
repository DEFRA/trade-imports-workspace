import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { TimError } from '../errors.js'
import { addJourneyEntry, removeJourneyEntry } from './journey-file.js'
import {
  customTemplateOf,
  journeyEntryOf,
  pageMarkdownOf
} from './page-files.js'

const fieldOf = ({
  name,
  mandatory = false,
  gateRead = false,
  controls = []
}) => ({
  name,
  mandatory,
  gateRead,
  controls
})

export const takenRecordOf = ({ exported, pin }) => ({
  page: { id: exported.page.id, slug: exported.page.slug },
  pin,
  hash: exported.hash,
  fields: exported.fields.map(fieldOf)
})

const write = (path, content) => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, content)
}

const refuseIfTaken = ({ overlayDir, pageId }) => {
  const taken = [`pages/${pageId}.md`, `taken/${pageId}.json`].some((file) =>
    existsSync(join(overlayDir, file))
  )
  if (taken) {
    const overlayId = basename(overlayDir)
    throw new TimError(
      'USAGE',
      `Page ${pageId} is already taken in ${overlayId}. Run tim prototype let-go ${overlayId} ${pageId} first.`
    )
  }
}

/**
 * Write the files a taken page needs in an overlay folder: the page file,
 * the base record, a template for a custom page, and the page's entry in
 * the overlay's journey.yaml. Returns the files written.
 *
 * @throws {TimError} USAGE when the page is already taken
 */
export const writeTakenPage = ({
  overlayDir,
  exported,
  pin = exported.pin,
  placeholders = {}
}) => {
  const pageId = exported.page.id
  refuseIfTaken({ overlayDir, pageId })
  const files = [
    [`pages/${pageId}.md`, pageMarkdownOf(exported)],
    [
      `taken/${pageId}.json`,
      `${JSON.stringify(takenRecordOf({ exported, pin }), null, 2)}\n`
    ],
    ...(exported.kind === 'custom'
      ? [[`views/${pageId}.html`, customTemplateOf(exported)]]
      : [])
  ]
  files.forEach(([file, content]) => write(join(overlayDir, file), content))
  addJourneyEntry({
    overlayDir,
    overlayId: exported.overlay,
    entry: journeyEntryOf({ exported, placeholders })
  })
  return [...files.map(([file]) => file), 'journey.yaml']
}

/** Remove a taken page's files and journey entry, returning the files that were there. */
export const removeTakenPage = ({ overlayDir, pageId }) => {
  const removed = [
    `taken/${pageId}.json`,
    `pages/${pageId}.md`,
    `views/${pageId}.html`
  ]
    .filter((file) => existsSync(join(overlayDir, file)))
    .map((file) => {
      rmSync(join(overlayDir, file))
      return file
    })
  removeJourneyEntry({ overlayDir, pageId })
  return removed
}
