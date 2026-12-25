import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import { execa } from 'execa'
import { readFileSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  BACKLOG_SCHEMA_PATH,
  INTAKE_SCHEMA_PATH
} from '../../backlog/backlog-schema.js'
import {
  backlogPathIn,
  readBacklogRows,
  writeBacklogRows
} from '../../backlog/__fixtures__/backlog-file.js'
import { row } from '../../backlog/__fixtures__/backlog-rows.js'
import {
  intakeRecord,
  statement
} from '../../backlog/__fixtures__/intake-record.js'
import {
  makeWorkareaWorkspace,
  ticketBacklogRepos
} from '../../backlog/__fixtures__/workarea-workspace.js'

const here = dirname(fileURLToPath(import.meta.url))
const cliPath = join(here, '..', '..', 'cli.js')

const WORKAREA = 'shared/demo'

let held

const openWorkspace = (contents = {}) => {
  held?.remove()
  held = makeWorkareaWorkspace({ backlogSchemas: true, ...contents })
}

const backlogPath = () => backlogPathIn(held.root, WORKAREA)

const writeBacklog = (rows, envelope) =>
  writeBacklogRows(held.root, WORKAREA, rows, envelope)

const DECLARED_REPOS = {
  repos: {
    frontend: 'repos/trade-imports-animals-frontend',
    plantsfrontend: 'repos/trade-imports-plants-frontend',
    tests: 'repos/trade-imports-ins-tests'
  }
}

const readRows = () => readBacklogRows(held.root, WORKAREA)

const runTim = (args) =>
  execa(
    'node',
    [cliPath, 'backlog', ...args, '--workspace', held.root, '--json'],
    {
      reject: false
    }
  )

const envelopeOf = (run) => JSON.parse(run.stdout.trim())

const ticketBacklog = (...rows) => ({
  programme: 'demo',
  ticket: 'EUDPA-100',
  repos: ticketBacklogRepos,
  increments: rows
})

const citedRow = () =>
  row({
    acceptanceCriteria: [
      'The list shows only notifications the signed-in user created. (ticket:EUDPA-100 AC1)'
    ]
  })

beforeEach(() => {
  openWorkspace()
})

afterEach(() => {
  held.remove()
})

