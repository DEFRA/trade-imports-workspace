import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseSpecMarkdown } from '../spec/corpus.js'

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

const requirementsOfPage = ({ workspaceRoot, specPrefix, pageId }) => {
  if (!specPrefix) return []
  const file = specFileOf({ workspaceRoot, specPrefix, pageId })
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
 * @param {{ id: string }[]} args.pages - The pages of the set's real journey
 * @returns {Record<string, { id: string, title: string }[]>} By page id, for the pages that have any
 */
export const requirementsOf = ({ workspaceRoot, specPrefix, pages }) =>
  Object.fromEntries(
    pages
      .map(({ id }) => [
        id,
        requirementsOfPage({ workspaceRoot, specPrefix, pageId: id })
      ])
      .filter(([, requirements]) => requirements.length > 0)
  )
