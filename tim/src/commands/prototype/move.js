import { z } from 'zod'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { moveJourney } from '../../prototype-page/snapshot/move-journey.js'
import { shortCommitOf } from '../../prototype-page/snapshot/source.js'
import {
  journeyNameSchema,
  parseOptions,
  runAction,
  verboseLogOf
} from './design-prototype.js'

const optionsSchema = z.object({
  journey: journeyNameSchema(
    'Name the journey to move, such as high-risk-plants.'
  ),
  to: z.string().trim().min(1, 'Name the commit to move onto.').optional()
})

const renderMove = ({ journey, from, to, commit, pages, clashes }) =>
  [
    `Moved ${journey} from ${shortCommitOf(from)} to ${shortCommitOf(to)} in one commit, ${shortCommitOf(commit)}.`,
    `Pages: ${pages.takenNew} took the new page, ${pages.keptDesigner} stayed as you left them, ${pages.merged} merged, ${pages.added} added, ${pages.removed} removed, ${pages.unchanged} unchanged.`,
    `Clashes, your version kept: ${clashes}.`,
    '',
    'To undo it, run git revert -m 1 HEAD in the design prototype.',
    'The Not built yet list still names the old commit. Run tim prototype not-built-yet to work it out again.'
  ].join('\n')

export const registerMove = (prototype, { timVersion }) => {
  prototype
    .command('move')
    .argument(
      '<journey>',
      'A journey in the design prototype that has a record, such as high-risk-plants'
    )
    .option(
      '--to <commit>',
      "The real frontend's commit to move onto. The set's branch tip when left out"
    )
    .description(
      "Move a journey onto a newer commit of its real frontend. Takes a fresh snapshot at that commit and merges it with the journey page by page and string by string: a page you did not change takes the new one, a page only you changed stays as you left it, and where both changed different strings the new ones are taken and yours kept. Writes the journey and its record in one commit, which git can undo. Before it writes anything it refuses a journey with no record, a design prototype that is not a git checkout, changes not committed in the journey's folders, staged changes, a set with no capture settings, a commit it cannot find, and the commit the journey is already at."
    )
    .addHelpText(
      'after',
      '\nExample:\n  tim prototype move high-risk-plants --to 1a2b3c4'
    )
    .action(async function moveAction(journey, options) {
      const globalOpts = this.optsWithGlobals()
      await runAction({
        globalOpts,
        timVersion,
        render: renderMove,
        run: () => {
          const parsed = parseOptions(optionsSchema, {
            journey,
            to: options.to
          })
          return moveJourney({
            workspaceRoot: resolveWorkspaceRoot({
              explicit: globalOpts.workspace
            }),
            journey: parsed.journey,
            to: parsed.to,
            log: verboseLogOf(globalOpts)
          })
        }
      })
    })
}
