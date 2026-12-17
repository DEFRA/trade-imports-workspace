import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import * as yaml from 'js-yaml'
import { TimError } from '../../errors.js'
import { prototypeRoot } from '../../commands/prototype/design-prototype.js'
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

const requirementsOf = (record, pageId) =>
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
 * Works out a journey's differences and writes them as its "Not built yet"
 * list beside its record.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.journey - A journey with a record
 * @param {(message: string, fields: object) => void} [args.log]
 * @param {() => Date} [args.now]
 * @returns {Promise<{ journey: string, commit: string, frontend: string, file: string, items: object[] }>}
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
  const list = {
    journey,
    frontend: record.source.frontend,
    commit,
    prototypeCommit: await shaOf(prototypeDir, 'HEAD'),
    workedOutAt: now().toISOString(),
    items
  }
  const file = notBuiltYetPathOf(journey)
  mkdirSync(dirname(join(prototypeDir, file)), { recursive: true })
  writeFileSync(join(prototypeDir, file), `${JSON.stringify(list, null, 2)}\n`)
  log('Wrote the not built yet list', { journey, commit, items: items.length })
  return { journey, commit, frontend: list.frontend, file, items }
}
