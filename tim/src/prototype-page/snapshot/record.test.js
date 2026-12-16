import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import {
  recordPathOf,
  snapshotRecordOf,
  writeSnapshotRecord
} from './record.js'

const folders = []
afterEach(() =>
  folders.splice(0).forEach((dir) => rmSync(dir, { recursive: true }))
)

const source = {
  frontend: 'plants',
  cloneUrl: 'https://github.com/DEFRA/trade-imports-plants-frontend.git',
  set: 'demo-set',
  commit: 'a'.repeat(40),
  branch: 'main',
  takenOn: '2026-12-15'
}

const capture = {
  commit: 'a'.repeat(40),
  folder: 'workareas/prototype-snapshots/traces/demo-set/aaa',
  suitePassed: true,
  gaps: [{ id: 'crossing', slug: 'crossing' }],
  reachedPageIds: ['origin']
}

const exportedPage = {
  page: { id: 'origin', slug: 'origin' },
  heading: 'Where from?',
  words: { title: 'Where from?' },
  copyFile: 'features/origin/copy/copy.en.js',
  fields: [
    {
      name: 'originCountry',
      copyKeys: { label: 'label', hint: 'hint' },
      options: [
        { value: 'ES', copyKeys: { label: 'countries.ES' } },
        { value: 'FR', copyKeys: {} }
      ]
    }
  ],
  fieldErrorKeys: [
    { field: 'originCountry', situation: 'required', copyKey: 'originCountry' }
  ],
  fieldsNotRead: ['status'],
  rulesNotModelled: [{ copyKey: 'extra', message: 'Extra' }],
  errorStates: [
    {
      messages: [{ text: 'Enter a country', copyKey: 'originCountry' }],
      picture: { fileName: 'origin-1.jpeg', image: Buffer.from('jpeg bytes') }
    },
    {
      messages: [{ text: 'Not one we model', copyKey: null }],
      picture: null
    }
  ]
}

describe('#snapshotRecordOf', () => {
  test('Should hold the source, each page with its strings, requirements and marks, and the blob ids', () => {
    const record = snapshotRecordOf({
      source,
      capture,
      exportedPages: [exportedPage],
      requirementsByPage: {
        origin: [{ id: 'REQ-DEMO-ORIGIN-001', title: 'Asks for a country' }]
      },
      blobIdByPath: { 'content/demo-set/journey.yaml': 'b'.repeat(40) }
    })

    expect(record).toEqual({
      source,
      capture: {
        commit: capture.commit,
        folder: capture.folder,
        suitePassed: true,
        gaps: capture.gaps
      },
      pages: {
        origin: {
          realPageId: 'origin',
          copyFile: 'features/origin/copy/copy.en.js',
          strings: [
            { where: 'heading', copyKey: 'title' },
            { where: 'originCountry label', copyKey: 'label' },
            { where: 'originCountry hint', copyKey: 'hint' },
            { where: 'originCountry option ES', copyKey: 'countries.ES' },
            { where: 'originCountry error required', copyKey: 'originCountry' }
          ],
          requirements: [
            { id: 'REQ-DEMO-ORIGIN-001', title: 'Asks for a country' }
          ],
          seenRendered: true,
          laidOutFromTrace: false,
          fieldsNotRead: ['status'],
          rulesNotModelled: [{ copyKey: 'extra', message: 'Extra' }],
          errorStates: [
            {
              messages: [{ text: 'Enter a country', copyKey: 'originCountry' }],
              picture: 'origin-1.jpeg'
            },
            {
              messages: [{ text: 'Not one we model', copyKey: null }],
              picture: null
            }
          ]
        }
      },
      files: { 'content/demo-set/journey.yaml': 'b'.repeat(40) }
    })
  })

  test('Should give a page no requirements when the set has none for it, and no heading string when the heading is not the title', () => {
    const record = snapshotRecordOf({
      source,
      capture,
      exportedPages: [{ ...exportedPage, heading: 'Another heading' }],
      requirementsByPage: {},
      blobIdByPath: {}
    })

    expect(record.pages.origin.requirements).toEqual([])
    expect(record.pages.origin.strings[0]).toEqual({
      where: 'originCountry label',
      copyKey: 'label'
    })
  })
})

describe('#snapshotRecordOf seen flag', () => {
  test('Should mark a page the capture did not reach as not seen rendered', () => {
    const record = snapshotRecordOf({
      source,
      capture: { ...capture, reachedPageIds: [] },
      exportedPages: [exportedPage],
      requirementsByPage: {},
      blobIdByPath: {}
    })

    expect(record.pages.origin.seenRendered).toBe(false)
  })

  test('Should mark a page the take laid out from a trace as seen rendered even when the capture did not reach it', () => {
    const record = snapshotRecordOf({
      source,
      capture: { ...capture, reachedPageIds: [] },
      exportedPages: [
        { ...exportedPage, laidOutFromTrace: { strings: [], links: [] } }
      ],
      requirementsByPage: {},
      blobIdByPath: {}
    })

    expect(record.pages.origin.seenRendered).toBe(true)
  })
})

describe('#writeSnapshotRecord', () => {
  test('Should write the record as indented JSON at the journey record path', () => {
    const prototypeDir = mkdtempSync(join(tmpdir(), 'tim-record-'))
    folders.push(prototypeDir)

    writeSnapshotRecord({
      prototypeDir,
      journey: 'demo-set',
      record: { source, pages: {}, files: {} }
    })

    expect(recordPathOf('demo-set')).toBe('snapshots/demo-set/snapshot.json')
    expect(
      readFileSync(
        join(prototypeDir, 'snapshots/demo-set/snapshot.json'),
        'utf8'
      )
    ).toBe(`${JSON.stringify({ source, pages: {}, files: {} }, null, 2)}\n`)
  })
})
