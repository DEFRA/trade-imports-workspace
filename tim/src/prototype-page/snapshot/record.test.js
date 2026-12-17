import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import {
  copyLeafPathOf,
  errorLocation,
  fieldPartLocation,
  whereOf,
  recordPathOf,
  snapshotRecordOf,
  snapshotRecordText,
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
  takenAt: '2026-12-15T10:00:00.000Z'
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
  picture: { fileName: 'origin-page.jpeg', image: Buffer.from('page bytes') },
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

const referenceData = {
  referenceLists: { countries: 'app/data/demo-set/countries.json' },
  stylesheet: 'app/assets/demo-set/application.css',
  images: ['app/assets/demo-set/images/logo.png']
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
      referenceData,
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
            { location: { kind: 'heading' }, copyKey: 'title' },
            {
              location: { kind: 'part', field: 'originCountry', part: 'label' },
              copyKey: 'label'
            },
            {
              location: { kind: 'part', field: 'originCountry', part: 'hint' },
              copyKey: 'hint'
            },
            {
              location: { kind: 'option', field: 'originCountry', value: 'ES' },
              copyKey: 'countries.ES'
            },
            {
              location: {
                kind: 'error',
                field: 'originCountry',
                situation: 'required'
              },
              copyKey: 'originCountry'
            }
          ],
          requirements: [
            { id: 'REQ-DEMO-ORIGIN-001', title: 'Asks for a country' }
          ],
          seenRendered: true,
          laidOutFromTrace: false,
          fieldsNotRead: ['status'],
          rulesNotModelled: [{ copyKey: 'extra', message: 'Extra' }],
          picture: 'origin-page.jpeg',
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
      referenceLists: referenceData.referenceLists,
      stylesheet: referenceData.stylesheet,
      images: referenceData.images,
      files: { 'content/demo-set/journey.yaml': 'b'.repeat(40) }
    })
  })

  test('Should give a page no requirements when the set has none for it, and no heading string when the heading is not the title', () => {
    const record = snapshotRecordOf({
      source,
      capture,
      exportedPages: [{ ...exportedPage, heading: 'Another heading' }],
      requirementsByPage: {},
      referenceData,
      blobIdByPath: {}
    })

    expect(record.pages.origin.requirements).toEqual([])
    expect(record.pages.origin.strings[0]).toEqual({
      location: { kind: 'part', field: 'originCountry', part: 'label' },
      copyKey: 'label'
    })
  })
})

describe('#snapshotRecordOf list-backed fields', () => {
  const listBackedField = {
    pageId: 'origin',
    field: 'country-of-origin',
    answerKey: 'countryOfOrigin',
    list: 'countries',
    valueProperty: 'code',
    labelProperty: 'name'
  }

  const recordWithListBackedFields = (listBackedFields) =>
    snapshotRecordOf({
      source,
      capture,
      exportedPages: [
        {
          ...exportedPage,
          laidOutFromTrace: { strings: [], links: [], listBackedFields }
        }
      ],
      requirementsByPage: {},
      referenceData,
      blobIdByPath: {}
    })

  test('Should hold the list-backed fields of a laid-out page on its page entry', () => {
    const record = recordWithListBackedFields([listBackedField])

    expect(record.pages.origin.listBackedFields).toEqual([listBackedField])
  })

  test('Should leave listBackedFields off the page entry when the page has none', () => {
    const record = recordWithListBackedFields([])

    expect(record.pages.origin).not.toHaveProperty('listBackedFields')
  })
})

describe('#snapshotRecordOf files', () => {
  test('Should hold the blob id of every data file, stylesheet and image it is given', () => {
    const blobIdByPath = {
      'app/data/demo-set/countries.json': 'c'.repeat(40),
      'app/assets/demo-set/application.css': 'd'.repeat(40),
      'app/assets/demo-set/images/logo.png': 'e'.repeat(40)
    }

    const record = snapshotRecordOf({
      source,
      capture,
      exportedPages: [exportedPage],
      requirementsByPage: {},
      referenceData,
      blobIdByPath
    })

    expect(record.files).toEqual(blobIdByPath)
  })
})

describe('#snapshotRecordOf seen flag', () => {
  test('Should mark a page the capture did not reach as not seen rendered', () => {
    const record = snapshotRecordOf({
      source,
      capture: { ...capture, reachedPageIds: [] },
      exportedPages: [exportedPage],
      requirementsByPage: {},
      referenceData,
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
      referenceData,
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

  test('Should write the text snapshotRecordText gives for the record', () => {
    const prototypeDir = mkdtempSync(join(tmpdir(), 'tim-record-'))
    folders.push(prototypeDir)
    const record = { source, pages: {}, files: {} }

    writeSnapshotRecord({ prototypeDir, journey: 'demo-set', record })

    expect(
      readFileSync(join(prototypeDir, recordPathOf('demo-set')), 'utf8')
    ).toBe(snapshotRecordText(record))
  })
})

describe('#copyLeafPathOf', () => {
  test('Should put an error location under the errors copy key', () => {
    expect(
      copyLeafPathOf({
        location: errorLocation({ field: 'email', situation: 'required' }),
        copyKey: 'email'
      })
    ).toBe('errors.email')
  })

  test('Should map a field named like an error location to its label copy key', () => {
    const location = fieldPartLocation({ field: 'x error y', part: 'label' })

    expect(copyLeafPathOf({ location, copyKey: 'label' })).toBe('label')
    expect(whereOf(location)).toBe('x error y label')
  })
})
