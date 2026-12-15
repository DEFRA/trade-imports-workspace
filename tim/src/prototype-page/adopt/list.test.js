import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { hashOf } from '../export/content-hash.js'
import {
  hasPageNeedingAPerson,
  listMarkdownOf,
  listOf,
  writeListFiles
} from './list.js'

const row = (extra) => ({
  page: 'origin-country',
  heading: 'Where from?',
  outcome: 'taken',
  realPage: 'origin',
  why: 'origin: the headings are the same',
  renames: { 'origin-country': 'originCountry' },
  kitOnly: [],
  unpairedOptions: [],
  placeholders: {},
  after: null,
  reason: null,
  template: null,
  notCarried: { rules: true, links: [] },
  ...extra
})

const contentJourney = {
  ownFiles: {
    hooks: ['app/lib/old/hooks.js'],
    views: ['app/views/old/hub.html', 'app/views/old/plain.html']
  },
  keysThatDoNotCarry: ['session']
}

const build = (rows, leftOut = []) =>
  listOf({ overlayId: 'demo', journeyId: 'old', rows, contentJourney, leftOut })

const folders = []
afterEach(() =>
  folders
    .splice(0)
    .forEach((dir) => rmSync(dir, { recursive: true, force: true }))
)

describe('#listOf', () => {
  test('Should give the list the content hash of everything else in it', () => {
    const { id, ...body } = build([row()])

    expect(id).toBe(hashOf(body))
  })

  test('Should give two lists equal in content the same id whatever order their keys are in', () => {
    const first = build([row()])
    const reordered = build([
      Object.fromEntries(Object.entries(row()).reverse())
    ])

    expect(reordered.id).toBe(first.id)
  })

  test('Should give a different id when a page outcome changes', () => {
    expect(build([row({ outcome: 'real' })]).id).not.toBe(build([row()]).id)
  })

  test('Should list the views that are not a moved template as not carried', () => {
    const list = build([row({ template: 'app/views/old/hub.html' })])

    expect(list.notCarried).toEqual({
      hooks: ['app/lib/old/hooks.js'],
      views: ['app/views/old/plain.html'],
      journeyKeys: ['session']
    })
  })
})

describe('#hasPageNeedingAPerson', () => {
  test('Should say whether any row needs a person', () => {
    expect([
      hasPageNeedingAPerson(build([row()])),
      hasPageNeedingAPerson(build([row({ outcome: 'needs-person' })]))
    ]).toEqual([false, true])
  })
})

describe('#listMarkdownOf', () => {
  test('Should say what happens to each page, what does not carry and how to confirm', () => {
    const markdown = listMarkdownOf(
      build(
        [row({ outcome: 'real', renames: {} })],
        [{ page: 'blocked', reason: 'does not render' }]
      )
    )

    expect(markdown).toContain(
      '- origin-country (Where from?): goes back to the real page'
    )
    expect(markdown).toContain(
      '- hook file app/lib/old/hooks.js stays where it is'
    )
    expect(markdown).toContain('- blocked: does not render')
    expect(markdown).toMatch(
      /To confirm, run tim prototype adopt demo old --confirm [0-9a-f]{64}/
    )
  })

  test('Should say to fix the pages that need a person instead of how to confirm', () => {
    const markdown = listMarkdownOf(
      build([row({ outcome: 'needs-person', reason: 'it could be a or b' })])
    )

    expect(markdown).toContain('reason: it could be a or b')
    expect(markdown).toContain('Some pages need a person.')
    expect(markdown).not.toContain('--confirm')
  })
})

describe('#writeListFiles', () => {
  test('Should write the list as JSON and as plain words into the overlay folder', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tim-adopt-list-'))
    folders.push(dir)
    const list = build([row()])

    const names = writeListFiles({ overlayDir: dir, list })

    expect(names).toEqual(['adopt-old.json', 'adopt-old.md'])
    expect(
      JSON.parse(readFileSync(join(dir, 'adopt-old.json'), 'utf8'))
    ).toEqual(list)
    expect(readFileSync(join(dir, 'adopt-old.md'), 'utf8')).toContain(
      `List id: ${list.id}`
    )
  })
})
