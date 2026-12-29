import { z } from 'zod'
import { ERROR, OK } from '../../constants/exitCodes.js'
import { createDockerHubClient } from '../../clients/docker-hub-client.js'
import { createNodejsDistClient } from '../../clients/nodejs-dist-client.js'
import { createNpmRegistryClient } from '../../clients/npm-registry-client.js'
import { moveRepoNodePins } from '../../deps/node-runtime/move-repo.js'
import { nodeSetState } from '../../deps/node-runtime/state.js'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { govukDateOf } from '../../utils/govuk-date.js'
import { zodOptionsParser } from '../_parse-options.js'
import { makeRunAction } from '../_run-action.js'

const statusOptionsSchema = z.object({
  repo: z.array(z.string().min(1)).optional(),
  ref: z.string().min(1).default('origin/main'),
  fetch: z.boolean().default(false),
  workspace: z.string().optional()
})

const moveOptionsSchema = z
  .object({
    repo: z
      .string({ error: 'Give the repo to move with --repo.' })
      .min(1, 'Give the repo to move with --repo.'),
    to: z
      .string()
      .min(1, 'Give the base image tag to move to with --to.')
      .optional(),
    npm: z
      .string()
      .regex(/^\d+\.\d+\.\d+$/, 'Give --npm as a version, such as 11.21.0.')
      .optional(),
    workspace: z.string().optional()
  })
  .refine(({ to, npm }) => Boolean(to ?? npm), {
    message:
      'Give the base image tag to move to with --to, the npm version with --npm, or both.'
  })

const collectRepo = (value, previous = []) => [...previous, value]

const fetchFailureNote = (fetched) =>
  fetched === false ? ' (fetching origin failed, so this is the local ref)' : ''

const behindText = ({ jump, policy, to }) =>
  jump === 'npm'
    ? `behind: npm, ${policy}, to npm ${to.npm} on Node ${to.node}`
    : `behind: ${jump}, ${policy}`

const standingNote = (repoState) => {
  const { behind, consistent, upstream } = repoState
  const notes = [
    behind ? behindText(repoState) : 'up to date',
    behind && upstream ? `moves when it syncs from ${upstream}` : null,
    consistent ? null : 'its pins disagree'
  ]
  return notes.filter(Boolean).join(', ')
}

const repoLine = (repoState) => {
  const { repo, read, fetched, node, tag, npm } = repoState
  if (!read) {
    return `${repo}: no checkout or no Node pin to read${fetchFailureNote(fetched)}`
  }
  const pinned = [
    `Node ${node}`,
    tag ? `image ${tag}` : null,
    npm ? `npm ${npm}` : null
  ].filter(Boolean)
  return `${repo}: ${pinned.join(', ')}; ${standingNote(repoState)}${fetchFailureNote(fetched)}`
}

const whenTargetInstallable = ({
  installable,
  skipsCooldown,
  installableOn
}) => {
  if (skipsCooldown) return 'installable now'
  return installable
    ? 'installable'
    : `installable from ${govukDateOf(installableOn)}`
}

const targetText = (target) => {
  const npm = target.npm ? `, npm ${target.npm}` : ''
  const skip = target.reason ? ` (${target.reason})` : ''
  return `${target.tag} (Node ${target.node}${npm}), ${target.policy}, ${whenTargetInstallable(target)}${skip}`
}

const targetLine = (target) =>
  target
    ? `Target: ${targetText(target)}`
    : 'Target: no base image release on the current line is installable yet.'

const securityText = (security) => {
  const waiting = security.waitingForImage
    ? ` No base image carries it yet: waiting since ${govukDateOf(security.waitingForImage.since)}.`
    : ''
  return `${security.releases.join(', ')} (${security.reason}).${waiting}`
}

const securityLine = (security) =>
  security
    ? `Security: ${securityText(security)}`
    : 'Security: no security release newer than the Node the repos run.'

const olderLineText = ({ line, security, target }) =>
  [
    `Node ${line} security: ${securityText(security)}`,
    target ? `  Target on Node ${line}: ${targetText(target)}` : null
  ].filter(Boolean)

const majorLine = (major) => {
  if (!major) return 'Major: no newer LTS major with a base image.'
  const when = major.installable
    ? 'installable'
    : `installable from ${govukDateOf(major.installableOn)}`
  return `Major: ${major.tag} (Node ${major.node}, LTS ${major.lts}), ${major.policy}, ${when}; read ${major.changelogs.join(', ')}`
}

