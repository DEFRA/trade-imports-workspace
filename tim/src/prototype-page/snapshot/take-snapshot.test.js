import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as yaml from 'js-yaml'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { makeSnapshotFixture } from '../../test-support/snapshot-fixture.js'
import { blobIdOf } from './blob-id.js'
import { takeSnapshot } from './take-snapshot.js'

let fixture

beforeEach(async () => {
  fixture = await makeSnapshotFixture()
  vi.stubEnv('TMPDIR', fixture.scratchRoot)
})
afterEach(() => {
  vi.unstubAllEnvs()
  fixture.remove()
})

const take = (extra = {}) =>
  takeSnapshot({
    workspaceRoot: fixture.root,
    journey: fixture.journey,
    now: () => new Date('2026-12-15T10:00:00Z'),
    ...extra
  })

const readPrototypeFile = (path) =>
  readFileSync(join(fixture.prototypeDir, path), 'utf8')

const recordOf = () =>
  JSON.parse(readPrototypeFile(`snapshots/${fixture.journey}/snapshot.json`))

describe('taking a snapshot', () => {
  test('writes the journey, a page file for each real page in flow order, and answers a summary of them', async () => {
    const summary = await take()

    const journey = yaml.load(
      readPrototypeFile(`content/${fixture.journey}/journey.yaml`)
    )
    expect(summary.pages.map(({ id }) => id)).toEqual(
      journey.pages.map(({ id }) => id)
    )
    expect(journey.start).toBe(summary.pages[0].id)
    expect(summary.files).toContain(`content/${fixture.journey}/journey.yaml`)
    expect(summary.files).toContain(
      `snapshots/${fixture.journey}/snapshot.json`
    )
    expect(summary.commit).toBe(fixture.firstSha)
  })

  test('records the source, the date and the blob id of each file written', async () => {
    await take()

    const record = recordOf()
    expect(record.source).toMatchObject({
      commit: fixture.firstSha,
      branch: 'main',
      takenOn: '2026-12-15'
    })
    const yamlPath = `content/${fixture.journey}/journey.yaml`
    expect(record.files[yamlPath]).toBe(blobIdOf(readPrototypeFile(yamlPath)))
  })

  test('records the copy file, copy keys and requirement ids of a page, and every page as not seen rendered', async () => {
    await take()

    const { pages } = recordOf()
    expect(pages['arrival-status']).toEqual({
      realPageId: 'arrival-status',
      copyFile:
        'src/server/app/sets/demo-set/journeys/linear/features/arrival-status/copy/copy.en.js',
      strings: [
        { where: 'heading', copyKey: 'title' },
        { where: 'arrivalStatus error required', copyKey: 'arrivalStatus' }
      ],
      requirements: [
        {
          id: 'REQ-DEMO-ARRIVAL-STATUS-001',
          title: 'The page asks whether the consignment has arrived'
        },
        {
          id: 'REQ-DEMO-ARRIVAL-STATUS-002',
          title: 'The heading names Great Britain'
        }
      ],
      seenRendered: false,
      fieldsNotRead: [],
      rulesNotModelled: []
    })
    expect(
      Object.values(pages).map(({ seenRendered }) => seenRendered)
    ).toEqual(Object.values(pages).map(() => false))
  })

  test('writes a view for a custom page and keeps the parts of its fields not read from source', async () => {
    const summary = await take()

    expect(summary.pagesNotReadFromSource).toEqual([
      expect.objectContaining({ page: 'transport-mode' })
    ])
    expect(
      readPrototypeFile(`app/views/${fixture.journey}/transport-mode.html`)
    ).toContain('transportMode')
  })

  test('counts the real rules the engine cannot say for each page', async () => {
    const summary = await take()

    expect(summary.rulesNotModelled).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ page: 'arrival-date', count: 2 })
      ])
    )
  })

  test('logs each page it exported and the files it wrote', async () => {
    const logged = []
    const log = (message, details) => logged.push([message, details])

    await take({ log })

    const { journey, firstSha: commit } = fixture
    expect(logged).toEqual([
      ['Resolved commit', { journey, commit, branch: 'main' }],
      ...[
        'arrival-status',
        'origin',
        'arrival-date',
        'contact-details',
        'transport-mode',
        'crossing'
      ].map((page) => ['Exported page', { journey, commit, page }]),
      ['Wrote journey', { journey, commit, files: 8 }]
    ])
  })

  test('reads the tip of the set branch when no commit is named', async () => {
    const onBranch = await fixture.commitToBranch('release', 'on a branch')
    fixture.writeRegistry({ branch: 'release' })

    const summary = await take()

    expect(summary.commit).toBe(onBranch)
    expect(summary.branch).toBe('release')
  })

  test('reads the named commit rather than the tip of the set branch', async () => {
    await fixture.commitToBranch('release', 'on a branch')
    fixture.writeRegistry({ branch: 'release' })

    const summary = await take({ at: fixture.firstSha })

    expect(summary.commit).toBe(fixture.firstSha)
    expect(summary.branch).toBe('release')
  })

  test('leaves no scratch checkout behind', async () => {
    await take()

    expect(fixture.scratchEntries()).toEqual([])
  })
})

describe('refusing a snapshot', () => {
  test('refuses a journey the registry does not list, naming the ones it does', async () => {
    await expect(take({ journey: 'juggling' })).rejects.toThrow(
      `Use one of: ${fixture.journey}`
    )
  })

  test('refuses a journey the prototype already holds, and writes nothing', async () => {
    mkdirSync(join(fixture.prototypeDir, 'content', fixture.journey), {
      recursive: true
    })
    writeFileSync(
      join(fixture.prototypeDir, 'content', fixture.journey, 'journey.yaml'),
      'id: x\n'
    )

    await expect(take()).rejects.toThrow('Nothing was written.')
    expect(fixture.prototypeFiles()).not.toContain(
      `/snapshots/${fixture.journey}/snapshot.json`
    )
  })

  test('refuses a commit neither the clone nor origin has', async () => {
    await expect(take({ at: 'f'.repeat(40) })).rejects.toThrow(
      'the clone has no such commit, and origin has none.'
    )
  })

  test('refuses a page that cannot be imported without installing the frontend, and removes the scratch checkout', async () => {
    await fixture.commitToMain({
      path: 'src/server/app/sets/demo-set/journeys/linear/features/origin/page.js',
      content:
        "import 'a-package-that-is-not-installed'\nexport const originPage = { id: 'origin', slug: 'origin' }\n",
      message: 'a page that needs a package'
    })

    await expect(take()).rejects.toThrow(
      'page origin cannot be read without installing the frontend.'
    )
    expect(fixture.scratchEntries()).toEqual([])
  })

  test('names the page and the error of a page that fails to import for another reason, without asking for an install', async () => {
    await fixture.commitToMain({
      path: 'src/server/app/sets/demo-set/journeys/linear/features/origin/page.js',
      content: "throw new Error('the page file is broken')\n",
      message: 'a page that throws'
    })
    const commit = await fixture.shaOfBranch('HEAD')
    const logged = []
    const log = (message, details) => logged.push([message, details])

    await expect(take({ log })).rejects.toMatchObject({
      code: 'USAGE',
      message: `Can't take ${fixture.journey} at ${commit}: page origin cannot be read. the page file is broken`
    })
    expect(
      logged.filter(([message]) => message === 'Could not read page')
    ).toEqual([
      [
        'Could not read page',
        {
          journey: fixture.journey,
          commit,
          page: 'origin',
          err: expect.any(Error)
        }
      ]
    ])
  })
})
