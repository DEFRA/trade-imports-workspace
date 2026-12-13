import { describe, test, expect, beforeEach, afterEach } from 'vitest'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  backlogPathIn,
  readBacklogRows,
  writeBacklogRows
} from '../../backlog/__fixtures__/backlog-file.js'
import { row } from '../../backlog/__fixtures__/backlog-rows.js'
import { makeWorkareaWorkspace } from '../../backlog/__fixtures__/workarea-workspace.js'
import { envelopeOf, runTimInWorkspace } from '../../test-support/tim-cli.js'

const WORKAREA = 'shared/demo'

let held
let workspace

const backlogPath = () => backlogPathIn(workspace, WORKAREA)

const writeBacklog = (rows) => writeBacklogRows(workspace, WORKAREA, rows)

const readRows = () => readBacklogRows(workspace, WORKAREA)

const idsOnDisk = () => readRows().map((candidate) => candidate.id)

const writeScratch = (name, content) => {
  const path = join(workspace, name)
  writeFileSync(path, content)
  return path
}

const runTim = (args) =>
  runTimInWorkspace(workspace, ['backlog', ...args, '--json'])

beforeEach(() => {
  held = makeWorkareaWorkspace({ backlogSchemas: true })
  workspace = held.root
})

afterEach(() => {
  held.remove()
})

describe('tim backlog move', () => {
  test('reports the move and writes nothing without --write', async () => {
    writeBacklog([row(), row({ id: 'inc-002' }), row({ id: 'inc-003' })])

    const run = await runTim([
      'move',
      WORKAREA,
      'inc-003',
      '--before',
      'inc-001'
    ])

    expect(envelopeOf(run).result).toEqual({
      path: backlogPath(),
      id: 'inc-003',
      before: 'inc-001',
      from: 3,
      to: 1,
      written: false
    })
    expect(idsOnDisk()).toEqual(['inc-001', 'inc-002', 'inc-003'])
  })

  test('writes the new order with --write', async () => {
    writeBacklog([row(), row({ id: 'inc-002' }), row({ id: 'inc-003' })])

    const run = await runTim([
      'move',
      WORKAREA,
      'inc-001',
      '--after',
      'inc-002',
      '--write'
    ])

    expect(run.exitCode).toBe(0)
    expect(idsOnDisk()).toEqual(['inc-002', 'inc-001', 'inc-003'])
  })

  test('changes which row tim backlog next returns', async () => {
    writeBacklog([row(), row({ id: 'inc-002' })])

    await runTim([
      'move',
      WORKAREA,
      'inc-002',
      '--before',
      'inc-001',
      '--write'
    ])
    const next = await runTim(['next', WORKAREA])

    expect(envelopeOf(next).result.next).toBe('inc-002')
  })

  test('refuses a move with neither --before nor --after', async () => {
    writeBacklog([row(), row({ id: 'inc-002' })])

    const run = await runTim(['move', WORKAREA, 'inc-002'])

    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe('Give --before or --after.')
  })

  test('refuses both --before and --after', async () => {
    writeBacklog([row(), row({ id: 'inc-002' })])

    const run = await runTim([
      'move',
      WORKAREA,
      'inc-002',
      '--before',
      'inc-001',
      '--after',
      'inc-001'
    ])

    expect(envelopeOf(run).errors[0].message).toBe(
      'Give --before or --after, not both.'
    )
  })
})

