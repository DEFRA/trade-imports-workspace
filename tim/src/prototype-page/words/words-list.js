import { TimError } from '../../errors.js'
import { fileTextWithFinalNewlineAt } from '../../spec/diff.js'
import { journeyDifferencesOf } from '../not-built-yet/compare-journey.js'
import { copyPatchOf } from './copy-patch.js'
import { rewriteLeaf, welshTextOf } from './rewrite-literal.js'

const ENGINEER_MESSAGES = {
  'not-in-copy':
    "This text is not in the page's copy. It comes from code, a service or shared copy, so an engineer has to change it.",
  'new-words':
    'These words are new, so no copy leaf holds them yet, and an engineer has to add them.',
  'two-new-texts':
    'Two strings on the page came from this copy leaf and now say different things, so an engineer has to choose.',
  'no-welsh-file':
    'The feature has no Welsh copy file, so an engineer has to add the Welsh.',
  'english-not-literal':
    'The English leaf is not a plain string literal, so an engineer has to change it.',
  'welsh-not-literal':
    'The Welsh leaf is not a plain string literal, so an engineer has to change it.'
}

const personMessageOf = ({ page, reason, field }) => {
  const messages = {
    'removed-field': `${page} no longer asks for ${field}. The real flow may read it, so a person checks.`,
    'template-changed': `${page} has a view whose words changed, and no copy key holds them, so a person reads it.`
  }
  return messages[reason]
}

const stringItemsOf = (items) =>
  items.filter(({ kind }) => kind === 'changed-string')

const candidateOf = ({ item, record }) => ({
  page: item.page,
  where: item.where,
  keyPath: item.copyKey,
  copyFile: record.pages[item.page].copyFile,
  from: item.from,
  to: item.to
})

const agreedCandidatesOf = (candidates) => {
  const byLeaf = Object.groupBy(
    candidates,
    ({ copyFile, keyPath }) => `${copyFile}#${keyPath}`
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
      .map((candidate) => ({ ...candidate, reason: 'two-new-texts' }))
  }
}

const engineerEntryOf = ({ page, where, keyPath, from, to, reason }) => ({
  page,
  where,
  ...(keyPath && { keyPath }),
  ...(from !== undefined && { from }),
  to,
  reason,
  message: ENGINEER_MESSAGES[reason]
})

const readCopyFiles = async ({ repoDir, commit, copyFile }) => {
  const english = await fileTextWithFinalNewlineAt(repoDir, commit, copyFile)
  if (english === null) {
    throw new TimError(
      'NOT_FOUND',
      `The clone at ${repoDir} has no ${copyFile} at ${commit}.`
    )
  }
  const welshFile = copyFile.replace(/copy\.en\.js$/, 'copy.cy.js')
  return {
    englishFile: copyFile,
    welshFile,
    english,
    welsh: await fileTextWithFinalNewlineAt(repoDir, commit, welshFile)
  }
}

const applyEntries = ({ entries, files }) =>
  entries.reduce(
    (state, entry) => {
      const rewritten = rewriteLeaf({
        englishSource: state.english,
        welshSource: state.welsh,
        keyPath: entry.keyPath.split('.'),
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

const patchForCopyFileOf = async ({ repoDir, commit, copyFile, entries }) => {
  const files = await readCopyFiles({ repoDir, commit, copyFile })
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
  keyPath,
  from,
  to,
  welshTo: welshTextOf(to),
  welshFile
})

const forPersonEntriesOf = (items) =>
  items
    .filter(({ kind }) => ['removed-field', 'template-changed'].includes(kind))
    .map(({ kind, page, field }) => ({
      page,
      reason: kind,
      ...(field && { field }),
      message: personMessageOf({ page, reason: kind, field })
    }))

const logListed = ({ journey, log, forEngineer, forPerson }) => {
  forEngineer.forEach(({ page, keyPath, reason }) =>
    log('Listed a changed string for an engineer', {
      journey,
      pageId: page,
      keyPath,
      reason
    })
  )
  forPerson.forEach(({ page, field, reason }) =>
    log('Listed a page for a person', { journey, pageId: page, field, reason })
  )
}

const patchesOf = async ({ repoDir, commit, patchable }) => {
  const byCopyFile = Object.groupBy(patchable, ({ copyFile }) => copyFile)
  return Promise.all(
    Object.entries(byCopyFile).map(([copyFile, entries]) =>
      patchForCopyFileOf({ repoDir, commit, copyFile, entries })
    )
  )
}

/**
 * The changed words of a journey, against the real copy at the commit its
 * record names. Each string a designer changed is a patch entry when it sits
 * on one plain English copy leaf, and otherwise is listed for an engineer with
 * its reason. A removed field and a view whose words changed are listed for a
 * person.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.journey - A journey with a record
 * @param {(message: string, fields: object) => void} [args.log]
 * @returns {Promise<{ list: { journey: string, commit: string, patchEntries: object[], forEngineer: object[], forPerson: object[] }, patch: string }>}
 * @throws {TimError} NOT_FOUND when the journey has no record, the clone lacks the recorded commit or a copy file, or a changed file's recorded blob is not in git
 */
export const wordsListOf = async ({
  workspaceRoot,
  journey,
  log = () => {}
}) => {
  const { record, repoDir, commit, items } = await journeyDifferencesOf({
    workspaceRoot,
    journey,
    log
  })
  const strings = stringItemsOf(items)
  const placed = strings.filter(
    ({ copyKey, from }) => copyKey && from !== undefined
  )
  const { patchable, conflicting } = agreedCandidatesOf(
    placed.map((item) => candidateOf({ item, record }))
  )
  const patches = await patchesOf({ repoDir, commit, patchable })
  const unplaced = strings
    .filter(({ copyKey, from }) => !copyKey || from === undefined)
    .map((item) => ({
      ...candidateOf({ item, record }),
      keyPath: item.copyKey,
      reason: item.from === undefined ? 'new-words' : 'not-in-copy'
    }))
  const forEngineer = [
    ...conflicting,
    ...patches.flatMap(({ refused }) => refused),
    ...unplaced
  ].map(engineerEntryOf)
  const forPerson = forPersonEntriesOf(items)
  logListed({ journey, log, forEngineer, forPerson })
  return {
    list: {
      journey,
      commit,
      patchEntries: patches.flatMap(({ applied }) => applied.map(patchEntryOf)),
      forEngineer,
      forPerson
    },
    patch: await copyPatchOf(patches.flatMap(({ files }) => files))
  }
}
