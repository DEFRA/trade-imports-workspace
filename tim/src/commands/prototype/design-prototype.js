import { z } from 'zod'
import { OK } from '../../constants/exitCodes.js'
import { TimError } from '../../errors.js'
import { JOURNEY_NAME_PATTERN } from '../../prototype-page/journey-name.js'
import { jsonEnvelope } from '../envelope.js'
import { emit, reportFailure } from './output.js'

export const verboseLogOf = ({ verbose }) =>
  verbose
    ? (message, fields) =>
        process.stderr.write(`${JSON.stringify({ message, ...fields })}\n`)
    : () => {}

export const journeyNameSchema = (message) =>
  z.string().trim().regex(JOURNEY_NAME_PATTERN, message)

export const parseOptions = (schema, options) => {
  const result = schema.safeParse(options)
  if (!result.success) {
    throw new TimError('USAGE', result.error.issues[0].message)
  }
  return result.data
}

export const runAction = async ({ globalOpts, timVersion, run, render }) => {
  try {
    const result = await run()
    emit(
      globalOpts.json
        ? JSON.stringify(jsonEnvelope({ ok: true, result, timVersion }))
        : render(result)
    )
    process.exit(OK)
  } catch (error) {
    process.exit(reportFailure(error, { json: globalOpts.json, timVersion }))
  }
}
