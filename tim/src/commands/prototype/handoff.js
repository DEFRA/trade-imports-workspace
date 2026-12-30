import { z } from 'zod'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { OK } from '../../constants/exitCodes.js'
import { TimError } from '../../errors.js'
import { jsonEnvelope } from '../envelope.js'
import { emit, reportFailure } from './output.js'
import {
  assembleHandoff,
  handoffOfTag
} from '../../prototype-handoff/assemble.js'
import { prototypeRoot } from '../../prototype-page/prototype-root.js'

const FULL_SHA = /^[0-9a-f]{40}$/

const optionsSchema = z.object({
  workarea: z
    .string()
    .trim()
    .min(1, 'Name a workarea, such as shared/my-programme.'),
  tag: z
    .string()
    .min(
      1,
      'Give --tag the handoff tag, such as handoff/apply-juggling-licence/2026-10-23.'
    ),
  app: z
    .string()
    .trim()
    .min(1, 'Name an app with --app, such as --app plants-frontend.'),
  commit: z
    .string()
    .regex(FULL_SHA, 'Give --commit the full 40-character sha of the capture.'),
  prototypeFolder: z.string().min(1).optional()
})

const parseHandoffOptions = (opts) => {
  const result = optionsSchema.safeParse(opts)
  if (!result.success) {
    throw new TimError('USAGE', result.error.issues[0].message)
  }
  handoffOfTag(result.data.tag)
  return result.data
}

const renderHandoffText = ({ tag, sources, setFolder, pages, stateFile }) =>
  [
    `Assembled ${tag}.`,
    `Sources added: ${sources.added.join(', ') || 'none'}. Replaced: ${sources.replaced.join(', ') || 'none'}.`,
    'New sources rank last in precedence. The programme owner moves them.',
    `${pages.filter(({ realPageId }) => realPageId).length} of ${pages.length} pages pair with a real page.`,
    `Walkthrough set copied to ${setFolder}.`,
    `Handoff state written to ${stateFile}.`
  ].join('\n')

export const registerHandoff = (prototype, { timVersion }) => {
  prototype
    .command('handoff')
    .argument(
      '<workarea>',
      'The workarea under workareas/, such as shared/my-programme'
    )
    .option('--tag <tag>', 'The handoff tag that was walked')
    .requiredOption('--app <name>', 'The app in capture.json that was captured')
    .requiredOption('--commit <sha>', 'The commit the capture ran at')
    .option(
      '--prototype-folder <path>',
      'The design prototype checkout (default: repos/trade-imports-prototype)'
    )
    .description(
      'Bring a handed-over page together with the real app so the pipeline can read both. Names the walkthrough set with its page map, the capture and the real-page state as sources, and writes what the real pages say back into the design prototype. For a journey with a record, pages pair through the record, and the state of each page carries its Not built yet items and requirement ids.'
    )
    .addHelpText(
      'after',
      '\nRun in this order: tag the handoff, run npm run walkthrough -- --handoff <tag> in the design prototype, run tim capture with --commit, then this.\n\nExample:\n  tim prototype handoff shared/my-programme --tag handoff/apply-juggling-licence/2026-10-23 --app plants-frontend --commit <sha>'
    )
    .action(async function handoffAction(workarea, opts) {
      const globalOpts = this.optsWithGlobals()
      try {
        const parsed = parseHandoffOptions({
          workarea,
          tag: opts.tag ?? '',
          app: opts.app,
          commit: opts.commit,
          prototypeFolder: opts.prototypeFolder
        })
        const workspaceRoot = resolveWorkspaceRoot({
          explicit: globalOpts.workspace
        })
        const result = await assembleHandoff({
          workspaceRoot,
          workarea: parsed.workarea,
          tag: parsed.tag,
          app: parsed.app,
          commit: parsed.commit,
          prototypeRoot: parsed.prototypeFolder ?? prototypeRoot(workspaceRoot)
        })
        emit(
          globalOpts.json
            ? JSON.stringify(jsonEnvelope({ ok: true, result, timVersion }))
            : renderHandoffText(result)
        )
        process.exit(OK)
      } catch (error) {
        process.exit(
          reportFailure(error, { json: globalOpts.json, timVersion })
        )
      }
    })
}
