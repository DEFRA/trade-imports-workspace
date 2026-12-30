import { run } from '../exec/exec.js'
import { TimError } from '../errors.js'
import { WORKSPACE_FOLDER } from './envelope-repos.js'

/** The key the workspace repo goes by when a gate adds it to a backlog's repos. */
export const WORKSPACE_REPO_KEY = 'workspace'

const RUN_STATE_AND_SPEC_FOLDERS = ['workareas/', 'openspec/']

const DOCS_AND_SKILLS_FOLDERS = ['docs', '.claude', 'config', 'tools']

const UNTRACKED = '??'

const isRunStateOrSpec = (path) =>
  RUN_STATE_AND_SPEC_FOLDERS.some((folder) => path.startsWith(folder))

const ownCodeFoldersOf = (gates) => {
  const rungs = gates.repos[WORKSPACE_FOLDER]?.rungs ?? []
  return [
    ...new Set([
      ...rungs.map(({ cwd }) => cwd ?? '.'),
      ...DOCS_AND_SKILLS_FOLDERS
    ])
  ]
}

const isInside = (path, folders) =>
  folders.some((folder) => folder === '.' || path.startsWith(`${folder}/`))

const statusEntryOf = (entry) => {
  const pathStart = 3
  return { letters: entry.slice(0, 2), path: entry.slice(pathStart) }
}

const statusEntries = async (workspaceRoot) => {
  const { exitCode, stdout, stderr } = await run(
    'git',
    ['status', '--porcelain=v1', '-z', '--no-renames', '--untracked-files=all'],
    { cwd: workspaceRoot, reject: false }
  )
  if (exitCode !== 0) {
    throw new TimError(
      'UNKNOWN',
      `git status failed in ${workspaceRoot}: ${stderr.trim()}`
    )
  }
  return stdout.split('\0').filter(Boolean).map(statusEntryOf)
}

/**
 * The files the workspace repo itself has changed since its last commit,
 * leaving out `workareas/` and `openspec/`: every tracked change, staged or
 * not, deletions included, and every untracked file inside a folder the
 * workspace's own gates.json rungs run in or under `docs/`, `.claude/`,
 * `config/` or `tools/`. Sorted.
 *
 * @param {string} workspaceRoot
 * @param {{repos: Record<string, {rungs: {cwd?: string}[]}>}} gates - From loadGates
 * @returns {Promise<string[]>}
 * @throws {TimError} UNKNOWN when git status fails
 */
export const workspaceChanges = async (workspaceRoot, gates) => {
  const ownCodeFolders = ownCodeFoldersOf(gates)
  const entries = await statusEntries(workspaceRoot)
  return entries
    .filter(({ path }) => !isRunStateOrSpec(path))
    .filter(
      ({ letters, path }) =>
        letters !== UNTRACKED || isInside(path, ownCodeFolders)
    )
    .map(({ path }) => path)
    .sort()
}
