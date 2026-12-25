import { z } from 'zod'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { copyJourney } from '../../prototype-page/snapshot/copy-journey.js'
import {
  journeyNameSchema,
  parseOptions,
  runAction,
  verboseLogOf
} from './design-prototype.js'

const optionsSchema = z.object({
  journey: journeyNameSchema(
    'Name the journey to copy, such as high-risk-plants.'
  ),
  name: z
    .string()
    .trim()
    .min(1, 'Name the copy, such as high-risk-plants-trial.')
})

const renderCopy = ({ journey, name, commit, address, files }) =>
  [
    `Copied ${journey} to ${name}, still taken at ${commit}.`,
    `Wrote ${files.length} files. The copy is at ${address}.`,
    '',
    'Restart npm run dev in the design prototype to mount the copy.'
  ].join('\n')

export const registerCopy = (prototype, { timVersion }) => {
  prototype
    .command('copy')
    .argument(
      '<journey>',
      'A journey in the design prototype that has a record, such as high-risk-plants'
    )
    .argument(
      '<name>',
      'The copy, in lower-case letters, numbers and hyphens, such as high-risk-plants-trial'
    )
    .description(
      "Copy a journey as it stands now to its own address, with its own record that names the same source commit. Use it to try a different version of a whole journey. The copy's pages, views, data and assets are the journey's, byte for byte, under the new name. Refuses a journey with no record, a name the design prototype already uses, and a name whose folders exist."
    )
    .addHelpText(
      'after',
      '\nExample:\n  tim prototype copy high-risk-plants high-risk-plants-trial'
    )
    .action(async function copyAction(journey, name) {
      const globalOpts = this.optsWithGlobals()
      await runAction({
        globalOpts,
        timVersion,
        render: renderCopy,
        run: () => {
          const parsed = parseOptions(optionsSchema, { journey, name })
          return copyJourney({
            workspaceRoot: resolveWorkspaceRoot({
              explicit: globalOpts.workspace
            }),
            journey: parsed.journey,
            name: parsed.name,
            log: verboseLogOf(globalOpts)
          })
        }
      })
    })
}
