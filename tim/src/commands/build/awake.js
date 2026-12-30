import { resolve } from 'node:path'
import { z } from 'zod'
import { makeRunAction } from '../_run-action.js'
import { parseOptions } from '../backlog/shared.js'
import { holdSystemAwake, releaseSystemAwake } from '../../exec/keep-awake.js'

const DEFAULT_MINUTES = 240
const MAX_MINUTES = 720

const awakeOptionsSchema = z.object({
  file: z.string().trim().min(1, 'Name the file that records the hold.'),
  minutes: z.coerce
    .number({ message: '--minutes must be a number.' })
    .positive('--minutes must be more than 0.')
    .max(MAX_MINUTES, `--minutes must be ${MAX_MINUTES} or fewer.`),
  release: z.boolean()
})

/**
 * The plain-text report of `tim build awake`.
 *
 * @param {{held?: boolean, released?: boolean, until?: string, reason?: string}} result
 * @returns {string}
 */
export const renderAwakeText = (result) => {
  if ('released' in result) {
    return result.released
      ? 'Let the machine sleep again.'
      : 'Nothing was holding the machine awake.'
  }
  return result.held
    ? `Holding the machine awake until ${result.until}, or until you run this again with --release.`
    : result.reason
}

/**
 * `tim build awake`: hold a Mac awake while a stage's checks run.
 *
 * @param {import('commander').Command} build
 * @param {string} timVersion
 */
export const registerAwake = (build, timVersion) =>
  build
    .command('awake')
    .argument(
      '<file>',
      'The file that records the hold, such as a stage’s logs folder plus awake.json'
    )
    .option(
      '--minutes <n>',
      `How long the hold lasts at most if it is never released, up to ${MAX_MINUTES}`,
      String(DEFAULT_MINUTES)
    )
    .option('--release', 'End the hold the file records', false)
    .description(
      'Stop a Mac sleeping while a run of checks goes on, from now until you run it again with --release, or for --minutes at most (caffeinate -s -i -t). A Mac left to sleep freezes the stack and every test running against it. Holding again with the same file ends the earlier hold first. Does nothing on another platform. Exits 0 whatever it finds.'
    )
    .addHelpText(
      'after',
      '\nExamples:\n  tim build awake workareas/shared/my-theme/logs/inc-003-ladder/awake.json --json\n  tim build awake workareas/shared/my-theme/logs/inc-003-ladder/awake.json --release --json'
    )
    .action(
      makeRunAction({
        run: ({ args: [file] }, opts) => {
          const parsed = parseOptions(awakeOptionsSchema, {
            file,
            minutes: opts.minutes,
            release: opts.release === true
          })
          const holdFile = resolve(parsed.file)
          return parsed.release
            ? releaseSystemAwake({ file: holdFile })
            : holdSystemAwake({ file: holdFile, minutes: parsed.minutes })
        },
        renderText: renderAwakeText,
        timVersion
      })
    )