describe('tim backlog check', () => {
  test('passes a backlog in the one shape, with counts', async () => {
    writeBacklog([row(), row({ id: 'inc-002', status: 'done' })])
    const run = await runTim(['check', WORKAREA])
    expect(run.exitCode).toBe(0)
    expect(envelopeOf(run).result).toEqual({
      path: backlogPath(),
      problems: [],
      counts: { todo: 1, done: 1 },
      total: 2
    })
  })

  test('exits 1 and names every problem', async () => {
    writeBacklog([row({ filesToTouch: ['a.js'] })])
    const run = await runTim(['check', WORKAREA])
    expect(run.exitCode).toBe(1)
    expect(envelopeOf(run).errors[0].message).toBe(
      `1 problems in ${backlogPath()}:\ninc-001 carries "filesToTouch". A row says what, why and acceptance; the build plans the how.`
    )
  })

  test('names an externalDependsOn whose workarea has no backlog', async () => {
    writeBacklog([
      row({ externalDependsOn: [{ workarea: 'shared/other', id: 'inc-001' }] })
    ])

    const run = await runTim(['check', WORKAREA])

    expect(envelopeOf(run).errors[0].message).toBe(
      `1 problems in ${backlogPath()}:\ninc-001 depends on inc-001 in shared/other, which has no backlog.json.`
    )
  })

  test('refuses a workarea outside workareas/', async () => {
    const run = await runTim(['check', '../elsewhere'])
    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe(
      'Workarea "../elsewhere" must be a path inside workareas/, such as shared/my-programme.'
    )
  })

  test('names a missing backlog', async () => {
    const run = await runTim(['check', WORKAREA])
    expect(envelopeOf(run).errors[0].message).toBe(
      `Can't find ${backlogPath()}.`
    )
  })

  test('names a missing backlog schema', async () => {
    writeBacklog([row()])
    rmSync(join(held.root, BACKLOG_SCHEMA_PATH))

    const run = await runTim(['check', WORKAREA])

    expect(envelopeOf(run).errors[0].message).toBe(
      `Can't find the backlog schema at ${join(held.root, BACKLOG_SCHEMA_PATH)}. tim checks every backlog against it.`
    )
  })

  describe('a backlog that names a ticket', () => {
    test('passes with the summary of its intake record when every criterion is covered', async () => {
      openWorkspace({
        backlogs: { [WORKAREA]: ticketBacklog(citedRow()) },
        intakeRecords: { [WORKAREA]: intakeRecord() }
      })

      const run = await runTim(['check', WORKAREA])

      expect(run.exitCode).toBe(0)
      expect(envelopeOf(run).result.intake).toEqual({
        ticket: 'EUDPA-100',
        readiness: 'READY',
        statementIds: ['AC1'],
        statementCount: 1,
        questionCount: 0,
        notBuiltStatementIds: [],
        questions: [],
        escalation: null,
        rowsToBuild: ['inc-001'],
        rowsToBuildCount: 1
      })
    })

    test('exits 1 naming the criterion no row covers', async () => {
      openWorkspace({
        backlogs: { [WORKAREA]: ticketBacklog(citedRow()) },
        intakeRecords: {
          [WORKAREA]: intakeRecord({
            statements: [
              statement(),
              statement({
                id: 'AC2',
                text: 'The list is sorted by date.',
                coveredBy: []
              })
            ]
          })
        }
      })

      const run = await runTim(['check', WORKAREA])

      expect(run.exitCode).toBe(1)
      expect(envelopeOf(run).errors[0].message).toBe(
        `1 problems in ${backlogPath()}:\nAcceptance criterion AC2 is not covered by a row and has no reason it is not built: "The list is sorted by date."`
      )
    })

    test('exits 1 saying the intake writes the record when there is none', async () => {
      openWorkspace({
        backlogs: { [WORKAREA]: ticketBacklog(citedRow()) }
      })

      const run = await runTim(['check', WORKAREA])

      expect(run.exitCode).toBe(1)
      expect(envelopeOf(run).errors[0].message).toBe(
        `1 problems in ${backlogPath()}:\nEUDPA-100 has no intake.json beside its backlog. The ticket intake writes it.`
      )
    })

    test('exits 1 naming the missing intake schema', async () => {
      openWorkspace({
        backlogs: { [WORKAREA]: ticketBacklog(citedRow()) },
        intakeRecords: { [WORKAREA]: intakeRecord() }
      })
      rmSync(join(held.root, INTAKE_SCHEMA_PATH))

      const run = await runTim(['check', WORKAREA])

      expect(envelopeOf(run).errors[0].message).toBe(
        `Can't find the intake schema at ${join(held.root, INTAKE_SCHEMA_PATH)}. tim checks every ticket backlog against it.`
      )
    })
  })

  test('leaves a stray intake.json beside a backlog with no ticket unread', async () => {
    openWorkspace({
      backlogs: { [WORKAREA]: { programme: 'demo', increments: [row()] } },
      intakeRecords: { [WORKAREA]: { not: 'a record' } }
    })

    const run = await runTim(['check', WORKAREA])

    expect(envelopeOf(run).result).toEqual({
      path: backlogPath(),
      problems: [],
      counts: { todo: 1 },
      total: 1
    })
  })
})

