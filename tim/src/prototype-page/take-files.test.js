import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as yaml from 'js-yaml'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import {
  overlayPinOf,
  removeTakenPage,
  takenRecordsOf,
  writeNewPage,
  writeTakenPage
} from './take-files.js'
import { journeyEntryIdsOf } from './journey-file.js'

const HEADING = 'What is the arrival status of the consignment?'
const OVERLAY_ID = 'plants'

let overlayDir
beforeEach(() => {
  overlayDir = join(mkdtempSync(join(tmpdir(), 'tim-take-')), OVERLAY_ID)
  mkdirSync(overlayDir)
})
afterEach(() =>
  rmSync(join(overlayDir, '..'), { recursive: true, force: true })
)

const radiosField = {
  name: 'status',
  kind: 'radios',
  label: HEADING,
  hint: '',
  options: [{ label: 'Arrived', value: 'arrived', hint: '', checked: false }],
  mandatory: true,
  gateRead: false,
  controls: ['status'],
  extra: 1
}

const exportedOf = (id, overrides = {}) => ({
  overlay: OVERLAY_ID,
  page: { id, slug: id },
  kind: 'radios',
  heading: HEADING,
  pin: 'a'.repeat(40),
  hash: 'hash-1',
  fields: [radiosField],
  submitControls: [{ name: null, value: null, text: 'Continue' }],
  ...overrides
})

const customExport = (id) =>
  exportedOf(id, {
    kind: 'custom',
    fields: [{ ...radiosField, name: 'date', kind: 'date-parts', controls: [] }]
  })

const fileIn = (file) => readFileSync(join(overlayDir, file), 'utf8')
const journeyOf = () => yaml.load(fileIn('journey.yaml'))

describe('#writeTakenPage', () => {
  test('Should write the base record with the contract keys, the pin, the hash and the export it was taken from', () => {
    writeTakenPage({ overlayDir, exported: exportedOf('arrival') })

    expect(JSON.parse(fileIn('taken/arrival.json'))).toEqual({
      page: { id: 'arrival', slug: 'arrival' },
      pin: 'a'.repeat(40),
      hash: 'hash-1',
      export: exportedOf('arrival'),
      fields: [
        {
          name: 'status',
          mandatory: true,
          gateRead: false,
          controls: ['status']
        }
      ]
    })
  })

  test('Should write the location of an exported page into the base record', () => {
    const page = { id: 'hub', slug: '', location: 'notification' }

    writeTakenPage({ overlayDir, exported: exportedOf('hub', { page }) })

    expect(JSON.parse(fileIn('taken/hub.json')).page).toEqual(page)
  })

  test('Should write a base record page with no location for an exported page that has none', () => {
    writeTakenPage({ overlayDir, exported: exportedOf('arrival') })

    expect(JSON.parse(fileIn('taken/arrival.json')).page).toEqual({
      id: 'arrival',
      slug: 'arrival'
    })
  })

  test('Should write a page file with the real heading and options', () => {
    writeTakenPage({ overlayDir, exported: exportedOf('arrival') })

    expect(fileIn('pages/arrival.md')).toContain(`# ${HEADING}`)
    expect(fileIn('pages/arrival.md')).toContain('value: arrived')
  })

  test('Should give a markdown page an entry with no links key', () => {
    writeTakenPage({ overlayDir, exported: exportedOf('arrival') })

    expect(journeyOf().pages).toEqual([
      { id: 'arrival', type: 'radios', field: 'status' }
    ])
  })

  test('Should give a custom page a template and links equal to an empty list', () => {
    const files = writeTakenPage({ overlayDir, exported: customExport('when') })

    expect(files).toContain('views/when.html')
    expect(journeyOf().pages).toEqual([
      {
        id: 'when',
        type: 'custom',
        template: 'plants/views/when',
        links: []
      }
    ])
  })

  test('Should write start naming the taken page on the first take and keep it on a later one', () => {
    writeTakenPage({ overlayDir, exported: exportedOf('first') })
    writeTakenPage({ overlayDir, exported: exportedOf('second') })

    expect(journeyOf().start).toBe('first')
  })

  test('Should state each placeholder on the entry', () => {
    writeTakenPage({
      overlayDir,
      exported: exportedOf('arrival'),
      placeholders: { country: 'PLACEHOLDER-VALUE' }
    })

    expect(journeyOf().pages[0].placeholders).toEqual({
      country: 'PLACEHOLDER-VALUE'
    })
  })

  test('Should refuse a page that is already taken and leave its page file as it was', () => {
    writeTakenPage({ overlayDir, exported: exportedOf('arrival') })
    const before = fileIn('pages/arrival.md')

    expect(() =>
      writeTakenPage({
        overlayDir,
        exported: exportedOf('arrival', { heading: 'A different heading' })
      })
    ).toThrow(
      expect.objectContaining({
        message: 'Page arrival is already taken in plants.'
      })
    )
    expect(fileIn('pages/arrival.md')).toBe(before)
  })
})

