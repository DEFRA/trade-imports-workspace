import { z } from 'zod'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { wordsListOf } from '../../prototype-page/words/words-list.js'
import {
  wordsTargetOf,
  writeWords
} from '../../prototype-page/words/write-words.js'
import {
  journeyNameSchema,
  parseOptions,
  runAction,
  verboseLogOf
} from './design-prototype.js'

const optionsSchema = z.object({
  journey: journeyNameSchema(
    'Name the journey to read, such as high-risk-plants.'
  ),
  workarea: z
    .string()
    .trim()
    .min(1, 'Name a workarea, such as shared/my-programme.')
    .optional()
})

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
  journey,
  commit,
  patchEntries,
  forEngineer,
  forPerson,
  files,
  sources
}) =>
  [
    `Changed words on ${journey}, against the real copy at ${commit}.`,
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
  const { journey } = parsed
  const target = parsed.workarea
    ? wordsTargetOf({ workspaceRoot, workarea: parsed.workarea, journey })
    : undefined
  const { list, patch } = await wordsListOf({ workspaceRoot, journey, log })
  const written = target
    ? writeWords({ workspaceRoot, target, journey, list, patch })
    : {}
  return { ...list, patch, ...written }
}

export const registerWords = (prototype, { timVersion }) => {
  prototype
    .command('words')
    .argument(
      '<journey>',
      'A journey in the design prototype that has a record, such as high-risk-plants'
    )
    .option(
      '--workarea <workarea>',
      'Write the list and patch into this workarea and name the list as a source, such as shared/my-programme'
    )
    .description(
      "List every string changed on a journey's pages, against the real copy at the commit the journey's record names, by each string's copy file and key, and write the ones that sit on one plain English copy leaf as a patch for the real frontend, with the Welsh leaf marked [Welsh needed]. Reads the real frontend's clone with git."
    )
    .addHelpText(
      'after',
      '\nStrings on a copy function, text no copy key holds, new words and two new texts for one key are listed for an engineer, and no patch is written for them. A removed field and a view whose words changed are listed for a person.\n\nExample:\n  tim prototype words high-risk-plants --workarea shared/my-programme'
    )
    .action(async function wordsAction(journey, opts) {
      const globalOpts = this.optsWithGlobals()
      await runAction({
        globalOpts,
        timVersion,
        render: renderWords,
        run: () =>
          wordsOf({
            workspaceRoot: resolveWorkspaceRoot({
              explicit: globalOpts.workspace
            }),
            parsed: parseOptions(optionsSchema, {
              journey,
              workarea: opts.workarea
            }),
            log: verboseLogOf(globalOpts)
          })
      })
    })
}
