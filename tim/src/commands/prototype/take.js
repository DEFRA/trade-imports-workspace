import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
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
import { exportPage } from '../../prototype-page/export/index.js'
import { placeholdersFor } from '../../prototype-page/placeholders.js'
import {
  removeTakenPage,
  writeTakenPage
} from '../../prototype-page/take-files.js'

export const DESIGN_PROTOTYPE_REPO = 'trade-imports-prototype'

const nameSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/)

const validatePositionals = ({ overlayId, pageId }) => {
  const bad = [
    ['overlay', overlayId],
    ['page', pageId]
  ].find(([, value]) => !nameSchema.safeParse(value).success)
  if (bad) {
    throw new TimError(
      'USAGE',
      `"${bad[1]}" is not a valid ${bad[0]} name. Use lower-case letters, numbers and hyphens, starting with a letter or number.`
    )
  }
}

const prototypeRoot = (workspaceRoot) =>
  repoPath(workspaceRoot, DESIGN_PROTOTYPE_REPO)

const overlayDirOf = (workspaceRoot, overlayId) =>
  join(prototypeRoot(workspaceRoot), 'overlays', overlayId)

const liveDataPagesOf = (workspaceRoot, overlayId) => {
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
  const { frontends } = JSON.parse(readFileSync(registryFile, 'utf8'))
  return (
    Object.values(frontends)
      .map(({ sets }) => sets[overlayId])
      .find(Boolean)?.liveDataPages ?? []
  )
}

const refuseLiveDataPage = (workspaceRoot, { overlayId, pageId }) => {
  if (liveDataPagesOf(workspaceRoot, overlayId).includes(pageId)) {
    throw new TimError(
      'REFUSED',
      `Page ${pageId} shows the participant's own answers, so it cannot be taken. Its real page stays in use.`
    )
  }
}

const pinOf = (overlayDir, exported) => {
  const manifestFile = join(overlayDir, 'overlay.json')
  const manifest = existsSync(manifestFile)
    ? JSON.parse(readFileSync(manifestFile, 'utf8'))
    : {}
  return manifest.pin ?? exported.pin
}

export const takePage = async ({
  workspaceRoot,
  overlayId,
  pageId,
  client,
  custom
}) => {
  refuseLiveDataPage(workspaceRoot, { overlayId, pageId })
  const exported = await exportPage({ client, overlayId, pageId, custom })
  const placeholders = placeholdersFor(exported.fields)
  const overlayDir = overlayDirOf(workspaceRoot, overlayId)
  const files = writeTakenPage({
    overlayDir,
    exported,
    pin: pinOf(overlayDir, exported),
    placeholders
  })
  return { overlayId, pageId: exported.page.id, files }
}

export const letGoOfPage = ({ workspaceRoot, overlayId, pageId }) => ({
  overlayId,
  pageId,
  removed: removeTakenPage({
    overlayDir: overlayDirOf(workspaceRoot, overlayId),
    pageId
  })
})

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

export const registrationFor =
  ({
    name,
    description,
    example,
    work,
    needsPrototype = true,
    custom = false
  }) =>
  (parent, { timVersion }) => {
    const command = parent
      .command(`${name} <overlay> <page>`)
      .description(description)
    if (needsPrototype) addPrototypeOptions(command, { custom })
    command
      .addHelpText('after', `\nExample:\n  ${example}\n`)
      .action(async function action(overlayId, pageId, opts) {
        const globalOpts = this.optsWithGlobals()
        try {
          validatePositionals({ overlayId, pageId })
          const workspaceRoot = resolveWorkspaceRoot({
            explicit: globalOpts.workspace
          })
          const result = await work({
            workspaceRoot,
            overlayId,
            pageId,
            custom: opts.custom ?? false,
            client: needsPrototype
              ? createPrototypeClient({ baseUrl: opts.prototypeUrl })
              : undefined
          })
          process.stdout.write(
            `${globalOpts.json ? JSON.stringify(jsonEnvelope({ ok: true, result, timVersion })) : JSON.stringify(result)}\n`
          )
          process.exit(OK)
        } catch (error) {
          const payload = errorPayloadFor(error)
          process.stderr.write(`${payload.message}\n`)
          process.exit(exitCodeFor(error))
        }
      })
  }

export const registerTake = registrationFor({
  name: 'take',
  description:
    'Take a real page into a design prototype overlay so you can change its words. Needs the prototype running.',
  example: 'tim prototype take high-risk-plants arrival-status',
  work: takePage,
  custom: true
})

export const registerLetGo = registrationFor({
  name: 'let-go',
  description:
    'Give a taken page back to the real frontend by removing its files from the overlay.',
  example: 'tim prototype let-go high-risk-plants arrival-status',
  work: letGoOfPage,
  needsPrototype: false
})
