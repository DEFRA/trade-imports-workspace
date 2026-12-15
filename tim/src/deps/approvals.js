import { TimError } from '../errors.js'
import {
  assertApprovedChangesInScope,
  holdScopesOf,
  loadDependencySets
} from './dependency-sets.js'
import { exactVersionOf } from './exact-version.js'
import { rangeCoversVersion } from './policy.js'

const exactVersionGiven = (to) => {
  const read = exactVersionOf(to)
  if (!read) {
    throw new TimError(
      'USAGE',
      `--to must be an exact version, such as 13.0.0. You gave "${to}".`
    )
  }
  return read
}

const coversVersion = (approvedChange, version) =>
  version === undefined || rangeCoversVersion(approvedChange, version)

/**
 * The changes a person has approved in advance in
 * `config/dependency-sets.json`, narrowed to one package, to those whose
 * range covers one version, and to those that cover one repo, for each
 * filter given.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} [args.packageName]
 * @param {string} [args.to] - The exact version an upgrade moves to, such as 13.0.0
 * @param {string} [args.repo]
 * @returns {{approvedChanges: object[]}}
 * @throws {TimError} USAGE when the version is not exact or an approved change covers a repo out of scope
 */
export const listApprovedChanges = ({
  workspaceRoot,
  packageName,
  to,
  repo
}) => {
  const exactTarget = to === undefined ? undefined : exactVersionGiven(to)
  const dependencySets = loadDependencySets(workspaceRoot)
  assertApprovedChangesInScope(
    dependencySets.approvedChanges,
    holdScopesOf(workspaceRoot, dependencySets)
  )
  return {
    approvedChanges: dependencySets.approvedChanges.filter(
      (approvedChange) =>
        (packageName === undefined || approvedChange.package === packageName) &&
        (repo === undefined || approvedChange.repos.includes(repo)) &&
        coversVersion(approvedChange, exactTarget)
    )
  }
}