describe('tim backlog next', () => {
  test('prints the next buildable id', async () => {
    writeBacklog([
      row({ status: 'done' }),
      row({ id: 'inc-002', dependsOn: ['inc-001'] })
    ])
    const run = await runTim(['next', WORKAREA])
    expect(envelopeOf(run).result.next).toBe('inc-002')
  })

  test('returns null in JSON when nothing is buildable', async () => {
    writeBacklog([row({ status: 'done' })])

    const run = await runTim(['next', WORKAREA])

    expect(envelopeOf(run).result.next).toBeNull()
  })

  test('prints NONE in text when nothing is buildable', async () => {
    writeBacklog([row({ status: 'done' })])
    const run = await execa(
      'node',
      [cliPath, 'backlog', 'next', WORKAREA, '--workspace', held.root],
      { reject: false }
    )
    expect(run.stdout.trim()).toBe('NONE')
  })
})

describe('tim backlog set', () => {
  test('records a commit and a status, and writes the file', async () => {
    writeBacklog([row()])
    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--commit',
      'abc1234',
      '--status',
      'done'
    ])
    expect(run.exitCode).toBe(0)
    expect(readRows()).toEqual([row({ commit: 'abc1234', status: 'done' })])
  })

  test('adds a pull request, then marks it merged', async () => {
    writeBacklog([row()])
    const url = 'https://github.com/DEFRA/x/pull/9'
    await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--pr',
      JSON.stringify({ repo: 'frontend', url, number: 9 })
    ])
    await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--pr',
      JSON.stringify({ url, merged: true, sha: 'f00ba12' })
    ])
    expect(readRows()[0].prs).toEqual([
      { repo: 'frontend', url, number: 9, merged: true, sha: 'f00ba12' }
    ])
  })

  test('adds a note and an open question', async () => {
    writeBacklog([row()])
    await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--note',
      'ATTEMPT FAILED: ladder red',
      '--open-question',
      'Who may see drafts?'
    ])
    const [updated] = readRows()
    expect(updated.notes).toEqual(['ATTEMPT FAILED: ladder red'])
    expect(updated.openQuestions).toEqual(['Who may see drafts?'])
  })

  test('removes an open question by its number and keeps the rest', async () => {
    writeBacklog([
      row({ openQuestions: ['Who may see drafts?', 'Does it merge?'] })
    ])

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--remove-open-question',
      '2'
    ])

    expect(run.exitCode).toBe(0)
    expect(readRows()[0].openQuestions).toEqual(['Who may see drafts?'])
  })

  test('refuses an open question number that is not a whole number from 1', async () => {
    writeBacklog([row({ openQuestions: ['Who may see drafts?'] })])

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--remove-open-question',
      '0'
    ])

    expect(envelopeOf(run).errors[0].message).toBe(
      '--remove-open-question must be the number of an open question, counting from 1.'
    )
    expect(readRows()[0].openQuestions).toEqual(['Who may see drafts?'])
  })

  test('sets a merge ref per repo and keeps the refs already there', async () => {
    writeBacklog([
      row({
        repos: ['frontend', 'tests'],
        merge: { frontend: 'origin/other' }
      })
    ])

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--merge',
      'tests=origin/main'
    ])

    expect(run.exitCode).toBe(0)
    expect(readRows()[0].merge).toEqual({
      frontend: 'origin/other',
      tests: 'origin/main'
    })
  })

  test('sets several merge refs in one call', async () => {
    writeBacklog([row({ repos: ['frontend', 'tests'] })])

    await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--merge',
      'frontend=origin/main',
      '--merge',
      'tests=origin/main'
    ])

    expect(readRows()[0].merge).toEqual({
      frontend: 'origin/main',
      tests: 'origin/main'
    })
  })

  test('refuses a merge into a repo the increment does not build', async () => {
    writeBacklog([row({ repos: ['frontend'] })])

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--merge',
      'tests=origin/main'
    ])

    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe(
      "inc-001 does not build tests, so it can't merge into it. Its repos are: frontend."
    )
    expect(readRows()).toEqual([row({ repos: ['frontend'] })])
  })

  test('refuses a merge that is not repoKey=ref', async () => {
    writeBacklog([row({ repos: ['tests'] })])

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--merge',
      'origin/main'
    ])

    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe(
      '--merge "origin/main" must be <repoKey>=<ref>, such as tests=origin/main.'
    )
  })

  test('replaces the repos the increment builds', async () => {
    writeBacklog([row({ repos: ['frontend', 'tests'] })], DECLARED_REPOS)

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--repos',
      'frontend,plantsfrontend,tests'
    ])

    expect(run.exitCode).toBe(0)
    expect(readRows()[0].repos).toEqual(['frontend', 'plantsfrontend', 'tests'])
  })

  test('keeps one of a repo named twice', async () => {
    writeBacklog([row({ repos: ['frontend'] })], DECLARED_REPOS)

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--repos',
      'frontend,tests,frontend'
    ])

    expect(run.exitCode).toBe(0)
    expect(readRows()[0].repos).toEqual(['frontend', 'tests'])
  })

  test('refuses a repo the backlog does not declare', async () => {
    writeBacklog([row({ repos: ['frontend'] })], DECLARED_REPOS)

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--repos',
      'frontend,plantsbackend'
    ])

    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe(
      "The backlog declares no plantsbackend, so inc-001 can't build it. Its repos are: frontend, plantsfrontend, tests."
    )
  })

  test('refuses taking away a repo the increment merges a ref into', async () => {
    writeBacklog(
      [row({ repos: ['frontend', 'tests'], merge: { tests: 'origin/main' } })],
      DECLARED_REPOS
    )

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--repos',
      'frontend'
    ])

    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe(
      "inc-001 merges a ref into tests, so that repo can't be taken off its repos. Clear the merge ref first."
    )
  })

  test('refuses --repos with no repo in it', async () => {
    writeBacklog([row({ repos: ['frontend'] })], DECLARED_REPOS)

    const run = await runTim(['set', WORKAREA, 'inc-001', '--repos', ' , '])

    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe(
      '--repos must name at least one repo key, such as frontend,tests. A row with no repos builds nothing.'
    )
  })

  test('refuses a repo key that is not one', async () => {
    writeBacklog([row({ repos: ['frontend'] })], DECLARED_REPOS)

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--repos',
      'Plants Frontend'
    ])

    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe(
      '--repos must be repo keys separated by commas, such as frontend,plantsfrontend,tests. "Plants Frontend" is not a repo key.'
    )
  })

  test('writes nothing when the values are already there', async () => {
    writeBacklog([row()])
    const before = readFileSync(backlogPath(), 'utf8')

    const run = await runTim(['set', WORKAREA, 'inc-001', '--status', 'todo'])

    expect(envelopeOf(run).result.changed).toEqual({})
    expect(readFileSync(backlogPath(), 'utf8')).toBe(before)
  })

  test('refuses an unknown status before writing', async () => {
    writeBacklog([row()])
    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--status',
      'finished'
    ])
    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe(
      '--status must be one of: todo, blocked, done, deferred, dropped, rejected, merged-into.'
    )
    expect(readRows()).toEqual([row()])
  })

  test('refuses a pull request with no url', async () => {
    writeBacklog([row()])
    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--pr',
      '{"repo":"frontend"}'
    ])
    expect(envelopeOf(run).errors[0].message).toBe(
      '--pr must be a JSON object with a "url".'
    )
  })

  test('refuses a call that changes nothing', async () => {
    writeBacklog([row()])
    const run = await runTim(['set', WORKAREA, 'inc-001'])
    expect(envelopeOf(run).errors[0].message).toBe(
      'Give at least one of --title, --detail, --criterion, --add-criterion, --status, --commit, --ticket, --branch, --note, --open-question, --remove-open-question, --pr, --merge, --repos, --depends-on, --external-depends-on, --attempt or --rigour.'
    )
  })

  test('records how far an attempt got, then clears it', async () => {
    writeBacklog([row()])
    const attempt = {
      stage: 'ladder',
      reason: 'ladder-red',
      at: '2026-10-30T11:00:00Z',
      planReviewed: true,
      work: {
        kind: 'patches',
        files: ['logs/inc-001-preserve-frontend.staged.patch']
      }
    }

    await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--attempt',
      JSON.stringify(attempt)
    ])
    const written = readRows()[0].attempt
    await runTim(['set', WORKAREA, 'inc-001', '--attempt', 'none'])

    expect(written).toEqual(attempt)
    expect(readRows()[0]).toEqual(row())
  })

  test('refuses an attempt that is not valid JSON', async () => {
    writeBacklog([row()])
    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--attempt',
      'ladder'
    ])

    expect(envelopeOf(run).errors[0].message).toBe(
      '--attempt "ladder" is not valid JSON.'
    )
    expect(readRows()).toEqual([row()])
  })

  test('refuses an attempt whose stage is not a stage', async () => {
    writeBacklog([row()])
    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--attempt',
      '{"stage":"land","reason":"ladder-red","at":"2026-10-30T11:00:00Z","planReviewed":true,"work":{"kind":"wip"}}'
    ])

    expect(envelopeOf(run).errors[0].message).toBe(
      '--attempt must be "none", or a JSON object with a "stage" of implement, review or ladder, a "reason", an "at", a "planReviewed" and a "work" with a "kind".'
    )
    expect(readRows()).toEqual([row()])
  })

  test('replaces the rows an increment depends on', async () => {
    writeBacklog([
      row(),
      row({ id: 'inc-002' }),
      row({ id: 'inc-003', dependsOn: ['inc-001'] })
    ])

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-003',
      '--depends-on',
      'inc-001, inc-002'
    ])

    expect([run.exitCode, readRows()[2].dependsOn]).toEqual([
      0,
      ['inc-001', 'inc-002']
    ])
  })

  test('clears the rows an increment depends on when given none', async () => {
    writeBacklog([row(), row({ id: 'inc-002', dependsOn: ['inc-001'] })])

    await runTim(['set', WORKAREA, 'inc-002', '--depends-on', ''])

    expect(readRows()[1].dependsOn).toEqual([])
  })

  test('refuses, writing nothing, a dependency the backlog does not have', async () => {
    writeBacklog([row(), row({ id: 'inc-002' })])
    const before = readFileSync(backlogPath(), 'utf8')

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-002',
      '--depends-on',
      'inc-001,inc-009'
    ])

    expect([
      run.exitCode,
      envelopeOf(run).errors[0].message,
      readFileSync(backlogPath(), 'utf8')
    ]).toEqual([
      2,
      "The backlog has no inc-009, so inc-002 can't depend on it.",
      before
    ])
  })

  test('refuses an increment that depends on itself', async () => {
    writeBacklog([row()])

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--depends-on',
      'inc-001'
    ])

    expect([run.exitCode, envelopeOf(run).errors[0].message]).toEqual([
      2,
      "inc-001 can't depend on itself."
    ])
  })

  test('replaces the rows an increment waits for in other backlogs', async () => {
    writeBacklogRows(held.root, 'shared/other', [
      row({ id: 'inc-304' }),
      row({ id: 'inc-305' })
    ])
    writeBacklog([
      row({ externalDependsOn: [{ workarea: 'shared/old', id: 'inc-009' }] })
    ])

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--external-depends-on',
      'shared/other:inc-304, shared/other:inc-305,shared/other:inc-304'
    ])

    expect([run.exitCode, readRows()[0].externalDependsOn]).toEqual([
      0,
      [
        { workarea: 'shared/other', id: 'inc-304' },
        { workarea: 'shared/other', id: 'inc-305' }
      ]
    ])
  })

  test('clears the rows an increment waits for in other backlogs when given none', async () => {
    writeBacklog([
      row({ externalDependsOn: [{ workarea: 'shared/other', id: 'inc-304' }] })
    ])

    await runTim(['set', WORKAREA, 'inc-001', '--external-depends-on', ''])

    expect(readRows()[0].externalDependsOn).toEqual([])
  })

  test('refuses, writing nothing, a wait on a row its backlog does not have', async () => {
    writeBacklogRows(held.root, 'shared/other', [row({ id: 'inc-304' })])
    writeBacklog([row()])
    const before = readFileSync(backlogPath(), 'utf8')

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--external-depends-on',
      'shared/other:inc-399'
    ])

    expect([run.exitCode, readFileSync(backlogPath(), 'utf8')]).toEqual([
      1,
      before
    ])
    expect(envelopeOf(run).errors[0].message).toMatch(
      /^That change would put the backlog out of shape:\ninc-001 .*inc-399/
    )
  })

  test('refuses a wait on another backlog that is not a workarea:row pair', async () => {
    writeBacklog([row()])

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--external-depends-on',
      'inc-304'
    ])

    expect([run.exitCode, envelopeOf(run).errors[0].message]).toEqual([
      2,
      '--external-depends-on must be workarea:row pairs separated by commas, such as shared/my-programme/themes/other:inc-304. "inc-304" is not one.'
    ])
  })

  test('refuses a dependency that is not a row id', async () => {
    writeBacklog([row()])

    const run = await runTim([
      'set',
      WORKAREA,
      'inc-001',
      '--depends-on',
      'inc 002'
    ])

    expect(envelopeOf(run).errors[0].message).toBe(
      '--depends-on must be row ids separated by commas, such as inc-206,inc-210. "inc 002" is not a row id.'
    )
  })

  test('sets a row’s rigour', async () => {
    writeBacklog([row()])

    const run = await runTim(['set', WORKAREA, 'inc-001', '--rigour', 'fast'])

    expect(run.exitCode).toBe(0)
    expect(readRows()[0].rigour).toBe('fast')
  })

  test('clears a row’s rigour with "none"', async () => {
    writeBacklog([row({ rigour: 'fast' })])

    const run = await runTim(['set', WORKAREA, 'inc-001', '--rigour', 'none'])

    expect(run.exitCode).toBe(0)
    expect(Object.hasOwn(readRows()[0], 'rigour')).toBe(false)
  })

  test('refuses a rigour that is not a preset', async () => {
    writeBacklog([row()])

    const run = await runTim(['set', WORKAREA, 'inc-001', '--rigour', 'quick'])

    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe(
      '--rigour must be "none" to clear it, or one of full, standard, fast.'
    )
  })

  test('names an id that is not in the backlog', async () => {
    writeBacklog([row()])
    const run = await runTim(['set', WORKAREA, 'inc-009', '--status', 'done'])
    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe(
      "Can't find inc-009 in the backlog."
    )
  })
})