/**
 * The plain-text report of `tim deps node status`.
 *
 * @param {{ref: string, line: number|null, repos: object[], target: object|null, security: object|null, olderLines: object[], major: object|null}} result
 * @returns {string}
 */
export const renderNodeStatusText = ({
  ref,
  line,
  repos,
  target,
  security,
  olderLines,
  major
}) =>
  [
    `The Node set at ${ref}${line === null ? '' : `, on Node ${line}`}:`,
    ...repos.map(repoLine),
    '',
    targetLine(target),
    securityLine(security),
    ...olderLines.flatMap(olderLineText),
    majorLine(major)
  ].join('\n')

/**
 * What `tim deps node status` prints to stderr when a repo holds a Node
 * pin it does not move: each pin, and what to do about it. Empty when
 * there is none.
 *
 * @param {{unmanaged: {repo: string, file: string, line: number, text: string}[]}} result
 * @returns {string}
 */
export const renderUnmanagedPinsText = ({ unmanaged }) =>
  unmanaged.length === 0
    ? ''
    : [
        'tim deps node does not move these Node pins, so a Node move would leave them behind:',
        ...unmanaged.map(
          ({ repo, file, line, text }) =>
            `  ${repo} ${file}:${line}: ${text.trim()}`
        ),
        'Take each from ARG PARENT_VERSION, or teach tim deps node to move it.'
      ].join('\n')

/**
 * The plain-text report of `tim deps node move`.
 *
 * @param {{repo: string, to: {tag: string}, changed: {file: string, line: number, from: string, to: string}[]}} result
 * @returns {string}
 */
export const renderNodeMoveText = ({ repo, to, changed }) =>
  changed.length === 0
    ? `${repo}: every Node pin is already at ${to.tag}.`
    : [
        `${repo}: moved ${changed.length} Node pins to ${to.tag}:`,
        ...changed.map(
          ({ file, line, from, to: moved }) =>
            `  ${file}:${line}: ${from.trim()} -> ${moved.trim()}`
        )
      ].join('\n')

/**
 * What `tim deps node move` prints to stderr when it left Node pins it
 * does not move. Empty when there is none.
 *
 * @param {{repo: string, left: {file: string, line: number, text: string}[]}} result
 * @returns {string}
 */
export const renderNodeMoveLeftText = ({ repo, left }) =>
  left.length === 0
    ? ''
    : [
        `${repo}: tim deps node does not move these Node pins, so they stay as they were:`,
        ...left.map(
          ({ file, line, text }) => `  ${file}:${line}: ${text.trim()}`
        ),
        'Take each from ARG PARENT_VERSION, or teach tim deps node to move it.'
      ].join('\n')

