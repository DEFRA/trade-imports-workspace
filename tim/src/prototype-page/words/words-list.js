import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as yaml from 'js-yaml'
import { TimError } from '../../errors.js'
import { fileAt, shaOf } from '../../spec/diff.js'
import { takenRecordsOf } from '../take-files.js'
import { changedStringsOf } from './changed-strings.js'
import { copyPatchOf } from './copy-patch.js'
import { placeChange } from './place-change.js'
import { rewriteLeaf, welshTextOf } from './rewrite-literal.js'
import { fieldNamesOf, splitAndMergedPagesOf } from './split-merged.js'

const ENGINEER_MESSAGES = {
  'function-leaf':
    'This text comes from a function in the copy, so an engineer has to change it.',
  'keyed-by-state':
    'This text is one of several that the copy keeps for different states, so an engineer has to say which state changes.',
  ambiguous:
    'More than one copy leaf holds this text, so an engineer has to say which one changes.',
  'not-in-copy':
    "This text is not in the page's copy. It comes from code, a service or shared copy, so an engineer has to change it.",
  'new-words':
    'These words have no base text to place them by, so an engineer has to add them.',
  'two-new-texts':
    'Two strings on the page came from this copy leaf and now say different things, so an engineer has to choose.',
  'no-welsh-file':
    'The feature has no Welsh copy file, so an engineer has to add the Welsh.',
  'english-not-literal':
    'The English leaf is not a plain string literal, so an engineer has to change it.',
  'welsh-not-literal':
    'The Welsh leaf is not a plain string literal, so an engineer has to change it.'
}

const personMessageOf = ({ page, reason, field, otherPage }) => {
  const messages = {
    split: `${page} no longer asks for ${field}, and the new page ${otherPage} does. Say how its words move.`,
    merged: `${page} now asks for ${field}, which ${otherPage} asked for when the pages were taken. Say how its words move.`,
    'no-recorded-copy-file': `${page} was taken before tim recorded where its copy lives, so its words cannot be listed.`,
    'template-restructured': `${page} no longer has the macro call for ${field} in its template, so tim cannot say what changed.`
  }
  return messages[reason]
}

const forPersonEntry = (entry) => ({
  ...entry,
  message: personMessageOf(entry)
})

const readOverlayFile = ({ overlayDir, file, pageId }) => {
  const path = join(overlayDir, file)
  if (!existsSync(path)) {
    throw new TimError(
      'NOT_FOUND',
      `Cannot find ${path}, the file of the taken page ${pageId}.`
    )
  }
  return readFileSync(path, 'utf8')
}

const designerFilesOf = ({ overlayDir, pageId }) => ({
  pageFile: readOverlayFile({
    overlayDir,
    file: `pages/${pageId}.md`,
    pageId
  }),
  template: existsSync(join(overlayDir, 'views', `${pageId}.html`))
    ? readFileSync(join(overlayDir, 'views', `${pageId}.html`), 'utf8')
    : undefined
})

const newPagesOf = ({ overlayDir, takenIds }) => {
  const journeyFile = join(overlayDir, 'journey.yaml')
  const pages = existsSync(journeyFile)
    ? (yaml.load(readFileSync(journeyFile, 'utf8'))?.pages ?? [])
    : []
  return pages
    .filter(({ id, after }) => after && !takenIds.includes(id))
    .filter(({ id }) => existsSync(join(overlayDir, 'pages', `${id}.md`)))
    .map(({ id }) => ({
      pageId: id,
      fields: fieldNamesOf(designerFilesOf({ overlayDir, pageId: id }))
    }))
}

const shownFieldNamesOf = ({ fields }) =>
  fields.filter(({ kind }) => kind !== 'not-rendered').map(({ name }) => name)

const hasRecordedCopyFile = (record) => Boolean(record.export?.copyFile)

const splitAndMergedOf = ({ overlayDir, records }) => {
  const readable = records.filter((record) => record.export)
  const takenPages = readable.map((record) => ({
    pageId: record.page.id,
    baseFields: shownFieldNamesOf(record.export),
    nowFields: fieldNamesOf(
      designerFilesOf({ overlayDir, pageId: record.page.id })
    )
  }))
  return splitAndMergedPagesOf({
    takenPages,
    newPages: newPagesOf({
      overlayDir,
      takenIds: records.map(({ page }) => page.id)
    })
  })
}

