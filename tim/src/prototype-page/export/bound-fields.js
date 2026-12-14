import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gateReadsOf } from './gate-reads.js'

const importModule = (file) => import(pathToFileURL(file).href)

const isObligation = (value) =>
  value !== null &&
  typeof value === 'object' &&
  typeof value.id === 'string' &&
  typeof value.name === 'string'

const isSectionFile = (file) =>
  file.endsWith('.js') && !file.endsWith('.test.js')

const obligationsIn = async (setDir) => {
  const sectionsDir = join(setDir, 'obligations', 'sections')
  if (!existsSync(sectionsDir)) return []
  const modules = await Promise.all(
    readdirSync(sectionsDir)
      .filter(isSectionFile)
      .map((file) => importModule(join(sectionsDir, file)))
  )
  const obligations = modules.flatMap((exported) =>
    Object.values(exported).filter(isObligation)
  )
  return [...new Map(obligations.map((item) => [item.id, item])).values()]
}

const boundFieldOf =
  (readIds) =>
  ({ field, obligation }) => ({
    name: field,
    obligation: obligation.name,
    mandatory: obligation.status === 'mandatory',
    gateRead: readIds.has(obligation.id)
  })

/**
 * The fields a feature folder's evaluation binds, each with its
 * obligation's name, whether it is mandatory, and whether some obligation's
 * `applyTo` gate reads it. A folder with no evaluation binds no fields.
 *
 * @param {object} args
 * @param {string} args.setDir - The set's folder in the checkout
 * @param {string} args.folder - The page's feature folder
 * @returns {Promise<{ fields: object[], unrecognisedGates: string[] }>}
 */
export const boundFieldsOf = async ({ setDir, folder }) => {
  if (!existsSync(join(folder, 'evaluation.js'))) {
    return { fields: [], unrecognisedGates: [] }
  }
  const { evaluationBindings } = await importModule(
    join(folder, 'evaluation.js')
  )
  const { readIds, unrecognised } = gateReadsOf(await obligationsIn(setDir))
  return {
    fields: evaluationBindings.bindings.map(boundFieldOf(readIds)),
    unrecognisedGates: unrecognised
  }
}
