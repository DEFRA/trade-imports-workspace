import { describe, expect, test } from 'vitest'
import { moveReportOf } from './move-report.js'

const FROM = 'a'.repeat(40)
const TO = 'b'.repeat(40)
const MOVED_AT = new Date('2026-12-16T23:30:00-02:00')

const emptyList = { items: [], built: [], builtDifferently: [] }

const reportOf = (overrides = {}) =>
  moveReportOf({
    journey: 'demo',
    fromCommit: FROM,
    toCommit: TO,
    movedAt: MOVED_AT,
    outcomes: { pages: [], joinedPages: [], clashes: [] },
    list: emptyList,
    oldRecord: { pages: {} },
    newRecord: { pages: {} },
    oldPictures: {},
    newPictures: {},
    ...overrides
  })

const reportWithCountedPagesAndList = () =>
  reportOf({
    outcomes: {
      pages: [
        { pageId: 'a', outcome: 'unchanged' },
        { pageId: 'b', outcome: 'takenNew' }
      ],
      joinedPages: [],
      clashes: []
    },
    list: {
      items: [{}, {}, {}],
      built: [{}],
      builtDifferently: [{}, {}]
    }
  })

const dataOf = (report) =>
  JSON.parse(report.files.find(([path]) => path.endsWith('report.json'))[1])

const textOf = (report) =>
  report.files.find(([path]) => path.endsWith('report.md'))[1]

const pageEntryIds = (report) => dataOf(report).pageEntries.map((e) => e.pageId)

const headingClash = {
  pageId: 'crossing',
  where: 'heading',
  path: ['heading'],
  kind: 'bothChanged',
  mine: 'Mine',
  engineering: 'Theirs'
}

const headingClashWords =
  'You and engineering both changed heading. Yours is kept: "Mine". Engineering\'s is "Theirs".'

