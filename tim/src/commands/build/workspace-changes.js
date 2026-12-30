import { makeRunAction } from '../_run-action.js'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { loadGates } from '../../build/gates.js'
import { workspaceChanges } from '../../build/workspace-changes.js'

/**
 * The plain-text report of `tim build workspace-changes`.
 *
 * @param {{paths: string[]}} result
 * @returns {string}
 */
export const renderWorkspaceChangesText = ({ paths }) =>
  paths.length === 0
    ? 'The workspace has no changes of its own outside workareas/ and openspec/.'
    : paths.join('\n')

/**
 * `tim build workspace-changes`: the files the workspace repo itself has
 * changed, outside its run state and its spec.
 *
 * @param {import('commander').Command} build
 * @param {string} timVersion
 */
export const registerWorkspaceChanges = (build, timVersion) =>
  build
    .command('workspace-changes')
    .description(
      'List the files the workspace repo itself has changed since its last commit, one path a line, relative to the workspace root: every tracked change outside workareas/ and openspec/, staged or not, deletions included, and every untracked file in a folder the workspace’s own gates.json rungs run in (tim) or under docs/, .claude/, config/ or tools/. These are what `tim build gate --with-workspace-changes` gates, and what a branch-lifecycle build commits with a row. Exits 0 whatever it finds.'
    )
    .addHelpText(
      'after',
      '\nExamples:\n  tim build workspace-changes --json\n  tim build workspace-changes --workspace ~/git/defra/trade-imports-workspace'
    )
    .action(
      makeRunAction({
        run: async (_context, opts) => {
          const workspaceRoot = resolveWorkspaceRoot({
            explicit: opts.workspace
          })
          const paths = await workspaceChanges(
            workspaceRoot,
            loadGates(workspaceRoot)
          )
          return { paths }
        },
        renderText: renderWorkspaceChangesText,
        timVersion
      })
    )
