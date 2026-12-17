import { describe, expect, test } from 'vitest'
import { exportFixturePage } from '../../test-support/export-fixtures.js'
import { pageMarkdownOf } from '../page-files.js'
import { realChangesReportOf } from './real-changes-report.js'

const JOURNEY = 'demo-set'
const REQUIREMENTS = [{ id: 'REQ-1', title: 'Origin' }]
const NOW = new Date('2026-12-16T12:00:00Z')

const flowText = (pageIds) =>
  `id: ${JOURNEY}\nstart: ${pageIds[0]}\npages:\n${pageIds.map((id) => `  - id: ${id}\n    type: radios\n`).join('')}`

const pagePath = (pageId) => `content/${JOURNEY}/pages/${pageId}.md`

const originText = async () => pageMarkdownOf(await exportFixturePage('origin'))

const formText = async () =>
  pageMarkdownOf(await exportFixturePage('repeated-words'))

const recordOf = (pageIds) => ({
  pages: Object.fromEntries(
    pageIds.map((pageId) => [
      pageId,
      {
        strings: [],
        requirements: pageId === 'origin' ? REQUIREMENTS : [],
        picture: `${pageId}.jpeg`
      }
    ])
  )
})

const report = async ({
  behind = 1,
  oldIds = ['origin', 'form'],
  newIds = ['origin', 'form'],
  base = {},
  now = {},
  oldPictures = { 'origin.jpeg': 'o', 'form.jpeg': 'f' },
  newPictures = { 'origin.jpeg': 'n', 'form.jpeg': 'g' }
} = {}) => {
  const origin = await originText()
  const form = await formText()
  const baseTexts = {
    [`content/${JOURNEY}/journey.yaml`]: flowText(oldIds),
    [pagePath('origin')]: origin,
    [pagePath('form')]: form,
    ...base
  }
  const newTexts = {
    [`content/${JOURNEY}/journey.yaml`]: flowText(newIds),
    [pagePath('origin')]: origin,
    [pagePath('form')]: form,
    ...now
  }
  return realChangesReportOf({
    journey: JOURNEY,
    branch: 'main',
    recordedCommit: 'a'.repeat(40),
    tipCommit: 'b'.repeat(40),
    behind,
    workedOutAt: NOW,
    oldRecord: recordOf(oldIds),
    newRecord: recordOf(newIds),
    baseTexts,
    newTexts,
    oldPictures,
    newPictures
  })
}

const textOf = ({ files }) =>
  files.find(([path]) => path.endsWith('report.md'))[1]

describe('#realChangesReportOf', () => {
  test('reports a kept page with a changed heading as one changed-string item with its requirement ids', async () => {
    const origin = await originText()

    const { report: data } = await report({
      now: {
        [pagePath('origin')]: origin.replace('# Where did', '# From where did')
      }
    })

    expect(data.pages).toHaveLength(1)
    expect(data.pages[0]).toMatchObject({
      pageId: 'origin',
      change: 'changed',
      requirements: REQUIREMENTS,
      items: [{ kind: 'changed-string', where: 'heading', page: 'origin' }],
      oldPicture: 'old-origin.jpeg',
      newPicture: 'new-origin.jpeg'
    })
  })

  test('reports a kept page that lost a field with an item holding exactly its kind, field, page and requirements', async () => {
    const form = await formText()

    const built = await report({
      now: {
        [pagePath('form')]: form.replace(
          / {2}- name: contactEmail\n( {4}.*\n)*/,
          ''
        )
      }
    })

    expect(built.report.pages[0].items).toEqual([
      {
        kind: 'removed-field',
        field: 'contactEmail',
        page: 'form',
        requirements: []
      }
    ])
    expect(textOf(built)).toContain('- removed field contactEmail on form\n')
  })

  test('leaves out a page whose files are the same and counts it unchanged', async () => {
    const { report: data } = await report()

    expect(data.pages).toEqual([])
    expect(data.unchangedPages).toBe(2)
  })

  test('reports an added page with the new record requirements and a removed page with the old record requirements', async () => {
    const { report: data } = await report({
      oldIds: ['origin', 'form'],
      newIds: ['form', 'extra']
    })

    expect(
      data.pages.map(({ pageId, change, requirements }) => ({
        pageId,
        change,
        requirements
      }))
    ).toEqual([
      { pageId: 'extra', change: 'added', requirements: [] },
      { pageId: 'origin', change: 'removed', requirements: REQUIREMENTS }
    ])
    expect(data.flowChanged).toBe(true)
  })

  test('gives a side with no picture none', async () => {
    const { report: data } = await report({
      oldIds: ['origin'],
      newIds: ['origin', 'extra'],
      newPictures: { 'origin.jpeg': 'n' }
    })

    expect(data.pages).toMatchObject([
      { pageId: 'extra', change: 'added', oldPicture: null, newPicture: null }
    ])
  })

  test('says the flow did not change when the page order is the same', async () => {
    const { report: data } = await report()

    expect(data.flowChanged).toBe(false)
  })

  test('gives no pages and no flow change for a journey that is not behind', async () => {
    const built = await report({
      behind: 0,
      newIds: ['extra'],
      now: { [pagePath('origin')]: 'changed' }
    })

    expect(built.report).toMatchObject({
      behind: 0,
      pages: [],
      flowChanged: false
    })
    expect(textOf(built)).toContain('Up to date with main.')
  })

  test('says one commit behind in the singular', async () => {
    const built = await report({ behind: 1 })

    expect(textOf(built)).toContain('1 commit behind main.')
  })

  test('words an added page and a removed page as new-page and removed-page items with their requirement ids', async () => {
    const built = await report({
      oldIds: ['origin', 'form'],
      newIds: ['form', 'extra']
    })

    expect(textOf(built)).toContain('- new page extra\n')
    expect(textOf(built)).toContain('- removed page origin (REQ-1)\n')
  })

  test('names the branch, the count and each page in the text', async () => {
    const origin = await originText()

    const built = await report({
      behind: 3,
      now: {
        [pagePath('origin')]: origin.replace('# Where did', '# From where did')
      }
    })

    expect(textOf(built)).toContain('3 commits behind main.')
    expect(textOf(built)).toContain('### origin')
    expect(textOf(built)).toContain('- changed string "heading" on origin')
  })

  test('writes the data, the text and each kept picture into the journey folder', async () => {
    const origin = await originText()

    const { folder, files } = await report({
      now: {
        [pagePath('origin')]: origin.replace('# Where did', '# From where did')
      }
    })

    expect(folder).toBe(`snapshots/${JOURNEY}/real-changes`)
    expect(files.map(([path]) => path)).toEqual([
      `snapshots/${JOURNEY}/real-changes/report.json`,
      `snapshots/${JOURNEY}/real-changes/report.md`,
      `snapshots/${JOURNEY}/real-changes/old-origin.jpeg`,
      `snapshots/${JOURNEY}/real-changes/new-origin.jpeg`
    ])
  })
})
