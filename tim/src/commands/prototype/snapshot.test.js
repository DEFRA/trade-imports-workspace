import { execa } from 'execa'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as yaml from 'js-yaml'
import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import {
  pageUrlOf,
  SUITE_DASHBOARD_PATH
} from '../../test-support/recorded-suite.js'
import {
  makeSnapshotFixture,
  SNAPSHOT_SET_NAME
} from '../../test-support/snapshot-fixture.js'

const here = dirname(fileURLToPath(import.meta.url))
const cliPath = join(here, '..', '..', 'cli.js')

let fixture

beforeEach(async () => {
  fixture = await makeSnapshotFixture()
})
afterEach(() => fixture.remove())

const snapshot = (args, { json = true, reject = false } = {}) =>
  execa(
    'node',
    [
      cliPath,
      'prototype',
      'snapshot',
      ...args,
      ...(json ? ['--json'] : []),
      '--workspace',
      fixture.root
    ],
    {
      reject,
      env: { TIM_NO_AUTO_PULL: '1', TMPDIR: fixture.scratchRoot }
    }
  )

const resultOf = (run) => JSON.parse(run.stdout.trim())

const readPrototypeFile = (path) =>
  readFileSync(join(fixture.prototypeDir, path), 'utf8')

const frontMatterOf = (pagePath) =>
  yaml.load(readPrototypeFile(pagePath).split('---\n')[1])

const journeyYaml = () =>
  yaml.load(readPrototypeFile(`content/${fixture.journey}/journey.yaml`))

const recordOf = () =>
  JSON.parse(readPrototypeFile(`snapshots/${fixture.journey}/snapshot.json`))

describe('tim prototype snapshot --help', () => {
  test('lists the commit option and an example', async () => {
    const { stdout } = await execa('node', [
      cliPath,
      'prototype',
      'snapshot',
      '--help'
    ])

    expect(stdout).toContain('--at <commit>')
    expect(stdout).toContain('Example:')
  })

  test('says it runs the frontend test suite once through tim capture', async () => {
    const { stdout } = await execa('node', [
      cliPath,
      'prototype',
      'snapshot',
      '--help'
    ])

    expect(stdout.replace(/\s+/g, ' ')).toContain(
      "Runs the frontend's own test suite once at the commit, in a scratch copy, through tim capture"
    )
  })
})