describe('#removeTakenPage', () => {
  test('Should remove the files a take wrote and list them', () => {
    writeTakenPage({ overlayDir, exported: exportedOf('arrival') })
    writeTakenPage({ overlayDir, exported: exportedOf('other') })

    expect(removeTakenPage({ overlayDir, pageId: 'arrival' })).toEqual([
      'taken/arrival.json',
      'pages/arrival.md'
    ])
    expect(existsSync(join(overlayDir, 'taken/arrival.json'))).toBe(false)
  })

  test('Should remove a custom page template', () => {
    writeTakenPage({ overlayDir, exported: customExport('when') })

    expect(removeTakenPage({ overlayDir, pageId: 'when' })).toContain(
      'views/when.html'
    )
    expect(existsSync(join(overlayDir, 'views/when.html'))).toBe(false)
  })

  test('Should list nothing when nothing was taken', () => {
    expect(removeTakenPage({ overlayDir, pageId: 'arrival' })).toEqual([])
  })

  test('Should rewrite start to the first page left when the start page goes', () => {
    writeTakenPage({ overlayDir, exported: exportedOf('first') })
    writeTakenPage({ overlayDir, exported: exportedOf('second') })

    removeTakenPage({ overlayDir, pageId: 'first' })

    expect(journeyOf().start).toBe('second')
    expect(journeyOf().pages.map(({ id }) => id)).toEqual(['second'])
  })

  test('Should remove journey.yaml and the folders when the last page goes', () => {
    writeTakenPage({ overlayDir, exported: customExport('when') })

    removeTakenPage({ overlayDir, pageId: 'when' })

    expect(
      ['journey.yaml', 'pages', 'taken', 'views'].filter((name) =>
        existsSync(join(overlayDir, name))
      )
    ).toEqual([])
  })
})

describe('#takenRecordsOf', () => {
  test('Should give every base record of an overlay in page order, and none when nothing was taken', () => {
    expect(takenRecordsOf(overlayDir)).toEqual([])

    writeTakenPage({ overlayDir, exported: exportedOf('second') })
    writeTakenPage({ overlayDir, exported: exportedOf('first') })

    expect(takenRecordsOf(overlayDir).map(({ page }) => page.id)).toEqual([
      'first',
      'second'
    ])
  })
})

describe('#writeTakenPage with the designer files', () => {
  test('Should write the page file, template and journey entry it is given instead of the export defaults', () => {
    writeTakenPage({
      overlayDir,
      exported: exportedOf('arrival', { kind: 'custom' }),
      pageFile: '---\ntype: custom\n---\n\n# Your words\n',
      template: '<p>Your template</p>\n',
      entry: { id: 'arrival', type: 'custom', template: 'plants/views/arrival' }
    })

    expect(readFileSync(join(overlayDir, 'pages/arrival.md'), 'utf8')).toBe(
      '---\ntype: custom\n---\n\n# Your words\n'
    )
    expect(readFileSync(join(overlayDir, 'views/arrival.html'), 'utf8')).toBe(
      '<p>Your template</p>\n'
    )
    expect(
      yaml.load(readFileSync(join(overlayDir, 'journey.yaml'), 'utf8')).pages
    ).toEqual([
      { id: 'arrival', type: 'custom', template: 'plants/views/arrival' }
    ])
  })
})

describe('#writeNewPage', () => {
  test('Should write the page file, the template and the journey entry and name the files', () => {
    const files = writeNewPage({
      overlayDir,
      overlayId: OVERLAY_ID,
      pageId: 'extra',
      pageFile: '# Extra\n',
      template: '<p>Extra</p>\n',
      entry: { id: 'extra', after: 'arrival' }
    })

    expect(files).toEqual([
      'pages/extra.md',
      'views/extra.html',
      'journey.yaml'
    ])
    expect(readFileSync(join(overlayDir, 'views/extra.html'), 'utf8')).toBe(
      '<p>Extra</p>\n'
    )
    expect(
      yaml.load(readFileSync(join(overlayDir, 'journey.yaml'), 'utf8')).pages
    ).toEqual([{ id: 'extra', after: 'arrival' }])
  })
})

describe('#overlayPinOf', () => {
  test('Should give the pin the overlay manifest holds', () => {
    writeFileSync(
      join(overlayDir, 'overlay.json'),
      JSON.stringify({ pin: 'c'.repeat(40) })
    )

    expect(
      overlayPinOf({ overlayDir, exported: { pin: 'a'.repeat(40) } })
    ).toBe('c'.repeat(40))
  })

  test('Should give the pin the export was read at when there is no manifest', () => {
    expect(
      overlayPinOf({ overlayDir, exported: { pin: 'a'.repeat(40) } })
    ).toBe('a'.repeat(40))
  })
})

describe('#journeyEntryIdsOf', () => {
  test('Should list the ids in journey.yaml, and none when there is no journey.yaml', () => {
    const before = journeyEntryIdsOf(overlayDir)
    writeNewPage({
      overlayDir,
      overlayId: OVERLAY_ID,
      pageId: 'extra',
      pageFile: '# Extra\n',
      entry: { id: 'extra', after: 'arrival' }
    })

    expect([before, journeyEntryIdsOf(overlayDir)]).toEqual([[], ['extra']])
  })
})
