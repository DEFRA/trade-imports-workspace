import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import * as yaml from 'js-yaml'
import { TimError } from '../../errors.js'
import { prototypeRoot } from '../prototype-root.js'
import { realSetOf } from '../../commands/prototype/real-frontends.js'
import { fileAt, shaOf } from '../../spec/diff.js'
import { notBuiltYetPathOf, readSnapshotRecord } from '../snapshot/record.js'
import { ensureCommitHeld } from '../snapshot/source.js'
import { literalTextAt } from '../words/rewrite-literal.js'
import { baselineTextOf } from './baseline.js'
import { recordedPageOf } from './follows.js'
import { pageDifferencesOf } from './page-differences.js'

const pageFilePathOf = (journey, pageId) =>
  `content/${journey}/pages/${pageId}.md`

const viewPathOf = (journey, pageId) => `app/views/${journey}/${pageId}.html`

const readIfPresent = (prototypeDir, path) => {
  const file = join(prototypeDir, path)
  return existsSync(file) ? readFileSync(file, 'utf8') : undefined
}

const journeyPagesOf = (text) => yaml.load(text)?.pages ?? []

/**
 * The requirements a record holds for a page.
 *
 * @param {{ pages: Record<string, { requirements?: { id: string, title: string }[] }> }} record
 * @param {string} pageId
 * @returns {{ id: string, title: string }[]} The id and title of each requirement, none when the record has no entry for the page
 */
export const requirementsOf = (record, pageId) =>
  (record.pages[pageId]?.requirements ?? []).map(({ id, title }) => ({
    id,
    title
  }))

const copySourceReaderOf = ({ repoDir, commit }) => {
  const sources = new Map()
  return async (copyFile) => {
    if (!sources.has(copyFile)) {
      sources.set(copyFile, await fileAt(repoDir, commit, copyFile))
    }
    return sources.get(copyFile)
  }
}

const realTextReaderOf = (copySource) => (copyKey) =>
  copySource === null || copySource === undefined || !copyKey
    ? undefined
    : literalTextAt({ source: copySource, keyPath: copyKey.split('.') })

const pageTextsOf = async ({ prototypeDir, record, paths }) => {
  const entries = Object.entries(paths)
  const baselineEntries = await Promise.all(
    entries.map(async ([key, path]) => [
      key,
      await baselineTextOf({ prototypeDir, record, path })
    ])
  )
  return {
    baseline: Object.fromEntries(baselineEntries),
    now: Object.fromEntries(
      entries.map(([key, path]) => [key, readIfPresent(prototypeDir, path)])
    )
  }
}

const pageItemsOf = async ({
  prototypeDir,
  record,
  journey,
  pageId,
  copySourceOf
}) => {
  const { baseline, now } = await pageTextsOf({
    prototypeDir,
    record,
    paths: {
      pageFile: pageFilePathOf(journey, pageId),
      template: viewPathOf(journey, pageId)
    }
  })
  if (baseline.pageFile === undefined || now.pageFile === undefined) return []
  const pageRecord = record.pages[pageId]
  const copySource = pageRecord.copyFile
    ? await copySourceOf(pageRecord.copyFile)
    : undefined
  return pageDifferencesOf({
    baseline,
    now,
    strings: pageRecord.strings,
    realTextOf: realTextReaderOf(copySource)
  }).map((item) => ({
    ...item,
    ...(item.kind === 'removed-field' && { needsCheck: true }),
    page: pageId,
    requirements: requirementsOf(record, pageId)
  }))
}

const addedPageItemsOf = ({ record, nowPages, addedIds }) =>
  addedIds.map((pageId) => {
    const followed = recordedPageOf({
      pages: nowPages,
      record,
      pageId
    })
    return {
      kind: 'new-page',
      page: pageId,
      ...(followed && { follows: followed }),
      requirements: followed ? requirementsOf(record, followed) : []
    }
  })

const removedPageItemsOf = ({ record, removedIds }) =>
  removedIds.map((pageId) => ({
    kind: 'removed-page',
    page: pageId,
    requirements: requirementsOf(record, pageId)
  }))

const refuseUnreachableCommit =
  ({ journey, record }) =>
  (detail) =>
    new TimError(
      'NOT_FOUND',
      `Cannot read ${journey} against the real ${record.source.frontend} frontend at ${record.source.commit}: ${detail}`
    )

const readRecordedSource = async ({
  workspaceRoot,
  prototypeDir,
  journey,
  log
}) => {
  const record = readSnapshotRecord({ prototypeDir, journey })
  const { repoFolder } = realSetOf(workspaceRoot, record.source.set)
  const commit = await ensureCommitHeld({
    repoDir: repoFolder,
    commit: record.source.commit,
    refusal: refuseUnreachableCommit({ journey, record })
  })
  log('Read the recorded commit', {
    journey,
    frontend: record.source.frontend,
    commit
  })
  return { record, repoDir: repoFolder, commit }
}

