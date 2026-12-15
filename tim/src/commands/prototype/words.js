import { z } from 'zod'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { OK } from '../../constants/exitCodes.js'
import { TimError } from '../../errors.js'
import { wordsListOf } from '../../prototype-page/words/words-list.js'
import {
  wordsTargetOf,
  writeWords
} from '../../prototype-page/words/write-words.js'
import { jsonEnvelope } from '../envelope.js'
import { emit, reportFailure } from './output.js'
import { verboseLogOf } from './design-prototype.js'
import { realRepoFolderOf } from './real-frontends.js'
import { overlayDirOf, validateOverlayName } from './words-sources.js'

const optionsSchema = z.object({
  release: z
    .string()
    .trim()
    .min(
      1,
      'Name the overlay with --release, such as --release high-risk-plants.'
    ),
  workarea: z
    .string()
    .trim()
    .min(1, 'Name a workarea, such as shared/my-programme.')
    .optional()
})

const parseWordsOptions = (opts) => {
  const result = optionsSchema.safeParse(opts)
  if (!result.success) {
    throw new TimError('USAGE', result.error.issues[0].message)
  }
  validateOverlayName(result.data.release)
  return result.data
}

const patchEntryLine = ({ page, keyPath, from, to, welshTo }) =>
  `  ${page}, ${keyPath}: "${from}" becomes "${to}". The Welsh leaf becomes "${welshTo}".`

const engineerLine = ({ page, where, keyPath, message }) =>
  `  ${page}, ${where}${keyPath ? ` (${keyPath})` : ''}: ${message}`

const personLine = ({ page, message }) => `  ${page}: ${message}`

const sectionOf = (title, lines) =>
  lines.length > 0 ? [`${title} (${lines.length}):`, ...lines, ''] : []

const sourcesLineOf = ({ added, replaced }) =>
  `Source ${[...added, ...replaced].join(', ')} ${added.length > 0 ? 'added to' : 'replaced in'} sources.json.`

const renderWords = ({
  overlay,
  patchEntries,
  forEngineer,
  forPerson,
  files,
  sources
}) =>
  [
    `Changed words on the taken pages of ${overlay}.`,
    '',
    ...sectionOf('Patch entries', patchEntries.map(patchEntryLine)),
    ...sectionOf('For an engineer', forEngineer.map(engineerLine)),
    ...sectionOf('For a person', forPerson.map(personLine)),
    ...(patchEntries.length + forEngineer.length + forPerson.length === 0
      ? ['No words changed.']
      : []),
    ...(files
      ? [...files.map((file) => `Wrote ${file}`), sourcesLineOf(sources)]
      : [])
  ].join('\n')

const wordsOf = async ({ workspaceRoot, parsed, log }) => {
  const overlayId = parsed.release
  const overlayDir = overlayDirOf(workspaceRoot, overlayId)
  const repoDir = realRepoFolderOf(workspaceRoot, overlayId)
  const target = parsed.workarea
    ? wordsTargetOf({ workspaceRoot, workarea: parsed.workarea, overlayId })
    : undefined
  const { list, patch } = await wordsListOf({
    overlayDir,
    overlayId,
    repoDir,
    log
  })
  const written = target
    ? writeWords({ workspaceRoot, target, overlayId, list, patch })
    : {}
  return { ...list, patch, ...written }
}

export const registerWords = (prototype, { timVersion }) => {
  prototype
    .command('words')
    .option(
      '--release <overlay>',
      "The overlay whose taken pages to read, from the design prototype's overlays/<overlay> folder"
    )
    .option(
      '--workarea <workarea>',
      'Write the list and patch into this workarea and name the list as a source, such as shared/my-programme'
    )
    .description(
      "List the words changed on the pages taken into the design prototype's overlays/<overlay> folder, against each page's recorded base, and write the ones that sit on one plain English copy leaf as a patch for the real frontend, with the Welsh leaf marked [Welsh needed]. Reads files only."
    )
    .addHelpText(
      'after',
      "\nStrings on a copy function, copy keyed by state, repeated text, new words and split or merged pages are listed for an engineer or a person, and no patch is written for them. The design prototype holds no taken pages, so this refuses every overlay until it reads a snapshot journey's record.\n\nExample:\n  tim prototype words --release high-risk-plants --workarea shared/my-programme"
    )
    .action(async function wordsAction(opts) {
      const globalOpts = this.optsWithGlobals()
      try {
        const parsed = parseWordsOptions({
          release: opts.release ?? '',
          workarea: opts.workarea
        })
        const result = await wordsOf({
          workspaceRoot: resolveWorkspaceRoot({
            explicit: globalOpts.workspace
          }),
          parsed,
          log: verboseLogOf(globalOpts)
        })
        emit(
          globalOpts.json
            ? JSON.stringify(jsonEnvelope({ ok: true, result, timVersion }))
            : renderWords(result)
        )
        process.exit(OK)
      } catch (error) {
        process.exit(
          reportFailure(error, { json: globalOpts.json, timVersion })
        )
      }
    })
}
