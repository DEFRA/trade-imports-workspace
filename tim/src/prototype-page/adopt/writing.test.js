import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as yaml from 'js-yaml'
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest'
import { createPrototypeClient } from '../../clients/prototype-client.js'
import {
  MORE_TEMPLATE,
  OLD_JOURNEY,
  contentJourneyBody,
  contentJourneyFiles
} from '../../test-support/adopt-fixture.js'
import { makePrototypeWorkspace } from '../../test-support/prototype-folder.js'
import { startPrototypeStandIn } from '../../test-support/prototype-stand-in.js'
import { exportPage } from '../export/index.js'
import { writeAdoption } from './writing.js'

const OVERLAY = 'demo-set'

let standIn
let client
const folders = []

beforeAll(async () => {
  standIn = await startPrototypeStandIn()
  client = createPrototypeClient({ baseUrl: standIn.url })
})
afterAll(() => standIn.stop())
afterEach(() => folders.splice(0).forEach(({ remove }) => remove()))

const row = (extra) => ({
  page: 'more',
  heading: 'Tell us more',
  outcome: 'new',
  realPage: null,
  renames: {},
  kitOnly: [],
  unpairedOptions: [],
  optionValues: {},
  placeholders: {},
  after: null,
  reason: null,
  template: null,
  notCarried: { rules: false, links: [] },
  ...extra
})

const adoptionOf = async (rows) => {
  const folder = makePrototypeWorkspace({
    overlayId: OVERLAY,
    files: contentJourneyFiles()
  })
  folders.push(folder)
  const contentPages = contentJourneyBody().pages
  const realExports = new Map([
    [
      'origin',
      await exportPage({ client, overlayId: OVERLAY, pageId: 'origin' })
    ]
  ])
  const result = await writeAdoption({
    prototypeRoot: folder.prototypeRoot,
    overlayDir: folder.overlayDir,
    overlayId: OVERLAY,
    workspaceRoot: folder.workspace,
    specPrefix: undefined,
    journeyId: OLD_JOURNEY,
    rows,
    contentPages,
    realExports,
    inventoryRows: [{ id: 'origin', slug: 'origin' }],
    client,
    isLiveData: () => false
  })
  return { ...result, folder }
}

describe('#writeAdoption', () => {
  test('Should move the template of a taken custom page to the overlay and name it in the entry', async () => {
    const { folder, written } = await adoptionOf([
      row({
        page: 'more',
        outcome: 'taken',
        realPage: 'origin',
        template: `app/views/${OLD_JOURNEY}/more.html`
      })
    ])

    expect(
      readFileSync(join(folder.overlayDir, 'views/origin.html'), 'utf8')
    ).toBe(MORE_TEMPLATE)
    expect(
      yaml.load(readFileSync(join(folder.overlayDir, 'journey.yaml'), 'utf8'))
        .pages
    ).toEqual([
      {
        id: 'origin',
        type: 'custom',
        template: `${OVERLAY}/views/origin`,
        links: []
      }
    ])
    expect(written).toContain('views/origin.html')
    expect(
      existsSync(
        join(folder.prototypeRoot, `app/views/${OLD_JOURNEY}/more.html`)
      )
    ).toBe(false)
  })

  test('Should write a new page with no rules and remove the content journey but keep hooks and other views', async () => {
    const { folder, removed } = await adoptionOf([
      row({ page: 'extra', outcome: 'new', after: 'origin' })
    ])

    expect(
      yaml.load(readFileSync(join(folder.overlayDir, 'journey.yaml'), 'utf8'))
        .pages
    ).toEqual([{ id: 'extra', field: 'extra', after: 'origin' }])
    expect(removed).toEqual([`content/${OLD_JOURNEY}`])
    expect(existsSync(join(folder.prototypeRoot, 'content', OLD_JOURNEY))).toBe(
      false
    )
    expect(
      existsSync(join(folder.prototypeRoot, `app/lib/${OLD_JOURNEY}/hooks.js`))
    ).toBe(true)
    expect(
      existsSync(
        join(folder.prototypeRoot, `app/views/${OLD_JOURNEY}/plain.html`)
      )
    ).toBe(true)
  })

  test('Should write nothing for a page that returns to the real page or needs a person', async () => {
    const { folder, written } = await adoptionOf([
      row({ page: 'arrived', outcome: 'real', realPage: 'arrival-status' }),
      row({ page: 'where', outcome: 'needs-person', reason: 'unclear' })
    ])

    expect(written).toEqual(['requirements.json'])
    expect(existsSync(join(folder.overlayDir, 'journey.yaml'))).toBe(false)
  })
})
