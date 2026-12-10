import { z } from 'zod'
import { OK, MISSING_DEP } from '../../constants/exitCodes.js'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { readNightlyRegistry } from '../../nightly/jobs.js'
import { checkNightlyReadiness, readStopFile } from '../../nightly/readiness.js'
import {
  machineTimeZone,
  nightlyWindowAt,
  parseLocalIso
} from '../../nightly/window.js'
import { makeRunAction } from '../_run-action.js'
import { parseOptions } from '../backlog/shared.js'

const checkOptionsSchema = z.object({
  fetch: z.boolean().optional(),
  workspace: z.string().optional()
})

const stoppedOptionsSchema = z.object({
  workspace: z.string().optional()
})

const windowOptionsSchema = z.object({
  at: z.string().optional(),
  margin: z
    .string()
    .regex(/^\d+$/, '--margin must be a whole number of minutes, such as 80')
    .transform(Number)
    .optional(),
  workspace: z.string().optional()
})

const describeJob = ({ name, cron, enabled }) =>
  `  ${name}: ${enabled ? 'on' : 'off'}, cron ${cron}`

/**
 * The plain-text report of `tim nightly check`.
 *
 * @param {{ready: boolean, checks: object[], jobs: object[]}} readiness
 * @returns {string}
 */
export const renderCheckText = ({ ready, checks, jobs }) =>
  [
    ...checks.map(
      ({ name, ok, detail }) => `${name}: ${ok ? 'OK' : 'FAILED'} — ${detail}`
    ),
    ...(jobs.length > 0 ? ['Jobs:', ...jobs.map(describeJob)] : []),
    ready
      ? 'Ready to run the nightly jobs.'
      : 'Not ready. Fix each FAILED line, then run this again.'
  ].join('\n')

/**
 * The plain-text report of `tim nightly stopped`.
 *
 * @param {{stopped: boolean, path: string, reason: string|null}} stop
 * @returns {string}
 */
export const renderStoppedText = ({ stopped, path, reason }) => {
  if (!stopped) return `Not stopped. ${path} is absent.`
  return reason ? `Stopped: ${reason}` : `Stopped. ${path} exists.`
}

const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday'
]

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
]

const describeLocalIso = (localIso) => {
  const [date, time] = localIso.split('T')
  const [year, month, day] = date.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return `${time.slice(0, 5)} on ${WEEKDAY_NAMES[weekday]} ${day} ${MONTH_NAMES[month - 1]} ${year}`
}

const describeMargin = ({ margin, hasMargin }) => {
  if (margin === null) return []
  return [
    hasMargin
      ? `At least ${margin} minutes are left.`
      : `Fewer than ${margin} minutes are left.`
  ]
}

/**
 * The plain-text report of `tim nightly window`.
 *
 * @param {{open: boolean, opensAt: string|null, closesAt: string, minutesLeft: number, margin: number|null, hasMargin: boolean|null}} state
 * @returns {string}
 */
export const renderWindowText = (state) =>
  [
    state.open
      ? `Open. The window closes at ${describeLocalIso(state.closesAt)}, in ${state.minutesLeft} minutes.`
      : `Closed. The window opens at ${describeLocalIso(state.opensAt)}.`,
    ...describeMargin(state)
  ].join('\n')

const registerCheck = (nightly, { timVersion }) =>
  nightly
    .command('check')
    .description(
      'Check that this session is ready to run the nightly jobs unattended: SONAR_TOKEN is set, ANTHROPIC_API_KEY is not, workareas/nightly/STOP is absent, config/nightly-jobs.json is valid, and the workspace and every cloned repo have no uncommitted changes (changes under workareas/ in the workspace do not count). Lists every job with its cron. Checks nothing on GitHub: run gh auth status for that. Exits 0 when ready and 3 when not.'
    )
    .option(
      '--fetch',
      'Fetch origin in the workspace and every cloned repo first'
    )
    .addHelpText(
      'after',
      '\nExamples:\n  tim nightly check\n  tim nightly check --fetch --json'
    )
    .action(
      makeRunAction({
        parseOptions: (opts) => parseOptions(checkOptionsSchema, opts),
        run: (_context, parsed) =>
          checkNightlyReadiness(
            resolveWorkspaceRoot({ explicit: parsed.workspace }),
            { fetch: parsed.fetch === true }
          ),
        renderText: renderCheckText,
        exitCodeForResult: ({ ready }) => (ready ? OK : MISSING_DEP),
        timVersion
      })
    )

const registerStopped = (nightly, { timVersion }) =>
  nightly
    .command('stopped')
    .description(
      'Report whether the nightly kill switch is on: workareas/nightly/STOP exists. Gives the text inside it as the reason. Every nightly job runs this first and stops when it says stopped. Exits 0 either way.'
    )
    .addHelpText(
      'after',
      '\nExamples:\n  tim nightly stopped\n  tim nightly stopped --json'
    )
    .action(
      makeRunAction({
        parseOptions: (opts) => parseOptions(stoppedOptionsSchema, opts),
        run: async (_context, parsed) =>
          readStopFile(resolveWorkspaceRoot({ explicit: parsed.workspace })),
        renderText: renderStoppedText,
        timVersion
      })
    )

const readWindowState = (parsed) => {
  const timeZone = machineTimeZone()
  const now = parsed.at ? parseLocalIso(parsed.at, timeZone) : new Date()
  const { window } = readNightlyRegistry(
    resolveWorkspaceRoot({ explicit: parsed.workspace })
  )
  return nightlyWindowAt({
    window,
    now,
    timeZone,
    margin: parsed.margin ?? null
  })
}

const registerWindow = (nightly, { timVersion }) =>
  nightly
    .command('window')
    .description(
      'Report whether the out-of-hours window in config/nightly-jobs.json is open now, in the local time zone of this machine. Open, it gives when the window closes and the whole minutes left. Closed, it gives when the window next opens and closes. The window opens at its start time and closes at its end time the next morning. With weekends on, it stays open from Friday at its start time to Monday at its end time. Every nightly job asks this rather than reading a clock. Exits 0 whether the window is open or closed.'
    )
    .option(
      '--at <time>',
      'Answer for this local date and time instead of now, such as 2026-12-11T21:00'
    )
    .option(
      '--margin <minutes>',
      'Also say whether at least this many minutes are left (hasMargin in --json)'
    )
    .addHelpText(
      'after',
      '\nExamples:\n  tim nightly window\n  tim nightly window --json --margin 80\n  tim nightly window --at 2026-12-11T21:00 --json'
    )
    .action(
      makeRunAction({
        parseOptions: (opts) => parseOptions(windowOptionsSchema, opts),
        run: async (_context, parsed) => readWindowState(parsed),
        renderText: renderWindowText,
        timVersion
      })
    )

export const register = (program, { timVersion }) => {
  const nightly = program
    .command('nightly')
    .description(
      'Commands for the scheduled nightly maintenance jobs (see .claude/rules/nightly.md)'
    )

  registerCheck(nightly, { timVersion })
  registerStopped(nightly, { timVersion })
  registerWindow(nightly, { timVersion })
}
