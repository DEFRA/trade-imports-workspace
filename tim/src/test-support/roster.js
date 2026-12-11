import { fileURLToPath } from 'node:url'
import { isWorkspaceBranchSynced, rosterOf } from '../constants/repos.js'

export const timWorkspaceRoot = fileURLToPath(
  new URL('../../..', import.meta.url)
)

export const bundledRoster = rosterOf(timWorkspaceRoot)

export const isSyncedRepo = (repo) =>
  isWorkspaceBranchSynced(timWorkspaceRoot, repo)

export const syncedRepos = bundledRoster.repos.filter(isSyncedRepo)

export const exemptRepos = bundledRoster.repos.filter(
  (repo) => !isSyncedRepo(repo)
)
