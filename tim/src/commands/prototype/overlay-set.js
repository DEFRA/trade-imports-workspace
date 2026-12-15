import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { z } from 'zod'
import { resolveWorkspaceRoot } from '../../env/workspace-root.js'
import { repoPath } from '../../constants/repos.js'
import { OK } from '../../constants/exitCodes.js'
import { TimError } from '../../errors.js'
import { jsonEnvelope, exitCodeFor, errorPayloadFor } from '../envelope.js'
import {
  DEFAULT_URL,
  createPrototypeClient
} from '../../clients/prototype-client.js'

export const DESIGN_PROTOTYPE_REPO = 'trade-imports-prototype'

const nameSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/)

const validateNames = (names) => {
  const bad = names
    .filter(([, value]) => value !== undefined)
    .find(([, value]) => !nameSchema.safeParse(value).success)
  if (bad) {
    throw new TimError(
      'USAGE',
      `"${bad[1]}" is not a valid ${bad[0]} name. Use lower-case letters, numbers and hyphens, starting with a letter or number.`
    )
  }
}

export const validateOverlayName = (overlayId) =>
  validateNames([['overlay', overlayId]])

const validatePositionals = ({ overlayId, secondId, secondName }) =>
  validateNames([
    ['overlay', overlayId],
    [secondName, secondId]
  ])

export const prototypeRoot = (workspaceRoot) =>
  repoPath(workspaceRoot, DESIGN_PROTOTYPE_REPO)

export const overlayDirOf = (workspaceRoot, overlayId) =>
  join(prototypeRoot(workspaceRoot), 'overlays', overlayId)

const frontendsOf = (workspaceRoot) => {
  const registryFile = join(
    prototypeRoot(workspaceRoot),
    'app',
    'config',
    'real-frontends.json'
  )
  if (!existsSync(registryFile)) {
    throw new TimError(
      'NOT_FOUND',
      `Cannot find the design prototype's real frontends file at ${registryFile}.`
    )
  }
  return JSON.parse(readFileSync(registryFile, 'utf8')).frontends
}

export const setEntryOf = (workspaceRoot, overlayId) =>
  Object.values(frontendsOf(workspaceRoot))
    .map(({ sets }) => sets[overlayId])
    .find(Boolean) ?? {}

/**
 * The folder of the real frontend an overlay runs, where the workspace clones
 * it: the registry's clone URL for the overlay's `frontend`.
 *
 * @throws {TimError} NOT_FOUND when the overlay, the registry or the frontend is missing
 */
export const realRepoFolderOf = (workspaceRoot, overlayId) => {
  const overlayFile = join(
    overlayDirOf(workspaceRoot, overlayId),
    'overlay.json'
  )
  if (!existsSync(overlayFile)) {
    throw new TimError(
      'NOT_FOUND',
      `Cannot find the overlay ${overlayId}: there is no ${overlayFile}.`
    )
  }
  const { frontend } = JSON.parse(readFileSync(overlayFile, 'utf8'))
  const { cloneUrl } = frontendsOf(workspaceRoot)[frontend] ?? {}
  if (!cloneUrl) {
    throw new TimError(
      'NOT_FOUND',
      `The real frontends file lists no clone URL for ${frontend}, the frontend of ${overlayId}.`
    )
  }
  return repoPath(workspaceRoot, basename(cloneUrl, '.git'))
}

const addPrototypeOptions = (command, { custom }) => {
  command.option(
    '--prototype-url <url>',
    'Where the prototype runs',
    DEFAULT_URL
  )
  if (custom) {
    command.option('--custom', 'Take the page as a custom page')
  }
}

const addExtraOptions = (command, extraOptions) =>
  extraOptions.forEach(({ flags, description }) =>
    command.option(flags, description)
  )

export const verboseLogOf = ({ verbose }) =>
  verbose
    ? (message, fields) =>
        process.stderr.write(`${JSON.stringify({ message, ...fields })}\n`)
    : () => {}

const runWork = async ({
  command,
  work,
  needsPrototype,
  secondName,
  hasExtraOptions
}) => {
  const globalOpts = command.optsWithGlobals()
  const [overlayId, secondId] = command.args
  const opts = command.opts()
  validatePositionals({ overlayId, secondId, secondName })
  const workspaceRoot = resolveWorkspaceRoot({ explicit: globalOpts.workspace })
  return work({
    workspaceRoot,
    overlayId,
    secondId,
    ...(hasExtraOptions && { options: opts }),
    custom: opts.custom ?? false,
    client: needsPrototype
      ? createPrototypeClient({ baseUrl: opts.prototypeUrl })
      : undefined,
    log: verboseLogOf(globalOpts)
  })
}

export const registrationFor =
  ({
    name,
    description,
    example,
    work,
    needsPrototype = true,
    custom = false,
    takesPage = true,
    secondName = 'page',
    extraOptions = [],
    render = (result) => JSON.stringify(result)
  }) =>
  (parent, { timVersion }) => {
    const command = parent
      .command(`${name} <overlay>${takesPage ? ` <${secondName}>` : ''}`)
      .description(description)
    if (needsPrototype) addPrototypeOptions(command, { custom })
    addExtraOptions(command, extraOptions)
    command
      .addHelpText('after', `\nExample:\n  ${example}\n`)
      .action(async function action() {
        const globalOpts = this.optsWithGlobals()
        try {
          const result = await runWork({
            command: this,
            work,
            needsPrototype,
            secondName,
            hasExtraOptions: extraOptions.length > 0
          })
          process.stdout.write(
            `${globalOpts.json ? JSON.stringify(jsonEnvelope({ ok: true, result, timVersion })) : render(result)}\n`
          )
          process.exit(OK)
        } catch (error) {
          const payload = errorPayloadFor(error)
          process.stderr.write(`${payload.message}\n`)
          if (globalOpts.json) {
            process.stdout.write(
              `${JSON.stringify(jsonEnvelope({ ok: false, error: payload, timVersion }))}\n`
            )
          }
          process.exit(exitCodeFor(error))
        }
      })
  }

/**
 * Whether a page is one of its set's live-data pages: a page that shows the
 * participant's own answers or lists, such as check answers, the hub or the
 * dashboard.
 */
export const isLiveDataPage = ({ liveDataPages = [] }, pageId) =>
  liveDataPages.includes(pageId) || pageId === 'hub'