const dottedPath = (keyPath) => keyPath.join('.')

const placedChangesOf = ({ baseExport, changes }) => {
  const pageId = baseExport.page.id
  const placed = changes.map((change) => ({
    ...change,
    page: pageId,
    ...placeChange({ baseExport, text: change.from })
  }))
  return {
    candidates: placed.filter(({ keyPath }) => keyPath),
    forEngineer: placed
      .filter(({ reason }) => reason)
      .map(({ keyPath, ...rest }) => rest)
  }
}

const agreedCandidatesOf = (candidates) => {
  const byLeaf = Object.groupBy(candidates, ({ keyPath }) =>
    dottedPath(keyPath)
  )
  const groups = Object.values(byLeaf)
  const agrees = (group) => group.every(({ to }) => to === group[0].to)
  return {
    patchable: groups.filter(agrees).map((group) => ({
      ...group[0],
      where: group.map(({ where }) => where).join(', ')
    })),
    conflicting: groups
      .filter((group) => !agrees(group))
      .flat()
      .map(({ keyPath, ...rest }) => ({ ...rest, reason: 'two-new-texts' }))
  }
}

const engineerEntryOf = ({ page, where, from, to, reason, keyPath }) => ({
  page,
  where,
  ...(keyPath && { keyPath: dottedPath(keyPath) }),
  ...(from !== undefined && { from }),
  to,
  reason,
  message: ENGINEER_MESSAGES[reason]
})

const refuseUnknownPin = async ({ repoDir, pin }) => {
  if ((await shaOf(repoDir, `${pin}^{commit}`)) === null) {
    throw new TimError(
      'NOT_FOUND',
      `The clone at ${repoDir} has no commit ${pin}, the one a taken page was based on. Run git -C ${repoDir} fetch origin, then try again.`
    )
  }
}

const readCopyFiles = async ({ repoDir, pin, copyFile }) => {
  await refuseUnknownPin({ repoDir, pin })
  const english = await fileAt(repoDir, pin, copyFile)
  if (english === null) {
    throw new TimError(
      'NOT_FOUND',
      `The clone at ${repoDir} has no ${copyFile} at ${pin}.`
    )
  }
  const welshFile = copyFile.replace(/copy\.en\.js$/, 'copy.cy.js')
  return {
    englishFile: copyFile,
    welshFile,
    english,
    welsh: await fileAt(repoDir, pin, welshFile)
  }
}

const applyEntries = ({ entries, files }) =>
  entries.reduce(
    (state, entry) => {
      const rewritten = rewriteLeaf({
        englishSource: state.english,
        welshSource: state.welsh,
        keyPath: entry.keyPath,
        text: entry.to
      })
      return rewritten.reason
        ? {
            ...state,
            refused: [...state.refused, { ...entry, reason: rewritten.reason }]
          }
        : {
            ...state,
            english: rewritten.englishSource,
            welsh: rewritten.welshSource,
            applied: [...state.applied, entry]
          }
    },
    { english: files.english, welsh: files.welsh, applied: [], refused: [] }
  )

const patchForPageOf = async ({ repoDir, pin, copyFile, entries }) => {
  const files = await readCopyFiles({ repoDir, pin, copyFile })
  if (files.welsh === null) {
    return {
      files: [],
      applied: [],
      refused: entries.map((entry) => ({ ...entry, reason: 'no-welsh-file' }))
    }
  }
  const { english, welsh, applied, refused } = applyEntries({ entries, files })
  return {
    files:
      applied.length === 0
        ? []
        : [
            { path: files.englishFile, before: files.english, after: english },
            { path: files.welshFile, before: files.welsh, after: welsh }
          ],
    applied: applied.map((entry) => ({
      ...entry,
      welshFile: files.welshFile
    })),
    refused
  }
}

const patchEntryOf = ({ page, where, keyPath, from, to, welshFile }) => ({
  page,
  where,
  keyPath: dottedPath(keyPath),
  from,
  to,
  welshTo: welshTextOf(to),
  welshFile
})

