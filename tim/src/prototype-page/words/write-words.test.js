import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { makeSnapshotFixture } from '../../test-support/snapshot-fixture.js'
import { wordsTargetOf, writeWords } from './write-words.js'

let fixture

beforeEach(async () => {
  fixture = await makeSnapshotFixture()
})
afterEach(() => fixture.remove())

const targetOf = () =>
  wordsTargetOf({
    workspaceRoot: fixture.root,
    workarea: fixture.workarea,
    journey: fixture.journey
  })

const listOf = (overrides = {}) => ({
  journey: fixture.journey,
  commit: fixture.firstSha,
  patchEntries: [],
  forEngineer: [],
  forPerson: [],
  ...overrides
})

const write = ({ list = listOf(), patch = '' } = {}) =>
  writeWords({
    workspaceRoot: fixture.root,
    target: targetOf(),
    journey: fixture.journey,
    list,
    patch
  })

const wordsSource = () =>
  fixture
    .readJson(fixture.sourcesFile)
    .sources.find(({ id }) => id === `document:words-${fixture.journey}`)

describe('#writeWords', () => {
  test('Should write the list and the patch beside it and name the list as a document source', () => {
    const { files, sources } = write({ patch: 'diff --git a/x b/x\n' })

    expect(files.map((file) => file.replace(fixture.workareaDir, ''))).toEqual([
      '/sources/words/demo-set/words.json',
      '/sources/words/demo-set/words.patch'
    ])
    expect(
      readFileSync(
        join(fixture.workareaDir, 'sources/words/demo-set/words.patch'),
        'utf8'
      )
    ).toBe('diff --git a/x b/x\n')
    expect(sources).toEqual({
      added: [`document:words-${fixture.journey}`],
      replaced: []
    })
    expect(wordsSource()).toMatchObject({
      kind: 'document',
      locator: 'workareas/shared/demo/sources/words/demo-set/words.json',
      scope: expect.stringContaining(
        `every string changed on the journey ${fixture.journey}, against the real copy at ${fixture.firstSha}`
      )
    })
    expect(wordsSource().scope).toContain('words.patch')
  })

  test('Should replace the source by id on a second run and remove a patch the second run no longer has', () => {
    write({ patch: 'diff --git a/x b/x\n' })

    const { sources } = write({ patch: '' })

    expect(sources).toEqual({
      added: [],
      replaced: [`document:words-${fixture.journey}`]
    })
    expect(
      fixture
        .readJson(fixture.sourcesFile)
        .sources.filter(({ id }) => id === `document:words-${fixture.journey}`)
    ).toHaveLength(1)
    expect(
      existsSync(
        join(fixture.workareaDir, 'sources/words/demo-set/words.patch')
      )
    ).toBe(false)
    expect(wordsSource().scope).not.toContain('words.patch')
  })
})

describe('#wordsTargetOf', () => {
  test('Should refuse a workarea that has no sources.json', () => {
    expect(() =>
      wordsTargetOf({
        workspaceRoot: fixture.root,
        workarea: 'shared/none',
        journey: fixture.journey
      })
    ).toThrow(expect.objectContaining({ code: 'NOT_FOUND' }))
  })

  test('Should refuse a workarea that is not a path under workareas', () => {
    expect(() =>
      wordsTargetOf({
        workspaceRoot: fixture.root,
        workarea: '../elsewhere',
        journey: fixture.journey
      })
    ).toThrow(expect.objectContaining({ code: 'USAGE' }))
  })
})
