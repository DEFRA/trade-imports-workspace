import { z } from 'zod'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { compareJourney } from '../../prototype-page/not-built-yet/compare-journey.js'
import { itemLineOf } from '../../prototype-page/not-built-yet/item-line.js'
import { shortCommitOf } from '../../prototype-page/snapshot/source.js'
import {
  journeyNameSchema,
  parseOptions,
  runAction,
  verboseLogOf
} from './design-prototype.js'

const optionsSchema = z.object({
  journey: journeyNameSchema(
    'Name the journey to list, such as high-risk-plants.'
  )
})

const lastMoveLine = ({ from, to, built, builtDifferently }) =>
  `The last move, ${shortCommitOf(from)} to ${shortCommitOf(to)}, found ${built.length} built and ${builtDifferently.length} built differently.`

const renderNotBuiltYet = ({
  journey,
  commit,
  frontend,
  file,
  items,
  lastMove
}) =>
  [
    `Compared ${journey} with ${frontend} at ${commit}.`,
    items.length === 0
      ? 'Nothing is missing from the real service.'
      : `${items.length} ${items.length === 1 ? 'item' : 'items'} not built yet:`,
    ...items.map(itemLineOf),
    ...(lastMove ? [lastMoveLine(lastMove)] : []),
    `Wrote ${file}.`
  ].join('\n')

export const registerNotBuiltYet = (prototype, { timVersion }) => {
  prototype
    .command('not-built-yet')
    .argument(
      '<journey>',
      'A journey in the design prototype that has a record, such as high-risk-plants'
    )
    .description(
      "Work out what the real service does not have yet for a journey, and write it to snapshots/<journey>/not-built-yet.json beside the journey's record. It compares the journey's pages and views with the files tim wrote when it took or last moved the journey, read by blob id from the prototype's git, and with the real frontend's copy at the recorded commit, fetched with git. Lists every new page, field and option, every changed string, every page or field removed, and every view whose words changed, each with the requirement ids of its real page. A removed field is marked for a person to check. Keeps the last move's Built and Built differently while the journey is still at the commit that move went to."
    )
    .addHelpText(
      'after',
      '\nExample:\n  tim prototype not-built-yet high-risk-plants'
    )
    .action(async function notBuiltYetAction(journey) {
      const globalOpts = this.optsWithGlobals()
      await runAction({
        globalOpts,
        timVersion,
        render: renderNotBuiltYet,
        run: () => {
          const parsed = parseOptions(optionsSchema, { journey })
          return compareJourney({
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