const wordsOfPage = async ({ record, overlayDir, repoDir }) => {
  const { pageFile, template } = designerFilesOf({
    overlayDir,
    pageId: record.page.id
  })
  const { changes, newWords, restructured } = changedStringsOf({
    baseExport: record.export,
    pageFile,
    template
  })
  const { candidates, forEngineer } = placedChangesOf({
    baseExport: record.export,
    changes
  })
  const { patchable, conflicting } = agreedCandidatesOf(candidates)
  const patched = patchable.length
    ? await patchForPageOf({
        repoDir,
        pin: record.pin,
        copyFile: record.export.copyFile,
        entries: patchable
      })
    : { files: [], applied: [], refused: [] }
  return {
    files: patched.files,
    patchEntries: patched.applied.map(patchEntryOf),
    forEngineer: [
      ...forEngineer,
      ...conflicting,
      ...patched.refused,
      ...newWords.map((word) => ({
        ...word,
        page: record.page.id,
        reason: 'new-words'
      }))
    ].map(engineerEntryOf),
    forPerson: restructured.map((field) =>
      forPersonEntry({
        page: record.page.id,
        reason: 'template-restructured',
        field
      })
    )
  }
}

const logListed = ({ overlayId, log, forEngineer, forPerson }) => {
  forEngineer.forEach(({ page, keyPath, reason }) =>
    log('Listed a changed string for an engineer', {
      overlayId,
      pageId: page,
      keyPath,
      reason
    })
  )
  forPerson.forEach(({ page, field, reason }) =>
    log('Listed a page for a person', {
      overlayId,
      pageId: page,
      field,
      reason
    })
  )
}

const heldBackPageIds = (splitAndMerged) =>
  new Set(splitAndMerged.map(({ page }) => page))

const noRecordedCopyFileEntries = ({ records, heldBack }) =>
  records
    .filter(
      (record) => !hasRecordedCopyFile(record) && !heldBack.has(record.page.id)
    )
    .map((record) =>
      forPersonEntry({ page: record.page.id, reason: 'no-recorded-copy-file' })
    )

const readableRecords = ({ records, heldBack }) =>
  records.filter(
    (record) => hasRecordedCopyFile(record) && !heldBack.has(record.page.id)
  )

/**
 * The changed words of an overlay's taken pages, against their base records,
 * read offline. Each string a designer changed is a patch entry when it sits
 * on one plain English copy leaf, and otherwise is listed for an engineer
 * with its reason. A page that was split or merged, was taken before its
 * copy file was recorded, or has a restructured template is listed for a
 * person, and nothing of it is patched.
 *
 * @param {object} args
 * @param {string} args.overlayDir
 * @param {string} args.overlayId
 * @param {string} args.repoDir - The workspace's clone of the real frontend
 * @param {(message: string, fields: object) => void} [args.log]
 * @returns {Promise<{ list: { overlay: string, pages: { page: string, pin: string }[], patchEntries: object[], forEngineer: object[], forPerson: object[] }, patch: string }>}
 * @throws {TimError} NOT_FOUND when the clone lacks a pin, a taken page's file is missing, or the English copy file is missing at a page's base pin
 */
export const wordsListOf = async ({
  overlayDir,
  overlayId,
  repoDir,
  log = () => {}
}) => {
  const records = takenRecordsOf(overlayDir)
  const splitAndMerged = splitAndMergedOf({ overlayDir, records }).map(
    forPersonEntry
  )
  const heldBack = heldBackPageIds(splitAndMerged)
  const noRecordedCopyFile = noRecordedCopyFileEntries({ records, heldBack })
  const pages = await Promise.all(
    readableRecords({ records, heldBack }).map((record) =>
      wordsOfPage({ record, overlayDir, repoDir })
    )
  )
  const forEngineer = pages.flatMap((page) => page.forEngineer)
  const forPerson = [
    ...splitAndMerged,
    ...noRecordedCopyFile,
    ...pages.flatMap((page) => page.forPerson)
  ]
  logListed({ overlayId, log, forEngineer, forPerson })
  return {
    list: {
      overlay: overlayId,
      pages: records.map(({ page, pin }) => ({ page: page.id, pin })),
      patchEntries: pages.flatMap((page) => page.patchEntries),
      forEngineer,
      forPerson
    },
    patch: await copyPatchOf(pages.flatMap((page) => page.files))
  }
}
