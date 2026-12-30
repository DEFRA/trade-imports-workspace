import { z } from 'zod'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { itemLineOf } from '../../prototype-page/not-built-yet/item-line.js'
import { workOutRealChanges } from '../../prototype-page/snapshot/real-changes.js'
import {
  behindWords,
  pageItemsOf
} from '../../prototype-page/snapshot/real-changes-report.js'
import { shortCommitOf } from '../../prototype-page/snapshot/source.js'
import {
  journeyNameSchema,
  parseOptions,
  runAction,
  verboseLogOf
} from './design-prototype.js'

const optionsSchema = z.object({
  journey: journeyNameSchema(
    'Name the journey to look at, such as high-risk-plants.'
  )
})

const renderRealChanges = ({
  journey,
  branch,
  recordedCommit,
  tipCommit,
  behind,
  flowChanged,
  unchangedPages,
  pages,
  folder
}) =>
  [
    `Worked out what engineering changed in ${journey} since ${shortCommitOf(recordedCommit)}. The ${branch} branch is at ${shortCommitOf(tipCommit)}.`,
    behindWords({ behind, branch }),
    ...(behind > 0
      ? [
          `The journey's flow ${flowChanged ? 'changed' : 'did not change'}.`,
          `${pages.length} ${pages.length === 1 ? 'page' : 'pages'} changed, ${unchangedPages} unchanged:`,
          ...pages.flatMap((page) => pageItemsOf(page).map(itemLineOf))
        ]
      : ['Nothing has changed.']),
    `Wrote ${folder}. The prototype shows it at /tools/journeys/${journey}/real-changes.`
  ].join('\n')

export const registerRealChanges = (prototype, { timVersion }) => {
  prototype
    .command('real-changes')
    .argument(
      '<journey>',
      'A journey in the design prototype that has a record, such as high-risk-plants'
    )
    .description(
      "Work out what engineering changed in a journey's real frontend since the journey's recorded commit, without moving anything. Compares the journey as tim wrote it at the recorded commit with a fresh snapshot at the tip of the set's branch, page by page, and counts how many commits the tip has that the recorded commit does not. Keeps the result in snapshots/<journey>/real-changes/ beside the journey's record, replacing an earlier one: its data, its text, and the old and new picture of each page it reports. The journey's page on the prototype shows how far behind it is, and its real-changes page shows each changed page with both pictures. A journey that is not behind takes no snapshot and gets a report with no pages. Writes nothing else and commits nothing. Before it writes anything it refuses a journey with no record, a set with no capture settings, a branch tip it cannot fetch and a recorded commit that neither the clone nor origin has."
    )
    .addHelpText(
      'after',
      '\nExample:\n  tim prototype real-changes high-risk-plants'
    )
    .action(async function realChangesAction(journey) {
      const globalOpts = this.optsWithGlobals()
      await runAction({
        globalOpts,
        timVersion,
        render: renderRealChanges,
        run: () => {
          const parsed = parseOptions(optionsSchema, { journey })
          return workOutRealChanges({
            workspaceRoot: resolveWorkspaceRoot({
              explicit: globalOpts.workspace
            }),
            journey: parsed.journey,
            log: verboseLogOf(globalOpts)
          })
        }
      })
    })
}
