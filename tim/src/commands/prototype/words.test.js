import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { useSnapshotFixture } from '../../test-support/snapshot-fixture.js'

const ORIGIN_COPY =
  'src/server/app/sets/demo-set/journeys/linear/features/origin/copy/copy.en.js'
const ORIGIN_WELSH_COPY = ORIGIN_COPY.replace('copy.en.js', 'copy.cy.js')

const fixture = useSnapshotFixture()

const tim = (args) => fixture.runTim(args)

const resultOf = (run) => JSON.parse(run.stdout.trim()).result

const takeAndCommitJourney = () => fixture.takeAndCommitJourney()

const words = (...extra) => tim(['words', fixture.journey, ...extra])

const changeOriginHeading = () =>
  fixture.editPrototypeFile('content/demo-set/pages/origin.md', (text) =>
    text.replace('# Where did', '# From where did')
  )

describe('tim prototype words --help', () => {
  test('takes a journey and a workarea and gives an example', async () => {
    const { stdout } = await fixture.runTim(['words', '--help'], {
      json: false
    })

    expect(stdout).toContain('words [options] <journey>')
    expect(stdout).toContain('--workarea <workarea>')
    expect(stdout).toContain('Example:')
  })
})

describe('tim prototype words', () => {
  test('lists a heading changed on a plain copy leaf as a patch entry with its copy key and the Welsh marked as needed', async () => {
    await takeAndCommitJourney()
    changeOriginHeading()

    const run = await words()

    expect(run.exitCode).toBe(0)
    const list = resultOf(run)
    const { patch } = list
    expect(list.patchEntries).toEqual([
      {
        page: 'origin',
        where: 'heading',
        keyPath: 'title',
        from: 'Where did the consignment come from?',
        to: 'From where did the consignment come from?',
        welshTo: '[Welsh needed] From where did the consignment come from?',
        welshFile: ORIGIN_WELSH_COPY
      }
    ])
    expect(list.commit).toBe(fixture.firstSha)
    expect(patch).toContain(ORIGIN_COPY)
    expect(patch).toContain(ORIGIN_WELSH_COPY)
    expect(patch).toContain(
      "+  title: 'From where did the consignment come from?'"
    )
    expect(patch).toContain(
      "+  title: '[Welsh needed] From where did the consignment come from?'"
    )
  })

  test('lists a string on a feature with no Welsh copy for an engineer and writes no patch for it', async () => {
    await takeAndCommitJourney()
    fixture.editPrototypeFile('content/demo-set/pages/crossing.md', (text) =>
      text.replace('# How did', '# By what route did')
    )

    const list = resultOf(await words())
    const { patch } = list

    expect(list.patchEntries).toEqual([])
    expect(
      list.forEngineer.map(({ page, where, keyPath, reason }) => ({
        page,
        where,
        keyPath,
        reason
      }))
    ).toEqual([
      {
        page: 'crossing',
        where: 'heading',
        keyPath: 'title',
        reason: 'no-welsh-file'
      }
    ])
    expect(patch).toBe('')
  })

  test('lists new words and a string no copy key holds for an engineer', async () => {
    await takeAndCommitJourney()
    fixture.editPrototypeFile('content/demo-set/pages/origin.md', (text) =>
      text
        .replace('hint: Start typing a country name', 'hint: Type a country')
        .replace('---\n\n#', 'text:\n  intro: Some words\n---\n\n#')
    )

    const list = resultOf(await words())

    expect(
      list.forEngineer.map(({ where, from, to, reason }) => ({
        where,
        from,
        to,
        reason
      }))
    ).toEqual([
      {
        where: 'hint',
        from: 'Start typing a country name',
        to: 'Type a country',
        reason: 'not-in-copy'
      },
      {
        where: 'text intro',
        from: undefined,
        to: 'Some words',
        reason: 'new-words'
      }
    ])
  })

  test('lists a removed field and a view whose words changed for a person', async () => {
    await takeAndCommitJourney()
    fixture.editPrototypeFile(
      'content/demo-set/pages/contact-details.md',
      (text) => text.replace(/ {2}- name: notes\n( {4}.*\n)*/, '')
    )
    fixture.editPrototypeFile(
      'app/views/demo-set/transport-mode.html',
      (text) =>
        text.replace('{% endblock %}', '<p>Typed words</p>\n{% endblock %}')
    )

    const list = resultOf(await words())

    expect(
      list.forPerson.map(({ page, reason, field }) => ({ page, reason, field }))
    ).toEqual([
      { page: 'contact-details', reason: 'removed-field', field: 'notes' },
      { page: 'transport-mode', reason: 'template-changed', field: undefined }
    ])
  })

  test('writes words.json, words.patch and the source into a workarea', async () => {
    await takeAndCommitJourney()
    changeOriginHeading()

    const run = await words('--workarea', fixture.workarea)

    expect(run.exitCode).toBe(0)
    const folder = join(fixture.workareaDir, 'sources/words/demo-set')
    expect(existsSync(join(folder, 'words.patch'))).toBe(true)
    expect(
      JSON.parse(readFileSync(join(folder, 'words.json'), 'utf8'))
    ).toMatchObject({
      journey: fixture.journey,
      commit: fixture.firstSha
    })
    expect(
      fixture
        .readJson(fixture.sourcesFile)
        .sources.some(({ id }) => id === 'document:words-demo-set')
    ).toBe(true)
  })

  test('refuses a journey with no record', async () => {
    const run = await tim(['words', 'no-such-journey'])

    expect(run.exitCode).not.toBe(0)
    expect(JSON.parse(run.stdout).errors[0].code).toBe('NOT_FOUND')
  })
})
