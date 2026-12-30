import { readJsonFile, writeJsonAtomic } from '../backlog/io.js'
import { sourcesProblems } from './checks.js'
import { problemsError } from './problems.js'

const replacingById = (existing, added) => [
  ...existing.map(
    (source) => added.find(({ id }) => id === source.id) ?? source
  ),
  ...added.filter(({ id }) => !existing.some((source) => source.id === id))
]

const precedenceWith = (precedence, added) => [
  ...precedence,
  ...added.map(({ id }) => id).filter((id) => !precedence.includes(id))
]

/**
 * Add sources to a sources.json, or replace the ones with the same id. A new
 * id is appended to `precedence`; an id already there keeps its rank. The file
 * is written only when the result is in the shape `tim distil check` reads.
 *
 * @param {object} args
 * @param {string} args.sourcesPath - The workarea's sources.json
 * @param {object} args.schema - The parsed sources.schema.json
 * @param {object[]} args.sources - Sources to add or replace
 * @returns {{added: string[], replaced: string[]}} The ids of each
 * @throws {TimError} NOT_FOUND, PARSE, or LINT when the result would not be in shape; the file is left as it was
 */
export const writeSources = ({ sourcesPath, schema, sources }) => {
  const current = readJsonFile(sourcesPath)
  const existingIds = current.sources.map(({ id }) => id)
  const next = {
    ...current,
    sources: replacingById(current.sources, sources),
    precedence: precedenceWith(current.precedence, sources)
  }
  const problems = sourcesProblems(next, schema)
  if (problems.length) throw problemsError(problems, `in ${sourcesPath}`)
  writeJsonAtomic(sourcesPath, next)
  return {
    added: sources
      .map(({ id }) => id)
      .filter((id) => !existingIds.includes(id)),
    replaced: sources
      .map(({ id }) => id)
      .filter((id) => existingIds.includes(id))
  }
}
