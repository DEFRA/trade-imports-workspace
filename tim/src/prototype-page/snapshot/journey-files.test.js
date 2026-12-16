import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as yaml from 'js-yaml'
import { afterEach, describe, expect, test } from 'vitest'
import { blobIdOf } from './blob-id.js'
import { snapshotFilesOf, writeSnapshotFiles } from './journey-files.js'
import { statusPlanOf } from './status-plan.js'

const folders = []
afterEach(() =>
  folders.splice(0).forEach((dir) => rmSync(dir, { recursive: true }))
)

const submit = [{ name: null, value: null, text: 'Continue' }]
const radiosPage = {
  journey: 'demo-set',
  page: { id: 'status', slug: 'status' },
  kind: 'radios',
  heading: 'Has it arrived?',
  fields: [
    {
      name: 'arrivalStatus',
      kind: 'radios',
      label: 'Has it arrived?',
      hint: '',
      options: [{ label: 'Yes', value: 'yes' }],
      obligation: null
    }
  ],
  fieldErrors: {},
  errorStates: [],
  submitControls: submit
}
const customPage = {
  journey: 'demo-set',
  page: { id: 'transport', slug: 'transport' },
  kind: 'custom',
  heading: 'Transport',
  fields: [],
  fieldErrors: {},
  errorStates: [],
  submitControls: submit
}

const set = { setId: 'demo-set', name: 'Demo set', frontend: 'plants' }
const source = { commit: 'abcdef0123456789' }
const noWalkAnswers = { sampleAnswers: {}, nextRulesByPageId: {} }

const planOf = ({ exportedPages, rows = [], nextRulesByPageId = {} }) =>
  statusPlanOf({
    flowPages: exportedPages.filter(({ outsideFlow }) => !outsideFlow),
    rows,
    nextRulesByPageId
  })

describe('#snapshotFilesOf', () => {
  test('Should write the journey.yaml with its homepage block, start and each page linked to the next', () => {
    const exportedPages = [radiosPage, customPage]

    const files = snapshotFilesOf({
      journey: 'demo-set',
      set,
      source,
      exportedPages,
      walkAnswers: noWalkAnswers,
      plan: planOf({ exportedPages })
    })

    const [path, content] = files[0]
    expect(path).toBe('content/demo-set/journey.yaml')
    expect(yaml.load(content)).toEqual({
      id: 'demo-set',
      name: set.name,
      start: 'status',
      homepage: {
        family: 'other',
        version: 1,
        status: 'in-design',
        title: set.name,
        description: 'Taken from plants at abcdef0.'
      },
      pages: [
        {
          id: 'status',
          type: 'radios',
          field: 'arrivalStatus',
          next: 'transport'
        },
        {
          id: 'transport',
          type: 'custom',
          template: 'demo-set/transport',
          links: []
        }
      ]
    })
  })

  test('Should give a next page only to a flow page, and none to a page outside the flow listed after it', () => {
    const outsidePage = {
      ...customPage,
      page: { id: 'hub', slug: 'hub' },
      outsideFlow: true
    }

    const exportedPages = [radiosPage, customPage, outsidePage]

    const files = snapshotFilesOf({
      journey: 'demo-set',
      set,
      source,
      exportedPages,
      walkAnswers: noWalkAnswers,
      plan: planOf({ exportedPages })
    })

    const { pages } = yaml.load(files[0][1])
    expect(pages.map(({ id, next }) => [id, next])).toEqual([
      ['status', 'transport'],
      ['transport', undefined],
      ['hub', undefined]
    ])
  })

  test('Should give each page a page file and each custom page a view', () => {
    const exportedPages = [radiosPage, customPage]

    const files = snapshotFilesOf({
      journey: 'demo-set',
      set,
      source,
      exportedPages,
      walkAnswers: noWalkAnswers,
      plan: planOf({ exportedPages })
    })

    expect(files.map(([path]) => path)).toEqual([
      'content/demo-set/journey.yaml',
      'content/demo-set/pages/status.md',
      'content/demo-set/pages/transport.md',
      'app/views/demo-set/transport.html'
    ])
  })

  test('Should write the done key of a part that stores nothing or is skipped on its own entry, and of a skipped part on the rule that skips it', () => {
    const inputPage = {
      ...radiosPage,
      page: { id: 'detail', slug: 'detail' },
      kind: 'input',
      fields: [{ ...radiosPage.fields[0], name: 'detail', kind: 'input' }]
    }
    const hub = {
      ...customPage,
      page: { id: 'hub', slug: 'hub' },
      outsideFlow: true,
      laidOutFromTrace: {
        template: '',
        text: {},
        strings: [],
        sampleView: {},
        links: [],
        statusCells: [
          {
            name: 'status1',
            kind: 'hubRow',
            keys: [],
            partPageIds: ['status', 'detail', 'transport']
          }
        ]
      }
    }
    const walkAnswers = {
      sampleAnswers: {},
      nextRulesByPageId: {
        status: [
          { when: { key: 'arrivalStatus', equals: 'yes' }, goto: 'transport' }
        ]
      }
    }

    const exportedPages = [radiosPage, inputPage, customPage, hub]

    const files = snapshotFilesOf({
      journey: 'demo-set',
      set,
      source,
      exportedPages,
      walkAnswers,
      plan: planOf({
        exportedPages,
        rows: [['status', 'detail', 'transport']],
        nextRulesByPageId: walkAnswers.nextRulesByPageId
      })
    })

    const { pages } = yaml.load(files[0][1])
    expect(
      pages.map(({ id, set: setOnSubmit, next }) => ({ id, setOnSubmit, next }))
    ).toEqual([
      {
        id: 'status',
        setOnSubmit: undefined,
        next: [
          {
            when: { key: 'arrivalStatus', equals: 'yes' },
            goto: 'transport',
            set: { snapshotDone_detail: true }
          },
          { goto: 'detail' }
        ]
      },
      {
        id: 'detail',
        setOnSubmit: { snapshotDone_detail: true },
        next: 'transport'
      },
      {
        id: 'transport',
        setOnSubmit: { snapshotDone_transport: true },
        next: undefined
      },
      { id: 'hub', setOnSubmit: undefined, next: undefined }
    ])
  })

  test('Should give each error state picture a file under the journey pictures folder holding its bytes', () => {
    const image = Buffer.from([0xff, 0xd8, 0x01])
    const pageWithPicture = {
      ...radiosPage,
      errorStates: [
        {
          messages: [{ text: 'Select an answer', copyKey: 'arrivalStatus' }],
          picture: { fileName: 'status-1.jpeg', image }
        },
        {
          messages: [{ text: 'Another', copyKey: null }],
          picture: null
        }
      ]
    }

    const exportedPages = [pageWithPicture]

    const files = snapshotFilesOf({
      journey: 'demo-set',
      set,
      source,
      exportedPages,
      walkAnswers: noWalkAnswers,
      plan: planOf({ exportedPages })
    })

    expect(files.filter(([path]) => path.startsWith('snapshots/'))).toEqual([
      ['snapshots/demo-set/pictures/status-1.jpeg', image]
    ])
  })
})

