import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import {
  AUDIT_CI_TEXT,
  CROSS_SPAWN_ALLOW,
  createDepsWorkspace,
  fixtureDependencySetsAllowing,
  writeAuditCi
} from '../test-support/deps-workspace.js'
import { auditCiAllowlistOf, syncAuditCiConfig } from './audit-ci-file.js'
import { loadDependencySets } from './dependency-sets.js'

const FRONTEND = 'trade-imports-animals-frontend'
const PROTOTYPE = 'trade-imports-plants-prototype'
const AUDIT_CI_PATH = join('repos', FRONTEND, 'audit-ci.jsonc')

const CROSS_SPAWN_RECORD = {
  'GHSA-ghv9-86vm-4v8m': {
    active: true,
    expiry: '2026-12-08T18:48:48.000Z',
    notes:
      'Windows-only command injection in cross-spawn; we only run it in dev and CI tooling on Linux. Owner Sam Farrington. Ends when cross-spawn 7.1.0 clears the 7-day cooldown; bump it then and lift this with tim deps lift GHSA-ghv9-86vm-4v8m.'
  }
}

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const workspaceAllowing = (allows) => {
  root = createDepsWorkspace({
    dependencySets: fixtureDependencySetsAllowing(allows)
  })
  return writeAuditCi(root, FRONTEND)
}

const sync = (mode, repo = FRONTEND) =>
  syncAuditCiConfig({ workspaceRoot: root, repo, mode })

describe('#auditCiAllowlistOf', () => {
  test('Should give one record for each allow covering the repo, in advisory id order', () => {
    const otherAllow = {
      ...CROSS_SPAWN_ALLOW,
      advisory: 'GHSA-2222-3333-4444',
      package: 'lodash',
      reason: 'Tooling only.'
    }
    const elsewhere = {
      ...CROSS_SPAWN_ALLOW,
      advisory: 'GHSA-cccc-cccc-cccc',
      repos: [PROTOTYPE]
    }
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAllowing([
        CROSS_SPAWN_ALLOW,
        elsewhere,
        otherAllow
      ])
    })

    const allowlist = auditCiAllowlistOf({
      repo: FRONTEND,
      dependencySets: loadDependencySets(root)
    })

    expect(allowlist).toEqual([
      {
        'GHSA-2222-3333-4444': {
          active: true,
          expiry: '2026-12-08T18:48:48.000Z',
          notes:
            'Tooling only. Owner Sam Farrington. Ends when lodash 7.1.0 clears the 7-day cooldown; bump it then and lift this with tim deps lift GHSA-2222-3333-4444.'
        }
      },
      CROSS_SPAWN_RECORD
    ])
  })
})

describe('#syncAuditCiConfig', () => {
  test('Should print the file with the allowlist generated and every other key kept', () => {
    workspaceAllowing([CROSS_SPAWN_ALLOW])

    const result = sync('print')

    expect({
      ...result,
      content: JSON.parse(result.content)
    }).toEqual({
      repo: FRONTEND,
      path: AUDIT_CI_PATH,
      mode: 'print',
      upToDate: false,
      written: false,
      content: {
        $schema: 'https://github.com/IBM/audit-ci/raw/main/docs/schema.json',
        high: true,
        'report-type': 'summary',
        allowlist: [CROSS_SPAWN_RECORD]
      }
    })
  })

  test('Should write the file, then find it up to date', () => {
    const path = workspaceAllowing([CROSS_SPAWN_ALLOW])

    const written = sync('write')
    const checked = sync('check')

    expect({
      written: written.written,
      onDisk: readFileSync(path, 'utf8'),
      upToDate: checked.upToDate
    }).toEqual({ written: true, onDisk: written.content, upToDate: true })
  })

  test('Should find a file with no allows up to date when nothing is allowed', () => {
    workspaceAllowing([])

    expect(sync('check').upToDate).toBe(true)
  })

  test('Should find a file with an entry written by hand out of date', () => {
    root = createDepsWorkspace()
    writeAuditCi(
      root,
      FRONTEND,
      AUDIT_CI_TEXT.replace(
        '"allowlist": []',
        '"allowlist": ["GHSA-ghv9-86vm-4v8m"]'
      )
    )

    expect(sync('check').upToDate).toBe(false)
  })

  test('Should refuse a repo with no audit-ci config as NOT_FOUND', () => {
    root = createDepsWorkspace()

    expect(() => sync('print')).toThrow(
      expect.objectContaining({
        code: 'NOT_FOUND',
        message: `Can't find ${AUDIT_CI_PATH}. This command rewrites the allowlist of an audit-ci config that is already in the repo.`
      })
    )
  })

  test('Should refuse a config with comments as PARSE, leaving it as it was', () => {
    root = createDepsWorkspace()
    const text = `// audit settings\n${AUDIT_CI_TEXT}`
    const path = writeAuditCi(root, FRONTEND, text)

    expect(() => sync('write')).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: `${AUDIT_CI_PATH} is not plain JSON, so tim cannot rewrite it and keep the rest. Take out any comments or trailing commas.`
      })
    )
    expect(readFileSync(path, 'utf8')).toBe(text)
  })

  test('Should refuse a repo that is not in repos.json as USAGE', () => {
    root = createDepsWorkspace()

    expect(() => sync('print', 'trade-imports-animals-frontnd')).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message:
          'trade-imports-animals-frontnd is not in repos.json. Repos: trade-imports-animals-backend, trade-imports-animals-frontend, trade-imports-plants-prototype.'
      })
    )
  })
})
