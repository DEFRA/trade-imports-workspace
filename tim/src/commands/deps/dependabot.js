import { z } from 'zod'
import { ERROR, OK } from '../../constants/exitCodes.js'
import { TimError } from '../../errors.js'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { syncDependabotConfig } from '../../deps/dependabot-file.js'
import { makeRunAction } from '../_run-action.js'

const optionsSchema = z.object({
  write: z.boolean().optional(),
  check: z.boolean().optional(),
  workspace: z.string().optional()
})

const parseOptions = (opts) => {
  const parsed = optionsSchema.safeParse(opts)
  if (!parsed.success) {
    throw new TimError('USAGE', parsed.error.issues[0].message)
  }
  const { write, check, workspace } = parsed.data
  if (write && check) {
    throw new TimError('USAGE', 'Give --write or --check, not both.')
  }
  const mode = write ? 'write' : check ? 'check' : 'print'
  return { mode, workspace }
}

/**
 * The plain-text report of `tim deps dependabot`: the generated file in
 * print mode, otherwise one line on what happened to it.
 *
 * @param {{path: string, mode: string, upToDate: boolean, written: boolean, content: string}} result
 * @returns {string}
 */
export const renderDependabotText = ({
  path,
  mode,
  upToDate,
  written,
  content
}) => {
  if (mode === 'print') return content.trimEnd()
  if (mode === 'write') {
    return written ? `Wrote ${path}.` : `${path} is already up to date.`
  }
  return upToDate
    ? `${path} matches the dependency sets.`
    : `${path} does not match the dependency sets. Run the command with --write to regenerate it.`
}

export const register = (program, { timVersion }) => {
  program
    .command('dependabot <repo>')
    .description(
      "Generate a repo's .github/dependabot.yml from config/dependency-sets.json: for an npm repo, a group for each set the repo moves on its own that its package.json or package-lock.json names a member of, an ignore for each set the nightly job moves across repos and each hold, and the cooldown; for a Java repo, Maven updates with a group for each Maven set, listed before patch-and-minor and taking every update type, an ignore keeping each Maven set with a line on that line, an ignore for each Maven hold and the cooldown, and npm updates for each folder whose package.json names a package maven.npmProjectsNaming lists; and for every repo, docker and docker-compose updates for each folder holding a Dockerfile or Compose file with an image no set moves. Prints the file unless you ask to write or check it."
    )
    .option('--write', 'Write the file into the repo')
    .option(
      '--check',
      'Compare the file with what the sets generate. Exits 1 when they differ or the file is missing.'
    )
    .addHelpText(
      'after',
      '\nThe repo must be in scope for the sets (see defaults.repos in config/dependency-sets.json) or for Maven updates (see maven.repos), and cloned under repos/.\n' +
        'A repo in maven.repos gets Maven and GitHub Actions updates set by maven.dependabot, a Maven group for each repo-scoped set of Maven members, listed before patch-and-minor and taking every update type, an ignore of every release from the next minor on for each Maven set with a line (such as 10.1), an ignore for each Maven hold that lists it, and a cooldown of defaults.cooldownDays. Each folder of the repo whose package.json names a package in maven.npmProjectsNaming, such as the log check in .github/scripts, also gets an npm update, set as an npm repo gets it.\n' +
        "Every repo also gets a docker update for each folder holding a Dockerfile, and a docker-compose update for each folder holding a Compose file, that names an image no set moves (sets[].images and runtime.images), with docker.dependabot's schedule and limit and defaults.cooldownDays. An image written in several files gets a group, and the two updates join one multi-ecosystem group when they share an image. For tim, the search covers the workspace outside repos/ and workareas/.\n" +
        "tim is the workspace's own tim folder: its file is the workspace's .github/dependabot.yml, with npm updates for /tim and GitHub Actions updates for the workspace's workflows and composite actions.\n" +
        '\nExamples:\n' +
        '  tim deps dependabot trade-imports-animals-frontend\n' +
        '  tim deps dependabot trade-imports-animals-frontend --write\n' +
        '  tim deps dependabot trade-imports-animals-frontend --check --json\n' +
        '  tim deps dependabot tim --write\n' +
        '  tim deps dependabot trade-imports-animals-backend --write'
    )
    .action(
      makeRunAction({
        parseOptions,
        run: ({ args: [repo] }, { mode, workspace }) =>
          syncDependabotConfig({
            workspaceRoot: resolveWorkspaceRoot({ explicit: workspace }),
            repo,
            mode
          }),
        renderText: renderDependabotText,
        exitCodeForResult: (result) =>
          result.mode === 'check' && !result.upToDate ? ERROR : OK,
        timVersion
      })
    )
}
