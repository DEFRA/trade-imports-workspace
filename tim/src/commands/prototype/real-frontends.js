import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { repoPath } from '../../constants/repos.js'
import { TimError } from '../../errors.js'
import { prototypeRoot } from '../../prototype-page/prototype-root.js'

/**
 * The `frontends` of the design prototype's real frontends file.
 *
 * @param {string} workspaceRoot
 * @returns {Record<string, { cloneUrl: string, sets: Record<string, object> }>}
 * @throws {TimError} NOT_FOUND when the file is missing
 */
export const realFrontendsOf = (workspaceRoot) => {
  const registryFile = join(
    prototypeRoot(workspaceRoot),
    'app',
    'config',
    'real-frontends.json'
  )
  if (!existsSync(registryFile)) {
    throw new TimError(
      'NOT_FOUND',
      `Cannot find the design prototype's real frontends file at ${registryFile}.`
    )
  }
  return JSON.parse(readFileSync(registryFile, 'utf8')).frontends
}

/**
 * The registry entry of one set in the design prototype's real frontends
 * file: the frontend it belongs to, that frontend's clone URL and clone
 * folder in the workspace, and the set's own `name`, `flow`, `branch`,
 * `specPrefix` and `pin`, and the settings a capture of the set's test suite
 * needs: its `fitScript`, its Playwright `projects`, its `pagePath` and its
 * `pageAddresses` (page id to the path template a page is served at).
 *
 * @param {string} workspaceRoot
 * @param {string} setId
 * @param {object} [frontends] - The file's frontends, when already read
 * @returns {{ frontend: string, cloneUrl: string, repoFolder: string, setId: string, name?: string, flow?: string, branch?: string, specPrefix?: string, pin?: string, fitScript?: string, projects?: string[], pagePath?: string, pageAddresses?: Record<string, string> }}
 * @throws {TimError} NOT_FOUND when no frontend lists the set
 */
export const realSetOf = (
  workspaceRoot,
  setId,
  frontends = realFrontendsOf(workspaceRoot)
) => {
  const [frontend, { cloneUrl, sets } = {}] =
    Object.entries(frontends).find(([, { sets: listed }]) =>
      Object.hasOwn(listed, setId)
    ) ?? []
  if (!cloneUrl) {
    throw new TimError(
      'NOT_FOUND',
      `The design prototype's real frontends file lists no frontend with the set ${setId}.`
    )
  }
  return {
    frontend,
    cloneUrl,
    repoFolder: repoPath(workspaceRoot, basename(cloneUrl, '.git')),
    setId,
    ...sets[setId]
  }
}

export const realRepoFolderOf = (workspaceRoot, setId) =>
  realSetOf(workspaceRoot, setId).repoFolder

/** The set ids the registry lists, in order. */
export const realSetIdsOf = (
  workspaceRoot,
  frontends = realFrontendsOf(workspaceRoot)
) => Object.values(frontends).flatMap(({ sets }) => Object.keys(sets))