describe('tim backlog combine-candidates', () => {
  test('lists a pair that shares code and changes no file', async () => {
    writeBacklog([
      row({ id: 'inc-001', touches: ['frontend:src/server/origin'] }),
      row({ id: 'inc-002', touches: ['frontend:src/server/origin/page'] })
    ])
    const before = readFileSync(backlogPath(), 'utf8')

    const run = await runTim(['combine-candidates', WORKAREA])

    expect(run.exitCode).toBe(0)
    expect(envelopeOf(run).result).toMatchObject({
      rowsToBuild: 2,
      candidates: [
        {
          rows: ['inc-001', 'inc-002'],
          sharedTouches: ['frontend:src/server/origin/page'],
          waitingRow: null
        }
      ]
    })
    expect(readFileSync(backlogPath(), 'utf8')).toBe(before)
  })

  test('says in plain words which rows pair and why', async () => {
    writeBacklog([
      row({ id: 'inc-001' }),
      row({ id: 'inc-002', dependsOn: ['inc-001'] })
    ])

    const run = await execa(
      'node',
      [
        cliPath,
        'backlog',
        'combine-candidates',
        WORKAREA,
        '--workspace',
        held.root,
        '--no-ui'
      ],
      { reject: false }
    )

    expect(run.stdout).toBe(
      [
        '2 rows still to build, 1 pair to look at for combining.',
        'inc-001 and inc-002: inc-002 waits only on inc-001',
        'No touches, so paired only by what they wait on: inc-001, inc-002.'
      ].join('\n')
    )
  })
})