describe('tim prototype snapshot', () => {
  test('writes one page per real page in the real order, with the flow between them', async () => {
    const run = await snapshot([fixture.journey])

    expect(run.exitCode).toBe(0)
    const journey = journeyYaml()
    expect(journey).toMatchObject({
      id: 'demo-set',
      name: SNAPSHOT_SET_NAME,
      start: 'arrival-status',
      homepage: {
        family: 'other',
        status: 'in-design',
        title: SNAPSHOT_SET_NAME
      }
    })
    expect(journey.pages).toEqual([
      {
        id: 'arrival-status',
        type: 'radios',
        field: 'arrivalStatus',
        next: 'origin'
      },
      {
        id: 'origin',
        type: 'select',
        field: 'originCountry',
        next: 'arrival-date'
      },
      {
        id: 'arrival-date',
        type: 'date',
        field: 'arrivalDate',
        next: 'contact-details'
      },
      {
        id: 'contact-details',
        type: 'form',
        sessionKey: 'contact-detailsAnswers',
        next: 'transport-mode'
      },
      {
        id: 'transport-mode',
        type: 'custom',
        template: 'demo-set/transport-mode',
        links: [{ goto: 'crossing', text: 'Continue' }],
        next: 'crossing'
      },
      { id: 'crossing', type: 'radios', field: 'crossing' }
    ])
  })

  test('writes each page file with its heading, options, button, rules and errors', async () => {
    await snapshot([fixture.journey])

    const arrivalStatus = frontMatterOf(
      'content/demo-set/pages/arrival-status.md'
    )
    expect(arrivalStatus).toEqual({
      type: 'radios',
      button: 'Continue',
      field: 'arrivalStatus',
      errors: { required: 'Select whether the consignment has arrived' },
      options: [
        { label: 'Yes, it has already arrived', value: 'already-arrived' },
        { label: 'No, it has not arrived yet', value: 'not-yet-arrived' }
      ]
    })
    expect(
      readPrototypeFile('content/demo-set/pages/arrival-status.md')
    ).toContain('# Has the consignment arrived in Great Britain?')
    const arrivalDate = frontMatterOf('content/demo-set/pages/arrival-date.md')
    expect(arrivalDate).toEqual({
      type: 'date',
      button: 'Continue',
      field: 'arrivalDate',
      hint: 'For example, 27 3 2026',
      component: 'govukDateInput',
      errors: {
        required: 'Enter the arrival date',
        invalid: 'The arrival date must be a real date'
      }
    })
    const contactDetails = frontMatterOf(
      'content/demo-set/pages/contact-details.md'
    )
    expect(contactDetails.fields).toEqual([
      {
        name: 'contactName',
        label: 'Your name',
        errors: { required: 'Enter your name' }
      },
      {
        name: 'contactEmail',
        label: 'Your email address',
        type: 'email',
        errors: {
          required: 'Enter your email address',
          format: 'Enter an email address in the right format'
        }
      },
      {
        name: 'notes',
        label: 'Anything else we should know',
        optional: true,
        type: 'textarea',
        maxLength: 200,
        errors: { tooLong: 'Notes must be 200 characters or fewer' }
      }
    ])
  })

  test('writes a view for a page the tests never rendered whose options are built in code and marks its items not read', async () => {
    const run = await snapshot([fixture.journey])

    expect(
      readPrototypeFile('app/views/demo-set/transport-mode.html')
    ).toContain('govukRadios')
    expect(resultOf(run).result.pagesNotReadFromSource).toEqual([
      {
        page: 'transport-mode',
        fields: [{ field: 'transportMode', parts: ['items', 'hint'] }]
      }
    ])
    expect(recordOf().pages['transport-mode']).toMatchObject({
      seenRendered: false,
      fieldsNotRead: [{ field: 'transportMode', parts: ['items', 'hint'] }]
    })
  })

  test('records the source, each page with its copy file, copy keys and requirement ids, and the rules not modelled', async () => {
    await snapshot([fixture.journey])

    const record = recordOf()
    expect(record.source).toEqual({
      frontend: 'plants',
      cloneUrl: 'https://github.com/DEFRA/trade-imports-plants-frontend.git',
      set: 'demo-set',
      commit: fixture.firstSha,
      branch: 'main',
      takenAt: expect.stringMatching(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/
      )
    })
    expect(record.pages['arrival-status']).toMatchObject({
      realPageId: 'arrival-status',
      copyFile:
        'src/server/app/sets/demo-set/journeys/linear/features/arrival-status/copy/copy.en.js',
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
      strings: expect.arrayContaining([
        { where: 'heading', copyKey: 'title' },
        { where: 'arrivalStatus error required', copyKey: 'arrivalStatus' }
      ])
    })
    expect(record.pages['arrival-date'].rulesNotModelled).toEqual([
      {
        copyKey: 'arrivalDate.inFuture',
        message: 'The arrival date must not be in the future'
      },
      {
        copyKey: 'placeOfLandingNoLongerAvailable',
        message: 'Choose another place of landing'
      }
    ])
    expect(record.pages['crossing'].strings).toEqual(
      expect.arrayContaining([
        { where: 'crossing option road', copyKey: 'crossing.road' }
      ])
    )
  })

  test('holds the git blob id of every file it wrote, and of nothing else', async () => {
    await snapshot([fixture.journey])

    const { files } = recordOf()
    expect(Object.keys(files).sort()).toEqual(
      fixture
        .prototypeFiles()
        .map((path) => path.replace(/^\//, ''))
        .filter((path) => !path.startsWith('snapshots/'))
        .filter((path) => !path.startsWith('app/config/'))
        .sort()
    )
    for (const [path, blobId] of Object.entries(files)) {
      const { stdout } = await execa('git', [
        'hash-object',
        join(fixture.prototypeDir, path)
      ])
      expect(blobId).toBe(stdout.trim())
    }
  })

  test('runs the frontend suite at the commit, keeps its traces and records the capture', async () => {
    await snapshot([fixture.journey])

    const captureDir = fixture.captureDirOf(fixture.firstSha)
    expect({
      manifest: JSON.parse(
        readFileSync(join(captureDir, 'manifest.json'), 'utf8')
      ),
      capture: recordOf().capture,
      scratch: fixture.scratchEntries()
    }).toEqual({
      manifest: expect.objectContaining({
        sha: fixture.firstSha,
        suite: expect.objectContaining({ passed: true }),
        traces: [{ file: 'walk-one.zip', test: 'walk-one' }]
      }),
      capture: expect.objectContaining({
        commit: fixture.firstSha,
        folder: `workareas/prototype-snapshots/traces/${fixture.journey}/${fixture.firstSha}`,
        suitePassed: true
      }),
      scratch: []
    })
  }, 60_000)

  test('reads the tip of main when no commit is named', async () => {
    const tip = await fixture.commitToBranch('main', 'a later commit')

    await snapshot([fixture.journey])

    expect(recordOf().source).toMatchObject({ commit: tip, branch: 'main' })
  })

  test("reads the tip of the registry's branch when the set has one", async () => {
    fixture.writeRegistry({ branch: 'design' })
    const tip = await fixture.commitToBranch('design', 'a design commit')

    await snapshot([fixture.journey])

    expect(recordOf().source).toMatchObject({ commit: tip, branch: 'design' })
  })

  test('reads a named commit and records its full sha', async () => {
    await fixture.commitToBranch('main', 'a later commit')

    await snapshot([fixture.journey, '--at', fixture.firstSha.slice(0, 7)])

    expect(recordOf().source.commit).toBe(fixture.firstSha)
  })

  test('removes its scratch copy of the frontend after a take', async () => {
    await snapshot([fixture.journey])

    expect(fixture.scratchEntries()).toEqual([])
  })
})

describe('tim prototype snapshot refusals', () => {
  const refusalOf = (run) => resultOf(run).errors[0]

  test('refuses a name that is not a real journey, listing the ones it can take', async () => {
    const run = await snapshot(['no-such-journey'])

    expect(run.exitCode).toBe(2)
    expect(refusalOf(run)).toEqual({
      code: 'USAGE',
      message:
        'no-such-journey is not a real journey the design prototype can take a snapshot of. Use one of: demo-set.'
    })
    expect(fixture.prototypeFiles()).toEqual([
      '/app/config/real-frontends.json'
    ])
  })

  test('refuses a journey the design prototype already holds and writes nothing more', async () => {
    await snapshot([fixture.journey])
    const before = fixture.prototypeFiles()

    const run = await snapshot([fixture.journey])

    expect(run.exitCode).toBe(2)
    expect(refusalOf(run).message).toBe(
      'The design prototype already holds demo-set: content/demo-set and snapshots/demo-set exists. Nothing was written.'
    )
    expect(fixture.prototypeFiles()).toEqual(before)
  })

  test('refuses a commit neither the clone nor origin has, and removes nothing it did not write', async () => {
    const run = await snapshot([fixture.journey, '--at', 'f'.repeat(40)])

    expect(run.exitCode).toBe(2)
    expect(refusalOf(run).code).toBe('NOT_FOUND')
    expect(refusalOf(run).message).toBe(
      `Can't take demo-set at ${'f'.repeat(40)} from plants: the clone has no such commit, and origin has none.`
    )
    expect(fixture.prototypeFiles()).toEqual([
      '/app/config/real-frontends.json'
    ])
    expect(fixture.scratchEntries()).toEqual([])
  })

  test('refuses a page that cannot be imported without installing the frontend, naming the page, and writes nothing', async () => {
    await fixture.commitToMain({
      path: 'src/server/app/sets/demo-set/journeys/linear/features/origin/page.js',
      content:
        "import 'a-package-that-is-not-installed'\nexport const originPage = { id: 'origin', slug: 'origin' }\n",
      message: 'a page that needs a package'
    })

    const run = await snapshot([fixture.journey])

    expect(run.exitCode).toBe(2)
    expect(refusalOf(run).message).toContain(
      'page origin cannot be read without installing the frontend.'
    )
    expect(fixture.prototypeFiles()).toEqual([
      '/app/config/real-frontends.json'
    ])
    expect(fixture.scratchEntries()).toEqual([])
  })
})

describe('tim prototype snapshot output', () => {
  test('lists the error states the tests showed for each page, with how many have a picture, and the message no copy error holds as a rule', async () => {
    fixture.remove()
    fixture = await makeSnapshotFixture({
      walk: {
        page: 'page@one',
        loads: [
          {
            path: '/demo-set/notifications/J-1/arrival-status',
            html: '<main><h1>Has the consignment arrived in Great Britain?</h1></main>',
            time: 1
          },
          {
            path: '/demo-set/notifications/J-1/arrival-status',
            method: 'POST',
            html: '<main><div class="govuk-error-summary"><ul class="govuk-error-summary__list"><li>Choose an answer we hold no copy for</li></ul></div></main>',
            time: 10
          }
        ],
        frames: [{ time: 11, image: 'picture' }]
      }
    })

    const { stdout } = await snapshot([fixture.journey], {
      json: false,
      reject: true
    })

    expect(stdout).toContain(
      'Error states the tests showed:\n  arrival-status: 1 error state, 1 with a picture'
    )
    expect(stdout).toContain('  arrival-status: 1 rule')
  })
})

const takeSnapshotWithDashboardAndLoads = async (loads) => {
  fixture.remove()
  fixture = await makeSnapshotFixture({ walk: { loads } })
  fixture.writeRegistry({
    pageAddresses: { dashboard: SUITE_DASHBOARD_PATH }
  })
  const { stdout } = await snapshot([fixture.journey], {
    json: false,
    reject: true
  })
  return stdout
}

describe('tim prototype snapshot pages outside the flow', () => {
  test('lists the pages the tests rendered that the flow does not list', async () => {
    const stdout = await takeSnapshotWithDashboardAndLoads([
      {
        path: SUITE_DASHBOARD_PATH,
        html: '<main><h1>Your notifications</h1></main>'
      },
      {
        path: pageUrlOf('consignor-edit'),
        html: '<main><h1>Edit consignor</h1></main>'
      }
    ])

    expect(stdout).toContain(
      'Pages outside the flow:\n  dashboard\n  consignor-edit\n'
    )
  })
})

describe('tim prototype snapshot status cells', () => {
  test('lists the status cells whose states the tests showed no single word for', async () => {
    const stdout = await takeSnapshotWithDashboardAndLoads([
      {
        path: pageUrlOf('arrival-status'),
        method: 'POST',
        formBody: 'arrivalStatus=already-arrived',
        status: 302,
        location: pageUrlOf('origin')
      },
      {
        path: SUITE_DASHBOARD_PATH,
        html: '<main><h1>Your notifications</h1><table><tbody><tr><td>Yes, it has already arrived</td><td><strong class="govuk-tag">Completed</strong></td></tr></tbody></table></main>'
      }
    ])

    expect(stdout).toContain(
      'Status cells with states the tests showed no single word for:\n  dashboard: status1 (notStarted, complete)\n'
    )
  })
})
