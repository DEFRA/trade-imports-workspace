import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { TimError } from '../../errors.js'
import { shortCommitOf } from './source.js'

export const recordPathOf = (journey) => `snapshots/${journey}/snapshot.json`

export const notBuiltYetPathOf = (journey) =>
  `snapshots/${journey}/not-built-yet.json`

export const movesFolderPathOf = (journey) => `snapshots/${journey}/moves`

export const moveReportIdOf = ({ movedAt, fromCommit, toCommit }) =>
  [
    movedAt.toISOString().slice(0, 'yyyy-mm-dd'.length),
    shortCommitOf(fromCommit),
    shortCommitOf(toCommit)
  ].join('-')

/**
 * @param {{ pages: Record<string, { picture?: string | null }> }} record - A journey's record
 * @param {string} pageId
 * @returns {string | undefined} The file name of the page's picture, or undefined when the page has none or the record has no such page
 */
export const pictureFileNameOf = (record, pageId) =>
  record.pages[pageId]?.picture ?? undefined

/**
 * @param {object} args
 * @param {string} args.side - The prefix of the kept file name, such as old or new
 * @param {{ pages: Record<string, { picture?: string | null }> }} args.record
 * @param {string} args.pageId
 * @param {Record<string, string | Buffer>} args.bytesByName - The bytes of each picture, by the file name the record gives
 * @returns {{ fileName: string, bytes: string | Buffer } | null} The page's picture under its side-prefixed file name, or null when the record names no picture for the page or no bytes were read for it
 */
export const keptPictureOf = ({ side, record, pageId, bytesByName }) => {
  const fileName = pictureFileNameOf(record, pageId)
  return fileName !== undefined && bytesByName[fileName] !== undefined
    ? { fileName: `${side}-${fileName}`, bytes: bytesByName[fileName] }
    : null
}

export const realChangesFolderPathOf = (journey) =>
  `snapshots/${journey}/real-changes`

export const realChangesDataPathOf = (journey) =>
  `${realChangesFolderPathOf(journey)}/report.json`

export const realChangesTextPathOf = (journey) =>
  `${realChangesFolderPathOf(journey)}/report.md`

export const realChangesPicturePathOf = ({ journey, fileName }) =>
  `${realChangesFolderPathOf(journey)}/${fileName}`

export const moveReportFolderOf = ({ journey, reportId }) =>
  `${movesFolderPathOf(journey)}/${reportId}`

export const moveReportDataPathOf = ({ journey, reportId }) =>
  `${moveReportFolderOf({ journey, reportId })}/report.json`

export const moveReportTextPathOf = ({ journey, reportId }) =>
  `${moveReportFolderOf({ journey, reportId })}/report.md`

export const moveReportPicturePathOf = ({ journey, reportId, fileName }) =>
  `${moveReportFolderOf({ journey, reportId })}/${fileName}`

export const headingLocation = Object.freeze({ kind: 'heading' })

export const pageStringLocation = (name) => ({ kind: 'page', name })

export const pageErrorLocation = (key) => ({ kind: 'pageError', key })

export const fieldlessOptionLocation = (value) => ({
  kind: 'fieldlessOption',
  value
})

export const fieldPartLocation = ({ field, part }) => ({
  kind: 'part',
  field,
  part
})

export const optionLocation = ({ field, value }) => ({
  kind: 'option',
  field,
  value
})

export const errorLocation = ({ field, situation }) => ({
  kind: 'error',
  field,
  situation
})

export const textLocation = (name) => ({ kind: 'text', name })

const whereOfKind = {
  heading: () => 'heading',
  page: ({ name }) => name,
  pageError: ({ key }) => `error ${key}`,
  fieldlessOption: ({ value }) => `option ${value}`,
  part: ({ field, part }) => `${field} ${part}`,
  option: ({ field, value }) => `${field} option ${value}`,
  error: ({ field, situation }) => `${field} error ${situation}`,
  text: ({ name }) => `text ${name}`
}

export const whereOf = (location) => whereOfKind[location.kind](location)

export const isSameLocation = (location, other) =>
  location.kind === other.kind && whereOf(location) === whereOf(other)

export const copyLeafPathOf = ({ location, copyKey }) =>
  location.kind === 'error' ? `errors.${copyKey}` : copyKey

export const picturePathOf = ({ journey, fileName }) =>
  `snapshots/${journey}/pictures/${fileName}`

export const dataPathOf = ({ journey, fileName }) =>
  `app/data/${journey}/${fileName}`

export const assetPathOf = ({ journey, fileName }) =>
  `app/assets/${journey}/${fileName}`

