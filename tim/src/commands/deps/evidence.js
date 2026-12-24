import { z } from 'zod'
import { ERROR, OK } from '../../constants/exitCodes.js'
import { zodOptionsParser } from '../_parse-options.js'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import {
  countPatternHits,
  evidenceRepoPath
} from '../../deps/evidence/count.js'
import {
  EVIDENCE_OUTCOMES,
  evidenceRowsVerdict,
  hitsPhrase,
  loadEvidenceRows
} from '../../deps/evidence/row.js'
import {
  addEvidenceRowToFile,
  recountEvidenceFile
} from '../../deps/evidence/rows-file.js'
import { acceptanceDateOf } from '../../deps/evidence/record.js'
import {
  evidenceVerdictText,
  renderEvidenceTable
} from '../../deps/evidence/render.js'
import { makeRunAction } from '../_run-action.js'

const workspaceOptionsSchema = z.object({ workspace: z.string().optional() })

const fileOptionsSchema = z.object({
  file: z
    .string({ error: 'Give the evidence rows file with --file.' })
    .min(1, 'Give the evidence rows file with --file.'),
  workspace: z.string().optional()
})

const exitCodeForClean = ({ allClean }) => (allClean ? OK : ERROR)

const ROWS_FILE_HELP =
  '\nThe file holds a JSON list of rows. Each row has item, outcome (applied, not-applicable or needs-a-person) and reason, and can have pattern, within, hitsBefore and hitsAfter.\n'

const registerCount = (evidence, { timVersion }) => {
  evidence
    .command('count <repo> <pattern>')
    .description(
      "Count the lines of a repo's tracked files that contain a pattern. The pattern is a fixed string, not a regular expression. Uncommitted edits count. Untracked files, binary files and package-lock.json do not."
    )
    .addHelpText(
      'after',
      "\nThe repo is a clone under repos/, tim for the workspace's own tim folder, or trade-imports-workspace for the workspace's own tracked files, such as its .github workflows.\n" +
        '\nExamples:\n' +
        '  tim deps evidence count trade-imports-animals-frontend govuk-header__link--service-name\n' +
        '  tim deps evidence count tim "from \'vitest\'" --json'
    )
    .action(
      makeRunAction({
        parseOptions: zodOptionsParser(workspaceOptionsSchema),
        run: async ({ args: [repo, pattern] }, { workspace }) => {
          const repoPath = evidenceRepoPath(
            resolveWorkspaceRoot({ explicit: workspace }),
            repo
          )
          return {
            repo,
            pattern,
            hits: await countPatternHits(repoPath, pattern)
          }
        },
        renderText: ({ hits }) => String(hits),
        timVersion
      })
    )
}

const registerCheck = (evidence, { timVersion }) => {
  evidence
    .command('check')
    .description(
      'Check that every evidence row in a file is clean. Exits 0 when every row is clean and 1 when any row is not, or the file holds no rows.'
    )
    .option('--file <path>', 'The JSON file of evidence rows')
    .addHelpText(
      'after',
      ROWS_FILE_HELP +
        'An applied row is clean when its pattern has 0 hits after the change. A not-applicable row is clean when it has a reason and its pattern, if any, still has 0 hits. A needs-a-person row is never clean.\n' +
        '\nExamples:\n' +
        '  tim deps evidence check --file rows.json\n' +
        '  tim deps evidence check --file rows.json --json'
    )
    .action(
      makeRunAction({
        parseOptions: zodOptionsParser(fileOptionsSchema),
        run: async (_context, { file }) =>
          evidenceRowsVerdict(loadEvidenceRows(file)),
        renderText: (verdict) => evidenceVerdictText(verdict, 'in the file'),
        exitCodeForResult: exitCodeForClean,
        timVersion
      })
    )
}

const registerRender = (evidence, { timVersion }) => {
  evidence
    .command('render')
    .description(
      'Print the evidence rows in a file as the markdown table for a pull request description, with columns Changelog item, Outcome and Evidence, and a line saying whether every row is clean.'
    )
    .option('--file <path>', 'The JSON file of evidence rows')
    .addHelpText(
      'after',
      ROWS_FILE_HELP +
        '\nExamples:\n' +
        '  tim deps evidence render --file rows.json\n' +
        '  tim deps evidence render --file rows.json --json'
    )
    .action(
      makeRunAction({
        parseOptions: zodOptionsParser(fileOptionsSchema),
        run: async (_context, { file }) =>
          renderEvidenceTable(loadEvidenceRows(file)),
        renderText: ({ markdown }) => markdown,
        timVersion
      })
    )
}

const requiredText = (message) => z.string({ error: message }).min(1, message)

const repoFileOptionsSchema = fileOptionsSchema.extend({
  repo: requiredText('Give the repo with --repo.')
})

const addOptionsSchema = repoFileOptionsSchema.extend({
  item: requiredText('Give the changelog item with --item.'),
  outcome: z.enum(EVIDENCE_OUTCOMES, {
    error: `Give --outcome as one of ${EVIDENCE_OUTCOMES.join(', ')}.`
  }),
  pattern: z.string().min(1).optional(),
  within: z.string().min(1, 'Give a path with --within.').optional(),
  reason: z.string().optional(),
  acceptedBy: z.string().min(1).optional(),
  acceptedOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Give --accepted-on as YYYY-MM-DD.')
    .optional()
})

