import { describe, test, expect } from 'vitest'
import { existsSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ERROR, MISSING_DEP, OK, USAGE } from '../../constants/exitCodes.js'
import { envelopeOf, runTimInWorkspace } from '../../test-support/tim-cli.js'
import {
  createNightlyWorkspace,
  writeStopFile,
  writeWorkspaceFile
} from '../../test-support/nightly-workspace.js'
import {
  renderCheckText,
  renderSetAsideRunText,
  renderStoppedText,
  renderWindowText
} from './index.js'

const readyEnv = {
  SONAR_TOKEN: 'sonar-test-token',
  ANTHROPIC_API_KEY: '',
  TMUX: '',
  STY: ''
}

describe('tim nightly check', () => {
  test('Should exit 0 with ready true when every check passes in a session outside tmux and screen', async () => {
    const root = await createNightlyWorkspace()

    const run = await runTimInWorkspace(root, ['nightly', 'check', '--json'], {
      env: readyEnv
    })

    expect(run.exitCode).toBe(OK)
    expect(envelopeOf(run).result.ready).toBe(true)
  })

  test('Should exit 3 with ready false when the workspace has changes', async () => {
    const root = await createNightlyWorkspace()
    writeFileSync(join(root, 'notes.txt'), 'draft\n')

    const run = await runTimInWorkspace(root, ['nightly', 'check', '--json'], {
      env: readyEnv
    })

    expect(run.exitCode).toBe(MISSING_DEP)
    expect(envelopeOf(run).result.ready).toBe(false)
  })
})

describe('tim nightly stopped', () => {
  test('Should report the reason in the stop file and exit 0', async () => {
    const root = await createNightlyWorkspace()
    writeStopFile(root, 'Holding while main is red')

    const run = await runTimInWorkspace(root, ['nightly', 'stopped', '--json'])

    expect(run.exitCode).toBe(OK)
    expect(envelopeOf(run).result).toEqual({
      stopped: true,
      path: join(root, 'workareas', 'nightly', 'STOP'),
      reason: 'Holding while main is red'
    })
  })
})

describe('tim nightly window', () => {
  const londonEnv = { TZ: 'Europe/London' }

  test('Should report the weekend window open from Friday evening with the margin and exit 0', async () => {
    const root = await createNightlyWorkspace()

    const run = await runTimInWorkspace(
      root,
      [
        'nightly',
        'window',
        '--json',
        '--at',
        '2026-12-11T21:00',
        '--margin',
        '40'
      ],
      { env: londonEnv }
    )

    expect(run.exitCode).toBe(OK)
    expect(envelopeOf(run)).toEqual(
      expect.objectContaining({
        ok: true,
        result: {
          open: true,
          now: '2026-12-11T21:00:00+00:00',
          openedAt: '2026-12-11T21:00:00+00:00',
          opensAt: null,
          closesAt: '2026-12-14T07:00:00+00:00',
          minutesLeft: 3480,
          margin: 40,
          hasMargin: true,
          digestDate: '2026-12-14',
          timeZone: 'Europe/London',
          window: { start: '21:00', end: '07:00', weekends: true }
        }
      })
    )
  })

  test('Should report the window closed on a weekday afternoon and still exit 0', async () => {
    const root = await createNightlyWorkspace()

    const run = await runTimInWorkspace(
      root,
      ['nightly', 'window', '--at', '2026-12-08T14:00'],
      { env: londonEnv }
    )

    expect(run.exitCode).toBe(OK)
    expect(run.stdout).toBe(
      'Closed. The window opens at 21:00 on Tuesday 8 December 2026.'
    )
  })

  test('Should exit 2 when --at is not a date and time', async () => {
    const root = await createNightlyWorkspace()

    const run = await runTimInWorkspace(
      root,
      ['nightly', 'window', '--json', '--at', 'tonight'],
      { env: londonEnv }
    )

    expect(run.exitCode).toBe(USAGE)
    expect(envelopeOf(run).ok).toBe(false)
  })

  test('Should exit 2 when --margin is not a whole number', async () => {
    const root = await createNightlyWorkspace()

    const run = await runTimInWorkspace(root, [
      'nightly',
      'window',
      '--margin',
      'forty'
    ])

    expect(run.exitCode).toBe(USAGE)
    expect(run.stderr).toContain(
      '--margin must be a whole number of minutes, such as 80'
    )
  })
})

describe('#renderWindowText', () => {
  test('Should say when an open window closes, the minutes left and the margin', () => {
    const text = renderWindowText({
      open: true,
      opensAt: null,
      closesAt: '2026-12-14T07:00:00+00:00',
      minutesLeft: 39,
      margin: 40,
      hasMargin: false
    })

    expect(text).toBe(
      [
        'Open. The window closes at 07:00 on Monday 14 December 2026, in 39 minutes.',
        'Fewer than 40 minutes are left.'
      ].join('\n')
    )
  })

  test('Should say at least the margin is left when it is', () => {
    const text = renderWindowText({
      open: true,
      opensAt: null,
      closesAt: '2026-12-09T07:00:00+00:00',
      minutesLeft: 465,
      margin: 40,
      hasMargin: true
    })

    expect(text).toBe(
      [
        'Open. The window closes at 07:00 on Wednesday 9 December 2026, in 465 minutes.',
        'At least 40 minutes are left.'
      ].join('\n')
    )
  })
})

