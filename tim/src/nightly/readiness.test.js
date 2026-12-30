import { describe, test, expect } from 'vitest'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  NIGHTLY_ROSTER,
  commitWorkspaceFile,
  createNightlyRepo,
  createNightlyWorkspace,
  nightlyJob,
  nightlyWindow,
  writeNightlyJobs,
  writeStopFile,
  writeWorkspaceFile
} from '../test-support/nightly-workspace.js'
import { checkNightlyReadiness, readStopFile } from './readiness.js'

const readyEnv = { SONAR_TOKEN: 'sonar-test-token' }

const NODE_REPO = {
  name: 'trade-imports-prototype',
  stack: 'node',
  npmUpgradeDefault: false
}

const checkNamed = (readiness, name) =>
  readiness.checks.find((check) => check.name === name)

describe('#checkNightlyReadiness', () => {
  test('Should be ready when every check passes', async () => {
    const root = await createNightlyWorkspace()

    const readiness = await checkNightlyReadiness(root, { env: readyEnv })

    expect(readiness.ready).toBe(true)
    expect(readiness.checks.map(({ name, ok }) => ({ name, ok }))).toEqual([
      { name: 'sonar-token', ok: true },
      { name: 'no-anthropic-api-key', ok: true },
      { name: 'stop-file', ok: true },
      { name: 'jobs-config', ok: true },
      { name: 'clean-checkouts', ok: true },
      { name: 'node-set-checkouts', ok: true }
    ])
  })

  test('Should list every job with its cron prompt', async () => {
    const root = await createNightlyWorkspace([
      nightlyJob(),
      nightlyJob({ name: 'deps-fix', cron: '13 9,21 * * *', enabled: false })
    ])

    const { jobs } = await checkNightlyReadiness(root, { env: readyEnv })

    expect(
      jobs.map(({ name, enabled, cronPrompt }) => ({
        name,
        enabled,
        cronPrompt
      }))
    ).toEqual([
      {
        name: 'digest',
        enabled: true,
        cronPrompt: '[nightly:digest] Run the nightly-digest skill unattended.'
      },
      {
        name: 'deps-fix',
        enabled: false,
        cronPrompt:
          '[nightly:deps-fix] Run the nightly-digest skill unattended.'
      }
    ])
  })

  test('Should fail the sonar-token check when SONAR_TOKEN is blank', async () => {
    const root = await createNightlyWorkspace()

    const readiness = await checkNightlyReadiness(root, {
      env: { SONAR_TOKEN: ' ' }
    })

    expect(readiness.ready).toBe(false)
    expect(checkNamed(readiness, 'sonar-token')).toEqual({
      name: 'sonar-token',
      ok: false,
      detail:
        'SONAR_TOKEN is not set, so the Sonar push gate would skip. Set it in ~/.zshrc and restart the session.'
    })
  })

  test('Should fail when ANTHROPIC_API_KEY is set', async () => {
    const root = await createNightlyWorkspace()

    const readiness = await checkNightlyReadiness(root, {
      env: { ...readyEnv, ANTHROPIC_API_KEY: 'sk-ant-test' }
    })

    expect(readiness.ready).toBe(false)
    expect(checkNamed(readiness, 'no-anthropic-api-key').ok).toBe(false)
  })

  test('Should fail and give the reason when the stop file exists', async () => {
    const root = await createNightlyWorkspace()
    writeStopFile(root, 'Holding while main is red\n')

    const readiness = await checkNightlyReadiness(root, { env: readyEnv })

    expect(readiness.ready).toBe(false)
    expect(checkNamed(readiness, 'stop-file')).toEqual({
      name: 'stop-file',
      ok: false,
      detail:
        'workareas/nightly/STOP exists: Holding while main is red. Remove it to let the jobs run.'
    })
  })

  test('Should fail the jobs-config check when the registry is invalid', async () => {
    const root = await createNightlyWorkspace()
    writeNightlyJobs(root, {
      window: nightlyWindow(),
      jobs: [nightlyJob({ cron: '0 5 * * *' })]
    })

    const readiness = await checkNightlyReadiness(root, { env: readyEnv })

    expect(checkNamed(readiness, 'jobs-config')).toEqual({
      name: 'jobs-config',
      ok: false,
      detail:
        'config/nightly-jobs.json: jobs.0.cron must start at a fixed minute that is not 0 or 30'
    })
    expect(readiness.jobs).toEqual([])
  })

  test('Should fail the jobs-config check when the window opens and closes at one time', async () => {
    const root = await createNightlyWorkspace()
    writeNightlyJobs(root, {
      window: nightlyWindow({ start: '21:00', end: '21:00' }),
      jobs: [nightlyJob()]
    })

    const readiness = await checkNightlyReadiness(root, { env: readyEnv })

    expect(checkNamed(readiness, 'jobs-config')).toEqual({
      name: 'jobs-config',
      ok: false,
      detail:
        'config/nightly-jobs.json: window.end must close at a different time from when it opens'
    })
    expect(readiness.window).toBeNull()
  })

  test('Should describe the window in the jobs-config check and return it', async () => {
    const root = await createNightlyWorkspace()

    const readiness = await checkNightlyReadiness(root, { env: readyEnv })

    expect(checkNamed(readiness, 'jobs-config').detail).toBe(
      'config/nightly-jobs.json lists 1 jobs, 1 turned on. The window runs from 21:00 to 07:00, and all weekend.'
    )
    expect(readiness.window).toEqual({
      start: '21:00',
      end: '07:00',
      weekends: true
    })
  })

  test('Should name the workspace when it has uncommitted changes', async () => {
    const root = await createNightlyWorkspace()
    writeFileSync(join(root, 'notes.txt'), 'draft\n')

    const readiness = await checkNightlyReadiness(root, { env: readyEnv })

    expect(checkNamed(readiness, 'clean-checkouts')).toEqual({
      name: 'clean-checkouts',
      ok: false,
      detail: 'Uncommitted changes in: workspace'
    })
  })

  test('Should pass the clean-checkouts check with an untracked folder under workareas/shared/', async () => {
    const root = await createNightlyWorkspace()
    writeWorkspaceFile(root, 'workareas/shared/handover/notes.md', 'draft\n')

    const readiness = await checkNightlyReadiness(root, { env: readyEnv })

    expect(checkNamed(readiness, 'clean-checkouts')).toEqual({
      name: 'clean-checkouts',
      ok: true,
      detail:
        'The workspace, outside workareas/, and every cloned repo are clean'
    })
  })

  test('Should pass the clean-checkouts check with a tracked file under workareas/shared/ modified', async () => {
    const root = await createNightlyWorkspace()
    await commitWorkspaceFile(root, 'workareas/shared/plan.md', 'plan\n')
    writeWorkspaceFile(root, 'workareas/shared/plan.md', 'plan, edited\n')

    const readiness = await checkNightlyReadiness(root, { env: readyEnv })

    expect(checkNamed(readiness, 'clean-checkouts').ok).toBe(true)
  })

  test('Should name the workspace when it has a change outside workareas/ as well as one inside', async () => {
    const root = await createNightlyWorkspace()
    writeWorkspaceFile(root, 'workareas/shared/notes.md', 'draft\n')
    writeWorkspaceFile(root, 'docs/workareas.md', 'draft\n')

    const readiness = await checkNightlyReadiness(root, { env: readyEnv })

    expect(checkNamed(readiness, 'clean-checkouts')).toEqual({
      name: 'clean-checkouts',
      ok: false,
      detail: 'Uncommitted changes in: workspace'
    })
  })

  test('Should name a cloned repo with an untracked file in its own workareas/ folder', async () => {
    const root = await createNightlyWorkspace()
    const repo = await createNightlyRepo(root, 'trade-imports-stub')
    writeWorkspaceFile(repo, 'workareas/notes.md', 'draft\n')

    const readiness = await checkNightlyReadiness(root, { env: readyEnv })

    expect(checkNamed(readiness, 'clean-checkouts')).toEqual({
      name: 'clean-checkouts',
      ok: false,
      detail: 'Uncommitted changes in: trade-imports-stub'
    })
  })

  test('Should name a repo in the Node set that has no checkout', async () => {
    const root = await createNightlyWorkspace([nightlyJob()], {
      roster: [...NIGHTLY_ROSTER, NODE_REPO]
    })

    const readiness = await checkNightlyReadiness(root, { env: readyEnv })

    expect(readiness.ready).toBe(false)
    expect(checkNamed(readiness, 'node-set-checkouts')).toEqual({
      name: 'node-set-checkouts',
      ok: false,
      detail:
        'No checkout of: trade-imports-prototype. Every Node move but a security move waits for it. Run tim workspace setup to clone it.'
    })
  })

  test('Should pass the node-set-checkouts check once every repo in the Node set is cloned', async () => {
    const root = await createNightlyWorkspace([nightlyJob()], {
      roster: [...NIGHTLY_ROSTER, NODE_REPO]
    })
    await createNightlyRepo(root, NODE_REPO.name)

    const readiness = await checkNightlyReadiness(root, { env: readyEnv })

    expect(checkNamed(readiness, 'node-set-checkouts')).toEqual({
      name: 'node-set-checkouts',
      ok: true,
      detail: 'Every repo in the Node set has a checkout'
    })
  })

  test('Should fail the node-set-checkouts check when the dependency sets are missing', async () => {
    const root = await createNightlyWorkspace()
    rmSync(join(root, 'config', 'dependency-sets.json'))

    const readiness = await checkNightlyReadiness(root, { env: readyEnv })

    expect(checkNamed(readiness, 'node-set-checkouts')).toEqual({
      name: 'node-set-checkouts',
      ok: false,
      detail: expect.stringContaining('config/dependency-sets.json')
    })
  })

  test('Should fail the fetch check when origin cannot be fetched', async () => {
    const root = await createNightlyWorkspace()

    const readiness = await checkNightlyReadiness(root, {
      env: readyEnv,
      fetch: true
    })

    expect(readiness.ready).toBe(false)
    expect(checkNamed(readiness, 'fetch')).toEqual({
      name: 'fetch',
      ok: false,
      detail: 'Fetching origin failed in: workspace'
    })
  })
})

describe('#readStopFile', () => {
  test('Should report not stopped when the file is absent', async () => {
    const root = await createNightlyWorkspace()

    expect(readStopFile(root)).toEqual({
      stopped: false,
      path: join(root, 'workareas', 'nightly', 'STOP'),
      reason: null
    })
  })

  test('Should report stopped with no reason when the file is empty', async () => {
    const root = await createNightlyWorkspace()
    writeStopFile(root, '\n')

    expect(readStopFile(root)).toEqual({
      stopped: true,
      path: join(root, 'workareas', 'nightly', 'STOP'),
      reason: null
    })
  })
})
