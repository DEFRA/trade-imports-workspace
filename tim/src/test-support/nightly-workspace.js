import { execa } from 'execa'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { repoPath } from '../constants/repos.js'
import { fixtureDependencySetsText } from './deps-workspace.js'
import { createCliWorkspace } from './tim-cli.js'

const IDENTITY = [
  '-c',
  'user.name=tim-test',
  '-c',
  'user.email=tim-test@example.invalid'
]

export const nightlyJob = (overrides = {}) => ({
  name: 'digest',
  skill: 'nightly-digest',
  prompt: 'Run the nightly-digest skill unattended.',
  cron: '13 7 * * 1-5',
  enabled: true,
  purpose: 'Write the morning digest.',
  ...overrides
})

export const nightlyWindow = (overrides = {}) => ({
  start: '21:00',
  end: '07:00',
  weekends: true,
  ...overrides
})

export const writeNightlyJobs = (workspaceRoot, registry) => {
  mkdirSync(join(workspaceRoot, 'config'), { recursive: true })
  writeFileSync(
    join(workspaceRoot, 'config', 'nightly-jobs.json'),
    typeof registry === 'string' ? registry : JSON.stringify(registry)
  )
}

export const writeStopFile = (workspaceRoot, text) => {
  mkdirSync(join(workspaceRoot, 'workareas', 'nightly'), { recursive: true })
  writeFileSync(join(workspaceRoot, 'workareas', 'nightly', 'STOP'), text)
}

const commitAll = async (root, message) => {
  await execa('git', ['-C', root, 'add', '.'])
  await execa('git', [
    ...IDENTITY,
    '-C',
    root,
    'commit',
    '--quiet',
    '-m',
    message
  ])
}

const initCommittedRepo = async (root, message) => {
  await execa('git', ['init', '--quiet', '-b', 'main', root])
  await commitAll(root, message)
}

export const writeWorkspaceFile = (root, relativePath, text) => {
  mkdirSync(dirname(join(root, relativePath)), { recursive: true })
  writeFileSync(join(root, relativePath), text)
}

export const commitWorkspaceFile = async (root, relativePath, text) => {
  writeWorkspaceFile(root, relativePath, text)
  await commitAll(root, relativePath)
}

export const NIGHTLY_ROSTER = [
  { name: 'trade-imports-stub', stack: 'java', npmUpgradeDefault: false }
]

const writeRoster = (root, repos) =>
  writeFileSync(
    join(root, 'repos.json'),
    JSON.stringify({ reposDir: 'repos', githubOrg: 'DEFRA', repos })
  )

/**
 * A committed, clean workspace repo holding `config/nightly-jobs.json` with
 * the default window and the given jobs, the fixture dependency sets, a
 * `repos.json` of `roster` and a `tim` folder, ignoring `repos/`, and
 * `workareas/` apart from `workareas/shared/`, as the real workspace does.
 *
 * @param {object[]} [jobs]
 * @param {object} [options]
 * @param {object[]} [options.roster] - The `repos` of `repos.json`
 * @returns {Promise<string>} The workspace root
 */
export const createNightlyWorkspace = async (
  jobs = [nightlyJob()],
  { roster = NIGHTLY_ROSTER } = {}
) => {
  const root = createCliWorkspace('tim-nightly-')
  writeNightlyJobs(root, { window: nightlyWindow(), jobs })
  writeFileSync(
    join(root, 'config', 'dependency-sets.json'),
    fixtureDependencySetsText()
  )
  writeRoster(root, roster)
  mkdirSync(join(root, 'tim'))
  writeFileSync(
    join(root, '.gitignore'),
    '/repos/\nworkareas/*\n!workareas/shared/\n'
  )
  await initCommittedRepo(root, 'workspace')
  return root
}

/**
 * A committed, clean repo cloned at `repos/<repo>` in the workspace.
 *
 * @param {string} workspaceRoot
 * @param {string} repo - A repo named in the roster
 * @returns {Promise<string>} The repo's path
 */
export const createNightlyRepo = async (workspaceRoot, repo) => {
  const path = repoPath(workspaceRoot, repo)
  writeWorkspaceFile(path, 'README.md', `${repo}\n`)
  await initCommittedRepo(path, repo)
  return path
}