describe('tim backlog add', () => {
  test('reports where the row goes and writes nothing without --write', async () => {
    writeBacklog([row(), row({ id: 'inc-002' })])
    const from = writeScratch(
      'row.json',
      JSON.stringify(row({ id: 'inc-003' }))
    )

    const run = await runTim([
      'add',
      WORKAREA,
      '--from',
      from,
      '--after',
      'inc-001'
    ])

    expect(envelopeOf(run).result).toEqual({
      path: backlogPath(),
      id: 'inc-003',
      after: 'inc-001',
      position: 2,
      total: 3,
      written: false
    })
    expect(idsOnDisk()).toEqual(['inc-001', 'inc-002'])
  })

  test('writes the row with --write', async () => {
    writeBacklog([row(), row({ id: 'inc-002' })])
    const added = row({ id: 'inc-003', title: 'Tidy the documents page' })
    const from = writeScratch('row.json', JSON.stringify(added))

    await runTim([
      'add',
      WORKAREA,
      '--from',
      from,
      '--before',
      'inc-002',
      '--write'
    ])

    expect(readRows()[1]).toEqual(added)
  })

  test('refuses a row out of shape, naming the problem, and writes nothing', async () => {
    writeBacklog([row()])
    const from = writeScratch(
      'row.json',
      JSON.stringify(row({ id: 'inc-002', filesToTouch: ['a.js'] }))
    )

    const run = await runTim(['add', WORKAREA, '--from', from, '--write'])

    expect(run.exitCode).toBe(1)
    expect(envelopeOf(run).errors[0].message).toBe(
      'Adding inc-002 would put the backlog out of shape:\ninc-002 carries "filesToTouch". A row says what, why and acceptance; the build plans the how.'
    )
    expect(idsOnDisk()).toEqual(['inc-001'])
  })

  test('names a missing row file', async () => {
    writeBacklog([row()])
    const from = join(workspace, 'absent.json')

    const run = await runTim(['add', WORKAREA, '--from', from])

    expect(envelopeOf(run).errors[0].message).toBe(`Can't find ${from}.`)
  })

  test('refuses an add with no --from', async () => {
    writeBacklog([row()])

    const run = await runTim(['add', WORKAREA])

    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe(
      'Give --from: the JSON file holding the row.'
    )
  })
})

describe('tim backlog notes', () => {
  test('lists the notes, numbered from 1 in the text output', async () => {
    writeBacklog([row({ notes: ['First', 'Second'] })])

    const run = await runTimInWorkspace(workspace, [
      'backlog',
      'notes',
      WORKAREA,
      'inc-001'
    ])

    expect(run.stdout).toBe('1. First\n\n2. Second')
  })

  test('reports a remove and a replace and writes nothing without --write', async () => {
    writeBacklog([row({ notes: ['First', 'Second', 'Third'] })])
    const replacement = writeScratch('note.txt', 'Third, trimmed\n')

    const run = await runTim([
      'notes',
      WORKAREA,
      'inc-001',
      '--remove',
      '1',
      '--replace',
      `3=${replacement}`
    ])

    expect(envelopeOf(run).result).toEqual({
      path: backlogPath(),
      id: 'inc-001',
      field: 'notes',
      notes: ['Second', 'Third, trimmed'],
      changes: [
        { position: 1, before: 'First', after: null },
        { position: 3, before: 'Third', after: 'Third, trimmed' }
      ],
      written: false
    })
    expect(readRows()[0].notes).toEqual(['First', 'Second', 'Third'])
  })

  test('writes the edited notes with --write', async () => {
    writeBacklog([row({ notes: ['First', 'Second'] })])
    const replacement = writeScratch('note.txt', 'Second, split')

    await runTim([
      'notes',
      WORKAREA,
      'inc-001',
      '--replace',
      `2=${replacement}`,
      '--write'
    ])

    expect(readRows()[0].notes).toEqual(['First', 'Second, split'])
  })

  test('refuses a --remove that is not note numbers', async () => {
    writeBacklog([row({ notes: ['First'] })])

    const run = await runTim(['notes', WORKAREA, 'inc-001', '--remove', 'one'])

    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe(
      '--remove must be note numbers separated by commas, counting from 1, such as 2,5.'
    )
  })

  test('refuses a --replace without a file', async () => {
    writeBacklog([row({ notes: ['First'] })])

    const run = await runTim(['notes', WORKAREA, 'inc-001', '--replace', '1'])

    expect(envelopeOf(run).errors[0].message).toBe(
      '--replace "1" must be <note number>=<file>, such as 5=note.txt.'
    )
  })

  test('refuses an empty replacement file', async () => {
    writeBacklog([row({ notes: ['First'] })])
    const replacement = writeScratch('note.txt', '\n')

    const run = await runTim([
      'notes',
      WORKAREA,
      'inc-001',
      '--replace',
      `1=${replacement}`
    ])

    expect(envelopeOf(run).errors[0].message).toBe(
      `${replacement} is empty. A note needs text.`
    )
  })

  test('lists the open questions with --open-questions, numbered from 1', async () => {
    writeBacklog([
      row({ notes: ['A note'], openQuestions: ['First?', 'Second?'] })
    ])

    const run = await runTimInWorkspace(workspace, [
      'backlog',
      'notes',
      WORKAREA,
      'inc-001',
      '--open-questions'
    ])

    expect(run.stdout).toBe('1. First?\n\n2. Second?')
  })

  test('removes an open question with --open-questions --write, leaving the notes', async () => {
    writeBacklog([
      row({ notes: ['A note'], openQuestions: ['First?', 'Second?'] })
    ])

    const run = await runTim([
      'notes',
      WORKAREA,
      'inc-001',
      '--open-questions',
      '--remove',
      '1',
      '--write'
    ])

    expect(envelopeOf(run).result.openQuestions).toEqual(['Second?'])
    expect(readRows()[0]).toEqual(
      expect.objectContaining({
        notes: ['A note'],
        openQuestions: ['Second?']
      })
    )
  })

  test('names open questions when a number is not one of them', async () => {
    writeBacklog([row({ openQuestions: ['First?'] })])

    const run = await runTim([
      'notes',
      WORKAREA,
      'inc-001',
      '--open-questions',
      '--remove',
      '2'
    ])

    expect(envelopeOf(run).errors[0].message).toBe(
      'inc-001 has 1 open questions, so it has no open question 2. Open questions count from 1.'
    )
  })
})

