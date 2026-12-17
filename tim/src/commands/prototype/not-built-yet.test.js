import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { FIXTURE_SET } from '../../test-support/export-fixtures.js'
import { itemLineOf } from './not-built-yet.js'
import {
  designerRetitlesOriginToSharedHeading,
  retitleChange,
  retitlesOriginToSharedHeading,
  useSnapshotFixture
} from '../../test-support/snapshot-fixture.js'

const fixture = useSnapshotFixture()

const tim = (args) => fixture.runTim(args)

const resultOf = (run) => JSON.parse(run.stdout.trim())

const recordOf = () =>
  JSON.parse(
    readFileSync(
      join(fixture.prototypeDir, `snapshots/${fixture.journey}/snapshot.json`),
      'utf8'
    )
  )

const journeyYamlPath = `content/${FIXTURE_SET}/journey.yaml`

const pageFile = (page) => `content/${FIXTURE_SET}/pages/${page}.md`

const itemsAfter = async () => {
  const run = await tim(['not-built-yet', fixture.journey])
  expect(run.exitCode).toBe(0)
  return resultOf(run).result.items
}

describe('tim prototype not-built-yet --help', () => {
  test('lists the journey argument and an example', async () => {
    const { stdout } = await fixture.runTim(['not-built-yet', '--help'], {
      json: false
    })

    expect(stdout).toContain('not-built-yet [options] <journey>')
    expect(stdout).toContain('Example:')
  })
})

describe('tim prototype not-built-yet', () => {
  test('lists nothing for a journey nobody changed and writes the list beside the record at the recorded commit', async () => {
    await fixture.takeAndCommitJourney()

    const items = await itemsAfter()

    expect(items).toEqual([])
    expect(fixture.notBuiltYetListOf()).toMatchObject({
      journey: fixture.journey,
      commit: fixture.firstSha,
      items: []
    })
  })

  test('lists a new page with the requirement ids of the page it follows', async () => {
    await fixture.takeAndCommitJourney()
    fixture.editPrototypeFile(journeyYamlPath, (text) =>
      text
        .replace('    next: arrival-date', '    next: extra-check')
        .replace(
          '  - id: arrival-date',
          '  - id: extra-check\n    type: radios\n    field: extraCheck\n    next: arrival-date\n  - id: arrival-date'
        )
    )

    const items = await itemsAfter()

    expect(items).toEqual([
      {
        kind: 'new-page',
        page: 'extra-check',
        follows: 'origin',
        requirements: recordOf().pages.origin.requirements
      }
    ])
  })

  test('lists a removed page with its own requirement ids', async () => {
    await fixture.takeAndCommitJourney()
    fixture.editPrototypeFile(journeyYamlPath, (text) =>
      text.replace(/ {2}- id: crossing\n.*\n.*\n/, '')
    )

    const items = await itemsAfter()

    expect(items).toEqual([
      {
        kind: 'removed-page',
        page: 'crossing',
        requirements: recordOf().pages.crossing.requirements
      }
    ])
  })

  test('lists a new option and a removed option on a page, from the page file as committed', async () => {
    await fixture.takeAndCommitJourney()
    fixture.editPrototypeFile(pageFile('crossing'), (text) =>
      text
        .replace('  - label: By rail\n    value: rail\n', '')
        .replace('---\n\n#', '  - label: By air\n    value: air\n---\n\n#')
    )

    const items = await itemsAfter()

    expect(
      items
        .filter(({ kind }) => kind.endsWith('-option'))
        .map(({ kind, field, option }) => ({ kind, field, option }))
    ).toEqual([
      { kind: 'new-option', field: 'crossing', option: 'air' },
      { kind: 'removed-option', field: 'crossing', option: 'rail' }
    ])
  })

  test('lists a changed heading with the real copy text as its base, by copy key', async () => {
    await fixture.takeAndCommitJourney()
    fixture.editPrototypeFile(pageFile('origin'), (text) =>
      text.replace('# Where did', '# From where did')
    )

    const items = await itemsAfter()

    expect(items).toEqual([
      {
        kind: 'changed-string',
        where: 'heading',
        copyKey: 'title',
        from: 'Where did the consignment come from?',
        to: 'From where did the consignment come from?',
        page: 'origin',
        requirements: recordOf().pages.origin.requirements
      }
    ])
  })

  test('lists a new field on a form page', async () => {
    await fixture.takeAndCommitJourney()
    fixture.editPrototypeFile(pageFile('contact-details'), (text) =>
      text.replace('fields:\n', 'fields:\n  - name: phone\n    label: Phone\n')
    )

    const items = await itemsAfter()

    expect(items.filter(({ kind }) => kind === 'new-field')).toEqual([
      {
        kind: 'new-field',
        field: 'phone',
        page: 'contact-details',
        requirements: recordOf().pages['contact-details'].requirements
      }
    ])
  })

  test('marks a removed field for a person to check', async () => {
    await fixture.takeAndCommitJourney()
    fixture.editPrototypeFile(pageFile('contact-details'), (text) =>
      text.replace(/ {2}- name: notes\n( {4}.*\n)*/, '')
    )

    const items = await itemsAfter()

    expect(items.filter(({ kind }) => kind === 'removed-field')).toEqual([
      {
        kind: 'removed-field',
        field: 'notes',
        needsCheck: true,
        page: 'contact-details',
        requirements: recordOf().pages['contact-details'].requirements
      }
    ])
  })

  test('lists a view whose words changed while its fields did not as one changed view', async () => {
    await fixture.takeAndCommitJourney()
    fixture.editPrototypeFile(
      `app/views/${FIXTURE_SET}/transport-mode.html`,
      (text) =>
        text.replace(
          '{% endblock %}',
          '<p>Words a designer typed</p>\n{% endblock %}'
        )
    )

    const items = await itemsAfter()

    expect(items.map(({ kind, page }) => ({ kind, page }))).toEqual([
      { kind: 'template-changed', page: 'transport-mode' }
    ])
  })

  test('refuses a changed file whose recorded blob git does not hold, naming the path and the blob', async () => {
    await tim(['snapshot', fixture.journey])
    fixture.editPrototypeFile(pageFile('origin'), (text) =>
      text.replace('# Where did', '# From where did')
    )

    const run = await tim(['not-built-yet', fixture.journey])

    expect(run.exitCode).not.toBe(0)
    const { message } = resultOf(run).errors[0]
    expect(message).toContain(
      `Cannot read what tim wrote at ${pageFile('origin')}`
    )
    expect(message).toContain(recordOf().files[pageFile('origin')])
  })

  test('compares a file nobody changed without git holding its blob', async () => {
    await tim(['snapshot', fixture.journey])

    const run = await tim(['not-built-yet', fixture.journey])

    expect(run.exitCode).toBe(0)
    expect(resultOf(run).result.items).toEqual([])
  })

  test('refuses a record whose commit neither the clone nor origin holds, naming the journey and the commit', async () => {
    await tim(['snapshot', fixture.journey])
    const missing = 'b'.repeat(40)
    fixture.editPrototypeFile(
      `snapshots/${fixture.journey}/snapshot.json`,
      (text) => text.replace(fixture.firstSha, missing)
    )

    const run = await tim(['not-built-yet', fixture.journey])

    expect(run.exitCode).not.toBe(0)
    expect(resultOf(run).errors[0].message).toContain(
      `Cannot read ${fixture.journey} against the real plants frontend at ${missing}`
    )
  })

  test('refuses a journey with no record', async () => {
    const run = await tim(['not-built-yet', 'no-such-journey'])

    expect(resultOf(run).errors[0].code).toBe('NOT_FOUND')
  })
})