const readJourneyPages = async ({ prototypeDir, record, journey }) => {
  const journeyPath = `content/${journey}/journey.yaml`
  return {
    baselinePages: journeyPagesOf(
      await baselineTextOf({ prototypeDir, record, path: journeyPath })
    ),
    nowPages: journeyPagesOf(readIfPresent(prototypeDir, journeyPath))
  }
}

/**
 * What differs between a journey and what tim wrote when it took or last
 * moved the journey, with the real frontend's copy at the recorded commit as
 * the base of each string.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.journey - A journey with a record
 * @param {string} [args.prototypeDir] - The design prototype checkout, when it is not the workspace's own
 * @param {(message: string, fields: object) => void} [args.log]
 * @returns {Promise<{ prototypeDir: string, record: object, repoDir: string, commit: string, items: object[], journeyPages: object[] }>}
 * @throws {TimError} NOT_FOUND when the journey has no record, the recorded commit is in neither the clone nor origin, or a changed file's recorded blob is not in git
 */
export const journeyDifferencesOf = async ({
  workspaceRoot,
  journey,
  prototypeDir = prototypeRoot(workspaceRoot),
  log = () => {}
}) => {
  const { record, repoDir, commit } = await readRecordedSource({
    workspaceRoot,
    prototypeDir,
    journey,
    log
  })
  const { baselinePages, nowPages } = await readJourneyPages({
    prototypeDir,
    record,
    journey
  })
  const baselineIds = baselinePages.map(({ id }) => id)
  const nowIds = nowPages.map(({ id }) => id)
  const keptIds = nowIds.filter((id) => baselineIds.includes(id))
  const copySourceOf = copySourceReaderOf({ repoDir, commit })
  const pageItems = (
    await Promise.all(
      keptIds.map((pageId) =>
        pageItemsOf({ prototypeDir, record, journey, pageId, copySourceOf })
      )
    )
  ).flat()
  const items = [
    ...addedPageItemsOf({
      record,
      nowPages,
      addedIds: nowIds.filter((id) => !baselineIds.includes(id))
    }),
    ...removedPageItemsOf({
      record,
      removedIds: baselineIds.filter((id) => !nowIds.includes(id))
    }),
    ...pageItems
  ]
  return {
    prototypeDir,
    record,
    repoDir,
    commit,
    items,
    journeyPages: nowPages
  }
}

/**
 * Writes a journey's "Not built yet" list beside its record, as
 * `{ journey, frontend, commit, prototypeCommit, workedOutAt, items }`, with
 * `lastMove` (`{ from, to, built, builtDifferently }`) when a move worked the
 * list out.
 *
 * @param {object} args
 * @param {string} args.prototypeDir
 * @param {string} args.journey
 * @param {string} args.frontend
 * @param {string} args.commit - The real frontend's commit the items were compared with
 * @param {object[]} args.items
 * @param {{ from: string, to: string, built: object[], builtDifferently: object[] }} [args.lastMove]
 * @param {() => Date} [args.now]
 * @returns {Promise<{ file: string }>} The list's path from the prototype's root
 */
export const writeNotBuiltYetList = async ({
  prototypeDir,
  journey,
  frontend,
  commit,
  items,
  lastMove,
  now = () => new Date()
}) => {
  const list = {
    journey,
    frontend,
    commit,
    prototypeCommit: await shaOf(prototypeDir, 'HEAD'),
    workedOutAt: now().toISOString(),
    items,
    ...(lastMove && { lastMove })
  }
  const file = notBuiltYetPathOf(journey)
  mkdirSync(dirname(join(prototypeDir, file)), { recursive: true })
  writeFileSync(join(prototypeDir, file), `${JSON.stringify(list, null, 2)}\n`)
  return { file }
}

const lastMoveToKeep = ({ prototypeDir, journey, commit }) => {
  const existing = readIfPresent(prototypeDir, notBuiltYetPathOf(journey))
  const lastMove = existing ? JSON.parse(existing).lastMove : undefined
  return lastMove?.to === commit ? lastMove : undefined
}

/**
 * Works out a journey's differences and writes them as its "Not built yet"
 * list beside its record. The list keeps the last move's Built and Built
 * differently while the record still names the commit that move went to.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.journey - A journey with a record
 * @param {(message: string, fields: object) => void} [args.log]
 * @param {() => Date} [args.now]
 * @returns {Promise<{ journey: string, commit: string, frontend: string, file: string, items: object[], lastMove?: object }>}
 * @throws {TimError} As `journeyDifferencesOf`
 */
export const compareJourney = async ({
  workspaceRoot,
  journey,
  log = () => {},
  now = () => new Date()
}) => {
  const { prototypeDir, record, commit, items } = await journeyDifferencesOf({
    workspaceRoot,
    journey,
    log
  })
  const frontend = record.source.frontend
  const lastMove = lastMoveToKeep({ prototypeDir, journey, commit })
  const { file } = await writeNotBuiltYetList({
    prototypeDir,
    journey,
    frontend,
    commit,
    items,
    lastMove,
    now
  })
  log('Wrote the not built yet list', {
    journey,
    commit,
    items: items.length,
    keptLastMove: Boolean(lastMove)
  })
  return { journey, commit, frontend, file, items, lastMove }
}
