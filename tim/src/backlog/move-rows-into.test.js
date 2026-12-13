import { describe, test, expect } from 'vitest'
import {
  indexWithRowsMovedInto,
  planMoveRowsInto,
  touchesGained,
  touchesGivenUp
} from './move-rows-into.js'
import { row as backlogRow } from './__fixtures__/backlog-rows.js'

const SOURCE = 'shared/hrp/themes/catch-up'
const TARGET = 'shared/hrp/themes/germinal'
const ELSEWHERE = 'shared/hrp/themes/dashboard'

const repos = {
  frontend: { path: 'repos/frontend', github: 'DEFRA/frontend' },
  insfrontend: { path: 'repos/insfrontend', github: 'DEFRA/insfrontend' },
  tests: { path: 'repos/tests', github: 'DEFRA/tests' }
}

const splitBacklog = ({
  theme,
  branch,
  touches,
  envelopeRepos,
  increments
}) => ({
  programme: `hrp-${theme}`,
  repos: envelopeRepos,
  theme,
  branch,
  parent: { workarea: 'shared/hrp', wave: 1, landsAfter: [] },
  touches,
  increments
})

const sourceRow = (id, fields = {}) =>
  backlogRow({ id, theme: 'catch-up', repos: ['frontend'], ...fields })

const targetRow = (id, fields = {}) =>
  backlogRow({ id, theme: 'germinal', repos: ['frontend'], ...fields })

const sourceBacklog = (increments, fields = {}) => ({
  ...splitBacklog({
    theme: 'catch-up',
    branch: 'feat/EUDPA-1-catch-up',
    touches: ['frontend:src/transport', 'frontend:src/documents'],
    envelopeRepos: repos,
    increments
  }),
  ...fields
})

const targetBacklog = (increments) =>
  splitBacklog({
    theme: 'germinal',
    branch: 'feat/EUDPA-2-germinal',
    touches: ['frontend:src/germinal'],
    envelopeRepos: { frontend: repos.frontend, tests: repos.tests },
    increments
  })

const plan = ({ source, target, rowIds, toTheme = 'germinal', others = {} }) =>
  planMoveRowsInto({
    backlog: source,
    workarea: SOURCE,
    rowIds,
    toTheme,
    readWorkareaBacklog: (workarea) =>
      ({ [TARGET]: target, ...others })[workarea] ?? null,
    otherWorkareas: Object.keys(others),
    at: '2026-12-10T10:00:00.000Z'
  })

const idsAndWaits = (rows) =>
  rows.map(({ id, dependsOn, externalDependsOn }) => ({
    id,
    dependsOn,
    externalDependsOn
  }))

