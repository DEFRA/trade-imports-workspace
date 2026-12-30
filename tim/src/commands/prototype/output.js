import { jsonEnvelope, exitCodeFor, errorPayloadFor } from '../envelope.js'

export const emit = (text) => process.stdout.write(`${text}\n`)
export const emitError = (text) => process.stderr.write(`${text}\n`)

/**
 * Writes a failed command's output and returns the exit code to end with:
 * the error envelope on stdout with `json`, else the message on stderr.
 *
 * @param {unknown} error
 * @param {{ json?: boolean, timVersion: string }} options
 * @returns {number}
 */
export const reportFailure = (error, { json, timVersion }) => {
  if (json) {
    emit(
      JSON.stringify(
        jsonEnvelope({
          ok: false,
          error: errorPayloadFor(error),
          timVersion
        })
      )
    )
  } else {
    emitError(error.message ?? String(error))
  }
  return exitCodeFor(error)
}
