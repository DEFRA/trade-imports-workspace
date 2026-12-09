import { describe, test, expect } from 'vitest'
import { createCliWorkspace } from '../test-support/tim-cli.js'
import {
  nightlyJob,
  nightlyWindow,
  writeNightlyJobs
} from '../test-support/nightly-workspace.js'
import { readNightlyRegistry, cronPromptMarker } from './jobs.js'

const workspaceWith = (registry) => {
  const root = createCliWorkspace('tim-nightly-jobs-')
  writeNightlyJobs(root, registry)
  return root
}

const workspaceWithJobs = (jobs) =>
  workspaceWith({ window: nightlyWindow(), jobs })

const refusalFor = (message) =>
  expect.objectContaining({
    code: 'PARSE',
    message: `config/nightly-jobs.json: ${message}`
  })

describe('#readNightlyRegistry', () => {
  test('Should return the window and each job with its prompt behind the nightly marker', () => {
    const root = workspaceWithJobs([nightlyJob()])

    const registry = readNightlyRegistry(root)

    expect(registry).toEqual({
      window: { start: '21:00', end: '07:00', weekends: true },
      jobs: [
        {
          ...nightlyJob(),
          cronPrompt:
            '[nightly:digest] Run the nightly-digest skill unattended.'
        }
      ]
    })
  })

  test('Should refuse with NOT_FOUND when the file is missing', () => {
    const root = createCliWorkspace('tim-nightly-jobs-')

    expect(() => readNightlyRegistry(root)).toThrow(
      expect.objectContaining({
        code: 'NOT_FOUND',
        message: 'Cannot find config/nightly-jobs.json.'
      })
    )
  })

  test('Should refuse with PARSE when the file is not JSON', () => {
    const root = workspaceWith('{ not json')

    expect(() => readNightlyRegistry(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: expect.stringMatching(
          /^config\/nightly-jobs\.json is not valid JSON: /
        )
      })
    )
  })

  test('Should refuse a cron that starts on the hour', () => {
    const root = workspaceWithJobs([nightlyJob({ cron: '0 5 * * *' })])

    expect(() => readNightlyRegistry(root)).toThrow(
      refusalFor('jobs.0.cron must start at a fixed minute that is not 0 or 30')
    )
  })

  test('Should refuse a cron that starts on the half hour', () => {
    const root = workspaceWithJobs([nightlyJob({ cron: '30 5 * * *' })])

    expect(() => readNightlyRegistry(root)).toThrow(
      refusalFor('jobs.0.cron must start at a fixed minute that is not 0 or 30')
    )
  })

  test('Should refuse a cron without 5 fields', () => {
    const root = workspaceWithJobs([nightlyJob({ cron: '13 7 * *' })])

    expect(() => readNightlyRegistry(root)).toThrow(
      refusalFor(
        'jobs.0.cron must have 5 fields: minute hour day-of-month month day-of-week'
      )
    )
  })

  test('Should refuse a job named twice', () => {
    const root = workspaceWithJobs([
      nightlyJob(),
      nightlyJob({ cron: '13 21 * * *' })
    ])

    expect(() => readNightlyRegistry(root)).toThrow(
      refusalFor('the job digest is named twice.')
    )
  })

  test('Should refuse a registry with no window', () => {
    const root = workspaceWith({ jobs: [nightlyJob()] })

    expect(() => readNightlyRegistry(root)).toThrow(
      refusalFor('window must be an object with start, end and weekends')
    )
  })

  test('Should refuse a window time that is not a 24-hour time', () => {
    const root = workspaceWith({
      window: nightlyWindow({ start: '9pm' }),
      jobs: []
    })

    expect(() => readNightlyRegistry(root)).toThrow(
      refusalFor('window.start must be a 24-hour time such as 21:00')
    )
  })

  test('Should refuse a window that closes when it opens', () => {
    const root = workspaceWith({
      window: nightlyWindow({ start: '07:00', end: '07:00' }),
      jobs: []
    })

    expect(() => readNightlyRegistry(root)).toThrow(
      refusalFor('window.end must close at a different time from when it opens')
    )
  })

  test('Should refuse a window with no weekends setting', () => {
    const root = workspaceWith({
      window: { start: '21:00', end: '07:00' },
      jobs: []
    })

    expect(() => readNightlyRegistry(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: expect.stringMatching(
          /^config\/nightly-jobs\.json: window\.weekends /
        )
      })
    )
  })
})

describe('#cronPromptMarker', () => {
  test('Should mark a prompt with the job name', () => {
    expect(cronPromptMarker('deps-fix')).toBe('[nightly:deps-fix]')
  })
})