const headingStringOf = ({ heading, words }) =>
  words.title === heading
    ? [{ location: headingLocation, copyKey: 'title' }]
    : []

const fieldStringsOf = (field) => [
  ...Object.entries(field.copyKeys ?? {}).map(([part, copyKey]) => ({
    location: fieldPartLocation({ field: field.name, part }),
    copyKey
  })),
  ...(field.options ?? [])
    .filter(({ copyKeys }) => copyKeys?.label)
    .map(({ value, copyKeys }) => ({
      location: optionLocation({ field: field.name, value }),
      copyKey: copyKeys.label
    }))
]

const stringsOf = (exported) => [
  ...headingStringOf(exported),
  ...exported.fields.flatMap(fieldStringsOf),
  ...exported.fieldErrorKeys.map(({ field, situation, copyKey }) => ({
    location: errorLocation({ field, situation }),
    copyKey
  })),
  ...(exported.laidOutFromTrace?.strings ?? []).map(({ name, copyKey }) => ({
    location: textLocation(name),
    copyKey
  }))
]

const errorStateRecordOf = ({ messages, picture }) => ({
  messages,
  picture: picture?.fileName ?? null
})

const isLaidOutFromTrace = (exported) => exported.laidOutFromTrace !== undefined

const statusCellRecordOf = ({ name, kind, keys, sampleState, states }) => ({
  name,
  kind,
  keys,
  sampleState,
  states
})

const statusCellsRecordOf = (exported) =>
  (exported.laidOutFromTrace?.statusCells ?? [])
    .filter(({ referenced }) => referenced)
    .map(statusCellRecordOf)

const statusCellsEntryOf = (exported) => {
  const statusCells = statusCellsRecordOf(exported)
  return statusCells.length > 0 ? { statusCells } : {}
}

const listBackedFieldsEntryOf = (exported) => {
  const listBackedFields = exported.laidOutFromTrace?.listBackedFields ?? []
  return listBackedFields.length > 0 ? { listBackedFields } : {}
}

const pageRecordOf = ({ exported, requirements, seenRendered }) => ({
  realPageId: exported.page.id,
  copyFile: exported.copyFile,
  strings: stringsOf(exported),
  requirements,
  seenRendered,
  laidOutFromTrace: isLaidOutFromTrace(exported),
  ...statusCellsEntryOf(exported),
  ...listBackedFieldsEntryOf(exported),
  fieldsNotRead: exported.fieldsNotRead,
  rulesNotModelled: exported.rulesNotModelled,
  picture: exported.picture?.fileName ?? null,
  errorStates: exported.errorStates.map(errorStateRecordOf)
})

const captureRecordOf = ({ commit, folder, suitePassed, gaps }) => ({
  commit,
  folder,
  suitePassed,
  gaps
})

export const snapshotRecordOf = ({
  source,
  capture,
  exportedPages,
  requirementsByPage,
  referenceData,
  blobIdByPath
}) => ({
  source,
  capture: captureRecordOf(capture),
  pages: Object.fromEntries(
    exportedPages.map((exported) => [
      exported.page.id,
      pageRecordOf({
        exported,
        requirements: requirementsByPage[exported.page.id] ?? [],
        seenRendered:
          capture.reachedPageIds.includes(exported.page.id) ||
          isLaidOutFromTrace(exported)
      })
    ])
  ),
  referenceLists: referenceData.referenceLists,
  stylesheet: referenceData.stylesheet,
  images: referenceData.images,
  files: blobIdByPath
})

/**
 * @param {object} record - A journey's record
 * @returns {string} The text the record file holds
 */
export const snapshotRecordText = (record) =>
  `${JSON.stringify(record, null, 2)}\n`

export const writeSnapshotRecord = ({ prototypeDir, journey, record }) => {
  const file = join(prototypeDir, recordPathOf(journey))
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, snapshotRecordText(record))
}

/**
 * @param {object} args
 * @param {string} args.prototypeDir
 * @param {string} args.journey
 * @returns {object} The journey's record
 * @throws {TimError} NOT_FOUND when the journey has no record
 */
export const readSnapshotRecord = ({ prototypeDir, journey }) => {
  const file = join(prototypeDir, recordPathOf(journey))
  if (!existsSync(file)) {
    throw new TimError(
      'NOT_FOUND',
      `The design prototype has no record for ${journey}: ${recordPathOf(journey)} does not exist. Only a journey taken with tim prototype snapshot, or copied from one, has a record.`
    )
  }
  return JSON.parse(readFileSync(file, 'utf8'))
}
