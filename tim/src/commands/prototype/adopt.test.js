import { execa } from 'execa'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as yaml from 'js-yaml'
import { afterAll, afterEach, describe, expect, test } from 'vitest'
import {
  OLD_JOURNEY,
  contentJourneyBody,
  contentJourneyFiles
} from '../../test-support/adopt-fixture.js'
import { makePrototypeWorkspace } from '../../test-support/prototype-folder.js'
import { startPrototypeStandIn } from '../../test-support/prototype-stand-in.js'

const here = dirname(fileURLToPath(import.meta.url))
const cliPath = join(here, '..', '..', 'cli.js')
const OVERLAY = 'demo-set'

const standIns = []
const folders = []

afterAll(() => Promise.all(standIns.splice(0).map((standIn) => standIn.stop())))
afterEach(() => folders.splice(0).forEach(({ remove }) => remove()))

const setUp = async ({ body = contentJourneyBody() } = {}) => {
  const standIn = await startPrototypeStandIn({
    contentJourneys: { [OLD_JOURNEY]: body }
  })
  standIns.push(standIn)
  const folder = makePrototypeWorkspace({
    overlayId: OVERLAY,
    liveDataPages: ['dashboard'],
    files: contentJourneyFiles()
  })
  folders.push(folder)
  const tim = (...args) =>
    execa(
      'node',
      [
        cliPath,
        'prototype',
        ...args,
        '--workspace',
        folder.workspace,
        '--prototype-url',
        standIn.url
      ],
      { reject: false }
    )
  return { standIn, folder, tim }
}

const filesUnder = (dir, prefix = '') =>
  readdirSync(dir).flatMap((name) => {
    const file = join(dir, name)
    const relative = join(prefix, name)
    return statSync(file).isDirectory()
      ? filesUnder(file, relative)
      : [[relative, readFileSync(file, 'utf8')]]
  })

const listIdOf = async (tim) =>
  JSON.parse((await tim('adopt', OVERLAY, OLD_JOURNEY, '--json')).stdout).result
    .listId

