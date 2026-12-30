import { z } from 'zod'
import { makeRunAction } from '../_run-action.js'
import { parseOptions } from '../backlog/shared.js'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { resolveRepoPath } from '../../build/repo-path.js'
import {
  preservedStash,
  relabelEarlierStashes
} from '../../build/preserved-stash.js'

const preservedStashOptionsSchema = z.object({
  name: z.string().trim().min(1, 'Name the stash with --name.'),
  branch: z.string().trim().min(1, 'Name the branch with --branch.'),
  repo: z.string().trim().min(1, 'Name the repo with --repo.').optional(),
  relabelEarlier: z.boolean()
})

const relabelledText = ({ subject, relabelled }) => {
  if (relabelled.length === 0) return `No stash is named "${subject}".`
  const moved = relabelled.map((entry) => `"${entry.subject}"`).join(', ')
  return `Relabelled ${relabelled.length} stash(es) named "${subject}" as ${moved}. No stash is named "${subject}" now.`
}

/**
 * The plain-text report of `tim build preserved-stash`.
 *
 * @param {{subject: string, ref: string|null, relabelled?: Array<{subject: string}>}} result
 * @returns {string}
 */
export const renderPreservedStashText = (result) => {
  if (result.relabelled) return relabelledText(result)
  return result.ref === null
    ? `No stash is named "${result.subject}".`
    : result.ref
}

const stashRepoRoot = (workspaceRoot, repo) =>
  repo === undefined ? workspaceRoot : resolveRepoPath(workspaceRoot, repo)

/**
 * `tim build preserved-stash`: the stash a failed build row was saved as,
 * matched by its branch and exact name, or with --relabel-earlier, the name
 * freed for the next attempt's stash.
 *
 * @param {import('commander').Command} build
 * @param {string} timVersion
 */
export const registerPreservedStash = (build, timVersion) =>
  build
    .command('preserved-stash')
    .description(
      'Find the stash saved on --branch as --name: the one `git stash list` entry whose subject is exactly "On <branch>: <name>". A stash whose name only starts with --name, or that was saved on another branch, does not match. Prints its ref, such as stash@{3}, or says none matches, and exits 0 either way. Refuses, naming every ref, when more than one stash matches. With --relabel-earlier, frees the name instead: every stash of that name is stored again as "<name>-attempt-<n>", oldest first, and only then dropped under its old name, so a new stash can take the name.'
    )
    .requiredOption('--name <name>', 'The message the stash was saved with')
    .requiredOption('--branch <branch>', 'The branch the stash was saved on')
    .option(
      '--repo <repo>',
      'The repo whose stashes to read, as a path or a folder under repos/ (default: the workspace)'
    )
    .option(
      '--relabel-earlier',
      'Relabel every stash of that name as "<name>-attempt-<n>", keeping its work, so the name is free',
      false
    )
    .addHelpText(
      'after',
      '\nExamples:\n  tim build preserved-stash --name failed-inc-004-workspace --branch feat/EUDPA-900-x --json\n  tim build preserved-stash --name failed-inc-004 --branch feat/EUDPA-900-x --workspace ~/git/defra/trade-imports-workspace\n  tim build preserved-stash --name failed-inc-004 --branch feat/EUDPA-900-x --repo trade-imports-plants-frontend --relabel-earlier --json'
    )
    .action(
      makeRunAction({
        run: (_context, opts) => {
          const { name, branch, repo, relabelEarlier } = parseOptions(
            preservedStashOptionsSchema,
            {
              name: opts.name,
              branch: opts.branch,
              repo: opts.repo,
              relabelEarlier: opts.relabelEarlier
            }
          )
          const workspaceRoot = resolveWorkspaceRoot({
            explicit: opts.workspace
          })
          const repoRoot = stashRepoRoot(workspaceRoot, repo)
          return relabelEarlier
            ? relabelEarlierStashes(repoRoot, { name, branch })
            : preservedStash(repoRoot, { name, branch })
        },
        renderText: renderPreservedStashText,
        timVersion
      })
    )