describe('#moveReportOf', () => {
  test('leaves a page with the outcome unchanged out and holds every other outcome', () => {
    const report = reportOf({
      outcomes: {
        pages: [
          { pageId: 'a', outcome: 'unchanged' },
          { pageId: 'b', outcome: 'takenNew' },
          { pageId: 'c', outcome: 'keptDesigner' },
          { pageId: 'd', outcome: 'merged' },
          { pageId: 'e', outcome: 'added' },
          { pageId: 'f', outcome: 'removed' }
        ],
        joinedPages: [],
        clashes: []
      }
    })

    expect(
      dataOf(report).pageEntries.map(({ pageId, outcomeWords }) => [
        pageId,
        outcomeWords
      ])
    ).toEqual([
      ['b', 'Took the new page'],
      ['c', 'Stayed as you left it'],
      ['d', 'Merged your changes with the new page'],
      ['e', 'Added by engineering'],
      ['f', 'Removed by engineering']
    ])
  })

  test('holds a page the designer added with the page it now follows', () => {
    const report = reportOf({
      outcomes: {
        pages: [],
        joinedPages: [{ pageId: 'extra', followedPageId: 'origin' }],
        clashes: []
      }
    })

    expect(dataOf(report).pageEntries).toEqual([
      {
        pageId: 'extra',
        outcome: 'designerAdded',
        outcomeWords: 'Added by you',
        followedPageId: 'origin',
        clashes: [],
        oldPicture: null,
        newPicture: null
      }
    ])
  })

  test('words a page clash as the pin bump words it and carries its take theirs command', () => {
    const report = reportOf({
      outcomes: {
        pages: [{ pageId: 'crossing', outcome: 'merged' }],
        joinedPages: [],
        clashes: [headingClash]
      }
    })

    expect(dataOf(report).pageEntries[0].clashes).toEqual([
      {
        where: 'heading',
        kind: 'bothChanged',
        words: headingClashWords,
        takeTheirsCommand:
          'tim prototype take-theirs demo heading --page crossing'
      }
    ])
    expect(textOf(report)).toContain(`- ${headingClashWords}`)
  })

  test('puts a clash with no page on journey level', () => {
    const journeyClash = { ...headingClash, pageId: undefined }

    const report = reportOf({
      outcomes: { pages: [], joinedPages: [], clashes: [journeyClash] }
    })

    expect(dataOf(report).journeyClashes.map(({ words }) => words)).toEqual([
      headingClashWords
    ])
    expect(pageEntryIds(report)).toEqual([])
    expect(textOf(report)).toContain('## Clashes on journey.yaml')
  })

  test('counts the pages and the list as the move wrote them', () => {
    const report = reportWithCountedPagesAndList()

    expect(dataOf(report).pages).toEqual({
      unchanged: 1,
      takenNew: 1,
      keptDesigner: 0,
      merged: 0,
      added: 0,
      removed: 0
    })
    expect(dataOf(report).list).toEqual({
      notBuiltYet: 3,
      built: 1,
      builtDifferently: 2
    })
  })

  test('words the page counts and the Not built yet list as sentences in the data and the text', () => {
    const report = reportWithCountedPagesAndList()

    expect(dataOf(report).pagesSummary).toBe(
      '1 took the new page, 0 stayed as you left them, 0 merged, 0 added, 0 removed, 1 unchanged.'
    )
    expect(dataOf(report).notBuiltYetSummary).toBe(
      '3 not built yet, 1 built, 2 built differently.'
    )
    expect(textOf(report)).toContain(
      'Pages: 1 took the new page, 0 stayed as you left them, 0 merged, 0 added, 0 removed, 1 unchanged.\nNot built yet: 3 not built yet, 1 built, 2 built differently.'
    )
  })

  test('keeps the old and new picture of a reported page and none for a side the record has no file for', () => {
    const report = reportOf({
      outcomes: {
        pages: [
          { pageId: 'origin', outcome: 'takenNew' },
          { pageId: 'crossing', outcome: 'takenNew' }
        ],
        joinedPages: [],
        clashes: []
      },
      oldRecord: {
        pages: {
          origin: { picture: 'origin-page.jpeg' },
          crossing: { picture: 'crossing-page.jpeg' }
        }
      },
      newRecord: {
        pages: { origin: { picture: 'origin-page.jpeg' }, crossing: {} }
      },
      oldPictures: { 'origin-page.jpeg': 'before' },
      newPictures: { 'origin-page.jpeg': 'after' }
    })

    expect(
      dataOf(report).pageEntries.map(({ pageId, oldPicture, newPicture }) => ({
        pageId,
        oldPicture,
        newPicture
      }))
    ).toEqual([
      {
        pageId: 'origin',
        oldPicture: 'old-origin-page.jpeg',
        newPicture: 'new-origin-page.jpeg'
      },
      { pageId: 'crossing', oldPicture: null, newPicture: null }
    ])
    expect(report.files.filter(([path]) => path.endsWith('.jpeg'))).toEqual([
      [`${report.folder}/old-origin-page.jpeg`, 'before'],
      [`${report.folder}/new-origin-page.jpeg`, 'after']
    ])
  })

  test('names the report by the UTC day of the move and the short commits, and records the time', () => {
    const report = reportOf()

    expect(report.id).toBe('2026-12-17-aaaaaaa-bbbbbbb')
    expect(report.folder).toBe(
      'snapshots/demo/moves/2026-12-17-aaaaaaa-bbbbbbb'
    )
    expect(dataOf(report).movedAt).toBe('2026-12-17T01:30:00.000Z')
  })

  test('writes the text with the page, its outcome and each picture', () => {
    const report = reportOf({
      outcomes: {
        pages: [{ pageId: 'origin', outcome: 'takenNew' }],
        joinedPages: [],
        clashes: []
      },
      newRecord: { pages: { origin: { picture: 'origin-page.jpeg' } } },
      newPictures: { 'origin-page.jpeg': 'after' }
    })

    expect(textOf(report)).toContain('### origin\n\nTook the new page.')
    expect(textOf(report)).toContain('Old picture: none')
    expect(textOf(report)).toContain('New picture: new-origin-page.jpeg')
  })
})
