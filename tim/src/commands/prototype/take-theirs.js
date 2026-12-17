import { z } from 'zod'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import {
  takeTheirs,
  wordsForPlace
} from '../../prototype-page/snapshot/take-theirs.js'
import {
  journeyNameSchema,
  parseOptions,
  runAction,
  verboseLogOf
} from './design-prototype.js'

const optionsSchema = z.object({
  journey: journeyNameSchema(
    'Name the journey to take the engineering version in, such as high-risk-plants.'
  ),
  page: z.string().trim().min(1, 'Name the page, such as crossing.').optional(),
  place: z
    .array(z.string().min(1))
    .min(1, 'Name the place to take, such as heading.')
})

const shellArgumentOf = (value) => {
  const plainArgument = /^[A-Za-z0-9_./:=@%+,-]+$/
  return plainArgument.test(value)
    ? value
    : `'${value.replaceAll("'", "'\\''")}'`
}

const isDesignerDeletionOfWholeFile = ({ kind, path }) =>
  kind === 'designerRemoved' &&
  path.length === 1 &&
  ['page', 'journey.yaml'].includes(path[0])

/**
 * The command line that takes engineering's version of a clash, exactly as
 * typed in a shell: each argument that holds a space, a quote or another shell
 * character is single-quoted.
 *
 * @param {object} args
 * @param {string} args.journey
 * @param {{ kind: string, pageId?: string, path: Array<string | number> }} args.clash - A clash from a move
 * @returns {string | undefined} undefined for a clash that offers no take theirs: a gone item, and a whole page file or `journey.yaml` the designer deleted
 */
export const takeTheirsCommandOf = ({ journey, clash }) => {
  const { kind, pageId, path } = clash
  if (kind === 'gone' || isDesignerDeletionOfWholeFile(clash)) return undefined
  return [
    'tim',
    'prototype',
    'take-theirs',
    journey,
    ...path.map(String),
    ...(pageId === undefined ? [] : ['--page', pageId])
  ]
    .map(shellArgumentOf)
    .join(' ')
}

const renderTakeTheirs = ({ journey, page, path, wrote }) => {
  const place = wordsForPlace({ page, path })
  return wrote
    ? `Took engineering's version of ${place} in ${journey}. Nothing was committed.`
    : `${journey} already has engineering's version of ${place}. Nothing was written.`
}

export const registerTakeTheirs = (prototype, { timVersion }) => {
  prototype
    .command('take-theirs')
    .argument(
      '<journey>',
      'A journey in the design prototype that has a record, such as high-risk-plants'
    )
    .argument(
      '<place...>',
      'The place, one word for each step of the path a move listed, such as heading, or fields arrivalDate'
    )
    .option(
      '--page <page>',
      'The page the place is on. Leave it out for a place in journey.yaml'
    )
    .description(
      "Take engineering's version of one place a move listed as a clash, in place of yours. Reads engineering's version from the journey's record, writes it into your file at that place and leaves every other string as you have it. A place of view or page takes engineering's whole view or page file. Commits nothing: commit it yourself. Refuses a journey with no record, a page the record has no page file for, a place where engineering has nothing, and a page file you deleted."
    )
    .addHelpText(
      'after',
      '\nExample:\n  tim prototype take-theirs high-risk-plants heading --page crossing'
    )
    .action(async function takeTheirsAction(journey, place, options) {
      const globalOpts = this.optsWithGlobals()
      await runAction({
        globalOpts,
        timVersion,
        render: renderTakeTheirs,
        run: () => {
          const parsed = parseOptions(optionsSchema, {
            journey,
            page: options.page,
            place
          })
          return takeTheirs({
            workspaceRoot: resolveWorkspaceRoot({
              explicit: globalOpts.workspace
            }),
            journey: parsed.journey,
            page: parsed.page,
            path: parsed.place,
            log: verboseLogOf(globalOpts)
          })
        }
      })
    })
}