describe('tim prototype adopt', () => {
  test('Should print the description and an example in its help', async () => {
    const { tim } = await setUp()

    const { stdout } = await tim('adopt', '--help')

    expect(stdout).toContain(
      'Move a content journey made before the base onto an overlay'
    )
    expect(stdout).toContain('tim prototype adopt high-risk-plants old-journey')
    expect(stdout).toContain('--confirm <list-id>')
  })

  test('Should write the list as JSON and plain words on the first run and nothing else', async () => {
    const { folder, tim } = await setUp()
    const before = filesUnder(folder.prototypeRoot)

    const { exitCode, stdout } = await tim(
      'adopt',
      OVERLAY,
      OLD_JOURNEY,
      '--json'
    )

    expect(exitCode).toBe(0)
    const { result } = JSON.parse(stdout)
    expect(result).toMatchObject({
      confirmed: false,
      files: ['adopt-old-journey.json', 'adopt-old-journey.md'],
      needsPerson: []
    })
    const list = JSON.parse(
      readFileSync(join(folder.overlayDir, 'adopt-old-journey.json'), 'utf8')
    )
    expect(list.id).toBe(result.listId)
    expect(
      list.rows.map(({ page, outcome, realPage, after }) => [
        page,
        outcome,
        realPage,
        after
      ])
    ).toEqual([
      ['where', 'taken', 'origin', null],
      ['extra', 'new', null, 'origin'],
      ['more', 'new', null, 'extra'],
      ['arrived', 'real', 'arrival-status', null]
    ])
    expect(list.notCarried).toEqual({
      hooks: ['app/lib/old-journey/hooks.js'],
      views: ['app/views/old-journey/plain.html'],
      journeyKeys: ['session']
    })
    const after = filesUnder(folder.prototypeRoot).filter(
      ([file]) => !file.includes('adopt-old-journey')
    )
    expect(after).toEqual(before)
  })

  test('Should write the taken page with the designer words and real names, the new pages and the moved template when confirmed, and remove the old journey', async () => {
    const { folder, tim } = await setUp()
    const listId = await listIdOf(tim)

    const { exitCode, stdout } = await tim(
      'adopt',
      OVERLAY,
      OLD_JOURNEY,
      '--confirm',
      listId,
      '--json'
    )

    expect(exitCode).toBe(0)
    const { result } = JSON.parse(stdout)
    expect(result.removed).toEqual([
      'content/old-journey',
      'app/views/old-journey/more.html'
    ])
    expect(
      readFileSync(join(folder.overlayDir, 'pages/origin.md'), 'utf8')
    ).toContain('# Where did the consignment come from?')
    const takenPage = yaml.load(
      readFileSync(join(folder.overlayDir, 'pages/origin.md'), 'utf8').split(
        '---'
      )[1]
    )
    expect(takenPage).toMatchObject({
      field: 'originCountry',
      hint: 'Start typing a country',
      button: 'Go on',
      options: [
        { label: 'Spain', value: 'ES' },
        { label: 'Atlantis', value: 'XX' }
      ]
    })
    expect(
      yaml.load(readFileSync(join(folder.overlayDir, 'journey.yaml'), 'utf8'))
        .pages
    ).toEqual([
      { id: 'origin', type: 'select', field: 'originCountry' },
      { id: 'extra', field: 'extra', after: 'origin' },
      {
        id: 'more',
        template: `${OVERLAY}/views/more`,
        links: [],
        after: 'extra'
      }
    ])
    expect(existsSync(join(folder.overlayDir, 'views/more.html'))).toBe(true)
    expect(existsSync(join(folder.prototypeRoot, 'content', OLD_JOURNEY))).toBe(
      false
    )
    expect(
      existsSync(join(folder.prototypeRoot, 'app/views/old-journey/plain.html'))
    ).toBe(true)
    expect(
      existsSync(join(folder.prototypeRoot, 'app/lib/old-journey/hooks.js'))
    ).toBe(true)
  })

  test('Should refuse a confirmation with a list id the fresh list does not have, rewrite the list and leave the journey', async () => {
    const { folder, tim } = await setUp()

    const { exitCode, stderr } = await tim(
      'adopt',
      OVERLAY,
      OLD_JOURNEY,
      '--confirm',
      'f'.repeat(64)
    )

    expect(exitCode).toBe(1)
    expect(stderr).toContain('The list changed since you read it')
    expect(existsSync(join(folder.overlayDir, 'adopt-old-journey.json'))).toBe(
      true
    )
    expect(existsSync(join(folder.overlayDir, 'pages'))).toBe(false)
    expect(existsSync(join(folder.prototypeRoot, 'content', OLD_JOURNEY))).toBe(
      true
    )
  })

  test('Should refuse a confirmation while a page needs a person and write nothing', async () => {
    const { folder, tim } = await setUp({
      body: contentJourneyBody({ arrivedChanged: true })
    })
    const listId = await listIdOf(tim)

    const { exitCode, stderr } = await tim(
      'adopt',
      OVERLAY,
      OLD_JOURNEY,
      '--confirm',
      listId
    )

    expect(exitCode).toBe(1)
    expect(stderr).toContain(
      'Cannot confirm while pages need a person: arrived (needs a person: commodityType is read by an applyTo gate)'
    )
    expect(existsSync(join(folder.overlayDir, 'pages'))).toBe(false)
    expect(existsSync(join(folder.prototypeRoot, 'content', OLD_JOURNEY))).toBe(
      true
    )
  })

  test.each([[[]], [['--confirm', 'f'.repeat(64)]]])(
    'Should refuse a journey whose research round is open before writing anything (%j)',
    async (extraArguments) => {
      const { folder, tim } = await setUp({
        body: contentJourneyBody({ isRoundOpen: true })
      })

      const { exitCode, stderr } = await tim(
        'adopt',
        OVERLAY,
        OLD_JOURNEY,
        ...extraArguments
      )

      expect(exitCode).toBe(1)
      expect(stderr).toContain(
        'old-journey marks a research round as open, so its data is pinned'
      )
      expect(
        existsSync(join(folder.overlayDir, 'adopt-old-journey.json'))
      ).toBe(false)
    }
  )

  test('Should refuse and write no list when the prototype cannot read its git history', async () => {
    const { standIn, folder, tim } = await setUp()
    standIn.makeGitUnreadable()

    const { exitCode, stderr } = await tim('adopt', OVERLAY, OLD_JOURNEY)

    expect(exitCode).toBe(1)
    expect(stderr).toContain('the prototype cannot read its git history')
    expect(existsSync(join(folder.overlayDir, 'adopt-old-journey.json'))).toBe(
      false
    )
  })

  test('Should exit 2 naming a bad journey name', async () => {
    const { tim } = await setUp()

    const { exitCode, stderr } = await tim('adopt', OVERLAY, 'Not_A_Journey')

    expect(exitCode).toBe(2)
    expect(stderr).toContain('"Not_A_Journey" is not a valid journey name')
  })

  test('Should exit 2 when the prototype has no such content journey', async () => {
    const { tim } = await setUp()

    const { exitCode, stderr } = await tim('adopt', OVERLAY, 'missing-journey')

    expect(exitCode).toBe(2)
    expect(stderr).toContain('no such overlay or content journey')
  })
})
