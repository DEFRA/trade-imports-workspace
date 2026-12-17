import { rmSync } from 'node:fs'
import { afterEach, describe, expect, test } from 'vitest'
import { z } from 'zod'
import { createDepsWorkspace } from '../../test-support/deps-workspace.js'
import { envelopeOf, runTimInWorkspace } from '../../test-support/tim-cli.js'
import { renderDriftText, renderMavenDriftText } from './drift.js'

const FRONTEND = 'trade-imports-animals-frontend'

const releaseEntry = z
  .object({
    package: z.string(),
    target: z.string().nullable(),
    cause: z.string(),
    reason: z.string(),
    installableOn: z.string().nullable(),
    repos: z.array(z.object({ repo: z.string(), current: z.string() }))
  })
  .strict()

const driftEnvelope = z.object({
  ok: z.literal(true),
  schema_version: z.literal(1),
  result: z
    .object({
      ref: z.string(),
      repos: z.array(
        z
          .object({
            repo: z.string(),
            read: z.boolean(),
            fetched: z.boolean().optional(),
            packages: z.array(z.object({ package: z.string() }).passthrough()),
            counts: z.object({
              major: z.number(),
              minor: z.number(),
              patch: z.number()
            })
          })
          .strict()
      ),
      setsBehind: z.array(
        z.object({
          set: z.string(),
          behind: z.array(z.object({}).passthrough())
        })
      ),
      notTakenYet: z.array(releaseEntry),
      worthFlagging: z.array(releaseEntry)
    })
    .strict()
})

const flaggedPino = {
  package: 'pino',
  target: '10.6.0',
  cause: 'ci-is-enough',
  reason: 'Installable since 2026-12-08, 7 days ago, and not taken yet.',
  installableOn: '2026-12-08',
  repos: [
    { repo: FRONTEND, current: '^10.4.0' },
    { repo: 'tim', current: '^10.4.0' }
  ]
}

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

describe('#renderDriftText', () => {
  test('Should give each repo its counts, mark a repo not read, and list each set behind with its holds', () => {
    const text = renderDriftText({
      ref: 'origin/main',
      repos: [
        {
          repo: FRONTEND,
          read: true,
          counts: { major: 1, minor: 2, patch: 0 }
        },
        { repo: 'tim', read: false, counts: { major: 0, minor: 0, patch: 0 } }
      ],
      setsBehind: [
        {
          set: 'playwright',
          behind: [
            {
              repo: FRONTEND,
              package: '@playwright/test',
              current: '1.65.0',
              proposed: '1.65.1',
              held: true
            }
          ]
        }
      ],
      notTakenYet: [],
      worthFlagging: []
    })

    expect(text.split('\n').slice(0, 6)).toEqual([
      'Packages behind their latest release, at origin/main:',
      `${FRONTEND}: 1 major, 2 minor, 0 patch`,
      'tim: no package.json to read',
      '',
      'playwright is behind in:',
      `  ${FRONTEND}: @playwright/test 1.65.0 to 1.65.1 (held)`
    ])
  })

  test('Should list each release not taken yet and each worth flagging with its repos and reason, and say nothing when a list is empty', () => {
    const text = renderDriftText({
      ref: 'origin/main',
      repos: [],
      setsBehind: [],
      notTakenYet: [],
      worthFlagging: [flaggedPino]
    })

    expect(text.split('\n').slice(1)).toEqual([
      '',
      'Every cross-repo set is on its latest release.',
      '',
      'Available, not taken yet:',
      '  Nothing.',
      '',
      'Worth flagging:',
      `  pino 10.6.0 in ${FRONTEND}, tim: Installable since 2026-12-08, 7 days ago, and not taken yet.`
    ])
  })

  test('Should say a repo was read from its local ref when fetching origin failed', () => {
    const text = renderDriftText({
      ref: 'origin/main',
      repos: [
        {
          repo: FRONTEND,
          read: true,
          fetched: false,
          counts: { major: 0, minor: 1, patch: 0 }
        },
        {
          repo: 'tim',
          read: true,
          fetched: true,
          counts: { major: 0, minor: 0, patch: 2 }
        }
      ],
      setsBehind: [],
      notTakenYet: [],
      worthFlagging: []
    })

    expect(text.split('\n').slice(1, 3)).toEqual([
      `${FRONTEND}: 0 major, 1 minor, 0 patch (fetching origin failed, so this is the local ref)`,
      'tim: 0 major, 0 minor, 2 patch'
    ])
  })

  test('Should say every cross-repo set is on its latest release when none is behind', () => {
    const text = renderDriftText({
      ref: 'origin/main',
      repos: [],
      setsBehind: [],
      notTakenYet: [],
      worthFlagging: []
    })

    expect(text.split('\n')[2]).toBe(
      'Every cross-repo set is on its latest release.'
    )
  })
})

