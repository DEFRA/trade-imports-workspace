import {
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { join } from 'node:path'
import * as yaml from 'js-yaml'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import {
  pageUrlOf,
  SUITE_DASHBOARD_PATH,
  walkReaching,
  recordedSuite
} from '../../test-support/recorded-suite.js'
import {
  makeSnapshotFixture,
  REFERENCE_DATA_FILES,
  SNAPSHOT_SET_NAME
} from '../../test-support/snapshot-fixture.js'
import { blobIdOf } from './blob-id.js'
import { journeyFoldersOf } from './journey-folders.js'
import { takeSnapshot } from './take-snapshot.js'

let fixture
let suite

beforeEach(async () => {
  fixture = await makeSnapshotFixture()
  suite = recordedSuite({
    walks: [walkReaching('arrival-status', 'origin')]
  })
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
    runFit: suite.runFit,
    readTrace: suite.readTrace,
    ...extra
  })

const readPrototypeFile = (path) =>
  readFileSync(join(fixture.prototypeDir, path), 'utf8')

const removeJourneyFolders = () =>
  journeyFoldersOf(fixture.journey).forEach((folder) =>
    rmSync(join(fixture.prototypeDir, folder), { recursive: true, force: true })
  )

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

  test("writes the set's name as both the journey's name and its card title", async () => {
    await take()

    const journey = yaml.load(
      readPrototypeFile(`content/${fixture.journey}/journey.yaml`)
    )
    expect(journey.name).toBe(SNAPSHOT_SET_NAME)
    expect(journey.homepage.title).toBe(SNAPSHOT_SET_NAME)
  })

  test('records the source, the time of the take to the millisecond and the blob id of each file written', async () => {
    await take()

    const record = recordOf()
    expect(record.source).toMatchObject({
      commit: fixture.firstSha,
      branch: 'main',
      takenAt: '2026-12-15T10:00:00.000Z'
    })
    const yamlPath = `content/${fixture.journey}/journey.yaml`
    expect(record.files[yamlPath]).toBe(blobIdOf(readPrototypeFile(yamlPath)))
  })

  test('records the copy file, copy keys and requirement ids of a page the tests rendered', async () => {
    await take()

    const { pages } = recordOf()
    expect(pages['arrival-status']).toEqual({
      realPageId: 'arrival-status',
      copyFile:
        'src/server/app/sets/demo-set/journeys/linear/features/arrival-status/copy/copy.en.js',
      strings: [
        { location: { kind: 'heading' }, copyKey: 'title' },
        {
          location: {
            kind: 'error',
            field: 'arrivalStatus',
            situation: 'required'
          },
          copyKey: 'arrivalStatus'
        }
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
      seenRendered: true,
      laidOutFromTrace: false,
      fieldsNotRead: [],
      rulesNotModelled: [],
      picture: null,
      errorStates: []
    })
  })

  test('marks the pages the recorded suite reached as seen rendered and the rest as not', async () => {
    await take()

    const { pages } = recordOf()
    expect(
      Object.fromEntries(
        Object.entries(pages).map(([id, { seenRendered }]) => [
          id,
          seenRendered
        ])
      )
    ).toEqual({
      'arrival-status': true,
      origin: true,
      'arrival-date': false,
      'contact-details': false,
      'transport-mode': false,
      crossing: false
    })
  })

  test('writes a view for a custom page the tests never rendered and keeps the parts of its fields not read from source', async () => {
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

    const summary = await take({ log })

    const { journey, firstSha: commit } = fixture
    const journeyFileCount = summary.files.filter(
      (file) =>
        !file.startsWith('app/data/') &&
        !file.startsWith('app/assets/') &&
        file !== `snapshots/${journey}/snapshot.json`
    ).length
    const files =
      journeyFileCount +
      REFERENCE_DATA_FILES.data.length +
      REFERENCE_DATA_FILES.assets.length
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
      ...['arrival-status', 'origin'].map((page) => [
        'Kept a page without a picture, no frame of its page fits',
        {
          journey,
          commit,
          page,
          traceFile: expect.stringMatching(/walk-one\.zip$/)
        }
      ]),
      ['Wrote journey', { journey, commit, files }]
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
      changes: [
        {
          path: 'src/server/app/sets/demo-set/journeys/linear/features/origin/page.js',
          content:
            "import 'a-package-that-is-not-installed'\nexport const originPage = { id: 'origin', slug: 'origin' }\n"
        }
      ],
      message: 'a page that needs a package'
    })

    await expect(take()).rejects.toThrow(
      'page origin cannot be read without installing the frontend.'
    )
    expect(fixture.scratchEntries()).toEqual([])
  })

  test('names the page and the error of a page that fails to import for another reason, without asking for an install', async () => {
    await fixture.commitToMain({
      changes: [
        {
          path: 'src/server/app/sets/demo-set/journeys/linear/features/origin/page.js',
          content: "throw new Error('the page file is broken')\n"
        }
      ],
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

describe('running the frontend tests', () => {
  test('runs the suite once at the commit, keeps its traces and records the capture', async () => {
    const summary = await take()

    const captureDir = fixture.captureDirOf(fixture.firstSha)
    expect({
      runs: suite.runs(),
      manifest: JSON.parse(readFileSync(join(captureDir, 'manifest.json'))).sha,
      record: recordOf().capture,
      summary: summary.capture,
      scratch: fixture.scratchEntries()
    }).toEqual({
      runs: 1,
      manifest: fixture.firstSha,
      record: {
        commit: fixture.firstSha,
        folder: `workareas/prototype-snapshots/traces/${fixture.journey}/${fixture.firstSha}`,
        suitePassed: true,
        gaps: [
          { id: 'arrival-date', slug: 'arrival-date' },
          { id: 'contact-details', slug: 'contact-details' },
          { id: 'transport-mode', slug: 'transport-mode' },
          { id: 'crossing', slug: 'crossing' }
        ]
      },
      summary: {
        folder: `workareas/prototype-snapshots/traces/${fixture.journey}/${fixture.firstSha}`,
        suitePassed: true,
        reused: false
      },
      scratch: []
    })
  })

  test('lists the pages the suite never reached as the summary gaps', async () => {
    const summary = await take()

    expect(summary.gaps.map(({ id }) => id)).toEqual([
      'arrival-date',
      'contact-details',
      'transport-mode',
      'crossing'
    ])
  })

  test('reads a finished capture of the commit instead of running the suite again', async () => {
    await take()
    removeJourneyFolders()

    const summary = await take()

    expect({
      runs: suite.runs(),
      reused: summary.capture.reused,
      pages: summary.pages.length
    }).toEqual({ runs: 1, reused: true, pages: 6 })
  })

  const takeAgainAfter = async (changeCapture) => {
    await take()
    removeJourneyFolders()
    changeCapture()
    suite = recordedSuite({
      walks: [{ ...walkReaching('arrival-status', 'origin'), test: 'walk-two' }]
    })
    return take()
  }

  const captureFolderOfFirstSha = () => {
    const captureDir = fixture.captureDirOf(fixture.firstSha)
    return {
      files: readdirSync(captureDir).sort(),
      projects: JSON.parse(readFileSync(join(captureDir, 'manifest.json')))
        .projects
    }
  }

  const expectCaptureState = (summary, expected) => {
    expect({
      reused: summary.capture.reused,
      runs: suite.runs(),
      capture: captureFolderOfFirstSha()
    }).toEqual(expected)
  }

  const expectCaptureTakenAgain = (summary, projects) =>
    expectCaptureState(summary, {
      reused: false,
      runs: 1,
      capture: {
        files: ['coverage.json', 'manifest.json', 'walk-two.zip'],
        projects
      }
    })

  test('reads a finished capture again when the set names the same projects in another order', async () => {
    fixture.writeRegistry({ projects: ['journeys', 'pages'] })

    const summary = await takeAgainAfter(() =>
      fixture.writeRegistry({ projects: ['pages', 'journeys'] })
    )

    expectCaptureState(summary, {
      reused: true,
      runs: 0,
      capture: {
        files: ['coverage.json', 'manifest.json', 'walk-one.zip'],
        projects: ['journeys', 'pages']
      }
    })
  })

  test('runs the suite again, replacing the capture, when the set names other projects', async () => {
    const summary = await takeAgainAfter(() =>
      fixture.writeRegistry({ projects: ['germinal-products-features'] })
    )

    expectCaptureTakenAgain(summary, ['germinal-products-features'])
  })

  test('runs the suite again when the finished capture does not record the tests it ran', async () => {
    const summary = await takeAgainAfter(() => {
      const manifestFile = join(
        fixture.captureDirOf(fixture.firstSha),
        'manifest.json'
      )
      const { fitScript, projects, ...manifest } = JSON.parse(
        readFileSync(manifestFile)
      )
      writeFileSync(manifestFile, JSON.stringify(manifest))
    })

    expectCaptureTakenAgain(summary, ['journeys'])
  })

  test('takes the journey from the traces a failed suite left and says it failed', async () => {
    suite = recordedSuite({
      walks: [walkReaching('arrival-status', 'origin')],
      exitCode: 1
    })
    const logged = []

    const summary = await take({ log: (message) => logged.push(message) })

    expect({
      suitePassed: summary.capture.suitePassed,
      recorded: recordOf().capture.suitePassed,
      seen: recordOf().pages.origin.seenRendered,
      logged: logged.filter((message) => message.startsWith('Suite failed'))
    }).toEqual({
      suitePassed: false,
      recorded: false,
      seen: true,
      logged: ['Suite failed, taking the traces it left']
    })
  })

  test('refuses a set with no capture settings, naming them, and writes nothing', async () => {
    fixture.writeRegistry({ withoutCaptureSettings: true })

    await expect(take()).rejects.toMatchObject({
      code: 'USAGE',
      message: `Can't take ${fixture.journey}: the design prototype's real frontends file gives the set ${fixture.journey} no fitScript, projects, pagePath, which the capture of its test suite needs. Nothing was written.`
    })
    expect(fixture.prototypeFiles()).not.toContain(
      `/snapshots/${fixture.journey}/snapshot.json`
    )
  })
})

describe('refusing a set with no name', () => {
  test('refuses the take, naming the set and the key, logs it once and writes nothing', async () => {
    fixture.writeRegistry({ withoutName: true })
    const logged = []

    await expect(
      take({ log: (message, details) => logged.push({ message, details }) })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message: `The set ${fixture.journey} has no name in the design prototype's real frontends file. Add a "name" to it. Nothing was written.`
    })
    expect(logged).toEqual([
      {
        message: 'Refused a set with no name',
        details: { journey: fixture.journey, key: 'name' }
      }
    ])
    expect(fixture.prototypeFiles()).not.toContain(
      `/content/${fixture.journey}/journey.yaml`
    )
  })
})

describe('joining the steps the traces took', () => {
  const answering = (testName, answer, slug) => ({
    test: testName,
    loads: [
      {
        path: pageUrlOf('arrival-status'),
        html: '<main><h1>Has it arrived?</h1></main>'
      },
      {
        method: 'POST',
        path: pageUrlOf('arrival-status'),
        formBody: `arrivalStatus=${answer}`,
        status: 302,
        location: pageUrlOf(slug)
      },
      { path: pageUrlOf(slug), html: `<main><h1>${slug}</h1></main>` }
    ]
  })

  const takeWalking = (...walks) => {
    suite = recordedSuite({ walks })
    return take()
  }

  test('writes a next rule for each answer that led to a different page, ahead of the flow order', async () => {
    await takeWalking(
      answering('walk-a', 'already-arrived', 'origin'),
      answering('walk-b', 'not-yet-arrived', 'arrival-date')
    )

    const journey = yaml.load(
      readPrototypeFile(`content/${fixture.journey}/journey.yaml`)
    )
    expect(
      journey.pages.find(({ id }) => id === 'arrival-status').next
    ).toEqual([
      {
        when: { key: 'arrivalStatus', equals: 'already-arrived' },
        goto: 'origin'
      },
      {
        when: { key: 'arrivalStatus', equals: 'not-yet-arrived' },
        goto: 'arrival-date'
      },
      { goto: 'origin' }
    ])
  })

  test('writes the last answer the walks gave as the sample answer', async () => {
    await takeWalking(
      answering('walk-a', 'already-arrived', 'origin'),
      answering('walk-b', 'not-yet-arrived', 'arrival-date')
    )

    const journey = yaml.load(
      readPrototypeFile(`content/${fixture.journey}/journey.yaml`)
    )
    expect(journey.preview).toEqual({
      data: { arrivalStatus: 'not-yet-arrived' }
    })
  })

  test('writes the sample answer of a form the trace recorded as posted parameters with no text', async () => {
    await takeWalking({
      test: 'walk-params',
      loads: [
        {
          path: pageUrlOf('arrival-status'),
          html: '<main><h1>Has it arrived?</h1></main>'
        },
        {
          method: 'POST',
          path: pageUrlOf('arrival-status'),
          formParams: [
            { name: 'crumb', value: 'token' },
            { name: 'arrivalStatus', value: 'already-arrived' }
          ],
          status: 302,
          location: pageUrlOf('origin')
        },
        { path: pageUrlOf('origin'), html: '<main><h1>origin</h1></main>' }
      ]
    })

    const journey = yaml.load(
      readPrototypeFile(`content/${fixture.journey}/journey.yaml`)
    )
    expect(journey.preview).toEqual({
      data: { arrivalStatus: 'already-arrived' }
    })
  })

  test('keeps flow order and logs the page when one answer led to two pages', async () => {
    const logged = []

    suite = recordedSuite({
      walks: [
        answering('walk-a', 'already-arrived', 'origin'),
        answering('walk-b', 'already-arrived', 'arrival-date')
      ]
    })
    await take({ log: (message, details) => logged.push([message, details]) })

    const journey = yaml.load(
      readPrototypeFile(`content/${fixture.journey}/journey.yaml`)
    )
    expect({
      next: journey.pages.find(({ id }) => id === 'arrival-status').next,
      logged: logged
        .filter(([message]) => message.startsWith('No single answer'))
        .map(([, details]) => details.between)
    }).toEqual({ next: 'origin', logged: [['origin', 'arrival-date']] })
  })
})

describe('laying out the pages the traces rendered', () => {
  const transportModeHtml = `<header>Service name</header>
<main id="main-content">
  <h1 class="govuk-heading-l">How did the consignment travel?</h1>
  <p class="govuk-body">Booked on CHEDP.GB.2026.0001234</p>
  <a class="govuk-link" href="${pageUrlOf('origin')}">Back to origin</a>
</main>`

  const errorSummaryHtml =
    '<main><div class="govuk-error-summary">Select how</div></main>'

  const takeAfterLoading = async (htmls, options) => {
    suite = recordedSuite({
      walks: [
        {
          test: 'walk-one',
          loads: htmls.map((html) => ({
            path: pageUrlOf('transport-mode'),
            html
          }))
        }
      ]
    })
    return take(options)
  }

  const takeAfterRendering = (html) => takeAfterLoading([html])

  test('writes a page the traces rendered as the real page drew it, with its words in the page file and its other text as sample view data', async () => {
    const summary = await takeAfterRendering(transportModeHtml)

    expect(summary.pagesLaidOutFromTrace).toEqual(['transport-mode'])
    expect(
      readPrototypeFile(`app/views/${fixture.journey}/transport-mode.html`)
    ).toBe(
      `{% extends "journey-engine/_page.html" %}
{% block pageBody %}

  <h1 class="govuk-heading-l">{{ content.text.title }}</h1>
  <p class="govuk-body">{{ data.snapshotView.value1 }}</p>
  <a class="govuk-link" href="{{ journey.basePath }}/origin">{{ data.snapshotView.value2 }}</a>

{% endblock %}
`
    )
  })

  test('records the sample view data, the links and the text of a page laid out from its trace', async () => {
    await takeAfterRendering(transportModeHtml)

    const journey = yaml.load(
      readPrototypeFile(`content/${fixture.journey}/journey.yaml`)
    )
    const entry = journey.pages.find(({ id }) => id === 'transport-mode')
    const pageFile = readPrototypeFile(
      `content/${fixture.journey}/pages/transport-mode.md`
    )
    expect(entry.preview).toEqual({
      data: {
        sampleView: {
          value1: 'Booked on CHEDP.GB.2026.0001234',
          value2: 'Back to origin'
        }
      }
    })
    expect(entry.links).toEqual([{ goto: 'origin', text: 'Back to origin' }])
    expect(yaml.load(pageFile.split('---')[1]).text).toEqual({
      title: 'How did the consignment travel?'
    })
  })

  test('writes the hooks file that hands the journey the snapshot view hook and records the page as laid out from its trace', async () => {
    await takeAfterRendering(transportModeHtml)

    const record = recordOf()
    const hooksPath = `app/lib/${fixture.journey}/hooks.js`
    expect(readPrototypeFile(hooksPath)).toBe(
      "module.exports = require('../snapshot-journeys/snapshot-view-hook')\n"
    )
    expect(record.files[hooksPath]).toBe(blobIdOf(readPrototypeFile(hooksPath)))
    expect(record.pages['transport-mode'].laidOutFromTrace).toBe(true)
    expect(record.pages['transport-mode'].strings).toContainEqual({
      location: { kind: 'text', name: 'title' },
      copyKey: 'title'
    })
  })

  test('takes the last load of a page that shows no error summary as the page as rendered', async () => {
    const showing = (text) =>
      `<main><h1>How did the consignment travel?</h1><p>${text}</p></main>`

    await takeAfterLoading([
      showing('Earlier'),
      showing('Later'),
      errorSummaryHtml
    ])

    const journey = yaml.load(
      readPrototypeFile(`content/${fixture.journey}/journey.yaml`)
    )
    const entry = journey.pages.find(({ id }) => id === 'transport-mode')
    expect(entry.preview.data.sampleView.value1).toBe('Later')
  })

  test('logs the page it laid out from a trace', async () => {
    const logged = []

    await takeAfterLoading([transportModeHtml], {
      log: (message, details) => logged.push([message, details])
    })

    const { journey, firstSha: commit } = fixture
    expect(
      logged.filter(([message]) => message === 'Laid out page from trace')
    ).toEqual([
      ['Laid out page from trace', { journey, commit, page: 'transport-mode' }]
    ])
  })

  test('logs a page the traces reached only with an error summary as kept in source form', async () => {
    const logged = []

    await takeAfterLoading([errorSummaryHtml], {
      log: (message, details) => logged.push([message, details])
    })

    const { journey, firstSha: commit } = fixture
    expect(
      logged.filter(([message]) => message.startsWith('Kept page'))
    ).toEqual([
      [
        'Kept page in source form, the traces rendered it only with errors',
        { journey, commit, page: 'transport-mode' }
      ]
    ])
  })

  test('leaves a custom page the traces never rendered with its source-only form and no hooks file', async () => {
    suite = recordedSuite({ walks: [walkReaching('arrival-status')] })

    await take()

    expect(
      readPrototypeFile(`app/views/${fixture.journey}/transport-mode.html`)
    ).toContain('transportMode')
    expect(recordOf().pages['transport-mode'].laidOutFromTrace).toBe(false)
    expect(recordOf().files).not.toHaveProperty(
      `app/lib/${fixture.journey}/hooks.js`
    )
  })

  test('lists each group kept as sample view data because it shows only part of a reference list', async () => {
    const summary = await takeAfterRendering(
      '<main><h1>How did the consignment travel?</h1><select name="country"><option value="FR">France</option></select></main>'
    )

    expect(summary.listsKeptAsSample).toEqual([
      { page: 'transport-mode', list: 'countries' }
    ])
  })
})

describe('keeping the error states the traces showed', () => {
  const errorSummaryOf = (message) =>
    `<main><div class="govuk-error-summary"><ul class="govuk-error-summary__list"><li><a href="#field">${message}</a></li></ul></div></main>`

  const refusedPost = ({ slug, message, time }) => ({
    path: pageUrlOf(slug),
    method: 'POST',
    html: errorSummaryOf(message),
    time
  })

  const takeAfterRefusals = () => {
    suite = recordedSuite({
      walks: [
        {
          test: 'walk-refused',
          loads: [
            {
              path: pageUrlOf('arrival-status'),
              html: '<main><h1>Has the consignment arrived in Great Britain?</h1></main>',
              time: 1
            },
            refusedPost({
              slug: 'arrival-status',
              message: 'Select whether the consignment has arrived',
              time: 10
            }),
            refusedPost({
              slug: 'arrival-status',
              message: 'Choose an answer we hold no copy for',
              time: 20
            }),
            refusedPost({
              slug: 'origin',
              message: 'Spain cannot be notified from here',
              time: 30
            })
          ],
          frames: [
            { time: 11, image: 'first-picture' },
            { time: 21, image: 'second-picture' },
            { time: 31, image: 'third-picture' }
          ]
        }
      ]
    })
    return take()
  }

  test('records each error state with its messages, copy keys and picture file name', async () => {
    await takeAfterRefusals()

    expect(recordOf().pages['arrival-status'].errorStates).toEqual([
      {
        messages: [
          {
            text: 'Select whether the consignment has arrived',
            copyKey: 'arrivalStatus'
          }
        ],
        picture: 'arrival-status-1.jpeg'
      },
      {
        messages: [
          { text: 'Choose an answer we hold no copy for', copyKey: null }
        ],
        picture: 'arrival-status-2.jpeg'
      }
    ])
  })

  test('writes the picture of an error state under the journey pictures folder with its blob id', async () => {
    await takeAfterRefusals()

    const picturePath = `snapshots/${fixture.journey}/pictures/arrival-status-1.jpeg`
    expect(readPrototypeFile(picturePath)).toBe('first-picture')
    expect(recordOf().files[picturePath]).toBe(blobIdOf('first-picture'))
  })

  test('lists a seen message no copy error holds as a rule not modelled with no copy key', async () => {
    await takeAfterRefusals()

    expect(recordOf().pages['arrival-status'].rulesNotModelled).toEqual([
      { copyKey: null, message: 'Choose an answer we hold no copy for' }
    ])
  })

  test('matches a seen message to the template rule it fills and keeps that rule once', async () => {
    await takeAfterRefusals()

    const { origin } = recordOf().pages
    expect(origin.rulesNotModelled).toEqual([
      {
        copyKey: 'countryBlocked',
        message: '{{ country }} cannot be notified from here'
      }
    ])
    expect(origin.errorStates[0].messages).toEqual([
      { text: 'Spain cannot be notified from here', copyKey: 'countryBlocked' }
    ])
  })

  test('counts in the summary the rules not modelled kept for each page', async () => {
    const summary = await takeAfterRefusals()

    expect(summary.rulesNotModelled).toEqual([
      { page: 'arrival-status', count: 1 },
      { page: 'origin', count: 1 },
      { page: 'arrival-date', count: 2 }
    ])
  })

  test('counts the error states kept for each page and how many have a picture', async () => {
    const summary = await takeAfterRefusals()

    expect(summary.errorStates).toEqual([
      { page: 'arrival-status', count: 2, withPicture: 2 },
      { page: 'origin', count: 1, withPicture: 1 }
    ])
  })
})

describe('keeping a picture of each page the tests rendered', () => {
  const cleanPage = (slug) => `<main><h1>${slug}</h1></main>`

  const takeWithTwoLoadsOfArrivalStatus = (extra) => {
    suite = recordedSuite({
      walks: [
        {
          test: 'walk-pictures',
          loads: [
            {
              path: pageUrlOf('arrival-status'),
              html: cleanPage('first'),
              time: 1
            },
            {
              path: pageUrlOf('arrival-status'),
              html: cleanPage('second'),
              time: 10
            },
            { path: pageUrlOf('origin'), html: cleanPage('origin'), time: 20 }
          ],
          frames: [
            { time: 2, image: 'first-load-picture' },
            { time: 11, image: 'second-load-picture' }
          ],
          actions: [{ time: 19, method: 'click' }]
        }
      ]
    })
    return take(extra)
  }

  test("writes the frame of a page's last load under the pictures folder with its blob id and names it in the page's record", async () => {
    await takeWithTwoLoadsOfArrivalStatus()

    const picturePath = `snapshots/${fixture.journey}/pictures/arrival-status-page.jpeg`
    expect(readPrototypeFile(picturePath)).toBe('second-load-picture')
    expect(recordOf().files[picturePath]).toBe(blobIdOf('second-load-picture'))
    expect(recordOf().pages['arrival-status'].picture).toBe(
      'arrival-status-page.jpeg'
    )
  })

  test('keeps no picture for a page with no fitting frame, and logs the journey, commit and page', async () => {
    const logged = []

    await takeWithTwoLoadsOfArrivalStatus({
      log: (message, details) => logged.push({ message, details })
    })

    expect(recordOf().pages.origin.picture).toBeNull()
    expect(
      logged.filter(
        ({ message }) =>
          message === 'Kept a page without a picture, no frame of its page fits'
      )
    ).toEqual([
      {
        message: 'Kept a page without a picture, no frame of its page fits',
        details: {
          journey: fixture.journey,
          commit: fixture.firstSha,
          page: 'origin',
          traceFile: expect.stringMatching(/walk-pictures\.zip$/)
        }
      }
    ])
  })

  const originGapOf = (record) =>
    record.capture.gaps.find(({ id }) => id === 'origin')

  const originRecordAfterTakingGapWalk = async (walk) => {
    suite = recordedSuite({
      walks: [
        {
          ...walk,
          loads: [
            { path: pageUrlOf('origin'), html: cleanPage('origin'), time: 1 }
          ]
        }
      ]
    })

    await take({ readTrace: async () => [] })

    const record = recordOf()
    return {
      gap: originGapOf(record),
      seenRendered: record.pages.origin.seenRendered,
      picture: record.pages.origin.picture
    }
  }

  test('marks a page seen rendered when the traces hold a clean load of it, though the capture lists it as a gap', async () => {
    const origin = await originRecordAfterTakingGapWalk({
      test: 'walk-gap',
      frames: [{ time: 2, image: 'origin-picture' }]
    })

    expect(origin).toEqual({
      gap: { id: 'origin', slug: 'origin' },
      seenRendered: true,
      picture: 'origin-page.jpeg'
    })
  })

  test('marks a page seen rendered with no picture when the traces hold a clean load of it with no frame, though the capture lists it as a gap', async () => {
    const origin = await originRecordAfterTakingGapWalk({
      test: 'walk-gap-no-frame'
    })

    expect(origin).toEqual({
      gap: { id: 'origin', slug: 'origin' },
      seenRendered: true,
      picture: null
    })
  })

  test('counts in the summary the pages that have a picture', async () => {
    const summary = await takeWithTwoLoadsOfArrivalStatus()

    expect(summary.pagesWithPicture).toEqual(['arrival-status'])
  })
})

describe('writing the pages the flow does not list', () => {
  const linkTo = (path, text) =>
    `<a class="govuk-link" href="${path}">${text}</a>`

  const walkOutsideTheFlow = {
    test: 'walk-outside-the-flow',
    loads: [
      {
        path: pageUrlOf('transport-mode'),
        html: `<main><h1>How did the consignment travel?</h1>${linkTo(SUITE_DASHBOARD_PATH, 'Back to dashboard')}</main>`
      },
      {
        path: SUITE_DASHBOARD_PATH,
        html: `<main><h1>Your notifications</h1>${linkTo(pageUrlOf('origin'), 'Start again')}${linkTo(pageUrlOf('consignor-edit'), 'Edit consignor')}</main>`
      },
      {
        path: pageUrlOf('consignor-edit'),
        html: `<main><h1>Edit consignor</h1>${linkTo(pageUrlOf('origin'), 'Back to origin')}</main>`
      }
    ]
  }

  const FLOW_PAGE_IDS = [
    'arrival-status',
    'origin',
    'arrival-date',
    'contact-details',
    'transport-mode',
    'crossing'
  ]

  const takeWithPagesOutsideTheFlow = (options) => {
    fixture.writeRegistry({
      pageAddresses: { dashboard: SUITE_DASHBOARD_PATH }
    })
    suite = recordedSuite({ walks: [walkOutsideTheFlow] })
    return take(options)
  }

  const journeyPage = (id) =>
    yaml
      .load(readPrototypeFile(`content/${fixture.journey}/journey.yaml`))
      .pages.find((page) => page.id === id)

  const pageFileTextOf = (id) =>
    yaml.load(
      readPrototypeFile(`content/${fixture.journey}/pages/${id}.md`).split(
        '---'
      )[1]
    ).text

  test('writes each page the traces rendered outside the flow as a custom page after the flow pages, with no next page, listing its links', async () => {
    await takeWithPagesOutsideTheFlow()

    const journey = yaml.load(
      readPrototypeFile(`content/${fixture.journey}/journey.yaml`)
    )
    expect({
      ids: journey.pages.map(({ id }) => id),
      next: ['crossing', 'dashboard', 'consignor-edit'].map(
        (id) => journeyPage(id).next
      ),
      dashboard: journeyPage('dashboard'),
      consignorEdit: journeyPage('consignor-edit').links
    }).toEqual({
      ids: [...FLOW_PAGE_IDS, 'dashboard', 'consignor-edit'],
      next: [undefined, undefined, undefined],
      dashboard: {
        id: 'dashboard',
        type: 'custom',
        template: `${fixture.journey}/dashboard`,
        links: [
          { goto: 'origin', text: 'Start again' },
          { goto: 'consignor-edit', text: 'Edit consignor' }
        ],
        preview: {
          data: {
            sampleView: { value1: 'Start again', value2: 'Edit consignor' }
          }
        }
      },
      consignorEdit: [{ goto: 'origin', text: 'Back to origin' }]
    })
  })

  test('links a flow page to a page outside the flow', async () => {
    await takeWithPagesOutsideTheFlow()

    expect(journeyPage('transport-mode').links).toContainEqual({
      goto: 'dashboard',
      text: 'Back to dashboard'
    })
    expect(
      readPrototypeFile(`app/views/${fixture.journey}/transport-mode.html`)
    ).toContain('href="{{ journey.basePath }}/dashboard"')
  })

  test('keeps the words of a page with a feature folder in its page file, and the text of a page with none that is not an answer, as sample view data', async () => {
    await takeWithPagesOutsideTheFlow()

    expect({
      dashboardText: pageFileTextOf('dashboard'),
      consignorEditText: pageFileTextOf('consignor-edit'),
      consignorEditSampleView:
        journeyPage('consignor-edit').preview.data.sampleView
    }).toEqual({
      dashboardText: { title: 'Your notifications' },
      consignorEditText: {},
      consignorEditSampleView: {
        value1: 'Edit consignor',
        value2: 'Back to origin'
      }
    })
  })

  test('records each page outside the flow as seen rendered and laid out from a trace, with a copy file only when it has a feature folder', async () => {
    await takeWithPagesOutsideTheFlow()

    const { pages } = recordOf()
    expect({
      dashboard: [
        pages.dashboard.seenRendered,
        pages.dashboard.laidOutFromTrace,
        pages.dashboard.copyFile
      ],
      consignorEdit: [
        pages['consignor-edit'].seenRendered,
        pages['consignor-edit'].laidOutFromTrace,
        pages['consignor-edit'].copyFile
      ]
    }).toEqual({
      dashboard: [
        true,
        true,
        'src/server/app/sets/demo-set/journeys/linear/features/dashboard/copy/copy.en.js'
      ],
      consignorEdit: [true, true, undefined]
    })
  })

  test('lists the pages outside the flow in the summary', async () => {
    const summary = await takeWithPagesOutsideTheFlow()

    expect(summary.pagesOutsideFlow).toEqual(['dashboard', 'consignor-edit'])
  })

  test('logs one no-copy line for a page outside the flow that has no feature folder', async () => {
    const logged = []

    await takeWithPagesOutsideTheFlow({
      log: (message, details) => logged.push([message, details])
    })

    const { journey, firstSha: commit } = fixture
    expect(
      logged.filter(
        ([message]) =>
          message === 'Exported page with no copy, it has no feature folder'
      )
    ).toEqual([
      [
        'Exported page with no copy, it has no feature folder',
        { journey, commit, page: 'consignor-edit' }
      ]
    ])
  })

  test('refuses the take with one read-failure line when the feature folder of a page outside the flow cannot be read', async () => {
    await fixture.commitToMain({
      changes: [
        {
          path: 'src/server/app/sets/demo-set/journeys/linear/features/dashboard/copy/copy.en.js',
          content: "throw new Error('the copy file is broken')\n"
        }
      ],
      message: 'a copy file that throws'
    })
    const commit = await fixture.shaOfBranch('HEAD')
    const logged = []

    await expect(
      takeWithPagesOutsideTheFlow({
        log: (message, details) => logged.push([message, details])
      })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message: `Can't take ${fixture.journey} at ${commit}: page dashboard cannot be read. the copy file is broken`
    })
    expect(
      logged.filter(([message]) => message === 'Could not read page')
    ).toEqual([
      [
        'Could not read page',
        {
          journey: fixture.journey,
          commit,
          page: 'dashboard',
          err: expect.any(Error)
        }
      ]
    ])
  })
})

describe('working the answers and statuses out from the participant', () => {
  const CHECK_ANSWERS_SLUG = 'check-answers'

  const submitted = ({ slug, formBody, nextSlug }) => ({
    method: 'POST',
    path: pageUrlOf(slug),
    formBody,
    status: 302,
    location: pageUrlOf(nextSlug)
  })

  const dashboardHtmlOf = (participantRow) => `<main>
<h1>Your notifications</h1>
<table class="govuk-table"><tbody>
<tr><td>CHEDP.1</td><td><strong class="govuk-tag govuk-tag--grey">Not started</strong></td></tr>${participantRow}
</tbody></table>
</main>`

  const participantRow =
    '<tr><td>Yes, it has already arrived</td><td><strong class="govuk-tag govuk-tag--green">Completed</strong></td></tr>'

  const checkAnswersHtml =
    '<main><h1>Check your answers</h1><dl class="govuk-summary-list"><div><dt>Arrival</dt><dd>Yes, it has already arrived</dd></div><div><dt>Date</dt><dd>5 January 2027</dd></div></dl></main>'

  const takeAfterAnsweringEveryQuestion = () => {
    fixture.writeRegistry({
      pageAddresses: { dashboard: SUITE_DASHBOARD_PATH }
    })
    suite = recordedSuite({
      walks: [
        {
          test: 'walk-answering',
          loads: [
            { path: SUITE_DASHBOARD_PATH, html: dashboardHtmlOf('') },
            submitted({
              slug: 'arrival-status',
              formBody: 'arrivalStatus=already-arrived',
              nextSlug: 'origin'
            }),
            submitted({
              slug: 'origin',
              formBody: 'originCountry=ES',
              nextSlug: 'arrival-date'
            }),
            submitted({
              slug: 'arrival-date',
              formBody:
                'arrivalDate-day=5&arrivalDate-month=1&arrivalDate-year=2027',
              nextSlug: 'contact-details'
            }),
            submitted({
              slug: 'contact-details',
              formBody: 'contactName=Sam',
              nextSlug: 'transport-mode'
            }),
            submitted({
              slug: 'crossing',
              formBody: 'crossing=road',
              nextSlug: 'transport-mode'
            }),
            { path: pageUrlOf(CHECK_ANSWERS_SLUG), html: checkAnswersHtml },
            {
              path: SUITE_DASHBOARD_PATH,
              html: dashboardHtmlOf(participantRow)
            }
          ]
        }
      ]
    })
    return take()
  }

  const viewOf = (id) =>
    readPrototypeFile(`app/views/${fixture.journey}/${id}.html`)

  test('writes the answers of a page with no feature folder as references to the questions they answer', async () => {
    await takeAfterAnsweringEveryQuestion()

    expect(viewOf(CHECK_ANSWERS_SLUG)).toBe(
      `{% extends "journey-engine/_page.html" %}
{% block pageBody %}
<h1>{{ data.snapshotView.value1 }}</h1><dl class="govuk-summary-list"><div><dt>{{ data.snapshotView.value2 }}</dt><dd>{{ data.snapshotView.answers.arrivalStatus }}</dd></div><div><dt>{{ data.snapshotView.value3 }}</dt><dd>{{ data.snapshotView.answers.arrivalDate }}</dd></div></dl>
{% endblock %}
`
    )
  })

  test('writes the participant status tag of the dashboard as a status reference and keeps the other rows as they were drawn', async () => {
    await takeAfterAnsweringEveryQuestion()

    expect(viewOf('dashboard')).toBe(
      `{% extends "journey-engine/_page.html" %}
{% block pageBody %}

<h1>{{ content.text.title }}</h1>
<table class="govuk-table"><tbody>
<tr><td>{{ data.snapshotView.value1 }}</td><td><strong class="govuk-tag govuk-tag--grey">{{ content.text.statusNotStarted }}</strong></td></tr><tr><td>{{ data.snapshotView.answers.arrivalStatus }}</td><td><strong class="{{ data.snapshotView.statuses.status1.classes }}">{{ data.snapshotView.statuses.status1.text }}</strong></td></tr>
</tbody></table>

{% endblock %}
`
    )
  })

  test('writes the words of the dashboard in its page file, the status word the traces showed included', async () => {
    await takeAfterAnsweringEveryQuestion()

    expect(
      yaml.load(
        readPrototypeFile(
          `content/${fixture.journey}/pages/dashboard.md`
        ).split('---')[1]
      ).text
    ).toEqual({
      title: 'Your notifications',
      statusNotStarted: 'Not started',
      statusComplete: 'Completed'
    })
  })

  describe('a hub with one row', () => {
    const hubHtml = `<main>
<h1>Your notifications</h1>
<ul class="govuk-task-list"><li class="govuk-task-list__item"><div class="govuk-task-list__name-and-hint"><a href="${pageUrlOf('origin')}">Origin</a></div><div class="govuk-task-list__status"><strong class="govuk-tag govuk-tag--grey">Not started</strong></div></li></ul>
</main>`

    const takeHubWithOneRow = () => {
      fixture.writeRegistry({
        pageAddresses: { dashboard: SUITE_DASHBOARD_PATH }
      })
      suite = recordedSuite({
        walks: [
          {
            test: 'walk-hub',
            loads: [{ path: SUITE_DASHBOARD_PATH, html: hubHtml }]
          }
        ]
      })
      return take()
    }

    test('writes the status of the row as a reference to the participant status', async () => {
      await takeHubWithOneRow()

      expect(viewOf('dashboard')).toContain(
        '<div class="govuk-task-list__status"><strong class="{{ data.snapshotView.statuses.status1.classes }}">{{ data.snapshotView.statuses.status1.text }}</strong></div>'
      )
    })

    test('records a hub row status cell for the row', async () => {
      await takeHubWithOneRow()

      expect(
        recordOf().pages.dashboard.statusCells.map(({ name, kind }) => ({
          name,
          kind
        }))
      ).toEqual([{ name: 'status1', kind: 'hubRow' }])
    })
  })

  test('records the status cell of the dashboard with its keys, its sample state and the word of each state worked out', async () => {
    await takeAfterAnsweringEveryQuestion()

    expect(recordOf().pages.dashboard.statusCells).toEqual([
      {
        name: 'status1',
        kind: 'dashboard',
        keys: [
          'arrivalStatus',
          'originCountry',
          'arrivalDate',
          'contact-detailsAnswers',
          'crossing'
        ],
        sampleState: 'complete',
        states: {
          complete: {
            textName: 'statusComplete',
            classes: 'govuk-tag govuk-tag--green'
          }
        }
      }
    ])
  })

  test('lists in the summary the states of a status cell the traces showed no single word for', async () => {
    const summary = await takeAfterAnsweringEveryQuestion()

    expect(summary.statusCellsNotWorkedOut).toEqual([
      {
        page: 'dashboard',
        cell: 'status1',
        states: ['notStarted', 'inProgress']
      }
    ])
  })
})

describe('the reference data and styles of a snapshot', () => {
  const dataPath = (file) => `app/data/${fixture.journey}/${file}`
  const assetPath = (file) => `app/assets/${fixture.journey}/${file}`
  const logoBytes = Buffer.from([137, 80, 78, 71, 255, 0, 1])

  test('writes the stub data files beside the journey, with their exact contents', async () => {
    const summary = await take()

    expect(JSON.parse(readPrototypeFile(dataPath('countries.json')))).toEqual([
      { code: 'FR', name: 'France' },
      { code: 'ES', name: 'Spain' }
    ])
    expect(readPrototypeFile(dataPath('happy-path.json'))).toBe('{}\n')
    expect(summary.referenceLists).toEqual(['countries'])
  })

  test('writes the stylesheet and the image beside the journey', async () => {
    await take()

    expect(readPrototypeFile(assetPath('application.css'))).toBe(
      '.app-banner { margin: 0; }\n'
    )
    expect(
      readFileSync(join(fixture.prototypeDir, assetPath('images/logo.png')))
    ).toEqual(logoBytes)
    expect(recordOf()).toMatchObject({
      referenceLists: { countries: dataPath('countries.json') },
      stylesheet: assetPath('application.css'),
      images: [assetPath('images/logo.png')]
    })
  })

  test('records the blob id of each data and asset file', async () => {
    await take()

    const { files } = recordOf()
    expect({
      [dataPath('countries.json')]: files[dataPath('countries.json')],
      [dataPath('happy-path.json')]: files[dataPath('happy-path.json')],
      [assetPath('application.css')]: files[assetPath('application.css')],
      [assetPath('images/logo.png')]: files[assetPath('images/logo.png')]
    }).toEqual({
      [dataPath('countries.json')]: blobIdOf(
        readFileSync(join(fixture.prototypeDir, dataPath('countries.json')))
      ),
      [dataPath('happy-path.json')]: blobIdOf('{}\n'),
      [assetPath('application.css')]: blobIdOf('.app-banner { margin: 0; }\n'),
      [assetPath('images/logo.png')]: blobIdOf(logoBytes)
    })
  })

  test('refuses the take, naming the journey and the commit, writes nothing and leaves no scratch folder when the reader stops', async () => {
    fixture.remove()
    vi.unstubAllEnvs()
    fixture = await makeSnapshotFixture({ referenceReaderFails: true })
    vi.stubEnv('TMPDIR', fixture.scratchRoot)
    const filesBefore = fixture.prototypeFiles()
    const logged = []

    await expect(
      take({ log: (message, details) => logged.push([message, details]) })
    ).rejects.toThrow(
      `Can't take ${fixture.journey} at ${fixture.firstSha}: the reference data and styles cannot be read. The stand-in reader stops.`
    )

    expect(fixture.prototypeFiles()).toEqual(filesBefore)
    expect(fixture.scratchEntries()).toEqual([])
    expect(
      logged.filter(([message]) => message === 'Could not read reference data')
    ).toEqual([
      [
        'Could not read reference data',
        {
          journey: fixture.journey,
          commit: fixture.firstSha,
          err: expect.objectContaining({
            message: expect.stringContaining('The stand-in reader stops.')
          })
        }
      ]
    ])
  }, 60_000)
})
