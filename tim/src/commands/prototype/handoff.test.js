import { describe, test, expect, afterEach } from 'vitest'
import { execa } from 'execa'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { makeHandoffFixture } from '../../test-support/handoff-fixture.js'

const here = dirname(fileURLToPath(import.meta.url))
const cliPath = join(here, '..', '..', 'cli.js')

let fixture

afterEach(() => {
  fixture?.remove()
  fixture = undefined
})

const runTim = (args, { workspace } = {}) =>
  execa('node', [cliPath, ...args, '--workspace', workspace ?? fixture.root], {
    reject: false,
    env: { TIM_NO_AUTO_PULL: '1' }
  })

const handoffArgs = () => [
  'prototype',
  'handoff',
  fixture.workarea,
  '--tag',
  fixture.tag,
  '--app',
  fixture.app,
  '--commit',
  fixture.commit,
  '--prototype-folder',
  fixture.prototypeRoot
]

describe('tim prototype handoff --help', () => {
  test('lists the options and an example', async () => {
    const { stdout } = await execa(
      'node',
      [cliPath, 'prototype', 'handoff', '--help'],
      {
        reject: false
      }
    )

    expect(stdout).toContain('--tag <tag>')
    expect(stdout).toContain('--app <name>')
    expect(stdout).toContain('--commit <sha>')
    expect(stdout).toContain('--prototype-folder <path>')
    expect(stdout).toContain('Example:')
  })

  test('gives the order of work in its help', async () => {
    const { stdout } = await execa(
      'node',
      [cliPath, 'prototype', 'handoff', '--help'],
      { reject: false }
    )

    expect(stdout).toContain(
      'Run in this order: tag the handoff, run npm run walkthrough -- --handoff <tag> in the design prototype, run tim capture with --commit, then this.'
    )
  })
})

describe('tim prototype handoff', () => {
  test('exits 2 for a tag that is not a handoff tag, before reading anything', async () => {
    fixture = makeHandoffFixture()

    const { exitCode, stderr } = await runTim([
      'prototype',
      'handoff',
      fixture.workarea,
      '--tag',
      'v1.0.0',
      '--app',
      fixture.app,
      '--commit',
      fixture.commit
    ])

    expect({
      exitCode,
      mentionsTag: stderr.includes('is not a handoff tag')
    }).toEqual({
      exitCode: 2,
      mentionsTag: true
    })
  })

  test('exits 2 for a commit that is not the full 40-character sha', async () => {
    fixture = makeHandoffFixture()

    const { exitCode, stderr } = await runTim([
      'prototype',
      'handoff',
      fixture.workarea,
      '--tag',
      fixture.tag,
      '--app',
      fixture.app,
      '--commit',
      'abc123'
    ])

    expect({
      exitCode,
      namesTheSha: stderr.includes('the full 40-character sha')
    }).toEqual({ exitCode: 2, namesTheSha: true })
  })

  test('exits 2 naming --tag when no tag is given', async () => {
    fixture = makeHandoffFixture()

    const { exitCode, stderr } = await runTim([
      'prototype',
      'handoff',
      fixture.workarea,
      '--app',
      fixture.app,
      '--commit',
      fixture.commit
    ])

    expect({ exitCode, namesTag: stderr.includes('--tag') }).toEqual({
      exitCode: 2,
      namesTag: true
    })
  })

  test('names the three sources and leaves a sources.json that tim distil check accepts before any extract exists', async () => {
    fixture = makeHandoffFixture()

    const handoff = await runTim([...handoffArgs(), '--json'])
    const check = await runTim([
      'distil',
      'check',
      fixture.workarea,
      '--stage',
      'sources',
      '--json'
    ])
    const { ok, result } = JSON.parse(check.stdout)

    expect({
      handoffExit: handoff.exitCode,
      checkExit: check.exitCode,
      ok,
      handoffSources: result.sources
        .filter(({ id }) => id.includes('handoff-a-journey'))
        .map(({ id, kind }) => ({ id, kind }))
    }).toEqual({
      handoffExit: 0,
      checkExit: 0,
      ok: true,
      handoffSources: [
        {
          id: 'trace:handoff-a-journey-2026-10-23-walkthrough',
          kind: 'trace'
        },
        { id: 'trace:handoff-a-journey-2026-10-23-capture', kind: 'trace' },
        {
          id: 'document:handoff-a-journey-2026-10-23-real-pages',
          kind: 'document'
        }
      ]
    })
  }, 60_000)

  test('writes the page map and the handoff state', async () => {
    fixture = makeHandoffFixture()

    const { exitCode, stdout } = await runTim([...handoffArgs(), '--json'])
    const { pageMapFile } = JSON.parse(stdout).result

    expect({
      exitCode,
      pages: Object.keys(fixture.readJson(fixture.stateFile).pages),
      mapped: fixture.readJson(pageMapFile).map(({ pageId }) => pageId)
    }).toEqual({
      exitCode: 0,
      pages: ['origin', 'years-juggling'],
      mapped: ['origin', 'years-juggling']
    })
  }, 60_000)

  test('exits non-zero naming the walk to run when the handoff was not walked', async () => {
    fixture = makeHandoffFixture()

    const { exitCode, stderr } = await runTim([
      ...handoffArgs().slice(0, -1),
      join(fixture.prototypeRoot, 'nowhere')
    ])

    expect({
      failed: exitCode !== 0,
      stderr: stderr.includes('npm run walkthrough -- --handoff')
    }).toEqual({
      failed: true,
      stderr: true
    })
  })

  test('refuses a handoff that was not walked, naming the walk to run', async () => {
    fixture = makeHandoffFixture()
    const nowhere = join(fixture.prototypeRoot, 'nowhere')

    const { stderr } = await runTim([...handoffArgs().slice(0, -1), nowhere])

    const handoffFile = join(
      nowhere,
      '.walkthroughs',
      'traces',
      'a-journey-handoff-2026-10-23',
      'handoff.json'
    )
    expect(stderr.trim()).toBe(
      `Can't find the walkthrough of ${fixture.tag} at ${handoffFile}. Run npm run walkthrough -- --handoff ${fixture.tag} in ${nowhere}.`
    )
  })

  test('with --json prints an ok: false envelope with the same error code and exit code', async () => {
    fixture = makeHandoffFixture()
    const notWalked = [
      ...handoffArgs().slice(0, -1),
      join(fixture.prototypeRoot, 'nowhere')
    ]

    const plain = await runTim(notWalked)
    const json = await runTim([...notWalked, '--json'])
    const envelope = JSON.parse(json.stdout)

    expect({
      ok: envelope.ok,
      code: envelope.errors[0].code,
      exitCode: json.exitCode
    }).toEqual({ ok: false, code: 'NOT_FOUND', exitCode: plain.exitCode })
  })
})
