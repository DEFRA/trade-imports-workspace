import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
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
  page: exported.page,
  pin,
  hash: exported.hash,
  fields: exported.fields.map(fieldOf),
  export: exported
})

const takenFilesOf = ({ exported, pin, pageFile, template }) => {
  const pageId = exported.page.id
  return [
    [`pages/${pageId}.md`, pageFile],
    [
      `taken/${pageId}.json`,
      `${JSON.stringify(takenRecordOf({ exported, pin }), null, 2)}\n`
    ],
    ...(template === undefined ? [] : [[`views/${pageId}.html`, template]])
  ]
}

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
      `Page ${pageId} is already taken in ${overlayId}.`
    )
  }
}

/**
 * Write the files a taken page needs in an overlay folder: the page file,
 * the base record, a template for a custom page, and the page's entry in
 * the overlay's journey.yaml. Each of the page file, the template and the
 * entry defaults to the one the export writes. Returns the files written.
 *
 * @throws {TimError} USAGE when the page is already taken
 */
export const writeTakenPage = ({
  overlayDir,
  exported,
  pin = exported.pin,
  pageFile = pageMarkdownOf(exported),
  template = exported.kind === 'custom'
    ? customTemplateOf(exported)
    : undefined,
  entry = journeyEntryOf(exported)
}) => {
  refuseIfTaken({ overlayDir, pageId: exported.page.id })
  const files = takenFilesOf({ exported, pin, pageFile, template })
  files.forEach(([file, content]) => write(join(overlayDir, file), content))
  addJourneyEntry({
    journeyDir: overlayDir,
    journeyId: exported.journey,
    entry
  })
  return [...files.map(([file]) => file), 'journey.yaml']
}

export const rewriteTakenPage = ({
  overlayDir,
  exported,
  pin,
  pageFile,
  template
}) => {
  const files = takenFilesOf({ exported, pin, pageFile, template })
  files.forEach(([file, content]) => write(join(overlayDir, file), content))
  return files.map(([file]) => file)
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
  removeJourneyEntry({
    journeyDir: overlayDir,
    journeyId: basename(overlayDir),
    pageId
  })
  return removed
}

export const takenRecordsOf = (overlayDir) => {
  const folder = join(overlayDir, 'taken')
  return existsSync(folder)
    ? readdirSync(folder)
        .filter((name) => name.endsWith('.json'))
        .sort()
        .map((name) => JSON.parse(readFileSync(join(folder, name), 'utf8')))
    : []
}

export const writeTakenRecord = ({ overlayDir, exported, pin }) =>
  write(
    join(overlayDir, `taken/${exported.page.id}.json`),
    `${JSON.stringify(takenRecordOf({ exported, pin }), null, 2)}\n`
  )

/**
 * Write a new page the designer made: its page file, a template when it is a
 * custom page, and its entry in the overlay's journey.yaml. Returns the files
 * written.
 */
export const writeNewPage = ({
  overlayDir,
  overlayId,
  pageId,
  pageFile,
  template,
  entry
}) => {
  const files = [
    [`pages/${pageId}.md`, pageFile],
    ...(template === undefined ? [] : [[`views/${pageId}.html`, template]])
  ]
  files.forEach(([file, content]) => write(join(overlayDir, file), content))
  addJourneyEntry({ journeyDir: overlayDir, journeyId: overlayId, entry })
  return [...files.map(([file]) => file), 'journey.yaml']
}

/** The pin the overlay's manifest holds, or the pin the export was read at. */
export const overlayPinOf = ({ overlayDir, exported }) => {
  const manifestFile = join(overlayDir, 'overlay.json')
  const manifest = existsSync(manifestFile)
    ? JSON.parse(readFileSync(manifestFile, 'utf8'))
    : {}
  return manifest.pin ?? exported.pin
}
