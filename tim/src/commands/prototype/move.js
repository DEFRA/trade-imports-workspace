import { z } from 'zod'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { moveJourney } from '../../prototype-page/snapshot/move-journey.js'
import { clashWords } from '../../prototype-page/pin-bump-report.js'
import { shortCommitOf } from '../../prototype-page/snapshot/source.js'
import {
  journeyNameSchema,
  parseOptions,
  runAction,
  verboseLogOf
} from './design-prototype.js'
import { takeTheirsCommandOf } from '../../prototype-page/take-theirs-command.js'

const optionsSchema = z.object({
  journey: journeyNameSchema(
    'Name the journey to move, such as high-risk-plants.'
  ),
  to: z.string().trim().min(1, 'Name the commit to move onto.').optional()
})

const clashLines = ({ journey, clash }) => {
  const command = takeTheirsCommandOf({ journey, clash })
  return [
    `  - ${clashWords(clash)}`,
    ...(command
      ? [
          '    Keep mine: nothing to run, your version is already in place.',
          `    Take theirs: ${command}`
        ]
      : [])
  ]
}

const clashListing = ({ journey, clashes }) => {
  if (clashes.length === 0) return ['No clashes.']
  const journeyYaml = 'journey.yaml'
  const byPage = Object.groupBy(clashes, ({ pageId }) => pageId ?? journeyYaml)
  return [
    'Clashes, your version kept:',
    ...Object.entries(byPage).flatMap(([page, pageClashes]) => [
      `${page}:`,
      ...pageClashes.flatMap((clash) => clashLines({ journey, clash }))
    ])
  ]
}

const joinLine = ({ pageId, followedPageId }) =>
  followedPageId
    ? `${pageId}, which you added, now follows ${followedPageId}.`
    : `${pageId}, which you added, follows no page the new flow has, so it stays after the new flow's pages.`

const joinListing = (joinedPages) =>
  joinedPages.length === 0
    ? []
    : ['Pages you added:', ...joinedPages.map(joinLine)]

const renderMove = ({
  journey,
  from,
  to,
  commit,
  pages,
  clashes,
  joinedPages,
  list,
  report
}) =>
  [
    `Moved ${journey} from ${shortCommitOf(from)} to ${shortCommitOf(to)} in one commit, ${shortCommitOf(commit)}.`,
    `Pages: ${pages.takenNew} took the new page, ${pages.keptDesigner} stayed as you left them, ${pages.merged} merged, ${pages.added} added, ${pages.removed} removed, ${pages.unchanged} unchanged.`,
    ...clashListing({ journey, clashes }),
    ...joinListing(joinedPages),
    '',
    `Report kept in ${report.folder}. The prototype shows it at /tools/journeys/${journey}/move/${report.id}.`,
    'To undo it, run git revert -m 1 HEAD in the design prototype.',
    `Not built yet: ${list.items.length} not built yet, ${list.built.length} built, ${list.builtDifferently.length} built differently. Written to ${list.file}.`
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
      "Move a journey onto a newer commit of its real frontend. Takes a fresh snapshot at that commit and merges it with the journey page by page and string by string: a page you did not change takes the new one, a page only you changed stays as you left it, and where both changed different strings the new ones are taken and yours kept. Where both changed the same string, lists both versions with keep mine and take theirs, and lists what engineering removed that you changed as gone from the real journey. A page you added joins the new flow after the page it followed. Works the Not built yet list out again: an item the new snapshot now has is Built and leaves Not built yet, and each clash is listed as Built differently. Keeps a report of the move with the old and the new picture of each page it changed, which the journey's move page on the prototype shows beside your page. Writes the journey, its record, the list and the report in one commit, which git can undo. Before it writes anything it refuses a journey with no record, a design prototype that is not a git checkout, changes not committed in the journey's folders, staged changes, a set with no capture settings, a commit it cannot find, a recorded commit that neither the clone nor origin has, and the commit the journey is already at."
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
