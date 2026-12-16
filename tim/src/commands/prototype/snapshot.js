import { z } from 'zod'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { OK } from '../../constants/exitCodes.js'
import { TimError } from '../../errors.js'
import { takeSnapshot } from '../../prototype-page/snapshot/take-snapshot.js'
import { jsonEnvelope } from '../envelope.js'
import { emit, reportFailure } from './output.js'
import { verboseLogOf } from './design-prototype.js'

const optionsSchema = z.object({
  journey: z
    .string()
    .trim()
    .regex(
      /^[a-z0-9][a-z0-9-]*$/,
      'Name the real journey to take, such as high-risk-plants.'
    ),
  at: z
    .string()
    .trim()
    .min(1, 'Name a commit after --at, such as --at 5d83352.')
    .optional()
})

const parseSnapshotOptions = (options) => {
  const result = optionsSchema.safeParse(options)
  if (!result.success) {
    throw new TimError('USAGE', result.error.issues[0].message)
  }
  return result.data
}

const notReadLine = ({ page, fields }) =>
  `  ${page}: ${fields.map(({ field, parts }) => `${field ?? 'a field'} (${parts.join(', ')})`).join('; ')}`

const notModelledLine = ({ page, count }) =>
  `  ${page}: ${count} ${count === 1 ? 'rule' : 'rules'}`

const errorStatesLine = ({ page, count, withPicture }) =>
  `  ${page}: ${count} ${count === 1 ? 'error state' : 'error states'}, ${withPicture} with a picture`

const sectionOf = (title, lines) =>
  lines.length > 0 ? ['', `${title}:`, ...lines] : []

const captureLineOf = ({ suitePassed, reused, folder }) =>
  [
    reused ? 'Read the finished capture' : "Ran the frontend's test suite",
    suitePassed ? '' : ' (it failed, so the traces it left were used)',
    `. Traces are in ${folder}.`
  ].join('')

const gapLine = ({ id }) => `  ${id}`

const statusCellLine = ({ page, cell, states }) =>
  `  ${page}: ${cell} (${states.join(', ')})`

const renderSnapshot = (result) =>
  [
    `Took ${result.journey} from ${result.frontend} at ${result.commit} (branch ${result.branch}).`,
    captureLineOf(result.capture),
    `Wrote ${result.pages.length} pages and ${result.files.length} files.`,
    `${result.pagesWithPicture.length} of the pages have a picture from the tests.`,
    ...sectionOf('Pages the tests never reached', result.gaps.map(gapLine)),
    ...sectionOf(
      'Pages laid out from the tests',
      result.pagesLaidOutFromTrace.map((page) => `  ${page}`)
    ),
    ...sectionOf(
      'Pages outside the flow',
      result.pagesOutsideFlow.map((page) => `  ${page}`)
    ),
    ...sectionOf(
      'Status cells with states the tests showed no single word for',
      result.statusCellsNotWorkedOut.map(statusCellLine)
    ),
    ...sectionOf(
      'Pages with fields not read from source',
      result.pagesNotReadFromSource.map(notReadLine)
    ),
    ...sectionOf(
      'Real rules not modelled',
      result.rulesNotModelled.map(notModelledLine)
    ),
    ...sectionOf(
      'Error states the tests showed',
      result.errorStates.map(errorStatesLine)
    ),
    '',
    'Restart npm run dev in the design prototype to mount the new journey.'
  ].join('\n')

export const registerSnapshot = (prototype, { timVersion }) => {
  prototype
    .command('snapshot')
    .argument(
      '<journey>',
      "A real journey in the design prototype's real frontends file, such as high-risk-plants"
    )
    .option(
      '--at <commit>',
      "The commit of the real frontend to take. Without it, the tip of the journey's branch (main when it has none)"
    )
    .description(
      "Take a real journey at a commit and write it into the design prototype as an ordinary content journey, with a record of its source in snapshots/<journey>/snapshot.json. Runs the frontend's own test suite once at the commit, in a scratch copy, through tim capture, and keeps its traces in workareas/prototype-snapshots. Reads the page source from a separate scratch copy that installs nothing, and refuses a journey the design prototype already holds."
    )
    .addHelpText(
      'after',
      '\nA page the tests reached is recorded as seen rendered, and a page that is not a question the engine draws itself is laid out as the real page rendered it, with its words in the page file. On such a page the answers, and the hub and dashboard statuses, follow the participant\'s own answers and show the sample until the first answer; its other text is sample view data. A page they never reached is listed as a gap and recorded as not seen rendered. A page the tests rendered that the flow does not list, such as the hub and the pickers, is written as a custom page after the flow pages, with no next page, and lists the pages it links to; a page with no feature folder keeps its text other than answers as sample view data, and its answers follow the participant. A field or option the template builds in code is marked "not read from source" in the record, and its page is written as a custom page. A copy error the content engine cannot say is recorded as "real rule not modelled", and so is an error message the tests showed that no copy error holds. Each page the tests rendered keeps one picture, the frame of its last load that shows no error summary. Each error state the tests showed is kept, with a picture from the tests under snapshots/<journey>/pictures/ when a frame of its page fits. A finished capture of the commit is read again rather than run again, but only when it ran the same test script and Playwright projects the real frontends file now gives the set. When they differ, or the capture does not record them, the take removes that capture and runs the suite again. A failing suite still gives the traces it left.\n\nExample:\n  tim prototype snapshot high-risk-plants --at 5d8335270bd87ce0c76534c535f340c3576c7b2e'
    )
    .action(async function snapshotAction(journey, opts) {
      const globalOpts = this.optsWithGlobals()
      try {
        const parsed = parseSnapshotOptions({ journey, at: opts.at })
        const result = await takeSnapshot({
          workspaceRoot: resolveWorkspaceRoot({
            explicit: globalOpts.workspace
          }),
          journey: parsed.journey,
          at: parsed.at,
          log: verboseLogOf(globalOpts)
        })
        emit(
          globalOpts.json
            ? JSON.stringify(jsonEnvelope({ ok: true, result, timVersion }))
            : renderSnapshot(result)
        )
        process.exit(OK)
      } catch (error) {
        process.exit(
          reportFailure(error, { json: globalOpts.json, timVersion })
        )
      }
    })
}