describe('tim backlog set, changing the wording of a row still to build', () => {
  const FIRST = 'The list shows only notifications the signed-in user created.'
  const SECOND = 'The list is sorted by date, newest first.'
  const THIRD = 'The list shows 20 notifications a page.'

  const twoCriteriaRow = (overrides = {}) =>
    row({ acceptanceCriteria: [FIRST, SECOND], ...overrides })

  const setOn = (...options) => runTim(['set', WORKAREA, 'inc-001', ...options])

  const refusal = (run) => [run.exitCode, envelopeOf(run).errors[0].message]

  test('replaces the title and reports the change', async () => {
    writeBacklog([row()])

    const run = await setOn('--title', 'Show the draft notifications')

    expect(envelopeOf(run).result.changed).toEqual({
      title: {
        before: 'Show the notification list',
        after: 'Show the draft notifications'
      }
    })
    expect(readRows()).toEqual([row({ title: 'Show the draft notifications' })])
  })

  test('replaces the detail', async () => {
    writeBacklog([row()])

    await setOn(
      '--detail',
      'An importer sees their drafts, so they can finish one.'
    )

    expect(readRows()).toEqual([
      row({ detail: 'An importer sees their drafts, so they can finish one.' })
    ])
  })

  test('replaces each criterion given by number and keeps the others in their places', async () => {
    writeBacklog([
      twoCriteriaRow({ acceptanceCriteria: [FIRST, SECOND, THIRD] })
    ])

    const run = await setOn(
      '--criterion',
      '1=The list shows only drafts the signed-in user created.',
      '--criterion',
      '3=The list shows 10 drafts a page.'
    )

    expect(run.exitCode).toBe(0)
    expect(readRows()[0].acceptanceCriteria).toEqual([
      'The list shows only drafts the signed-in user created.',
      SECOND,
      'The list shows 10 drafts a page.'
    ])
  })

  test('rewords a blocked row', async () => {
    writeBacklog([twoCriteriaRow({ status: 'blocked' })])

    await setOn('--criterion', '2=The list is sorted by date.')

    expect(readRows()[0].acceptanceCriteria).toEqual([
      FIRST,
      'The list is sorted by date.'
    ])
  })

  test.each(['--title', '--detail', '--add-criterion'])(
    'refuses %s on a row that has landed, writing nothing',
    async (option) => {
      writeBacklog([row({ status: 'done' })])
      const before = readFileSync(backlogPath(), 'utf8')

      const run = await setOn(option, 'New words')

      expect(refusal(run)).toEqual([
        2,
        'inc-001 is done. Only a row still to build (todo or blocked) can have its title, detail or criteria changed.'
      ])
      expect(readFileSync(backlogPath(), 'utf8')).toBe(before)
    }
  )

  test('refuses a criterion on a dropped row', async () => {
    writeBacklog([twoCriteriaRow({ status: 'dropped' })])

    const run = await setOn('--criterion', '1=New words')

    expect(refusal(run)).toEqual([
      2,
      'inc-001 is dropped. Only a row still to build (todo or blocked) can have its title, detail or criteria changed.'
    ])
  })

  test('adds each criterion after the last, in the order given', async () => {
    writeBacklog([twoCriteriaRow()])

    const run = await setOn(
      '--add-criterion',
      THIRD,
      '--add-criterion',
      'The list shows a link to the next page.'
    )

    expect(run.exitCode).toBe(0)
    expect(readRows()[0].acceptanceCriteria).toEqual([
      FIRST,
      SECOND,
      THIRD,
      'The list shows a link to the next page.'
    ])
  })

  test('refuses an empty --add-criterion, writing nothing', async () => {
    writeBacklog([twoCriteriaRow()])
    const before = readFileSync(backlogPath(), 'utf8')

    const run = await setOn('--add-criterion', '  ')

    expect(refusal(run)).toEqual([
      2,
      '--add-criterion needs text: the criterion to add.'
    ])
    expect(readFileSync(backlogPath(), 'utf8')).toBe(before)
  })

  test('refuses, writing nothing, an added criterion of a ticket backlog with no provenance bracket', async () => {
    openWorkspace({
      backlogs: { [WORKAREA]: ticketBacklog(citedRow()) },
      intakeRecords: { [WORKAREA]: intakeRecord() }
    })
    const before = readFileSync(backlogPath(), 'utf8')

    const run = await setOn('--add-criterion', 'The list shows drafts.')

    expect(refusal(run)).toEqual([
      1,
      'That change would put the backlog out of shape:\ninc-001 criterion has no ticket, repo or ruling provenance bracket at its end: "The list shows drafts."'
    ])
    expect(readFileSync(backlogPath(), 'utf8')).toBe(before)
  })

  test('refuses a criterion number past the last, writing nothing', async () => {
    writeBacklog([twoCriteriaRow()])
    const before = readFileSync(backlogPath(), 'utf8')

    const run = await setOn('--criterion', '3=New words')

    expect(refusal(run)).toEqual([
      2,
      'inc-001 has 2 criteria, so it has no criterion 3. Criteria count from 1.'
    ])
    expect(readFileSync(backlogPath(), 'utf8')).toBe(before)
  })

  test.each(['0=New words', '1=', '1=   ', 'New words', 'one=New words'])(
    'refuses the criterion "%s", which is not a number from 1 and text',
    async (entry) => {
      writeBacklog([twoCriteriaRow()])

      const run = await setOn('--criterion', entry)

      expect(refusal(run)).toEqual([
        2,
        `--criterion "${entry}" must be <number>=<text>, counting from 1, such as 2="The page shows the plant's name."`
      ])
    }
  )

  test('refuses one criterion number given twice', async () => {
    writeBacklog([twoCriteriaRow()])

    const run = await setOn('--criterion', '2=One', '--criterion', '2=Two')

    expect(refusal(run)).toEqual([
      2,
      '--criterion gives criterion 2 more than once. Give each number once.'
    ])
  })

  test.each([
    ['--title', "--title needs text: the row's new title."],
    ['--detail', "--detail needs text: the row's new detail."]
  ])('refuses an empty %s', async (option, message) => {
    writeBacklog([row()])

    const run = await setOn(option, '  ')

    expect(refusal(run)).toEqual([2, message])
  })

  test('refuses, writing nothing, a criterion of a ticket backlog that loses its provenance bracket', async () => {
    openWorkspace({
      backlogs: { [WORKAREA]: ticketBacklog(citedRow()) },
      intakeRecords: { [WORKAREA]: intakeRecord() }
    })
    const before = readFileSync(backlogPath(), 'utf8')

    const run = await setOn('--criterion', '1=The list shows drafts.')

    expect(refusal(run)).toEqual([
      1,
      'That change would put the backlog out of shape:\ninc-001 criterion has no ticket, repo or ruling provenance bracket at its end: "The list shows drafts."'
    ])
    expect(readFileSync(backlogPath(), 'utf8')).toBe(before)
  })

  test('rewords a criterion of a ticket backlog that keeps its provenance bracket', async () => {
    openWorkspace({
      backlogs: { [WORKAREA]: ticketBacklog(citedRow()) },
      intakeRecords: { [WORKAREA]: intakeRecord() }
    })

    const run = await setOn(
      '--criterion',
      '1=The list shows only drafts the signed-in user created. (ticket:EUDPA-100 AC1)'
    )

    expect(run.exitCode).toBe(0)
    expect(readRows()[0].acceptanceCriteria).toEqual([
      'The list shows only drafts the signed-in user created. (ticket:EUDPA-100 AC1)'
    ])
  })
})