describe('#writeSnapshotFiles', () => {
  test('Should write each file under the prototype and give the blob id of each by path', () => {
    const prototypeDir = mkdtempSync(join(tmpdir(), 'tim-journey-files-'))
    folders.push(prototypeDir)

    const blobIdByPath = writeSnapshotFiles(prototypeDir, [
      ['content/demo-set/pages/status.md', '# Has it arrived?\n']
    ])

    expect(blobIdByPath).toEqual({
      'content/demo-set/pages/status.md': blobIdOf('# Has it arrived?\n')
    })
    expect(
      readFileSync(
        join(prototypeDir, 'content/demo-set/pages/status.md'),
        'utf8'
      )
    ).toBe('# Has it arrived?\n')
  })
})

describe('#snapshotFilesOf reference data', () => {
  test('Should put each list-backed sample answer in the journey preview data beside the walk answers', () => {
    const exportedPages = [radiosPage, customPage]

    const files = snapshotFilesOf({
      journey: 'demo-set',
      set,
      source,
      exportedPages,
      walkAnswers: {
        sampleAnswers: { arrivalStatus: 'yes' },
        nextRulesByPageId: {}
      },
      listBackedSampleAnswers: { countryOfOrigin: 'ES' },
      plan: planOf({ exportedPages })
    })

    expect(yaml.load(files[0][1]).preview).toEqual({
      data: { arrivalStatus: 'yes', countryOfOrigin: 'ES' }
    })
  })

  test('Should write each reference file after the journey files', () => {
    const exportedPages = [radiosPage]
    const referenceFiles = [
      ['app/data/demo-set/countries.json', '[]\n'],
      ['app/assets/demo-set/application.css', Buffer.from('a {}')]
    ]

    const files = snapshotFilesOf({
      journey: 'demo-set',
      set,
      source,
      exportedPages,
      walkAnswers: noWalkAnswers,
      referenceFiles,
      plan: planOf({ exportedPages })
    })

    expect(files.slice(-2)).toEqual(referenceFiles)
  })
})