describe('tim backlog merge', () => {
  const THEME_WORKAREA = 'shared/demo/themes/origin'

  const writeThemeAndParent = () => {
    writeBacklogRows(
      workspace,
      THEME_WORKAREA,
      [
        row({ acceptanceCriteria: ['The origin page asks the country.'] }),
        row({
          id: 'inc-002',
          dependsOn: ['inc-001'],
          acceptanceCriteria: ['Back returns to the list.']
        })
      ],
      { parent: { workarea: WORKAREA } }
    )
    writeBacklog([
      row({
        id: 'inc-050',
        externalDependsOn: [{ workarea: THEME_WORKAREA, id: 'inc-002' }]
      })
    ])
  }

  const mergeArgs = [
    'merge',
    THEME_WORKAREA,
    'inc-001',
    '--absorb',
    'inc-002',
    '--title',
    'The origin page and its Back link',
    '--note',
    'Both change the origin page.'
  ]

  test('reports the merge and the waits it repoints, and writes nothing without --write', async () => {
    writeThemeAndParent()

    const run = await runTim(mergeArgs)

    expect(envelopeOf(run).result).toEqual({
      path: backlogPathIn(workspace, THEME_WORKAREA),
      id: 'inc-001',
      absorbed: ['inc-002'],
      criteria: 2,
      repointed: [
        {
          workarea: WORKAREA,
          id: 'inc-050',
          from: 'inc-002',
          to: 'inc-001'
        }
      ],
      written: false
    })
    expect(
      readBacklogRows(workspace, THEME_WORKAREA).map((entry) => entry.status)
    ).toEqual(['todo', 'todo'])
  })

  test('writes the merged rows and the repointed wait in the parent with --write', async () => {
    writeThemeAndParent()

    const run = await runTim([...mergeArgs, '--write'])

    expect(run.exitCode).toBe(0)
    expect(
      readBacklogRows(workspace, THEME_WORKAREA).map((entry) => [
        entry.id,
        entry.status,
        entry.acceptanceCriteria.length
      ])
    ).toEqual([
      ['inc-001', 'todo', 2],
      ['inc-002', 'merged-into', 1]
    ])
    expect(readRows()[0].externalDependsOn).toEqual([
      { workarea: THEME_WORKAREA, id: 'inc-001' }
    ])
  })

  test('refuses a merge with no --absorb', async () => {
    writeThemeAndParent()

    const run = await runTim([
      'merge',
      THEME_WORKAREA,
      'inc-001',
      '--title',
      'A title',
      '--note',
      'A reason'
    ])

    expect(run.exitCode).toBe(2)
    expect(envelopeOf(run).errors[0].message).toBe(
      'Give --absorb: the rows the host takes, separated by commas, such as inc-012,inc-015.'
    )
  })
})