describe('a copy of a journey', () => {
  test('has its own list against the same commit, holding a change made in the copy only', async () => {
    await fixture.takeAndCommitJourney()
    await tim(['copy', fixture.journey, 'demo-trial'])
    fixture.editPrototypeFile('content/demo-trial/pages/origin.md', (text) =>
      text.replace('# Where did', '# From where did')
    )

    const copyRun = await tim(['not-built-yet', 'demo-trial'])
    const originalRun = await tim(['not-built-yet', fixture.journey])

    expect(resultOf(copyRun).result.commit).toBe(fixture.firstSha)
    expect(
      resultOf(copyRun).result.items.map(({ kind, page }) => ({ kind, page }))
    ).toEqual([{ kind: 'changed-string', page: 'origin' }])
    expect(resultOf(originalRun).result.items).toEqual([])
  })
})

describe('tim prototype not-built-yet after a move', () => {
  const takeAndMoveOntoSharedOriginHeading = () =>
    fixture.takeCommitAndMove({
      designerChanges: [designerRetitlesOriginToSharedHeading],
      engineeringChanges: [retitlesOriginToSharedHeading]
    })
  const moveAfterEngineeringRetitlesCrossing = () =>
    fixture.moveAfterChanges({
      engineeringChanges: [retitleChange('crossing', 'A later heading')]
    })

  test('keeps the last move and says how many items it found built and built differently', async () => {
    const { commit } = await takeAndMoveOntoSharedOriginHeading()
    const movedList = fixture.notBuiltYetListOf()

    const run = await fixture.runTim(['not-built-yet', fixture.journey], {
      json: false
    })

    expect(fixture.notBuiltYetListOf().lastMove).toEqual(movedList.lastMove)
    expect(movedList.lastMove.to).toBe(commit)
    expect(run.stdout).toContain(
      `The last move, ${fixture.firstSha.slice(0, 7)} to ${commit.slice(0, 7)}, found 1 built and 0 built differently.`
    )
  })

  test("keeps the later move's section, with nothing built, when the list is made again after a second move", async () => {
    await takeAndMoveOntoSharedOriginHeading()
    const { commit } = await moveAfterEngineeringRetitlesCrossing()

    await fixture.runTim(['not-built-yet', fixture.journey])

    const { lastMove } = fixture.notBuiltYetListOf()
    expect(lastMove.to).toBe(commit)
    expect(lastMove.built).toEqual([])
  })
})

describe('#itemLineOf', () => {
  test('Should describe a known kind with its requirement ids', () => {
    expect(
      itemLineOf({
        kind: 'new-page',
        page: 'extra-check',
        requirements: [{ id: 'REQ-1', title: 'T' }]
      })
    ).toBe('  new page extra-check (REQ-1)')
  })

  test('Should throw naming a kind it cannot describe', () => {
    expect(() =>
      itemLineOf({ kind: 'moved-page', page: 'origin', requirements: [] })
    ).toThrow('Cannot describe the item kind moved-page.')
  })
})
