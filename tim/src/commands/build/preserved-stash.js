import { z } from 'zod'
import { makeRunAction } from '../_run-action.js'
import { parseOptions } from '../backlog/shared.js'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { preservedStash } from '../../build/preserved-stash.js'

const preservedStashOptionsSchema = z.object({
  name: z.string().trim().min(1, 'Name the stash with --name.'),
  branch: z.string().trim().min(1, 'Name the branch with --branch.')
})

/**
 * The plain-text report of `tim build preserved-stash`.
 *
 * @param {{subject: string, ref: string|null}} result
 * @returns {string}
 */
export const renderPreservedStashText = ({ subject, ref }) =>
  ref === null ? `No stash is named "${subject}".` : ref

/**
 * `tim build preserved-stash`: the workspace stash a failed build row was
 * saved as, matched by its branch and exact name.
 *
 * @param {import('commander').Command} build
 * @param {string} timVersion
 */
export const registerPreservedStash = (build, timVersion) =>
  build
    .command('preserved-stash')
    .description(
      'Find the workspace stash saved on --branch as --name: the one `git stash list` entry whose subject is exactly "On <branch>: <name>". A stash whose name only starts with --name, or that was saved on another branch, does not match. Prints its ref, such as stash@{3}, or says none matches, and exits 0 either way. Refuses, naming every ref, when more than one stash matches.'
    )
    .requiredOption('--name <name>', 'The message the stash was saved with')
    .requiredOption('--branch <branch>', 'The branch the stash was saved on')
    .addHelpText(
      'after',
      '\nExamples:\n  tim build preserved-stash --name failed-inc-004-workspace --branch feat/EUDPA-900-x --json\n  tim build preserved-stash --name failed-inc-004 --branch feat/EUDPA-900-x --workspace ~/git/defra/trade-imports-workspace'
    )
    .action(
      makeRunAction({
        run: (_context, opts) => {
          const wanted = parseOptions(preservedStashOptionsSchema, {
            name: opts.name,
            branch: opts.branch
          })
          const workspaceRoot = resolveWorkspaceRoot({
            explicit: opts.workspace
          })
          return preservedStash(workspaceRoot, wanted)
        },
        renderText: renderPreservedStashText,
        timVersion
      })
    )