describe('tim backlog unmerge', () => {
  const writeMergedBacklog = async () => {
    writeBacklog([
      row({ acceptanceCriteria: ['The origin page asks the country.'] }),
      row({ id: 'inc-002', acceptanceCriteria: ['Back returns to the list.'] })
    ])
    await runTim([
      'merge',
      WORKAREA,
      'inc-001',
      '--absorb',
      'inc-002',
      '--title',
      'The origin page and its Back link',
      '--note',
      'Both change the origin page.',
      '--write'
    ])
  }

  const unmergeArgs = [
    'unmerge',
    WORKAREA,
    'inc-002',
    '--title',
    'The origin page',
    '--note',
    'The Back link waits on another theme.'
  ]

  test('reports what each row keeps, and writes nothing without --write', async () => {
    await writeMergedBacklog()

    const run = await runTim(unmergeArgs)

    expect([
      envelopeOf(run).result,
      readBacklogRows(workspace, WORKAREA).map((entry) => entry.status)
    ]).toEqual([
      {
        path: backlogPathIn(workspace, WORKAREA),
        id: 'inc-002',
        host: 'inc-001',
        hostCriteria: 1,
        rowCriteria: 1,
        written: false
      },
      ['todo', 'merged-into']
    ])
  })

  test('with --write, sets the row back to build with its own criteria', async () => {
    await writeMergedBacklog()

    await runTim([...unmergeArgs, '--write'])

    expect(
      readBacklogRows(workspace, WORKAREA).map((entry) => ({
        status: entry.status,
        title: entry.title,
        acceptanceCriteria: entry.acceptanceCriteria
      }))
    ).toEqual([
      {
        status: 'todo',
        title: 'The origin page',
        acceptanceCriteria: ['The origin page asks the country.']
      },
      {
        status: 'todo',
        title: row({ id: 'inc-002' }).title,
        acceptanceCriteria: ['Back returns to the list.']
      }
    ])
  })

  test('refuses without --note', async () => {
    await writeMergedBacklog()

    const run = await runTim(unmergeArgs.slice(0, 5))

    expect([run.exitCode, envelopeOf(run).errors[0].message]).toEqual([
      2,
      'Give --note: why the row comes back out.'
    ])
  })
})

describe('tim backlog repo', () => {
  const repoArgs = [
    'repo',
    WORKAREA,
    'referencedata',
    '--path',
    'repos/trade-imports-reference-data',
    '--github',
    'DEFRA/trade-imports-reference-data'
  ]
  const declaredRepos = () =>
    JSON.parse(readFileSync(backlogPath(), 'utf8')).repos ?? {}

  test('reports the repo it would declare, and writes nothing without --write', async () => {
    writeBacklog([row()])

    const run = await runTim(repoArgs)

    expect([envelopeOf(run).result, declaredRepos()]).toEqual([
      {
        path: backlogPath(),
        key: 'referencedata',
        repo: {
          path: 'repos/trade-imports-reference-data',
          github: 'DEFRA/trade-imports-reference-data'
        },
        added: true,
        written: false
      },
      {}
    ])
  })

  test('with --write, declares the repo in the envelope', async () => {
    writeBacklog([row()])

    await runTim([...repoArgs, '--write'])

    expect(declaredRepos().referencedata).toEqual({
      path: 'repos/trade-imports-reference-data',
      github: 'DEFRA/trade-imports-reference-data'
    })
  })

  test('refuses a path outside repos/', async () => {
    writeBacklog([row()])

    const run = await runTim([
      ...repoArgs.slice(0, 3),
      '--path',
      'tim',
      '--github',
      'DEFRA/x'
    ])

    expect([run.exitCode, envelopeOf(run).errors[0].message]).toEqual([
      2,
      '--path must be a repo under repos/, such as repos/trade-imports-reference-data.'
    ])
  })
})

