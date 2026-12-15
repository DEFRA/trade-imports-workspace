import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { z } from 'zod'
import { repoPath } from '../../constants/repos.js'
import { TimError } from '../../errors.js'
import { prototypeRoot } from './design-prototype.js'

const nameSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/)

export const validateOverlayName = (overlayId) => {
  if (!nameSchema.safeParse(overlayId).success) {
    throw new TimError(
      'USAGE',
      `"${overlayId}" is not a valid overlay name. Use lower-case letters, numbers and hyphens, starting with a letter or number.`
    )
  }
}

export const overlayDirOf = (workspaceRoot, overlayId) => {
  const folder = join(prototypeRoot(workspaceRoot), 'overlays', overlayId)
  if (!existsSync(folder)) {
    throw new TimError(
      'NOT_FOUND',
      `The design prototype holds no pages taken from ${overlayId}: there is no ${folder}.`
    )
  }
  return folder
}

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

export const realRepoFolderOf = (workspaceRoot, overlayId) => {
  const { cloneUrl } =
    Object.values(frontendsOf(workspaceRoot)).find(({ sets }) =>
      Object.hasOwn(sets, overlayId)
    ) ?? {}
  if (!cloneUrl) {
    throw new TimError(
      'NOT_FOUND',
      `The design prototype's real frontends file lists no frontend with the set ${overlayId}.`
    )
  }
  return repoPath(workspaceRoot, basename(cloneUrl, '.git'))
}