const registerStatus = (node, { timVersion }) => {
  node
    .command('status')
    .description(
      'Say which Node, DEFRA base image tag and npm each repo pins at origin/main, and the move the Node set makes next: the newest base image release past the cooldown, a security release that skips it, and a newer LTS major. Changes nothing.'
    )
    .option(
      '--repo <name>',
      'Report only this repo. Give it again for more. Without it, every repo the Node set covers, tim included. tim still reads every repo the set covers, so the current line and the target do not change.',
      collectRepo
    )
    .option('--ref <ref>', 'The git ref to read each repo at', 'origin/main')
    .option(
      '--fetch',
      'Fetch origin in each repo first. A repo whose fetch fails is still read, from its local ref, and marked fetched: false.'
    )
    .addHelpText(
      'after',
      "\nThe Node set covers every repo in repos.json on the stack runtime.repos names in config/dependency-sets.json, plus its include, less its exclude. It reads each repo's Dockerfile ARG PARENT_VERSION, .nvmrc, package.json engines and packageManager, and GitHub workflow node-version. It also reads two kinds of Node pin it does not move: a Dockerfile ARG whose name ends in NODE_VERSION or _PARENT_VERSION, and a FROM line on node, defradigital/node or defradigital/node-development with its tag written out. When any repo it reports holds one, it names each on stderr and exits 1, and result.unmanaged lists them. tim is the workspace: tim/package.json and the workspace's own workflows. A repo with an upstream in repos.json takes its pins from that repo when it syncs: its upstream names it, and tim deps node move refuses it.\n" +
        '\nThe current line is the highest Node major any repo runs. The target is the newest tag on that line that every base image in the runtime of config/dependency-sets.json has, whose Node release and image push are both older than defaults.cooldownDays. A Node release nodejs.org marks as a security release skips the cooldown when runtime.securityReleasesSkipCooldown is true: result.security names it, the target is installable now, and result.security.waitingForImage says when no base image carries it yet. A repo on a lower major moves under runtime.majorPolicy, and its changelogs name every Node changelog to read. The to of each repo is the tag, Node and npm to move it to. A repo on the target, or on a newer Node or image, is never moved down: it is behind only on npm, and its to keeps its own Node. result.olderLines lists each lower major with a security release newer than a repo on it, and the image on that major that carries the fix. result.major is a newer even major nodejs.org marks LTS that has a base image: it is never the target.\n' +
        '\nTags come from Docker Hub (DOCKER_HUB_URL when set, else https://hub.docker.com), Node releases from NODEJS_DIST_URL when set, else https://nodejs.org/dist, and npm releases from the npm registry.\n' +
        '\nExamples:\n' +
        '  tim deps node status\n' +
        '  tim deps node status --fetch --json\n' +
        '  tim deps node status --repo trade-imports-ins-administration --repo tim'
    )
    .action(
      makeRunAction({
        parseOptions: zodOptionsParser(statusOptionsSchema),
        run: async (_context, { repo, ref, fetch, workspace }) =>
          nodeSetState({
            workspaceRoot: resolveWorkspaceRoot({ explicit: workspace }),
            repos: repo,
            ref,
            fetch,
            dockerHub: createDockerHubClient(),
            nodejs: createNodejsDistClient(),
            npm: createNpmRegistryClient()
          }),
        renderText: renderNodeStatusText,
        renderTextError: renderUnmanagedPinsText,
        exitCodeForResult: ({ unmanaged }) =>
          unmanaged.length > 0 ? ERROR : OK,
        timVersion
      })
    )
}

const registerMove = (node, { timVersion }) => {
  node
    .command('move')
    .description(
      "Move one repo's Node pins, in its checkout, to a DEFRA base image tag: the Dockerfile ARG PARENT_VERSION, .nvmrc, engines.node, packageManager's npm with --npm, engines.npm when the npm major changes, a workflow's node-version and any Markdown line that names the repo's current Node version. Commits nothing."
    )
    .option('--repo <name>', 'The repo to move, or tim for the workspace')
    .option(
      '--to <tag>',
      'The base image tag, such as 3.2.13-node26.15.1. Leave it out to keep the repo on its Node and tag and move only npm'
    )
    .option('--npm <version>', 'The npm version packageManager moves to')
    .addHelpText(
      'after',
      '\nGive --to, --npm or both. It refuses a repo with an upstream in repos.json, which takes its pins from that repo when it syncs. It refuses a tag that any base image in the runtime of config/dependency-sets.json lacks on Docker Hub, and a pin in a form it cannot move, naming the file and line. It leaves a Node pin it does not move, such as a FROM node: line, as it was, names it on stderr and lists it in result.left. A workflow node-version moves only when it names another major, or a full version. It does not regenerate package-lock.json: run npm install in the repo afterwards.\n' +
        '\nExamples:\n' +
        '  tim deps node move --repo trade-imports-animals-frontend --to 3.2.13-node26.15.1 --npm 11.21.0\n' +
        '  tim deps node move --repo tim --to 3.2.13-node26.15.1 --json\n' +
        '  tim deps node move --repo trade-imports-ins-tests --npm 11.21.3'
    )
    .action(
      makeRunAction({
        parseOptions: zodOptionsParser(moveOptionsSchema),
        run: async (_context, { repo, to, npm, workspace }) =>
          moveRepoNodePins({
            workspaceRoot: resolveWorkspaceRoot({ explicit: workspace }),
            repo,
            tag: to,
            npm,
            dockerHub: createDockerHubClient()
          }),
        renderText: renderNodeMoveText,
        renderTextError: renderNodeMoveLeftText,
        timVersion
      })
    )
}

export const register = (program, { timVersion }) => {
  const node = program
    .command('node')
    .description(
      'The Node set: Node, its DEFRA base image and the npm packageManager names, on one version in every Node repo and tim. Read where each repo is and the next move, or move one repo'
    )
  registerStatus(node, { timVersion })
  registerMove(node, { timVersion })
}
