import { execa } from 'execa'
import {
  cpSync,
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
  copyParityOf,
  makeWordsFixture
} from '../../test-support/words-fixture.js'
import { wordsListOf } from './words-list.js'

let fixture
let applied

beforeEach(async () => {
  fixture = await makeWordsFixture()
})
afterEach(() => {
  fixture.remove()
  if (applied) rmSync(applied, { recursive: true, force: true })
  applied = undefined
})

const listWords = (extra = {}) =>
  wordsListOf({
    overlayDir: fixture.overlayDir,
    overlayId: fixture.overlay,
    repoDir: fixture.repoDir,
    ...extra
  })

const recordFile = (pageId) =>
  join(fixture.overlayDir, 'taken', `${pageId}.json`)

const editRecord = (pageId, edit) => {
  const record = JSON.parse(readFileSync(recordFile(pageId), 'utf8'))
  writeFileSync(recordFile(pageId), JSON.stringify(edit(record)))
}

const ARRIVAL_HEADING = 'Has the consignment arrived in Great Britain?'

const changeArrivalHeading = () =>
  fixture.editPageFile('arrival-status', (text) =>
    text.replace(`# ${ARRIVAL_HEADING}`, '# Has it arrived?')
  )

describe('#wordsListOf', () => {
  test('Should list a patch entry for the taken page whose heading changed, and none for a taken page left as it was', async () => {
    await fixture.takePage('arrival-status')
    await fixture.takePage('origin')
    changeArrivalHeading()

    const { list } = await listWords()

    expect(list.pages).toEqual([
      { page: 'arrival-status', pin: fixture.pin },
      { page: 'origin', pin: fixture.pin }
    ])
    expect(list.patchEntries).toEqual([
      {
        page: 'arrival-status',
        where: 'heading',
        keyPath: 'title',
        from: ARRIVAL_HEADING,
        to: 'Has it arrived?',
        welshTo: '[Welsh needed] Has it arrived?',
        welshFile:
          'src/server/app/sets/demo-set/journeys/linear/features/arrival-status/copy/copy.cy.js'
      }
    ])
    expect(list.forEngineer).toEqual([])
    expect(list.forPerson).toEqual([])
  })

  test('Should give a patch that applies at the pin and leaves English and Welsh copy in the shape the real parity test asks for', async () => {
    await fixture.takePage('arrival-status')
    changeArrivalHeading()
    const { patch } = await listWords()
    applied = mkdtempSync(join(tmpdir(), 'tim-words-applied-'))
    cpSync(fixture.repoDir, applied, { recursive: true })
    writeFileSync(join(applied, 'words.patch'), patch)

    await execa('git', ['apply', 'words.patch'], { cwd: applied })

    const before = await copyParityOf({
      repoDir: fixture.repoDir,
      pageId: 'arrival-status'
    })
    const after = await copyParityOf({
      repoDir: applied,
      pageId: 'arrival-status'
    })
    expect(after.strings.find(({ path }) => path === 'title')).toEqual({
      path: 'title',
      english: 'Has it arrived?',
      welsh: '[Welsh needed] Has it arrived?'
    })
    expect(after.englishShape).toEqual(before.englishShape)
    expect(after.welshShape).toEqual(after.englishShape)
    expect(
      after.strings.filter(({ english, welsh }) => english === welsh)
    ).toEqual([])
  })

  test('Should list a changed option label that the copy does not hold as not in the copy, with no patch', async () => {
    await fixture.takePage('arrival-status')
    fixture.editPageFile('arrival-status', (text) =>
      text.replace('label: Yes, it has already arrived', 'label: Yes')
    )

    const { list, patch } = await listWords()

    expect(list.patchEntries).toEqual([])
    expect(list.forEngineer).toEqual([
      expect.objectContaining({
        page: 'arrival-status',
        where: 'option already-arrived',
        from: 'Yes, it has already arrived',
        to: 'Yes',
        reason: 'not-in-copy'
      })
    ])
    expect(patch).toBe('')
  })

  test('Should list a changed text that no leaf holds as a function leaf when the page copy has a function leaf tim could not read', async () => {
    await fixture.takePage('origin')
    fixture.editPageFile('origin', (text) =>
      text.replace('label: Spain', 'label: Espana')
    )

    const { list } = await listWords()

    expect(list.forEngineer.map(({ reason }) => reason)).toEqual([
      'function-leaf'
    ])
  })

  test('Should list a heading held by two copy leaves as ambiguous', async () => {
    await fixture.takePage('repeated-words')
    fixture.editPageFile('repeated-words', (text) =>
      text.replace('# Tell us about', '# Give us details of')
    )

    const { list } = await listWords()

    expect(list.forEngineer.map(({ reason }) => reason)).toEqual(['ambiguous'])
  })

  test('Should list new words for an engineer with no key path', async () => {
    await fixture.takePage('origin')
    fixture.editPageFile('origin', (text) =>
      text.replace('---\n\n#', 'text:\n  intro: Some words\n---\n\n#')
    )

    const { list } = await listWords()

    expect(list.forEngineer).toEqual([
      {
        page: 'origin',
        where: 'text intro',
        to: 'Some words',
        reason: 'new-words',
        message: expect.stringContaining('no base text')
      }
    ])
  })

  test('Should write one patch entry when two strings placed on one leaf now agree', async () => {
    await fixture.takePage('arrival-status', { custom: true })
    changeArrivalHeading()
    fixture.editTemplate('arrival-status', (text) =>
      text.replace(`"text":"${ARRIVAL_HEADING}"`, '"text":"Has it arrived?"')
    )

    const { list } = await listWords()

    expect(
      list.patchEntries.map(({ where, keyPath, to }) => ({
        where,
        keyPath,
        to
      }))
    ).toEqual([
      {
        where: 'heading, label of arrivalStatus',
        keyPath: 'title',
        to: 'Has it arrived?'
      }
    ])
  })

  test('Should list both strings for an engineer when two strings placed on one leaf now disagree', async () => {
    await fixture.takePage('arrival-status', { custom: true })
    changeArrivalHeading()
    fixture.editTemplate('arrival-status', (text) =>
      text.replace(`"text":"${ARRIVAL_HEADING}"`, '"text":"Did it arrive?"')
    )

    const { list } = await listWords()

    expect(list.patchEntries).toEqual([])
    expect(
      list.forEngineer.map(({ where, reason }) => ({ where, reason }))
    ).toEqual([
      { where: 'heading', reason: 'two-new-texts' },
      { where: 'label of arrivalStatus', reason: 'two-new-texts' }
    ])
  })

  test('Should list a page that dropped a field a new page asks for as split, and write no patch for its changed heading', async () => {
    await fixture.takePage('repeated-words')
    fixture.editPageFile('repeated-words', (text) =>
      text
        .replace('# Tell us about', '# Give us details of')
        .replace('  - name: contactEmail\n    label: Your email address\n', '')
    )
    writeFileSync(
      join(fixture.overlayDir, 'pages', 'email.md'),
      '---\ntype: input\nbutton: Continue\nfield: contactEmail\n---\n\n# Your email\n'
    )
    const journeyFile = join(fixture.overlayDir, 'journey.yaml')
    const journey = yaml.load(readFileSync(journeyFile, 'utf8'))
    journey.pages.push({
      id: 'email',
      type: 'input',
      field: 'contactEmail',
      after: 'repeated-words'
    })
    writeFileSync(journeyFile, yaml.dump(journey))

    const { list, patch } = await listWords()

    expect(list.forPerson).toEqual([
      expect.objectContaining({
        page: 'repeated-words',
        reason: 'split',
        field: 'contactEmail',
        otherPage: 'email'
      })
    ])
    expect(list.patchEntries).toEqual([])
    expect(list.forEngineer).toEqual([])
    expect(patch).toBe('')
  })

  test('Should list a page that asks for another taken page’s field as merged, and write no patch for its changed heading', async () => {
    await fixture.takePage('repeated-words')
    await fixture.takePage('origin')
    fixture.editPageFile('origin', (text) =>
      text
        .replace('# Where did', '# From where did')
        .replace(
          'type: select\n',
          'type: select\nfields:\n  - name: contactName\n    label: Name\n'
        )
    )

    const { list, patch } = await listWords()

    expect(list.forPerson).toEqual([
      expect.objectContaining({
        page: 'origin',
        reason: 'merged',
        field: 'contactName',
        otherPage: 'repeated-words'
      })
    ])
    expect(list.patchEntries).toEqual([])
    expect(patch).toBe('')
  })

  test('Should list a page whose base record has no copy file path for a person, with a message that names no command', async () => {
    await fixture.takePage('origin')
    editRecord('origin', ({ export: exported, ...record }) => {
      const { copyFile, ...withoutCopyFile } = exported
      return { ...record, export: withoutCopyFile }
    })

    const { list } = await listWords()

    expect(list.forPerson).toEqual([
      {
        page: 'origin',
        reason: 'no-recorded-copy-file',
        message:
          'origin was taken before tim recorded where its copy lives, so its words cannot be listed.'
      }
    ])
  })

  test('Should list a field whose macro is gone from the designer’s template for a person', async () => {
    await fixture.takePage('origin', { custom: true })
    fixture.editTemplate('origin', (text) =>
      text.replace(
        /\{\{ govukSelect[^\n]*\}\}/,
        '<select name="originCountry"></select>'
      )
    )

    const { list } = await listWords()

    expect(list.forPerson).toEqual([
      expect.objectContaining({
        page: 'origin',
        reason: 'template-restructured',
        field: 'originCountry'
      })
    ])
  })

  test('Should list each change for an engineer when the feature has no Welsh copy file', async () => {
    await fixture.takePage('arrival-status')
    const welshFile =
      'src/server/app/sets/demo-set/journeys/linear/features/arrival-status/copy/copy.cy.js'
    await execa('git', ['rm', '--quiet', welshFile], { cwd: fixture.repoDir })
    await execa(
      'git',
      ['-c', 'commit.gpgsign=false', 'commit', '--quiet', '-m', 'no welsh'],
      { cwd: fixture.repoDir }
    )
    const { stdout } = await execa('git', ['rev-parse', 'HEAD'], {
      cwd: fixture.repoDir
    })
    editRecord('arrival-status', (record) => ({
      ...record,
      pin: stdout.trim()
    }))
    changeArrivalHeading()

    const { list, patch } = await listWords()

    expect(list.patchEntries).toEqual([])
    expect(list.forEngineer.map(({ reason }) => reason)).toEqual([
      'no-welsh-file'
    ])
    expect(patch).toBe('')
  })

  test('Should refuse a pin the clone lacks, naming the clone and the fetch to run', async () => {
    await fixture.takePage('arrival-status')
    editRecord('arrival-status', (record) => ({
      ...record,
      pin: 'f'.repeat(40)
    }))
    changeArrivalHeading()

    await expect(listWords()).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: expect.stringContaining(`git -C ${fixture.repoDir} fetch origin`)
    })
  })

  test('Should refuse a taken page whose English copy file is missing at its base pin, naming the file', async () => {
    await fixture.takePage('arrival-status')
    const englishFile =
      'src/server/app/sets/demo-set/journeys/linear/features/arrival-status/copy/copy.en.js'
    await execa('git', ['rm', '--quiet', englishFile], {
      cwd: fixture.repoDir
    })
    await execa(
      'git',
      ['-c', 'commit.gpgsign=false', 'commit', '--quiet', '-m', 'no english'],
      { cwd: fixture.repoDir }
    )
    const { stdout } = await execa('git', ['rev-parse', 'HEAD'], {
      cwd: fixture.repoDir
    })
    editRecord('arrival-status', (record) => ({
      ...record,
      pin: stdout.trim()
    }))
    changeArrivalHeading()

    await expect(listWords()).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: expect.stringContaining(englishFile)
    })
  })

  test('Should refuse a taken page whose page file is missing', async () => {
    await fixture.takePage('origin')
    rmSync(join(fixture.overlayDir, 'pages', 'origin.md'))

    await expect(listWords()).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  test('Should log each listed entry once with its overlay, page and key path', async () => {
    await fixture.takePage('arrival-status')
    fixture.editPageFile('arrival-status', (text) =>
      text.replace('label: Yes, it has already arrived', 'label: Yes')
    )
    const logged = []

    await listWords({
      log: (message, fields) => logged.push({ message, fields })
    })

    expect(logged).toEqual([
      {
        message: 'Listed a changed string for an engineer',
        fields: {
          overlayId: fixture.overlay,
          pageId: 'arrival-status',
          keyPath: undefined,
          reason: 'not-in-copy'
        }
      }
    ])
  })

  test('Should give an empty list for an overlay with no taken pages', async () => {
    const { list, patch } = await listWords()

    expect(list).toEqual({
      overlay: fixture.overlay,
      pages: [],
      patchEntries: [],
      forEngineer: [],
      forPerson: []
    })
    expect(patch).toBe('')
  })
})
