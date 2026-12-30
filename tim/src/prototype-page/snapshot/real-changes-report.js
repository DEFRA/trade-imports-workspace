import * as yaml from 'js-yaml'
import { requirementsOf } from '../not-built-yet/compare-journey.js'
import { itemLineOf } from '../not-built-yet/item-line.js'
import { pageDifferencesOf } from '../not-built-yet/page-differences.js'
import {
  journeyYamlPathOf,
  pageFilePathOf,
  viewPathOf
} from './move-outcomes.js'
import {
  keptPictureOf,
  realChangesDataPathOf,
  realChangesFolderPathOf,
  realChangesPicturePathOf,
  realChangesTextPathOf
} from './record.js'
import { shortCommitOf } from './source.js'

const noRealText = () => undefined

const flowOf = (journeyYamlText) => {
  if (journeyYamlText === undefined) return undefined
  const { start, pages } = yaml.load(journeyYamlText)
  return JSON.stringify({ start, pages })
}

const filesOf = ({ texts, journey, pageId }) => ({
  pageFile: texts[pageFilePathOf({ journey, pageId })],
  template: texts[viewPathOf({ journey, pageId })]
})

const changedPageItemsOf = ({
  journey,
  pageId,
  oldRecord,
  baseTexts,
  newTexts
}) => {
  const baseline = filesOf({ texts: baseTexts, journey, pageId })
  const now = filesOf({ texts: newTexts, journey, pageId })
  if (baseline.pageFile === undefined || now.pageFile === undefined) return []
  return pageDifferencesOf({
    baseline,
    now,
    strings: oldRecord.pages[pageId].strings,
    realTextOf: noRealText
  }).map((item) => ({
    ...item,
    page: pageId,
    requirements: requirementsOf(oldRecord, pageId)
  }))
}

const pageEntriesOf = ({
  journey,
  oldRecord,
  newRecord,
  baseTexts,
  newTexts,
  oldPictures,
  newPictures
}) => {
  const oldIds = Object.keys(oldRecord.pages)
  const newIds = Object.keys(newRecord.pages)
  const reported = ({ pageId, change, items, requirementsRecord }) => {
    const pictures = {
      old: keptPictureOf({
        side: 'old',
        record: oldRecord,
        pageId,
        bytesByName: oldPictures
      }),
      new: keptPictureOf({
        side: 'new',
        record: newRecord,
        pageId,
        bytesByName: newPictures
      })
    }
    return {
      pictures,
      entry: {
        pageId,
        change,
        requirements: requirementsOf(requirementsRecord, pageId),
        items,
        oldPicture: pictures.old?.fileName ?? null,
        newPicture: pictures.new?.fileName ?? null
      }
    }
  }
  const keptPages = oldIds
    .filter((pageId) => newIds.includes(pageId))
    .map((pageId) => ({
      pageId,
      items: changedPageItemsOf({
        journey,
        pageId,
        oldRecord,
        baseTexts,
        newTexts
      })
    }))
  return {
    unchanged: keptPages.filter(({ items }) => items.length === 0).length,
    reportedPages: [
      ...keptPages
        .filter(({ items }) => items.length > 0)
        .map(({ pageId, items }) =>
          reported({
            pageId,
            change: 'changed',
            items,
            requirementsRecord: oldRecord
          })
        ),
      ...newIds
        .filter((pageId) => !oldIds.includes(pageId))
        .map((pageId) =>
          reported({
            pageId,
            change: 'added',
            items: [],
            requirementsRecord: newRecord
          })
        ),
      ...oldIds
        .filter((pageId) => !newIds.includes(pageId))
        .map((pageId) =>
          reported({
            pageId,
            change: 'removed',
            items: [],
            requirementsRecord: oldRecord
          })
        )
    ]
  }
}

const pageKindOfChange = {
  added: 'new-page',
  removed: 'removed-page'
}

/**
 * @param {{ pageId: string, change: string, items: object[], requirements: object[] }} entry - A page of a real-changes report
 * @returns {object[]} The items that say what changed on the page: one `new-page` or `removed-page` item for an added or removed page, the entry's own items for a changed page
 */
export const pageItemsOf = ({ pageId, change, items, requirements }) =>
  pageKindOfChange[change]
    ? [{ kind: pageKindOfChange[change], page: pageId, requirements }]
    : items

