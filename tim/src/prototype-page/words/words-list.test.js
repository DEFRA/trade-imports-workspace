import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execa } from 'execa'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { makeSnapshotFixture } from '../../test-support/snapshot-fixture.js'
import { wordsListOf } from './words-list.js'

const ORIGIN_PAGE = 'content/demo-set/pages/origin.md'
const CONTACT_PAGE = 'content/demo-set/pages/contact-details.md'
const TRANSPORT_VIEW = 'app/views/demo-set/transport-mode.html'
const FEATURES = 'src/server/app/sets/demo-set/journeys/linear/features'
const ORIGIN_COPY = `${FEATURES}/origin/copy/copy.en.js`
const ORIGIN_WELSH_COPY = `${FEATURES}/origin/copy/copy.cy.js`

let fixture

beforeEach(async () => {
  fixture = await makeSnapshotFixture()
  await fixture.takeAndCommitJourney()
})
afterEach(() => fixture.remove())

const words = (extra = {}) =>
  wordsListOf({
    workspaceRoot: fixture.root,
    journey: fixture.journey,
    ...extra
  })

const recordFile = () => `snapshots/${fixture.journey}/snapshot.json`

const editRecord = (transform) =>
  fixture.editPrototypeFile(recordFile(), (text) =>
    JSON.stringify(transform(JSON.parse(text)), null, 2)
  )

const changeOriginHeading = () =>
  fixture.editPrototypeFile(ORIGIN_PAGE, (text) =>
    text.replace('# Where did', '# From where did')
  )

const recordHeldAtNewCommit = async () => {
  const commit = await fixture.shaOfBranch('HEAD')
  editRecord((record) => ({
    ...record,
    source: { ...record.source, commit }
  }))
  return commit
}

const NEW_WORDS_MESSAGE =
  'These words are new, so no copy leaf holds them yet, and an engineer has to add them.'

