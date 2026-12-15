import { execa } from 'execa'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import { makeWordsFixture } from '../../test-support/words-fixture.js'

const here = dirname(fileURLToPath(import.meta.url))
const cliPath = join(here, '..', '..', 'cli.js')
const ARRIVAL_HEADING = 'Has the consignment arrived in Great Britain?'

let fixture

beforeEach(async () => {
  fixture = await makeWordsFixture()
})
afterEach(() => fixture.remove())

const timRoot = (args) =>
  execa('node', [cliPath, ...args, '--workspace', fixture.root], {
    reject: false,
    env: { TIM_NO_AUTO_PULL: '1' }
  })

const tim = (args) => timRoot(['prototype', ...args])

const words = (...extra) =>
  tim(['words', '--release', fixture.overlay, ...extra])

const takeAndChangeArrivalHeading = async () => {
  await fixture.takePage('arrival-status')
  await fixture.takePage('origin')
  fixture.editPageFile('arrival-status', (text) =>
    text.replace(`# ${ARRIVAL_HEADING}`, '# Has it arrived?')
  )
}

describe('tim prototype words --help', () => {
  test('lists the options and an example', async () => {
    const { stdout } = await execa('node', [
      cliPath,
      'prototype',
      'words',
      '--help'
    ])

    expect(stdout).toContain('--release <overlay>')
    expect(stdout).toContain('--workarea <workarea>')
    expect(stdout).toContain('Example:')
  })

  test('says the command refuses every overlay until it reads a snapshot journey record', async () => {
    const { stdout } = await execa('node', [
      cliPath,
      'prototype',
      'words',
      '--help'
    ])

    expect(stdout.replace(/\s+/g, ' ')).toContain(
      "The design prototype holds no taken pages, so this refuses every overlay until it reads a snapshot journey's record."
    )
  })
})

