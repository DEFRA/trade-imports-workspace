import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import {
  AUDIT_CI_TEXT,
  CROSS_SPAWN_ALLOW,
  HAND_WRITTEN_AUDIT_CI_TEXT,
  HAND_WRITTEN_JOI_RECORD,
  createDepsWorkspace,
  fixtureDependencySetsAllowing,
  writeAuditCi
} from '../test-support/deps-workspace.js'
import {
  auditCiAllowlistOf,
  reposWithAuditCi,
  syncAuditCiConfig
} from './audit-ci-file.js'
import { loadDependencySets } from './dependency-sets.js'

const FRONTEND = 'trade-imports-animals-frontend'
const PROTOTYPE = 'trade-imports-plants-prototype'
const AUDIT_CI_PATH = join('repos', FRONTEND, 'audit-ci.jsonc')

const CROSS_SPAWN_RECORD = {
  'GHSA-ghv9-86vm-4v8m': {
    active: true,
    expiry: '2026-12-09',
    notes:
      'Windows-only command injection in cross-spawn; we only run it in dev and CI tooling on Linux. Owner: Sam Farrington. Ends when cross-spawn 7.1.0 clears the 7-day cooldown: bump it, then run tim deps lift GHSA-ghv9-86vm-4v8m. Written by tim deps allow.'
  }
}

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const workspaceAllowing = (allows, auditCiText = AUDIT_CI_TEXT) => {
  root = createDepsWorkspace({
    dependencySets: fixtureDependencySetsAllowing(allows)
  })
  return writeAuditCi(root, FRONTEND, auditCiText)
}

const auditCiTextWith = (allowlist) =>
  `${JSON.stringify({ ...JSON.parse(AUDIT_CI_TEXT), allowlist }, null, 2)}\n`

const sync = (mode, repo = FRONTEND) =>
  syncAuditCiConfig({ workspaceRoot: root, repo, mode })

const allowlistOnDisk = (path) =>
  JSON.parse(readFileSync(path, 'utf8')).allowlist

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
          expiry: '2026-12-09',
          notes:
            'Tooling only. Owner: Sam Farrington. Ends when lodash 7.1.0 clears the 7-day cooldown: bump it, then run tim deps lift GHSA-2222-3333-4444. Written by tim deps allow.'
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

  test('Should write nothing the second time --write runs', () => {
    const path = workspaceAllowing([CROSS_SPAWN_ALLOW])
    sync('write')
    const afterFirst = readFileSync(path, 'utf8')

    const second = sync('write')

    expect({
      written: second.written,
      upToDate: second.upToDate,
      unchanged: readFileSync(path, 'utf8') === afterFirst
    }).toEqual({ written: false, upToDate: true, unchanged: true })
  })

  test('Should find a file with no allows up to date when nothing is allowed', () => {
    workspaceAllowing([])

    expect(sync('check').upToDate).toBe(true)
  })

  test('Should find a file whose entries are all written by hand up to date, and leave it as it is on --write', () => {
    const path = workspaceAllowing([], HAND_WRITTEN_AUDIT_CI_TEXT)

    const checked = sync('check')
    const written = sync('write')

    expect({
      upToDate: checked.upToDate,
      written: written.written,
      onDisk: readFileSync(path, 'utf8')
    }).toEqual({
      upToDate: true,
      written: false,
      onDisk: HAND_WRITTEN_AUDIT_CI_TEXT
    })
  })

  test('Should keep an entry written by hand first, as it is, and add the allowed one after it', () => {
    const path = workspaceAllowing(
      [CROSS_SPAWN_ALLOW],
      HAND_WRITTEN_AUDIT_CI_TEXT
    )

    const stale = sync('check')
    sync('write')
    const checked = sync('check')

    expect({
      stale: stale.upToDate,
      allowlist: allowlistOnDisk(path),
      upToDate: checked.upToDate
    }).toEqual({
      stale: false,
      allowlist: [HAND_WRITTEN_JOI_RECORD, CROSS_SPAWN_RECORD],
      upToDate: true
    })
  })

  test('Should take out the entry tim wrote once its allow is lifted, leaving the file written by hand as it was', () => {
    const path = workspaceAllowing(
      [],
      auditCiTextWith([HAND_WRITTEN_JOI_RECORD, CROSS_SPAWN_RECORD])
    )

    const stale = sync('check')
    sync('write')

    expect({
      stale: stale.upToDate,
      onDisk: readFileSync(path, 'utf8')
    }).toEqual({ stale: false, onDisk: HAND_WRITTEN_AUDIT_CI_TEXT })
  })

  test('Should find an entry tim wrote with a changed expiry out of date', () => {
    workspaceAllowing(
      [CROSS_SPAWN_ALLOW],
      auditCiTextWith([
        {
          'GHSA-ghv9-86vm-4v8m': {
            ...CROSS_SPAWN_RECORD['GHSA-ghv9-86vm-4v8m'],
            expiry: '2027-01-31'
          }
        }
      ])
    )

    expect(sync('check').upToDate).toBe(false)
  })

  test('Should refuse an entry written by hand for an allowed advisory as USAGE, leaving the file as it was', () => {
    const text = auditCiTextWith(['GHSA-ghv9-86vm-4v8m'])
    const path = workspaceAllowing([CROSS_SPAWN_ALLOW], text)

    expect(() => sync('write')).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message: `${AUDIT_CI_PATH} has an entry for GHSA-ghv9-86vm-4v8m that tim deps allow did not write. A person owns that entry: lift the allow with tim deps lift GHSA-ghv9-86vm-4v8m, or take the entry out of the file.`
      })
    )
    expect(readFileSync(path, 'utf8')).toBe(text)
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

describe('#reposWithAuditCi', () => {
  test('Should list the repos.json repos with an audit-ci config, sorted', () => {
    root = createDepsWorkspace()
    writeAuditCi(root, PROTOTYPE)
    writeAuditCi(root, FRONTEND)

    expect(reposWithAuditCi(root)).toEqual([FRONTEND, PROTOTYPE])
  })
})