describe('#planMoveRowsInto', () => {
  test("adds the rows to the target before its first row that waits for them, on the target's theme", () => {
    const result = plan({
      source: sourceBacklog([sourceRow('inc-304')]),
      target: targetBacklog([
        targetRow('inc-176', { status: 'done' }),
        targetRow('inc-178', {
          externalDependsOn: [{ workarea: SOURCE, id: 'inc-304' }]
        })
      ]),
      rowIds: ['inc-304']
    })

    expect(
      result.targetBacklog.increments.map(({ id, theme }) => [id, theme])
    ).toEqual([
      ['inc-176', 'germinal'],
      ['inc-304', 'germinal'],
      ['inc-178', 'germinal']
    ])
  })

  test('turns a wait between the two backlogs into a dependsOn, both ways', () => {
    const result = plan({
      source: sourceBacklog([
        sourceRow('inc-304', {
          externalDependsOn: [{ workarea: TARGET, id: 'inc-176' }]
        })
      ]),
      target: targetBacklog([
        targetRow('inc-176'),
        targetRow('inc-178', {
          externalDependsOn: [
            { workarea: SOURCE, id: 'inc-304' },
            { workarea: ELSEWHERE, id: 'inc-900' }
          ]
        })
      ]),
      rowIds: ['inc-304']
    })

    expect(idsAndWaits(result.targetBacklog.increments)).toEqual([
      { id: 'inc-176', dependsOn: [], externalDependsOn: undefined },
      { id: 'inc-304', dependsOn: ['inc-176'], externalDependsOn: undefined },
      {
        id: 'inc-178',
        dependsOn: ['inc-304'],
        externalDependsOn: [{ workarea: ELSEWHERE, id: 'inc-900' }]
      }
    ])
  })

  test('keeps a moved row waiting for a row left behind, done or not, and a left row waiting for a moved one', () => {
    const result = plan({
      source: sourceBacklog([
        sourceRow('inc-301', { status: 'done' }),
        sourceRow('inc-302'),
        sourceRow('inc-304', { dependsOn: ['inc-301', 'inc-302'] }),
        sourceRow('inc-305', { dependsOn: ['inc-304'] }),
        sourceRow('inc-307', { dependsOn: ['inc-305'] })
      ]),
      target: targetBacklog([]),
      rowIds: ['inc-304', 'inc-305']
    })

    expect({
      moved: idsAndWaits(result.targetBacklog.increments),
      left: idsAndWaits(result.backlog.increments)
    }).toEqual({
      moved: [
        {
          id: 'inc-304',
          dependsOn: [],
          externalDependsOn: [
            { workarea: SOURCE, id: 'inc-301' },
            { workarea: SOURCE, id: 'inc-302' }
          ]
        },
        { id: 'inc-305', dependsOn: ['inc-304'], externalDependsOn: undefined }
      ],
      left: [
        { id: 'inc-301', dependsOn: [], externalDependsOn: undefined },
        { id: 'inc-302', dependsOn: [], externalDependsOn: undefined },
        {
          id: 'inc-307',
          dependsOn: [],
          externalDependsOn: [{ workarea: TARGET, id: 'inc-305' }]
        }
      ]
    })
  })

  test('gives the target the repos and code areas the moved rows name, and the source gives up the ones only they named', () => {
    const result = plan({
      source: sourceBacklog([
        sourceRow('inc-306', {
          repos: ['insfrontend', 'frontend'],
          touches: ['frontend:src/transport', 'insfrontend:src/transporter']
        }),
        sourceRow('inc-312', { touches: ['frontend:src/documents'] }),
        sourceRow('inc-313', { touches: ['frontend:src/documents/copy'] })
      ]),
      target: targetBacklog([]),
      rowIds: ['inc-306', 'inc-312']
    })

    expect({
      targetRepos: Object.keys(result.targetBacklog.repos),
      targetTouches: result.targetBacklog.touches,
      sourceTouches: result.backlog.touches
    }).toEqual({
      targetRepos: ['frontend', 'tests', 'insfrontend'],
      targetTouches: [
        'frontend:src/germinal',
        'frontend:src/transport',
        'insfrontend:src/transporter',
        'frontend:src/documents'
      ],
      sourceTouches: ['frontend:src/documents']
    })
  })

  test('leaves a pointer in movedOut naming the target and the rows', () => {
    const result = plan({
      source: sourceBacklog([
        sourceRow('inc-304', { requirements: ['req-1', 'req-2'] }),
        sourceRow('inc-312', { requirements: ['req-2', 'req-3'] })
      ]),
      target: targetBacklog([]),
      rowIds: ['inc-304', 'inc-312']
    })

    expect(result.backlog.movedOut).toEqual([
      {
        theme: 'germinal',
        branch: 'feat/EUDPA-2-germinal',
        workarea: TARGET,
        backlog: '../germinal/backlog.json',
        increments: ['inc-304', 'inc-312'],
        requirements: ['req-1', 'req-2', 'req-3'],
        at: '2026-12-10T10:00:00.000Z'
      }
    ])
  })

  test('joins a second move into the same theme onto its earlier pointer', () => {
    const earlier = {
      theme: 'germinal',
      branch: 'feat/EUDPA-2-germinal',
      workarea: TARGET,
      backlog: '../germinal/backlog.json',
      increments: ['inc-300'],
      requirements: ['req-0'],
      at: '2026-12-01T10:00:00.000Z'
    }

    const result = plan({
      source: sourceBacklog(
        [sourceRow('inc-304', { requirements: ['req-1'] })],
        { movedOut: [earlier] }
      ),
      target: targetBacklog([targetRow('inc-300')]),
      rowIds: ['inc-304']
    })

    expect(result.backlog.movedOut).toEqual([
      {
        ...earlier,
        increments: ['inc-300', 'inc-304'],
        requirements: ['req-0', 'req-1'],
        at: '2026-12-10T10:00:00.000Z'
      }
    ])
  })

  test('points another backlog that waited for a moved row at the target', () => {
    const result = plan({
      source: sourceBacklog([sourceRow('inc-304')]),
      target: targetBacklog([]),
      rowIds: ['inc-304'],
      others: {
        [ELSEWHERE]: targetBacklog([
          targetRow('inc-400', {
            theme: 'dashboard',
            externalDependsOn: [{ workarea: SOURCE, id: 'inc-304' }]
          })
        ])
      }
    })

    expect(result.rewired.relinked).toEqual([
      { id: 'inc-400', dependsOn: 'inc-304', workarea: TARGET }
    ])
  })

  test('refuses a theme with no split backlog', () => {
    expect(() =>
      plan({
        source: sourceBacklog([sourceRow('inc-304')]),
        target: null,
        rowIds: ['inc-304']
      })
    ).toThrow(
      `${TARGET} has no backlog.json, so nothing was moved. To start a new theme there, give --to.`
    )
  })

  test("refuses the backlog's own theme", () => {
    expect(() =>
      plan({
        source: sourceBacklog([sourceRow('inc-304')]),
        target: targetBacklog([]),
        rowIds: ['inc-304'],
        toTheme: 'catch-up'
      })
    ).toThrow(
      `--into names this backlog's own theme, "catch-up". Give the theme whose backlog the rows join.`
    )
  })

  test('refuses a row that is done', () => {
    expect(() =>
      plan({
        source: sourceBacklog([sourceRow('inc-304', { status: 'done' })]),
        target: targetBacklog([]),
        rowIds: ['inc-304']
      })
    ).toThrow(
      'inc-304 is done. Only a todo or blocked row moves: a row built or set aside stays where it was built.'
    )
  })

  test('refuses a row whose id the target already has', () => {
    expect(() =>
      plan({
        source: sourceBacklog([sourceRow('inc-304')]),
        target: targetBacklog([targetRow('inc-304')]),
        rowIds: ['inc-304']
      })
    ).toThrow(`${TARGET} already has inc-304, so nothing was moved.`)
  })
})

