import { timWorkspaceRoot } from '../../test-support/roster.js'
import { loadBacklogSchema } from '../backlog-schema.js'

export const row = (overrides = {}) => ({
  id: 'inc-001',
  title: 'Show the notification list',
  detail:
    'An importer sees their own notifications, so they can pick one up again.',
  acceptanceCriteria: [
    'The list shows only notifications the signed-in user created.'
  ],
  dependsOn: [],
  status: 'todo',
  ...overrides
})

export const backlogOf = (...rows) => ({ programme: 'demo', increments: rows })

export const rowNamed = (backlog, id) =>
  backlog.increments.find((candidate) => candidate.id === id)

export const loadWorkspaceBacklogSchema = () =>
  loadBacklogSchema(timWorkspaceRoot)
