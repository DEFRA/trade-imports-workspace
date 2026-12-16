import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import * as yaml from 'js-yaml'
import { describe, expect, test } from 'vitest'
import { blobIdOf } from '../../prototype-page/snapshot/blob-id.js'
import { useSnapshotFixture } from '../../test-support/snapshot-fixture.js'

const fixture = useSnapshotFixture()

const tim = (args) => fixture.runTim(args)

const resultOf = (run) => JSON.parse(run.stdout.trim())

const prototypeFile = (path) => join(fixture.prototypeDir, path)

const readPrototypeFile = (path) => readFileSync(prototypeFile(path), 'utf8')

const blobIdsBesideJourneyYaml = (files) =>
  Object.entries(files)
    .filter(([path]) => !path.endsWith('/journey.yaml'))
    .map(([, blobId]) => blobId)
    .sort()

describe('tim prototype copy --help', () => {
  test('lists both arguments and an example', async () => {
    const { stdout } = await fixture.runTim(['copy', '--help'], {
      json: false
    })

    expect(stdout).toContain('copy [options] <journey> <name>')
    expect(stdout).toContain('Example:')
  })
})

describe('tim prototype copy', () => {
  test('writes the journey under its own name with its own record that names the same commit', async () => {
    await fixture.takeAndCommitJourney()
    const original = JSON.parse(
      readPrototypeFile(`snapshots/${fixture.journey}/snapshot.json`)
    )

    const run = await tim(['copy', fixture.journey, 'demo-trial'])

    expect(run.exitCode).toBe(0)
    const copiedRecord = JSON.parse(
      readPrototypeFile('snapshots/demo-trial/snapshot.json')
    )
    expect(copiedRecord.source).toEqual(original.source)
    expect(copiedRecord.copiedFrom.journey).toBe(fixture.journey)
    expect(Object.keys(copiedRecord.files).sort()).toEqual(
      Object.keys(original.files)
        .map((path) => path.replace(`/${fixture.journey}/`, '/demo-trial/'))
        .sort()
    )
    expect(blobIdsBesideJourneyYaml(copiedRecord.files)).toEqual(
      blobIdsBesideJourneyYaml(original.files)
    )
    expect(copiedRecord.files['content/demo-trial/journey.yaml']).toBe(
      blobIdOf(readPrototypeFile('content/demo-trial/journey.yaml'))
    )
    expect(resultOf(run).result.address).toBe('/demo-trial')
  })

  test('rewrites the copy journey id, template folders and card variant', async () => {
    await fixture.takeAndCommitJourney()

    await tim(['copy', fixture.journey, 'demo-trial'])

    const journey = yaml.load(
      readPrototypeFile('content/demo-trial/journey.yaml')
    )
    expect(journey.id).toBe('demo-trial')
    expect(journey.homepage.variant).toBe('demo-trial')
    expect(
      journey.pages
        .filter(({ template }) => template)
        .every(({ template }) => template.startsWith('demo-trial/'))
    ).toBe(true)
  })

  test('copies a page file byte for byte', async () => {
    await fixture.takeAndCommitJourney()

    await tim(['copy', fixture.journey, 'demo-trial'])

    expect(readPrototypeFile('content/demo-trial/pages/origin.md')).toBe(
      readPrototypeFile(`content/${fixture.journey}/pages/origin.md`)
    )
  })

  test('leaves the original journey byte for byte as it was', async () => {
    await fixture.takeAndCommitJourney()
    const before = JSON.parse(
      readPrototypeFile(`snapshots/${fixture.journey}/snapshot.json`)
    )

    await tim(['copy', fixture.journey, 'demo-trial'])

    const unchanged = Object.entries(before.files).every(
      ([path, blobId]) => blobIdOf(readFileSync(prototypeFile(path))) === blobId
    )
    expect(unchanged).toBe(true)
  })

  test.each([
    ['a name with capitals', 'Demo', 'cannot name a journey'],
    [
      'a name the design prototype uses itself',
      'tools',
      'an address the design prototype uses itself'
    ]
  ])('refuses %s and writes nothing', async (_title, name, message) => {
    await fixture.takeAndCommitJourney()
    const filesBefore = fixture.prototypeFiles()

    const run = await tim(['copy', fixture.journey, name])

    expect(run.exitCode).not.toBe(0)
    expect(resultOf(run).errors[0].message).toContain(message)
    expect(fixture.prototypeFiles()).toEqual(filesBefore)
  })

  test('refuses a name whose folder already exists, naming it', async () => {
    await fixture.takeAndCommitJourney()
    await tim(['copy', fixture.journey, 'demo-trial'])

    const run = await tim(['copy', fixture.journey, 'demo-trial'])

    expect(run.exitCode).not.toBe(0)
    expect(resultOf(run).errors[0].message).toContain(
      'The design prototype already holds demo-trial: content/demo-trial and snapshots/demo-trial'
    )
  })

  test('refuses a journey with no record', async () => {
    const run = await tim(['copy', 'no-such-journey', 'demo-trial'])

    expect(run.exitCode).not.toBe(0)
    expect(resultOf(run).errors[0].code).toBe('NOT_FOUND')
  })
})