describe('tim prototype words', () => {
  test('lists entries for the taken page whose words changed and none for the page left as it was or the page not taken', async () => {
    await takeAndChangeArrivalHeading()

    const { exitCode, stdout } = await words('--json')
    const { ok, result } = JSON.parse(stdout)

    expect({ exitCode, ok }).toEqual({ exitCode: 0, ok: true })
    expect(
      result.patchEntries.map(({ page, keyPath }) => ({ page, keyPath }))
    ).toEqual([{ page: 'arrival-status', keyPath: 'title' }])
    expect(result.forEngineer).toEqual([])
    expect(result.forPerson).toEqual([])
    expect(result.patch).toContain("+  title: 'Has it arrived?'")
  })

  test('succeeds with an empty list for an overlay with no taken pages', async () => {
    const { exitCode, stdout } = await words('--json')

    expect({ exitCode, result: JSON.parse(stdout).result }).toMatchObject({
      exitCode: 0,
      result: { patchEntries: [], forEngineer: [], forPerson: [], patch: '' }
    })
  })

  test('says for each patch entry the page, key path, old and new English and the Welsh marker, and for each other entry its reason', async () => {
    await takeAndChangeArrivalHeading()
    fixture.editPageFile('arrival-status', (text) =>
      text.replace('label: Yes, it has already arrived', 'label: Yes')
    )

    const { stdout } = await words()

    expect(stdout).toContain(
      `arrival-status, title: "${ARRIVAL_HEADING}" becomes "Has it arrived?". The Welsh leaf becomes "[Welsh needed] Has it arrived?".`
    )
    expect(stdout).toContain(
      "arrival-status, option already-arrived: This text is not in the page's copy."
    )
  })

  test('writes the list and patch into the workarea, names the list as a source, replaces it on a second run and leaves a sources.json that tim distil check accepts', async () => {
    await takeAndChangeArrivalHeading()

    const first = await words('--workarea', fixture.workarea, '--json')
    const second = await words('--workarea', fixture.workarea, '--json')
    const check = await timRoot([
      'distil',
      'check',
      fixture.workarea,
      '--stage',
      'sources',
      '--json'
    ])

    const folder = join(
      fixture.workareaDir,
      'sources',
      'words',
      fixture.overlay
    )
    expect({
      firstSources: JSON.parse(first.stdout).result.sources,
      secondSources: JSON.parse(second.stdout).result.sources,
      checkOk: JSON.parse(check.stdout).ok,
      list: JSON.parse(readFileSync(join(folder, 'words.json'), 'utf8'))
        .patchEntries.length,
      patch: readFileSync(join(folder, 'words.patch'), 'utf8').startsWith(
        'diff --git'
      )
    }).toEqual({
      firstSources: { added: ['document:words-demo-set'], replaced: [] },
      secondSources: { added: [], replaced: ['document:words-demo-set'] },
      checkOk: true,
      list: 1,
      patch: true
    })
  })

  test('writes nothing into a workarea that has no sources.json and exits 2 with NOT_FOUND', async () => {
    await takeAndChangeArrivalHeading()
    rmSync(fixture.sourcesFile)

    const { exitCode, stdout } = await words(
      '--workarea',
      fixture.workarea,
      '--json'
    )

    expect({ exitCode, code: JSON.parse(stdout).errors[0].code }).toEqual({
      exitCode: 2,
      code: 'NOT_FOUND'
    })
    expect(existsSync(join(fixture.workareaDir, 'sources', 'words'))).toBe(
      false
    )
  })

  test('exits 2 with NOT_FOUND for a pin the clone lacks, naming the clone and the fetch to run', async () => {
    await takeAndChangeArrivalHeading()
    const record = join(fixture.overlayDir, 'taken', 'arrival-status.json')
    writeFileSync(
      record,
      JSON.stringify({
        ...JSON.parse(readFileSync(record, 'utf8')),
        pin: 'f'.repeat(40)
      })
    )

    const { exitCode, stderr } = await words()
    const { stdout } = await words('--json')

    expect(exitCode).toBe(2)
    expect(stderr).toContain(`git -C ${fixture.repoDir} fetch origin`)
    expect(JSON.parse(stdout).errors[0].code).toBe('NOT_FOUND')
  })

  test('refuses an overlay whose taken pages folder is missing, naming the overlay and the folder', async () => {
    rmSync(fixture.overlayDir, { recursive: true })

    const { exitCode, stdout } = await words('--json')

    expect({ exitCode, error: JSON.parse(stdout).errors[0] }).toEqual({
      exitCode: 2,
      error: {
        code: 'NOT_FOUND',
        message: `The design prototype holds no pages taken from ${fixture.overlay}: there is no ${fixture.overlayDir}.`
      }
    })
  })

  test('exits 2 with NOT_FOUND for an overlay that does not exist', async () => {
    const { exitCode, stdout } = await tim([
      'words',
      '--release',
      'not-an-overlay',
      '--json'
    ])

    expect({ exitCode, code: JSON.parse(stdout).errors[0].code }).toEqual({
      exitCode: 2,
      code: 'NOT_FOUND'
    })
  })

  test('exits 2 with USAGE for a --release that is not an overlay name, before reading anything', async () => {
    const { exitCode, stdout } = await tim([
      'words',
      '--release',
      '../Bad Name',
      '--json'
    ])

    expect({ exitCode, code: JSON.parse(stdout).errors[0].code }).toEqual({
      exitCode: 2,
      code: 'USAGE'
    })
  })

  test('exits 2 with USAGE when --release is missing', async () => {
    const { exitCode, stdout } = await tim(['words', '--json'])

    expect({ exitCode, code: JSON.parse(stdout).errors[0].code }).toEqual({
      exitCode: 2,
      code: 'USAGE'
    })
  })

  test('with --verbose writes one line to stderr for each listed entry, carrying the overlay, page and reason', async () => {
    await fixture.takePage('arrival-status')
    fixture.editPageFile('arrival-status', (text) =>
      text.replace('label: Yes, it has already arrived', 'label: Yes')
    )

    const { stderr } = await words('--verbose')

    expect(
      stderr
        .split('\n')
        .filter((line) => line.startsWith('{'))
        .map((line) => JSON.parse(line))
    ).toEqual([
      {
        message: 'Listed a changed string for an engineer',
        overlayId: fixture.overlay,
        pageId: 'arrival-status',
        reason: 'not-in-copy'
      }
    ])
  })
})
