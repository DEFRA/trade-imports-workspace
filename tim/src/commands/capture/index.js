import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { OK } from '../../constants/exitCodes.js'
import { jsonEnvelope, exitCodeFor, errorPayloadFor } from '../envelope.js'
import { runCapture } from '../../capture/run.js'
import { parseCaptureOptions } from './options.js'

const emit = (text) => process.stdout.write(`${text}\n`)
const emitError = (text) => process.stderr.write(`${text}\n`)

const GAP = 2
const REACHED_WIDTH = 'reached'.length + GAP

const pad = (text, width) => String(text).padEnd(width)

const widthOf = (heading, values) =>
  Math.max(heading.length, ...values.map((value) => value.length)) + GAP

const renderTable = (pages) => {
  const sectionWidth = widthOf(
    'section',
    pages.map(({ section }) => section)
  )
  const idWidth = widthOf(
    'page',
    pages.map(({ id }) => id)
  )
  const row = (reached, section, id, slug) =>
    `  ${pad(reached, REACHED_WIDTH)}${pad(section, sectionWidth)}${pad(id, idWidth)}${slug}`.trimEnd()
  return [
    row('reached', 'section', 'page', 'slug'),
    ...pages.map(({ reached, section, id, slug }) =>
      row(reached ? 'yes' : 'NO', section, id, slug)
    )
  ]
}

const plural = (count, noun) => `${count} ${noun}${count === 1 ? '' : 's'}`

const gapLine = ({ gaps, pageCount }) =>
  gaps.length === 0
    ? 'The suite reached every page.'
    : `${gaps.length} of ${pageCount} pages not reached. Write specs for: ${gaps.map(({ id }) => id).join(', ')}.`

/**
 * The plain-text report of `tim capture`.
 *
 * @param {object} outcome
 * @returns {string}
 */
export const renderCaptureText = ({
  app,
  sha,
  captureDir,
  suite,
  traces,
  pages,
  gaps,
  pageCount
}) =>
  [
    `Captured ${app} at ${sha.slice(0, 12)}. The FIT suite ${suite.passed ? 'passed' : `failed — it exited ${suite.exitCode}`}.`,
    `${plural(traces.length, 'trace')} in ${captureDir}.`,
    ...renderTable(pages),
    gapLine({ gaps, pageCount })
  ].join('\n')

export const register = (program, { timVersion }) => {
  program
    .command('capture')
    .argument(
      '<workarea>',
      'The workarea under workareas/, such as shared/my-programme'
    )
    .requiredOption('--app <name>', 'The app in capture.json to capture')
    .option(
      '--commit <sha>',
      "Capture this commit of the app's repo, run from a copy tim extracts and removes afterwards"
    )
    .option(
      '--base-url <url>',
      'Open every page on this address, such as a proxy in front of the app (needs --commit)'
    )
    .option(
      '--no-web-server',
      "Do not start the repo's own web server (needs --commit and --base-url)"
    )
    .option(
      '--storage-state <file>',
      'A Playwright storage state file, such as a saved password cookie (needs --commit)'
    )
    .description(
      "Run an app's own FIT suite with tracing on, keep the traces under the workarea, and say which of the journey's pages the suite reached. The pages it did not reach are the ones still needing a spec."
    )
    .addHelpText(
      'after',
      '\nExamples:\n  tim capture shared/my-programme --app animals-frontend --json\n  tim capture shared/my-programme --app plants-frontend --commit <sha> --base-url http://localhost:3059 --no-web-server --storage-state password.json'
    )
    .action(async function captureAction(workarea, opts) {
      const globalOpts = this.optsWithGlobals()
      try {
        const parsed = parseCaptureOptions({
          workarea,
          app: opts.app,
          commit: opts.commit,
          baseUrl: opts.baseUrl,
          webServer: opts.webServer,
          storageState: opts.storageState
        })
        const workspaceRoot = resolveWorkspaceRoot({
          explicit: globalOpts.workspace
        })
        const result = await runCapture({ workspaceRoot, ...parsed })
        emit(
          globalOpts.json
            ? JSON.stringify(jsonEnvelope({ ok: true, result, timVersion }))
            : renderCaptureText(result)
        )
        process.exit(OK)
      } catch (error) {
        if (globalOpts.json) {
          emit(
            JSON.stringify(
              jsonEnvelope({
                ok: false,
                error: errorPayloadFor(error),
                timVersion
              })
            )
          )
        } else {
          emitError(error.message ?? String(error))
        }
        process.exit(exitCodeFor(error))
      }
    })
}