describe('#wordsListOf', () => {
  test('Should list nothing and write an empty patch for a journey nobody changed', async () => {
    const { list, patch } = await words()

    expect(list).toEqual({
      journey: fixture.journey,
      commit: fixture.firstSha,
      patchEntries: [],
      forEngineer: [],
      forPerson: []
    })
    expect(patch).toBe('')
  })

  test('Should make a changed heading on a plain copy leaf a patch entry with the Welsh marked', async () => {
    changeOriginHeading()

    const { list, patch } = await words()

    expect(list.patchEntries).toEqual([
      expect.objectContaining({
        page: 'origin',
        where: 'heading',
        to: 'From where did the consignment come from?',
        welshTo: '[Welsh needed] From where did the consignment come from?'
      })
    ])
    expect(patch).toContain(ORIGIN_COPY)
    expect(patch).toContain('[Welsh needed] From where did')
  })

  test('Should list new words for an engineer with the new-words reason and log the line', async () => {
    fixture.editPrototypeFile(ORIGIN_PAGE, (text) =>
      text.replace(/(# .*\n)/, '$1\nAn added sentence.\n')
    )
    const logged = []

    const { list } = await words({
      log: (message, fields) => logged.push([message, fields])
    })

    expect(list.forEngineer).toEqual([
      {
        page: 'origin',
        where: 'body text',
        to: 'An added sentence.',
        reason: 'new-words',
        message: NEW_WORDS_MESSAGE
      }
    ])
    expect(logged.filter(([message]) => message.startsWith('Listed'))).toEqual([
      [
        'Listed a changed string for an engineer',
        {
          journey: fixture.journey,
          pageId: 'origin',
          keyPath: undefined,
          reason: 'new-words'
        }
      ]
    ])
  })

  test('Should list a removed field for a person, and log the line', async () => {
    fixture.editPrototypeFile(CONTACT_PAGE, (text) =>
      text.replace(/ {2}- name: notes\n( {4}.*\n)*/, '')
    )
    const logged = []

    const { list } = await words({
      log: (message, fields) => logged.push([message, fields])
    })

    expect(list.forPerson).toEqual([
      {
        page: 'contact-details',
        reason: 'removed-field',
        field: 'notes',
        message:
          'contact-details no longer asks for notes. The real flow may read it, so a person checks.'
      }
    ])
    expect(logged.filter(([message]) => message.startsWith('Listed'))).toEqual([
      [
        'Listed a page for a person',
        {
          journey: fixture.journey,
          pageId: 'contact-details',
          field: 'notes',
          reason: 'removed-field'
        }
      ]
    ])
  })

  test('Should list a view whose words changed for a person', async () => {
    fixture.editPrototypeFile(TRANSPORT_VIEW, (text) =>
      text.replace(
        '{% endblock %}',
        '<p>Words a designer typed</p>\n{% endblock %}'
      )
    )

    const { list } = await words()

    expect(list.forPerson).toEqual([
      {
        page: 'transport-mode',
        reason: 'template-changed',
        message:
          'transport-mode has a view whose words changed, and no copy key holds them, so a person reads it.'
      }
    ])
  })

  test('Should list two strings that came from one copy leaf and now differ as two new texts for an engineer', async () => {
    editRecord((record) => ({
      ...record,
      pages: {
        ...record.pages,
        'contact-details': {
          ...record.pages['contact-details'],
          strings: [
            { location: { kind: 'heading' }, copyKey: 'title' },
            {
              location: {
                kind: 'part',
                field: 'contactName',
                part: 'label'
              },
              copyKey: 'title'
            }
          ]
        }
      }
    }))
    fixture.editPrototypeFile(CONTACT_PAGE, (text) =>
      text
        .replace('# Your contact details', '# Contact us')
        .replace('label: Your name', 'label: Full name')
    )

    const { list } = await words()

    expect(
      list.forEngineer.map(({ where, keyPath, from, to, reason }) => ({
        where,
        keyPath,
        from,
        to,
        reason
      }))
    ).toEqual([
      {
        where: 'heading',
        keyPath: 'title',
        from: 'Your contact details',
        to: 'Contact us',
        reason: 'two-new-texts'
      },
      {
        where: 'contactName label',
        keyPath: 'title',
        from: 'Your contact details',
        to: 'Full name',
        reason: 'two-new-texts'
      }
    ])
    expect(list.forEngineer[0].message).toBe(
      'Two strings on the page came from this copy leaf and now say different things, so an engineer has to choose.'
    )
  })

  test('Should list a string no copy key holds as not in copy for an engineer', async () => {
    fixture.editPrototypeFile(ORIGIN_PAGE, (text) =>
      text.replace('button: Save and continue', 'button: Continue')
    )

    const { list, patch } = await words()

    expect(list.forEngineer).toEqual([
      {
        page: 'origin',
        where: 'button',
        from: 'Save and continue',
        to: 'Continue',
        reason: 'not-in-copy',
        message:
          "This text is not in the page's copy. It comes from code, a service or shared copy, so an engineer has to change it."
      }
    ])
    expect(patch).toBe('')
  })

  test('Should list a change on a feature with no Welsh copy file as no Welsh file for an engineer', async () => {
    fixture.editPrototypeFile(CONTACT_PAGE, (text) =>
      text.replace('# Your contact details', '# Contact us')
    )

    const { list, patch } = await words()

    expect(list.forEngineer).toEqual([
      {
        page: 'contact-details',
        where: 'heading',
        keyPath: 'title',
        from: 'Your contact details',
        to: 'Contact us',
        reason: 'no-welsh-file',
        message:
          'The feature has no Welsh copy file, so an engineer has to add the Welsh.'
      }
    ])
    expect(list.patchEntries).toEqual([])
    expect(patch).toBe('')
  })

  test('Should list a string on an English leaf that is not a plain literal for an engineer', async () => {
    editRecord((record) => ({
      ...record,
      pages: {
        ...record.pages,
        origin: {
          ...record.pages.origin,
          strings: [
            ...record.pages.origin.strings,
            {
              location: { kind: 'page', name: 'hint' },
              copyKey: 'countryLabel'
            }
          ]
        }
      }
    }))
    fixture.editPrototypeFile(ORIGIN_PAGE, (text) =>
      text.replace(
        'hint: Start typing a country name',
        'hint: Type a country name'
      )
    )

    const { list } = await words()

    expect(list.forEngineer).toEqual([
      {
        page: 'origin',
        where: 'hint',
        keyPath: 'countryLabel',
        from: 'Start typing a country name',
        to: 'Type a country name',
        reason: 'english-not-literal',
        message:
          'The English leaf is not a plain string literal, so an engineer has to change it.'
      }
    ])
  })

  test('Should list a string on a Welsh leaf that is not a plain literal for an engineer', async () => {
    await fixture.commitToMain({
      changes: [
        {
          path: ORIGIN_WELSH_COPY,
          content:
            "export const copy = {\n  title: () => 'O ble daeth y llwyth?'\n}\n"
        }
      ],
      message: 'a function Welsh title'
    })
    await recordHeldAtNewCommit()
    changeOriginHeading()

    const { list } = await words()

    expect(list.forEngineer).toEqual([
      {
        page: 'origin',
        where: 'heading',
        keyPath: 'title',
        from: 'Where did the consignment come from?',
        to: 'From where did the consignment come from?',
        reason: 'welsh-not-literal',
        message:
          'The Welsh leaf is not a plain string literal, so an engineer has to change it.'
      }
    ])
  })

  test('Should refuse when the recorded copy file is missing at the recorded commit', async () => {
    const missingCopy = `${FEATURES}/origin/copy/missing.en.js`
    editRecord((record) => ({
      ...record,
      pages: {
        ...record.pages,
        origin: { ...record.pages.origin, copyFile: missingCopy }
      }
    }))
    changeOriginHeading()

    await expect(words()).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: `The clone at ${fixture.repoDir} has no ${missingCopy} at ${fixture.firstSha}.`
    })
  })

  test('Should write a patch for a leaf on the last line of a copy file that has no missing-newline marker and applies to the real file', async () => {
    await fixture.commitToMain({
      changes: [
        {
          path: ORIGIN_COPY,
          content:
            "export const copy = {\n  title: 'Where did the consignment come from?' }\n"
        }
      ],
      message: 'a title on the last line'
    })
    await fixture.commitToMain({
      changes: [
        {
          path: ORIGIN_WELSH_COPY,
          content: "export const copy = {\n  title: 'O ble daeth y llwyth?' }\n"
        }
      ],
      message: 'a Welsh title on the last line'
    })
    await recordHeldAtNewCommit()
    changeOriginHeading()

    const { patch } = await words()

    const folder = mkdtempSync(join(tmpdir(), 'tim-words-patch-'))
    const patchFile = join(folder, 'words.patch')
    writeFileSync(patchFile, patch)
    const applied = await execa('git', ['apply', '--check', patchFile], {
      cwd: fixture.repoDir,
      reject: false
    })
    rmSync(folder, { recursive: true, force: true })
    expect(patch).toContain('+  title: ')
    expect(patch).not.toContain('No newline at end of file')
    expect(applied.exitCode).toBe(0)
  })
})