describe('#renderCheckText', () => {
  test('Should print each check, each job and the verdict', () => {
    const text = renderCheckText({
      ready: false,
      checks: [
        { name: 'sonar-token', ok: true, detail: 'SONAR_TOKEN is set' },
        {
          name: 'stop-file',
          ok: false,
          detail: 'workareas/nightly/STOP exists'
        }
      ],
      jobs: [{ name: 'digest', cron: '13 7 * * 1-5', enabled: false }]
    })

    expect(text).toBe(
      [
        'sonar-token: OK — SONAR_TOKEN is set',
        'stop-file: FAILED — workareas/nightly/STOP exists',
        'Jobs:',
        '  digest: off, cron 13 7 * * 1-5',
        'Not ready. Fix each FAILED line, then run this again.'
      ].join('\n')
    )
  })
})

describe('#renderStoppedText', () => {
  test('Should say not stopped when the file is absent', () => {
    expect(
      renderStoppedText({
        stopped: false,
        path: '/w/workareas/nightly/STOP',
        reason: null
      })
    ).toBe('Not stopped. /w/workareas/nightly/STOP is absent.')
  })

  test('Should give the reason when the file has one', () => {
    expect(
      renderStoppedText({ stopped: true, path: '/w/STOP', reason: 'Paused' })
    ).toBe('Stopped: Paused')
  })
})

describe('tim nightly set-aside-run', () => {
  const runId = 'EUDPA-802-cssnano-10.0.0'
  const repo = 'trade-imports-ins-administration'
  const runFolder = join('workareas', 'npm-upgrades', runId)
  const parkedFolder = join(
    'workareas',
    'npm-upgrades',
    `${runId}.parked-2026-12-15`
  )

  const setAsideRun = (root, parkedOn = '2026-12-15') =>
    runTimInWorkspace(root, [
      'nightly',
      'set-aside-run',
      '--run-id',
      runId,
      '--parked-on',
      parkedOn,
      '--repo',
      repo,
      '--json'
    ])

  test("Should move the repo's folder aside and exit 0", async () => {
    const root = await createNightlyWorkspace()
    writeWorkspaceFile(root, join(runFolder, repo, 'packages.json'), '{}')

    const run = await setAsideRun(root)

    expect({ exitCode: run.exitCode, result: envelopeOf(run).result }).toEqual({
      exitCode: OK,
      result: {
        runId,
        repos: [repo],
        moved: [{ from: join(runFolder, repo), to: join(parkedFolder, repo) }]
      }
    })
  })

  test('Should exit 0 with nothing moved when the repo has no state', async () => {
    const root = await createNightlyWorkspace()

    const run = await setAsideRun(root)

    expect({ exitCode: run.exitCode, result: envelopeOf(run).result }).toEqual({
      exitCode: OK,
      result: { runId, repos: [repo], moved: [] }
    })
  })

  test('Should exit 1, moving nothing, when the parked name is taken', async () => {
    const root = await createNightlyWorkspace()
    writeWorkspaceFile(root, join(runFolder, repo, 'packages.json'), '{}')
    writeWorkspaceFile(root, join(parkedFolder, repo, 'packages.json'), '{}')

    const run = await setAsideRun(root)

    expect({
      exitCode: run.exitCode,
      ok: envelopeOf(run).ok,
      message: envelopeOf(run).errors[0].message,
      sourceKept: existsSync(join(root, runFolder, repo, 'packages.json'))
    }).toEqual({
      exitCode: ERROR,
      ok: false,
      message: `${join(parkedFolder, repo)} already exists, so the repo's state cannot be set aside there. Look at both folders and remove the one you do not need.`,
      sourceKept: true
    })
  })

  test('Should exit 2 when --parked-on is not a date', async () => {
    const root = await createNightlyWorkspace()

    const run = await setAsideRun(root, 'yesterday')

    expect(run.exitCode).toBe(USAGE)
  })
})

describe('#renderSetAsideRunText', () => {
  test('Should name each folder moved', () => {
    expect(
      renderSetAsideRunText({
        runId: 'EUDPA-802-a-1.0.0',
        repos: ['trade-imports-a'],
        moved: [
          {
            from: 'w/EUDPA-802-a-1.0.0',
            to: 'w/EUDPA-802-a-1.0.0.parked-2026-12-15'
          }
        ]
      })
    ).toBe(
      'Moved w/EUDPA-802-a-1.0.0 to w/EUDPA-802-a-1.0.0.parked-2026-12-15.'
    )
  })

  test('Should say so when there is nothing to move', () => {
    expect(
      renderSetAsideRunText({
        runId: 'EUDPA-802-a-1.0.0',
        repos: ['trade-imports-a', 'trade-imports-b'],
        moved: []
      })
    ).toBe(
      'EUDPA-802-a-1.0.0 has no state to set aside for trade-imports-a, trade-imports-b.'
    )
  })
})