describe('#touchesGained', () => {
  test('leaves out a code area the target already holds, or holds a folder around', () => {
    expect(
      touchesGained(
        ['frontend:src/germinal', 'tests:tests/animals'],
        [
          { touches: ['frontend:src/germinal/copy', 'frontend:src/transport'] },
          { touches: ['tests:tests/animals/e2e/a.spec.ts', 'tests:other'] }
        ]
      )
    ).toEqual(['frontend:src/transport', 'tests:other'])
  })
})

describe('#touchesGivenUp', () => {
  test('keeps a code area a row left behind still touches, inside it or around it', () => {
    expect(
      touchesGivenUp(
        ['frontend:src/transport', 'frontend:src/documents', 'tests:a.ts'],
        [
          {
            touches: [
              'frontend:src/transport',
              'frontend:src/documents',
              'tests:a.ts'
            ]
          }
        ],
        [{ touches: ['frontend:src/transport/fit/arrival.fit.spec.js'] }]
      )
    ).toEqual(['frontend:src/documents', 'tests:a.ts'])
  })
})

describe('#indexWithRowsMovedInto', () => {
  test("updates both themes' row counts and code areas, and keeps their waves", () => {
    const index = {
      landingOrder: [
        { wave: 1, themes: ['catch-up'] },
        { wave: 7, themes: ['germinal'] }
      ],
      themes: [
        {
          id: 'catch-up',
          wave: 1,
          rows: 3,
          touches: ['frontend:a', 'frontend:b']
        },
        { id: 'germinal', wave: 7, rows: 1, touches: ['frontend:c'] }
      ],
      crossThemeDependencies: [
        {
          from: { theme: 'dashboard', workarea: ELSEWHERE, id: 'inc-400' },
          to: { theme: 'catch-up', workarea: SOURCE, id: 'inc-304' }
        }
      ]
    }

    const result = indexWithRowsMovedInto({
      index,
      source: {
        theme: 'catch-up',
        workarea: SOURCE,
        backlog: { touches: ['frontend:a'], increments: [{ id: 'inc-307' }] }
      },
      target: {
        theme: 'germinal',
        workarea: TARGET,
        backlog: {
          touches: ['frontend:c', 'frontend:b'],
          increments: [{ id: 'inc-178' }, { id: 'inc-304' }]
        }
      },
      rowIds: ['inc-304']
    })

    expect(result).toEqual({
      landingOrder: index.landingOrder,
      themes: [
        { id: 'catch-up', wave: 1, rows: 1, touches: ['frontend:a'] },
        {
          id: 'germinal',
          wave: 7,
          rows: 2,
          touches: ['frontend:c', 'frontend:b']
        }
      ],
      crossThemeDependencies: [
        {
          from: { theme: 'dashboard', workarea: ELSEWHERE, id: 'inc-400' },
          to: { theme: 'germinal', workarea: TARGET, id: 'inc-304' }
        }
      ]
    })
  })
})
