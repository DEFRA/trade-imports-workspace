import semver from 'semver'
import { setOfPackage } from '../policy.js'
import { lineOfEntry } from './manifest-lines.js'

const DEPENDENCY_SECTIONS = [
  'dependencies',
  'devDependencies',
  'optionalDependencies'
]

const declarationsOf = (contents) =>
  DEPENDENCY_SECTIONS.flatMap((section) =>
    Object.entries(contents[section] ?? {}).map(([name, declared]) => ({
      section,
      name,
      declared
    }))
  )

/**
 * Each member of a cross-repo set that a package.json declares with a
 * range or anything else that is not an exact version. Regenerating the
 * lockfile can move such a member off the version the set holds in every
 * other repo.
 *
 * @param {{file: string, text: string}} manifest
 * @param {object[]} sets - `sets` from `loadDependencySets`
 * @returns {{check: 'set-ranges', file: string, line: number, text: string, message: string}[]}
 */
export const rangedSetMembersIn = ({ file, text }, sets) => {
  const crossRepoSets = sets.filter(({ scope }) => scope === 'cross-repo')
  const lines = text.split('\n')
  return declarationsOf(JSON.parse(text)).flatMap(
    ({ section, name, declared }) => {
      const set = setOfPackage(crossRepoSets, name)
      if (!set || semver.valid(declared)) return []
      const line = lineOfEntry(
        lines,
        name,
        declared,
        lineOfEntry(lines, section, '{')
      )
      return [
        {
          check: 'set-ranges',
          file,
          line,
          text: lines[line - 1].trim(),
          message: `${name} is in the cross-repo set ${set.name}, but ${section} declares it as ${declared}. Write the exact version the set is on.`
        }
      ]
    }
  )
}
