import { takeTheirsCommandOf } from '../take-theirs-command.js'
import { clashWords } from '../pin-bump-report.js'
import {
  moveReportDataPathOf,
  moveReportFolderOf,
  moveReportIdOf,
  moveReportPicturePathOf,
  moveReportTextPathOf,
  pictureFileNameOf
} from './record.js'
import { shortCommitOf } from './source.js'

const outcomeWords = {
  takenNew: 'Took the new page',
  keptDesigner: 'Stayed as you left it',
  merged: 'Merged your changes with the new page',
  added: 'Added by engineering',
  removed: 'Removed by engineering',
  designerAdded: 'Added by you'
}

/**
 * @param {Array<{ outcome: string }>} pages
 * @returns {Record<string, number>} How many pages had each outcome, with a count of 0 for an outcome no page had
 */
export const pageCountsOf = (pages) =>
  pages.reduce(
    (counts, { outcome }) => ({ ...counts, [outcome]: counts[outcome] + 1 }),
    {
      unchanged: 0,
      takenNew: 0,
      keptDesigner: 0,
      merged: 0,
      added: 0,
      removed: 0
    }
  )

const reportedPagesOf = ({ pages, joinedPages }) => [
  ...pages.filter(({ outcome }) => outcome !== 'unchanged'),
  ...joinedPages.map(({ pageId, followedPageId }) => ({
    pageId,
    outcome: 'designerAdded',
    followedPageId
  }))
]

const keptPictureOf = ({ side, record, pageId, bytesByName }) => {
  const fileName = pictureFileNameOf(record, pageId)
  return fileName !== undefined && bytesByName[fileName] !== undefined
    ? { fileName: `${side}-${fileName}`, bytes: bytesByName[fileName] }
    : null
}

const clashEntryOf = ({ journey, clash }) => ({
  where: clash.where,
  kind: clash.kind,
  words: clashWords(clash),
  takeTheirsCommand: takeTheirsCommandOf({ journey, clash }) ?? null
})

const pageEntryOf = ({ journey, page, clashes, pictures }) => ({
  pageId: page.pageId,
  outcome: page.outcome,
  outcomeWords: outcomeWords[page.outcome],
  followedPageId: page.followedPageId ?? null,
  clashes: clashes
    .filter(({ pageId }) => pageId === page.pageId)
    .map((clash) => clashEntryOf({ journey, clash })),
  oldPicture: pictures.old?.fileName ?? null,
  newPicture: pictures.new?.fileName ?? null
})

const clashLinesOf = ({ words, takeTheirsCommand }) => [
  `- ${words}`,
  ...(takeTheirsCommand ? [`  Take theirs: \`${takeTheirsCommand}\``] : [])
]

const pageLinesOf = (entry) => [
  `### ${entry.pageId}`,
  '',
  `${entry.outcomeWords}.`,
  ...(entry.followedPageId ? [`Now follows ${entry.followedPageId}.`] : []),
  ...(entry.clashes.length > 0
    ? ['', ...entry.clashes.flatMap(clashLinesOf)]
    : []),
  '',
  `Old picture: ${entry.oldPicture ?? 'none'}`,
  `New picture: ${entry.newPicture ?? 'none'}`,
  ''
]

const pagesSummaryOf = (pages) =>
  `${pages.takenNew} took the new page, ${pages.keptDesigner} stayed as you left them, ${pages.merged} merged, ${pages.added} added, ${pages.removed} removed, ${pages.unchanged} unchanged.`

const notBuiltYetSummaryOf = (list) =>
  `${list.notBuiltYet} not built yet, ${list.built} built, ${list.builtDifferently} built differently.`

const reportTextOf = (report) =>
  [
    `# Move of ${report.journey} from ${shortCommitOf(report.from)} to ${shortCommitOf(report.to)}`,
    '',
    `Moved ${report.movedAt}.`,
    '',
    `Pages: ${report.pagesSummary}`,
    `Not built yet: ${report.notBuiltYetSummary}`,
    '',
    ...(report.journeyClashes.length > 0
      ? [
          '## Clashes on journey.yaml',
          '',
          ...report.journeyClashes.flatMap(clashLinesOf),
          ''
        ]
      : []),
    '## Pages',
    '',
    ...report.pageEntries.flatMap(pageLinesOf)
  ].join('\n')

/**
 * Builds the report a move keeps beside the journey's record: its data, its
 * text and the old and new picture of each page it reports. A page is
 * reported unless its outcome is unchanged, and a page the designer added
 * that the move joined is always reported.
 *
 * @param {object} args
 * @param {string} args.journey
 * @param {string} args.fromCommit
 * @param {string} args.toCommit
 * @param {Date} args.movedAt
 * @param {{ pages: Array<{ pageId: string, outcome: string }>, joinedPages: Array<{ pageId: string, followedPageId: string | undefined }>, clashes: object[] }} args.outcomes
 * @param {{ items: object[], built: object[], builtDifferently: object[] }} args.list
 * @param {{ pages: Record<string, { picture?: string | null }> }} args.oldRecord
 * @param {{ pages: Record<string, { picture?: string | null }> }} args.newRecord
 * @param {Record<string, string | Buffer>} args.oldPictures - The bytes of each old picture, by the file name the old record gives
 * @param {Record<string, string | Buffer>} args.newPictures - The bytes of each new picture, by the file name the new record gives
 * @returns {{ id: string, folder: string, files: Array<[string, string | Buffer]> }} The report's id, its folder from the prototype root and every file to write, as a path from the prototype root and its content
 */
export const moveReportOf = ({
  journey,
  fromCommit,
  toCommit,
  movedAt,
  outcomes,
  list,
  oldRecord,
  newRecord,
  oldPictures,
  newPictures
}) => {
  const reportId = moveReportIdOf({ movedAt, fromCommit, toCommit })
  const reported = reportedPagesOf(outcomes).map((page) => ({
    page,
    pictures: {
      old: keptPictureOf({
        side: 'old',
        record: oldRecord,
        pageId: page.pageId,
        bytesByName: oldPictures
      }),
      new: keptPictureOf({
        side: 'new',
        record: newRecord,
        pageId: page.pageId,
        bytesByName: newPictures
      })
    }
  }))
  const pages = pageCountsOf(outcomes.pages)
  const listCounts = {
    notBuiltYet: list.items.length,
    built: list.built.length,
    builtDifferently: list.builtDifferently.length
  }
  const report = {
    journey,
    from: fromCommit,
    to: toCommit,
    movedAt: movedAt.toISOString(),
    pages,
    pagesSummary: pagesSummaryOf(pages),
    list: listCounts,
    notBuiltYetSummary: notBuiltYetSummaryOf(listCounts),
    journeyClashes: outcomes.clashes
      .filter(({ pageId }) => pageId === undefined)
      .map((clash) => clashEntryOf({ journey, clash })),
    pageEntries: reported.map(({ page, pictures }) =>
      pageEntryOf({ journey, page, clashes: outcomes.clashes, pictures })
    )
  }
  return {
    id: reportId,
    folder: moveReportFolderOf({ journey, reportId }),
    files: [
      [
        moveReportDataPathOf({ journey, reportId }),
        `${JSON.stringify(report, null, 2)}\n`
      ],
      [
        moveReportTextPathOf({ journey, reportId }),
        `${reportTextOf(report)}\n`
      ],
      ...reported.flatMap(({ pictures }) =>
        [pictures.old, pictures.new]
          .filter((picture) => picture !== null)
          .map(({ fileName, bytes }) => [
            moveReportPicturePathOf({ journey, reportId, fileName }),
            bytes
          ])
      )
    ]
  }
}
