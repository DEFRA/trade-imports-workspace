import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

export const recordPathOf = (journey) => `snapshots/${journey}/snapshot.json`

export const picturePathOf = ({ journey, fileName }) =>
  `snapshots/${journey}/pictures/${fileName}`

export const dataPathOf = ({ journey, fileName }) =>
  `app/data/${journey}/${fileName}`

export const assetPathOf = ({ journey, fileName }) =>
  `app/assets/${journey}/${fileName}`

const headingStringOf = ({ heading, words }) =>
  words.title === heading ? [{ where: 'heading', copyKey: 'title' }] : []

const fieldStringsOf = (field) => [
  ...Object.entries(field.copyKeys ?? {}).map(([part, copyKey]) => ({
    where: `${field.name} ${part}`,
    copyKey
  })),
  ...(field.options ?? [])
    .filter(({ copyKeys }) => copyKeys?.label)
    .map(({ value, copyKeys }) => ({
      where: `${field.name} option ${value}`,
      copyKey: copyKeys.label
    }))
]

const stringsOf = (exported) => [
  ...headingStringOf(exported),
  ...exported.fields.flatMap(fieldStringsOf),
  ...exported.fieldErrorKeys.map(({ field, situation, copyKey }) => ({
    where: `${field} error ${situation}`,
    copyKey
  })),
  ...(exported.laidOutFromTrace?.strings ?? []).map(({ name, copyKey }) => ({
    where: `text ${name}`,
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

export const writeSnapshotRecord = ({ prototypeDir, journey, record }) => {
  const file = join(prototypeDir, recordPathOf(journey))
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${JSON.stringify(record, null, 2)}\n`)
}
