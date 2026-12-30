import { z } from 'zod'
import { TimError } from '../../errors.js'

const FULL_SHA = /^[0-9a-f]{40}$/

const optionsSchema = z.object({
  workarea: z
    .string()
    .trim()
    .min(1, 'Name a workarea, such as shared/my-programme.'),
  app: z
    .string()
    .trim()
    .min(1, 'Name an app with --app, such as --app animals-frontend.'),
  commit: z
    .string()
    .regex(FULL_SHA, 'Give --commit the full 40-character sha.')
    .optional()
})

export const parseCaptureOptions = (opts) => {
  const result = optionsSchema.safeParse(opts)
  if (!result.success) {
    throw new TimError('USAGE', result.error.issues[0].message)
  }
  return result.data
}
