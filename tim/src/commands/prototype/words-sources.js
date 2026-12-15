import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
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
