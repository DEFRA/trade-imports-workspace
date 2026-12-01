import { z } from 'zod'
import { createNpmRegistryClient } from '../../clients/npm-registry-client.js'
import { ERROR, OK } from '../../constants/exitCodes.js'
import { TimError } from '../../errors.js'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { allowAdvisory } from '../../deps/allows.js'
import {
  TIM_ENTRY_MARKER,
  syncAuditCiConfig
} from '../../deps/audit-ci-file.js'
import { zodOptionsParser } from '../_parse-options.js'
import { makeRunAction } from '../_run-action.js'

const required = (message) => z.string({ error: message }).min(1, message)

const allowOptionsSchema = z.object({
  package: required('Give the package the advisory is about with --package.'),
  fixedIn: required(
    'Give the first version that fixes the advisory with --fixed-in.'
  ),
  repo: z
    .array(z.string().min(1), {
      error: 'Give each repo the allow covers with --repo.'
    })
    .min(1, 'Give each repo the allow covers with --repo.'),
  reason: required('Give the reason for the allow with --reason.'),
  owner: required('Give the person who owns the allow with --owner.'),
  link: z.string().min(1).optional(),
  workspace: z.string().optional()
})

const auditCiOptionsSchema = z.object({
  write: z.boolean().optional(),
  check: z.boolean().optional(),
  workspace: z.string().optional()
})

const collectRepo = (value, previous = []) => [...previous, value]

/**
 * The lines that tell the user to regenerate each repo's audit-ci config.
 *
 * @param {string[]} repos
 * @returns {string[]}
 */
export const regenerateAuditCiLines = (repos) => [
  'Regenerate the audit-ci config of each repo it covers:',
  ...repos.map((repo) => `  tim deps audit-ci ${repo} --write`)
]

/**
 * The plain-text report of `tim deps allow`.
 *
 * @param {{allow: object, firstFix: string, installableFrom: string, regenerate: string[]}} result
 * @returns {string}
 */
export const renderAllowText = ({
  allow,
  firstFix,
  installableFrom,
  regenerate
}) =>
  [
    `Allowed ${allow.advisory} in ${allow.package} until ${allow.expiry} in config/dependency-sets.json.`,
    ...regenerateAuditCiLines(regenerate),
    `npm will install ${allow.package} ${firstFix} from ${installableFrom}. Then bump ${allow.package} to it and run:`,
    `  tim deps lift ${allow.advisory}`
  ].join('\n')

const parseAuditCiOptions = (opts) => {
  const { write, check, workspace } =
    zodOptionsParser(auditCiOptionsSchema)(opts)
  if (write && check) {
    throw new TimError('USAGE', 'Give --write or --check, not both.')
  }
  const mode = write ? 'write' : check ? 'check' : 'print'
  return { mode, workspace }
}

/**
 * The plain-text report of `tim deps audit-ci`: the generated file in
 * print mode, otherwise one line on what happened to it.
 *
 * @param {{path: string, mode: string, upToDate: boolean, written: boolean, content: string}} result
 * @returns {string}
 */
export const renderAuditCiText = ({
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
    ? `${path} matches the allows.`
    : `${path} does not match the allows. Run the command with --write to regenerate it.`
}

const registerAllow = (program, { timVersion }) => {
  program
    .command('allow <advisory>')
    .description(
      "Let each repo's audit-ci pass a security advisory whose fix is still inside the npm cooldown: record it in config/dependency-sets.json, dated today, with an expiry the cooldown sets. Refuses an advisory that already has an allow."
    )
    .option('--package <name>', 'The npm package the advisory is about')
    .option(
      '--fixed-in <version>',
      'The first version of the package that fixes the advisory'
    )
    .option(
      '--repo <name>',
      'A repo the allow covers. Give it once for each repo.',
      collectRepo
    )
    .option('--reason <text>', 'Why the risk is acceptable, in plain English')
    .option('--owner <name>', 'The person who signed off the allow')
    .option('--link <url>', 'A link to the advisory')
    .addHelpText(
      'after',
      '\nThe fix date is when the registry published the earliest release from --fixed-in in the same major. The expiry is a YYYY-MM-DD date: the fix date plus defaults.cooldownDays, plus defaults.auditAllowGraceDays for the bump to merge, rounded up to the next UTC day. audit-ci stops allowing the advisory at the expiry by itself.\n' +
        'Each repo must be in repos.json and have an audit-ci.jsonc that does not already let the advisory through in an entry written by hand. These exit 2: any release from --fixed-in already outside the cooldown (bump the package instead), and an advisory that already has an allow (tim never replaces or extends one). Then run tim deps audit-ci <repo> --write for each repo the command lists.\n' +
        '\nExamples:\n' +
        '  tim deps allow GHSA-ghv9-86vm-4v8m --package cross-spawn --fixed-in 7.1.0 \\\n' +
        '    --repo trade-imports-animals-frontend --repo trade-imports-ins-tests \\\n' +
        '    --reason "Windows-only command injection; we only run it in dev and CI tooling on Linux" \\\n' +
        '    --owner "Sam Farrington" --link https://github.com/advisories/GHSA-ghv9-86vm-4v8m\n' +
        '  tim deps allow GHSA-ghv9-86vm-4v8m --package cross-spawn --fixed-in 7.1.0 --repo trade-imports-schemas \\\n' +
        '    --reason "Dev tooling only" --owner "Sam Farrington" --json'
    )
    .action(
      makeRunAction({
        parseOptions: zodOptionsParser(allowOptionsSchema),
        run: async ({ args: [advisory] }, { repo, workspace, ...request }) =>
          allowAdvisory({
            workspaceRoot: resolveWorkspaceRoot({ explicit: workspace }),
            request: { ...request, advisory, repos: repo },
            now: new Date(),
            registry: createNpmRegistryClient()
          }),
        renderText: renderAllowText,
        timVersion
      })
    )
}

const registerAuditCi = (program, { timVersion }) => {
  program
    .command('audit-ci <repo>')
    .description(
      "Generate tim's entries in the allowlist of a repo's audit-ci.jsonc from the allows in config/dependency-sets.json: one entry for each advisory allowed in the repo, with its expiry and notes. Keeps every other entry and setting in the file. Prints the file unless you ask to write or check it."
    )
    .option('--write', 'Write the file into the repo')
    .option(
      '--check',
      "Compare tim's entries in the file with what the allows generate. Exits 1 when they differ."
    )
    .addHelpText(
      'after',
      `\nThe repo must be in repos.json and cloned under repos/ with an audit-ci.jsonc in plain JSON. An entry is tim's when its notes end with "${TIM_ENTRY_MARKER}". tim adds, changes and removes only those, after the other entries, and leaves every other entry as it is. An entry tim did not write for an advisory an allow covers exits 2.\n` +
        '\nExamples:\n' +
        '  tim deps audit-ci trade-imports-animals-frontend\n' +
        '  tim deps audit-ci trade-imports-animals-frontend --write\n' +
        '  tim deps audit-ci trade-imports-animals-frontend --check --json'
    )
    .action(
      makeRunAction({
        parseOptions: parseAuditCiOptions,
        run: ({ args: [repo] }, { mode, workspace }) =>
          syncAuditCiConfig({
            workspaceRoot: resolveWorkspaceRoot({ explicit: workspace }),
            repo,
            mode
          }),
        renderText: renderAuditCiText,
        exitCodeForResult: (result) =>
          result.mode === 'check' && !result.upToDate ? ERROR : OK,
        timVersion
      })
    )
}

export const register = (program, { timVersion }) => {
  registerAllow(program, { timVersion })
  registerAuditCi(program, { timVersion })
}
