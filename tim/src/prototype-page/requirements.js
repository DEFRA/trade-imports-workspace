import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseSpecMarkdown } from '../spec/corpus.js'

export const REQUIREMENTS_FILE = 'requirements.json'

const specFileOf = ({ workspaceRoot, specPrefix, pageId }) =>
  join(
    workspaceRoot,
    'openspec',
    'specs',
    specPrefix,
    'journey-pages',
    pageId,
    'spec.md'
  )

const requirementsOfPage = (args) => {
  if (!args.specPrefix) return []
  const file = specFileOf(args)
  if (!existsSync(file)) return []
  return parseSpecMarkdown(readFileSync(file, 'utf8'))
    .filter(({ id }) => id)
    .map(({ id, name }) => ({ id, title: name }))
}

/**
 * The requirement ids and titles of every page of a set that has a page
 * spec under `openspec/specs/<specPrefix>/journey-pages/<page id>/spec.md`.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} [args.specPrefix] - The set's spec prefix; without one no page has requirements
 * @param {{ id: string }[]} args.inventoryRows - The pages of the set's real journey
 * @returns {{ pages: Record<string, { id: string, title: string }[]> }}
 */
export const requirementsOf = ({
  workspaceRoot,
  specPrefix,
  inventoryRows
}) => ({
  pages: Object.fromEntries(
    inventoryRows
      .map(({ id }) => [
        id,
        requirementsOfPage({ workspaceRoot, specPrefix, pageId: id })
      ])
      .filter(([, requirements]) => requirements.length > 0)
  )
})

/** Writes `requirements.json` into the overlay folder and returns its name. */
export const writeRequirements = ({ overlayDir, ...args }) => {
  writeFileSync(
    join(overlayDir, REQUIREMENTS_FILE),
    `${JSON.stringify(requirementsOf(args), null, 2)}\n`
  )
  return REQUIREMENTS_FILE
}