const addedText = ({ file, row, replaced }) =>
  `${replaced ? 'Replaced' : 'Added'} the row for "${row.item}" in ${file}: ${row.outcome}${row.pattern ? `, pattern "${row.pattern}" has ${hitsPhrase(row.hitsBefore)}` : ''}.`

const registerAdd = (evidence, { timVersion }) => {
  evidence
    .command('add')
    .description(
      "Record one changelog item's evidence row in a JSON file of rows, with the number of lines of the repo's tracked files that hold --pattern now. Creates the file and its folder when they are missing. A row with the same item and pattern is replaced; any other row is added at the end."
    )
    .option('--file <path>', 'The JSON file of evidence rows')
    .option(
      '--repo <name>',
      'The repo to count in: a clone under repos/, tim, or trade-imports-workspace'
    )
    .option('--item <text>', 'The changelog item the row covers')
    .option('--outcome <outcome>', 'applied, not-applicable or needs-a-person')
    .option(
      '--pattern <text>',
      'The old form the change removes, as a fixed string. Needed for applied, unless a person accepted it'
    )
    .option(
      '--within <path>',
      'Count only lines in this file or folder of the repo, such as .github. The row keeps it, so recount counts in the same place'
    )
    .option(
      '--reason <text>',
      'Why the repo is not affected, what a person has to decide, or what they accepted'
    )
    .option(
      '--accepted-by <name>',
      'For an applied row with no code change: the person who accepted it'
    )
    .option(
      '--accepted-on <yyyy-mm-dd>',
      'The day they accepted it. Defaults to today'
    )
    .addHelpText(
      'after',
      '\nRecord each row before the change, so the hits before are the old form. When you replace a row with the same pattern, it keeps the hits counted before the change.\n' +
        '\nOutcomes:\n  applied         the pattern must have hits now; or, with no pattern, --accepted-by and a reason saying what was accepted\n  not-applicable  needs a reason; a pattern, if given, must have no hits\n  needs-a-person  needs a reason: what the person has to decide\n' +
        '\nExamples:\n' +
        '  tim deps evidence add --file workareas/nightly/changelog-driven/testcontainers/trade-imports-dynamics-gateway.json --repo trade-imports-dynamics-gateway --item "Remove JUnit 4 support" --outcome applied --pattern org.testcontainers.containers.GenericContainer\n' +
        '  tim deps evidence add --file rows.json --repo tim --item "New option" --outcome not-applicable --reason "tim sets no options." --json\n' +
        '  tim deps evidence add --file rows.json --repo trade-imports-workspace --item "Move to v7" --outcome applied --pattern "uses: actions/upload-artifact@v6" --within .github'
    )
    .action(
      makeRunAction({
        parseOptions: zodOptionsParser(addOptionsSchema),
        run: async (_context, { workspace, ...options }) =>
          addEvidenceRowToFile({
            ...options,
            workspaceRoot: resolveWorkspaceRoot({ explicit: workspace }),
            acceptedOn: acceptanceDateOf(options)
          }),
        renderText: addedText,
        timVersion
      })
    )
}

const registerRecount = (evidence, { timVersion }) => {
  evidence
    .command('recount')
    .description(
      "Count every row's pattern in the repo again, write it to the file as the hits after the change, and check every row is clean. Exits 0 when every row is clean and 1 when any row is not, or the file holds no rows."
    )
    .option('--file <path>', 'The JSON file of evidence rows')
    .option(
      '--repo <name>',
      'The repo to count in: a clone under repos/, tim, or trade-imports-workspace'
    )
    .addHelpText(
      'after',
      '\nRun it after the change and before the commit. Uncommitted edits count. A row with within is counted only in that file or folder.\n' +
        '\nExamples:\n' +
        '  tim deps evidence recount --file rows.json --repo trade-imports-dynamics-gateway\n' +
        '  tim deps evidence recount --file rows.json --repo tim --json'
    )
    .action(
      makeRunAction({
        parseOptions: zodOptionsParser(repoFileOptionsSchema),
        run: async (_context, { workspace, ...options }) =>
          recountEvidenceFile({
            ...options,
            workspaceRoot: resolveWorkspaceRoot({ explicit: workspace })
          }),
        renderText: (verdict) => evidenceVerdictText(verdict, 'in the file'),
        exitCodeForResult: exitCodeForClean,
        timVersion
      })
    )
}

export const register = (program, { timVersion }) => {
  const evidence = program
    .command('evidence')
    .description(
      'Changelog evidence for an upgrade: count a pattern in a repo, record evidence rows in a file and count them again, check that they are clean, and render them as a pull request table'
    )
  registerCount(evidence, { timVersion })
  registerAdd(evidence, { timVersion })
  registerRecount(evidence, { timVersion })
  registerCheck(evidence, { timVersion })
  registerRender(evidence, { timVersion })
}