describe('tim deps drift', () => {
  test('Should report a repo with no package.json at origin/main as not read, in the JSON envelope', async () => {
    root = createDepsWorkspace()

    const result = await runTimInWorkspace(root, [
      'deps',
      'drift',
      '--repo',
      FRONTEND,
      '--json'
    ])

    expect(result.exitCode).toBe(0)
    expect(driftEnvelope.parse(envelopeOf(result)).result).toEqual({
      ref: 'origin/main',
      repos: [
        {
          repo: FRONTEND,
          read: false,
          packages: [],
          counts: { major: 0, minor: 0, patch: 0 }
        }
      ],
      setsBehind: [],
      notTakenYet: [],
      worthFlagging: []
    })
  })

  test('Should mark a repo whose fetch failed with --fetch, in the JSON envelope', async () => {
    root = createDepsWorkspace()

    const result = await runTimInWorkspace(root, [
      'deps',
      'drift',
      '--repo',
      FRONTEND,
      '--fetch',
      '--json'
    ])

    expect(result.exitCode).toBe(0)
    expect(driftEnvelope.parse(envelopeOf(result)).result.repos).toEqual([
      {
        repo: FRONTEND,
        read: false,
        fetched: false,
        packages: [],
        counts: { major: 0, minor: 0, patch: 0 }
      }
    ])
  })

  test('Should refuse a repo out of scope with exit 2', async () => {
    root = createDepsWorkspace()

    const result = await runTimInWorkspace(root, [
      'deps',
      'drift',
      '--repo',
      'trade-imports-animals-backend'
    ])

    expect(result.exitCode).toBe(2)
    expect(result.stderr).toContain(
      'trade-imports-animals-backend is not in scope for the dependency sets.'
    )
  })
})

describe('#renderMavenDriftText', () => {
  test('Should give each repo its counts, then each package with its jump, policy and where the POM sets it', () => {
    const text = renderMavenDriftText({
      ref: 'origin/main',
      repos: [
        {
          repo: 'trade-imports-dynamics-gateway',
          read: true,
          counts: { major: 1, minor: 0, patch: 0 },
          packages: [
            {
              package: 'org.testcontainers:testcontainers-bom',
              current: '1.21.4',
              proposed: '2.0.5',
              jump: 'major',
              policy: 'changelog-driven',
              source: {
                kind: 'managed-override',
                property: 'testcontainers.version',
                line: 36
              }
            }
          ],
          notChecked: [
            { package: 'uk.gov.defra:internal-only', current: '1.0.0' }
          ]
        },
        {
          repo: 'trade-imports-stub',
          read: false,
          counts: { major: 0, minor: 0, patch: 0 },
          packages: [],
          notChecked: []
        }
      ]
    })

    expect(text).toBe(
      [
        'Maven packages behind their newest stable release, at origin/main:',
        'trade-imports-dynamics-gateway: 1 major, 0 minor, 0 patch',
        '  org.testcontainers:testcontainers-bom 1.21.4 to 2.0.5: major, changelog-driven (managed-override testcontainers.version, pom.xml line 36)',
        '  not checked: uk.gov.defra:internal-only 1.0.0',
        'trade-imports-stub: no pom.xml to read'
      ].join('\n')
    )
  })
})

describe('tim deps drift --maven', () => {
  test('Should report a Java service with no pom.xml at origin/main as not read, in the JSON envelope', async () => {
    root = createDepsWorkspace({ cloned: ['trade-imports-animals-backend'] })

    const result = await runTimInWorkspace(root, [
      'deps',
      'drift',
      '--maven',
      '--json'
    ])

    expect({
      exitCode: result.exitCode,
      repos: envelopeOf(result).result.repos
    }).toEqual({
      exitCode: 0,
      repos: [
        {
          repo: 'trade-imports-animals-backend',
          read: false,
          packages: [],
          notChecked: [],
          counts: { major: 0, minor: 0, patch: 0 }
        }
      ]
    })
  })

  test('Should refuse a repo out of scope for Maven updates with exit 2', async () => {
    root = createDepsWorkspace()

    const result = await runTimInWorkspace(root, [
      'deps',
      'drift',
      '--maven',
      '--repo',
      FRONTEND
    ])

    expect({ exitCode: result.exitCode, stderr: result.stderr.trim() }).toEqual(
      {
        exitCode: 2,
        stderr: `${FRONTEND} is not in scope for Maven updates. Repos in scope: trade-imports-animals-backend.`
      }
    )
  })
})