const pageLinesOf = (entry) => [
  `### ${entry.pageId}`,
  '',
  ...pageItemsOf(entry).map((item) => `- ${itemLineOf(item).trim()}`),
  '',
  `Old picture: ${entry.oldPicture ?? 'none'}`,
  `New picture: ${entry.newPicture ?? 'none'}`,
  ''
]

/**
 * @param {{ behind: number, branch: string }} report - A real-changes report
 * @returns {string} How far behind the branch the report found the journey, as a sentence
 */
export const behindWords = ({ behind, branch }) =>
  behind === 0
    ? `Up to date with ${branch}.`
    : `${behind} ${behind === 1 ? 'commit' : 'commits'} behind ${branch}.`

const reportTextOf = (report) =>
  [
    `# Real changes to ${report.journey}`,
    '',
    `Worked out ${report.workedOutAt}.`,
    `Recorded at ${shortCommitOf(report.recordedCommit)}. The ${report.branch} branch is at ${shortCommitOf(report.tipCommit)}.`,
    behindWords(report),
    `The journey's flow ${report.flowChanged ? 'changed' : 'did not change'}.`,
    `${report.pages.length} ${report.pages.length === 1 ? 'page' : 'pages'} changed, ${report.unchangedPages} unchanged.`,
    '',
    ...(report.pages.length > 0
      ? ['## Pages', '', ...report.pages.flatMap(pageLinesOf)]
      : [])
  ].join('\n')

/**
 * Builds the real-changes report a journey keeps beside its record: what
 * engineering changed between the recorded commit and the tip of the set's
 * branch, as data, as text and as the old and new picture of each page it
 * reports. A page in both records is reported when its page file or view
 * differs; a page in one record only is reported as added or removed. A journey
 * that is not behind has no pages and no flow change.
 *
 * @param {object} args
 * @param {string} args.journey
 * @param {string} args.branch
 * @param {string} args.recordedCommit
 * @param {string} args.tipCommit
 * @param {number} args.behind - How many commits the tip has that the recorded commit does not
 * @param {Date} args.workedOutAt
 * @param {{ pages: Record<string, object> }} args.oldRecord
 * @param {{ pages: Record<string, object> }} [args.newRecord] - The record of the snapshot at the tip; left out when the journey is not behind
 * @param {Record<string, string | undefined>} args.baseTexts - The journey's files as tim wrote them at the recorded commit, by path
 * @param {Record<string, string | Buffer>} [args.newTexts] - The files of the snapshot at the tip, by path; left out when the journey is not behind
 * @param {Record<string, string | Buffer>} args.oldPictures - The bytes of each old picture, by the file name the old record gives
 * @param {Record<string, string | Buffer>} [args.newPictures] - The bytes of each new picture, by the file name the new record gives
 * @returns {{ report: object, folder: string, files: Array<[string, string | Buffer]> }} The report's folder from the prototype root and every file to write, as a path from the prototype root and its content
 */
export const realChangesReportOf = ({
  journey,
  branch,
  recordedCommit,
  tipCommit,
  behind,
  workedOutAt,
  oldRecord,
  newRecord,
  baseTexts,
  newTexts,
  oldPictures,
  newPictures
}) => {
  const { reportedPages, unchanged } =
    behind === 0
      ? { reportedPages: [], unchanged: 0 }
      : pageEntriesOf({
          journey,
          oldRecord,
          newRecord,
          baseTexts,
          newTexts,
          oldPictures,
          newPictures
        })
  const yamlPath = journeyYamlPathOf(journey)
  const report = {
    journey,
    branch,
    recordedCommit,
    tipCommit,
    behind,
    workedOutAt: workedOutAt.toISOString(),
    flowChanged:
      behind > 0 && flowOf(baseTexts[yamlPath]) !== flowOf(newTexts[yamlPath]),
    unchangedPages: unchanged,
    pages: reportedPages.map(({ entry }) => entry)
  }
  return {
    report,
    folder: realChangesFolderPathOf(journey),
    files: [
      [realChangesDataPathOf(journey), `${JSON.stringify(report, null, 2)}\n`],
      [realChangesTextPathOf(journey), `${reportTextOf(report)}\n`],
      ...reportedPages.flatMap(({ pictures }) =>
        [pictures.old, pictures.new]
          .filter((picture) => picture !== null)
          .map(({ fileName, bytes }) => [
            realChangesPicturePathOf({ journey, fileName }),
            bytes
          ])
      )
    ]
  }
}
