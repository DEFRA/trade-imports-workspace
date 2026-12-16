import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { TimError } from '../../errors.js'
import { isModuleNotFound } from './module-not-found.js'

const importRefusalOf = ({ flow, error }) =>
  new TimError(
    'USAGE',
    isModuleNotFound(error)
      ? `Can't read the page order from ${flow}: it cannot be imported without installing the frontend. ${error.message}`
      : `Can't read the page order from ${flow}: ${error.message}`,
    error
  )

/**
 * The pages of a real frontend's flow file in flow order, and the page ids
 * each of its sections holds.
 *
 * @param {object} args
 * @param {string} args.checkoutDir
 * @param {string} args.flow - The flow file's path in the checkout
 * @param {Function} [args.log]
 * @returns {Promise<{pages: object[], sectionPageIds: string[][]}>}
 * @throws {TimError} USAGE when the flow file cannot be read or lists no pages
 */
export const flowOf = async ({ checkoutDir, flow, log = () => {} }) => {
  const file = join(checkoutDir, flow)
  const { sections } = await import(pathToFileURL(file).href).catch((error) => {
    log('Could not import the flow file', { flow, err: error })
    throw importRefusalOf({ flow, error })
  })
  const pages = (sections ?? []).flatMap((section) => section.pages ?? [])
  if (pages.length === 0) {
    throw new TimError('USAGE', `The flow file ${flow} lists no pages.`)
  }
  return {
    pages,
    sectionPageIds: (sections ?? []).map((section) =>
      (section.pages ?? []).map(({ id }) => id)
    )
  }
}
