import { lineOfEntry } from './manifest-lines.js'

const overrideEntriesOf = (overrides, path = []) =>
  Object.entries(overrides).flatMap(([key, value]) => {
    const entryPath = key === '.' ? path : [...path, key]
    return typeof value === 'string'
      ? [{ key, path: entryPath, value }]
      : overrideEntriesOf(value, entryPath)
  })

const isReference = (value) => value.startsWith('$')

/**
 * Each npm `overrides` entry in a package.json that names a version
 * rather than a reference to a root dependency, such as `"$joi"`.
 * Dependabot never edits `overrides`, so such a version stays where it is
 * until a person moves it.
 *
 * @param {{file: string, text: string}} manifest
 * @returns {{check: 'overrides', file: string, line: number, text: string, message: string}[]}
 */
export const literalOverridesIn = ({ file, text }) => {
  const { overrides } = JSON.parse(text)
  if (!overrides) return []
  const lines = text.split('\n')
  const overridesLine = lineOfEntry(lines, 'overrides', '{')
  return overrideEntriesOf(overrides)
    .filter(({ value }) => !isReference(value))
    .map(({ key, path, value }) => {
      const line = lineOfEntry(lines, key, value, overridesLine)
      return {
        check: 'overrides',
        file,
        line,
        text: lines[line - 1].trim(),
        message: `npm overrides sets ${path.join(' > ')} to ${value}. Dependabot never moves a version written in overrides: reference a root dependency, written "$<package>", instead.`
      }
    })
}
