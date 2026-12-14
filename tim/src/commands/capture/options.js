import { existsSync } from 'node:fs'
import { z } from 'zod'
import { TimError } from '../../errors.js'

const FULL_SHA = /^[0-9a-f]{40}$/

const isHttpUrl = (value) => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

const optionsSchema = z
  .object({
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
      .optional(),
    baseUrl: z
      .string()
      .refine(
        isHttpUrl,
        'Give --base-url an http or https address, such as http://localhost:3059.'
      )
      .optional(),
    webServer: z.boolean().optional(),
    storageState: z.string().min(1).optional()
  })
  .superRefine((options, context) => {
    const issue = (message) => context.addIssue({ code: 'custom', message })
    const noWebServer = options.webServer === false
    const needsCommit = (name) =>
      issue(
        `${name} needs --commit, so tim can run the suite from a folder it owns.`
      )
    if (!options.commit) {
      if (options.baseUrl) needsCommit('--base-url')
      else if (options.storageState) needsCommit('--storage-state')
      else if (noWebServer) needsCommit('--no-web-server')
    }
    if (noWebServer && !options.baseUrl) {
      issue(
        '--no-web-server needs --base-url, so the suite knows where the app is.'
      )
    }
    if (options.storageState && !existsSync(options.storageState)) {
      issue(`Can't find the storage state file ${options.storageState}.`)
    }
  })

export const parseCaptureOptions = (opts) => {
  const result = optionsSchema.safeParse(opts)
  if (!result.success) {
    throw new TimError('USAGE', result.error.issues[0].message)
  }
  const { webServer, ...parsed } = result.data
  return { ...parsed, noWebServer: webServer === false }
}