describe('tim backlog move-criteria', () => {
  const moveArgs = [
    'move-criteria',
    WORKAREA,
    'inc-001',
    '--to',
    'inc-002',
    '--criteria',
    '2',
    '--note',
    'It waits on reference data.'
  ]
  const writeTwoRows = () =>
    writeBacklog([
      row({
        acceptanceCriteria: [
          'The page asks the quantity.',
          'The payload carries the type code.'
        ]
      }),
      row({
        id: 'inc-002',
        acceptanceCriteria: ['The search lists the species.']
      })
    ])
  const criteriaOnDisk = () =>
    readRows().map((entry) => entry.acceptanceCriteria)

  test('reports the move, and writes nothing without --write', async () => {
    writeTwoRows()

    const run = await runTim(moveArgs)

    expect([envelopeOf(run).result, criteriaOnDisk()]).toEqual([
      {
        path: backlogPath(),
        id: 'inc-001',
        to: 'inc-002',
        moved: ['The payload carries the type code.'],
        fromCriteria: 1,
        toCriteria: 2,
        written: false
      },
      [
        ['The page asks the quantity.', 'The payload carries the type code.'],
        ['The search lists the species.']
      ]
    ])
  })

  test('with --write, moves the criteria', async () => {
    writeTwoRows()

    await runTim([...moveArgs, '--write'])

    expect(criteriaOnDisk()).toEqual([
      ['The page asks the quantity.'],
      ['The search lists the species.', 'The payload carries the type code.']
    ])
  })

  test('refuses criteria that are not numbers', async () => {
    writeTwoRows()

    const run = await runTim([
      ...moveArgs.slice(0, 5),
      '--criteria',
      'two',
      '--note',
      'x'
    ])

    expect([run.exitCode, envelopeOf(run).errors[0].message]).toEqual([
      2,
      '--criteria must be criterion numbers separated by commas, counting from 1, such as 2,5.'
    ])
  })

  test('with --to-new and --write, adds the new row after the source holding the criteria', async () => {
    writeTwoRows()
    const toNew = writeScratch(
      'new-row.json',
      JSON.stringify(row({ id: 'inc-003', acceptanceCriteria: [] }))
    )

    await runTim([
      ...moveArgs.slice(0, 3),
      '--to-new',
      toNew,
      ...moveArgs.slice(5),
      '--write'
    ])

    expect(
      readRows().map(({ id, acceptanceCriteria }) => [id, acceptanceCriteria])
    ).toEqual([
      ['inc-001', ['The page asks the quantity.']],
      ['inc-003', ['The payload carries the type code.']],
      ['inc-002', ['The search lists the species.']]
    ])
  })

  test('with --unbuilt, moves criteria off a landed row', async () => {
    writeBacklog([
      row({
        status: 'done',
        acceptanceCriteria: [
          'The page asks the quantity.',
          'The payload carries the type code.'
        ]
      }),
      row({
        id: 'inc-002',
        acceptanceCriteria: ['The search lists the species.']
      })
    ])

    await runTim([...moveArgs, '--unbuilt', '--write'])

    expect(criteriaOnDisk()).toEqual([
      ['The page asks the quantity.'],
      ['The search lists the species.', 'The payload carries the type code.']
    ])
  })

  test('refuses --to and --to-new together', async () => {
    writeTwoRows()
    const toNew = writeScratch(
      'new-row.json',
      JSON.stringify(row({ id: 'inc-003', acceptanceCriteria: [] }))
    )

    const run = await runTim([...moveArgs, '--to-new', toNew])

    expect([run.exitCode, envelopeOf(run).errors[0].message]).toEqual([
      2,
      'Give --to, the row that takes the criteria, or --to-new, a JSON file holding a new row to take them. Give one, not both.'
    ])
  })
})
