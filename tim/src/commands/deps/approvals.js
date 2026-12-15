import { z } from 'zod'
import { zodOptionsParser } from '../_parse-options.js'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { listApprovedChanges } from '../../deps/approvals.js'
import { makeRunAction } from '../_run-action.js'

const optionsSchema = z.object({
  to: z.string().min(1).optional(),
  repo: z.string().min(1).optional(),
  workspace: z.string().optional()
})

const approvedChangeText = ({
  package: packageName,
  versions,
  repos,
  change,
  inPlacePattern,
  approvedBy,
  approvedOn,
  reason
}) => [
  `${packageName} ${versions}, approved by ${approvedBy} on ${approvedOn}`,
  `  Repos: ${repos.join(', ')}`,
  `  Change: ${change}`,
  `  In place when the repo holds: ${inPlacePattern}`,
  `  ${reason}`
]

/**
 * The plain-text report of `tim deps approvals`.
 *
 * @param {{approvedChanges: object[]}} result
 * @returns {string}
 */
export const renderApprovalsText = ({ approvedChanges }) =>
  approvedChanges.length === 0
    ? 'No approved changes match.'
    : approvedChanges.flatMap(approvedChangeText).join('\n')

export const register = (program, { timVersion }) => {
  program
    .command('approvals [package]')
    .description(
      'List the changes a person has approved in advance in config/dependency-sets.json, which a nightly job may make as if they were mechanical: the package, the versions, the repos, exactly what change, the text that shows it is in place, who approved it, when and why.'
    )
    .option(
      '--to <version>',
      'Only the approved changes whose versions range covers this exact version the upgrade moves to, such as 13.0.0'
    )
    .option('--repo <name>', 'Only the approved changes that cover this repo')
    .addHelpText(
      'after',
      '\nOnly a person adds an approved change, by editing approvedChanges in config/dependency-sets.json. Nothing in tim writes one. An approved change that covers a repo out of scope exits 2.\n' +
        '\nExamples:\n' +
        '  tim deps approvals\n' +
        '  tim deps approvals @ministryofjustice/frontend --to 13.0.0 --repo trade-imports-animals-frontend\n' +
        '  tim deps approvals @ministryofjustice/frontend --to 13.0.0 --json'
    )
    .action(
      makeRunAction({
        parseOptions: zodOptionsParser(optionsSchema),
        run: async ({ args: [packageName] }, { to, repo, workspace }) =>
          listApprovedChanges({
            workspaceRoot: resolveWorkspaceRoot({ explicit: workspace }),
            packageName,
            to,
            repo
          }),
        renderText: renderApprovalsText,
        timVersion
      })
    )
}
