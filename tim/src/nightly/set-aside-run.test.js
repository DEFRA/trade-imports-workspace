import { describe, test, expect } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeWorkspaceFile } from '../test-support/nightly-workspace.js'
import { setAsideRunState } from './set-aside-run.js'

const RUN_ID = 'EUDPA-802-ministryofjustice-frontend-13.0.0'
const NPM_EVIDENCE = join(
  'workareas',
  'npm-upgrades',
  RUN_ID,
  'evidence',
  'trade-imports-animals-frontend',
  'ministryofjustice-frontend.json'
)

const emptyWorkspace = () => mkdtempSync(join(tmpdir(), 'tim-set-aside-'))

describe('#setAsideRunState', () => {
  test('Should move the npm run folder to its parked name, keeping what it holds', () => {
    const root = emptyWorkspace()
    writeWorkspaceFile(root, NPM_EVIDENCE, '{"rows":[]}')

    const result = setAsideRunState({
      workspaceRoot: root,
      runId: RUN_ID,
      parkedOn: '2026-12-15'
    })

    expect(result).toEqual({
      runId: RUN_ID,
      moved: [
        {
          from: join('workareas', 'npm-upgrades', RUN_ID),
          to: join('workareas', 'npm-upgrades', `${RUN_ID}.parked-2026-12-15`)
        }
      ]
    })
    expect(existsSync(join(root, 'workareas', 'npm-upgrades', RUN_ID))).toBe(
      false
    )
    expect(
      readFileSync(
        join(root, NPM_EVIDENCE.replace(RUN_ID, `${RUN_ID}.parked-2026-12-15`)),
        'utf8'
      )
    ).toBe('{"rows":[]}')
  })

  test('Should move the govuk and changelog-driven run folders too', () => {
    const root = emptyWorkspace()
    mkdirSync(join(root, 'workareas', 'govuk-upgrades', RUN_ID), {
      recursive: true
    })
    mkdirSync(join(root, 'workareas', 'nightly', 'changelog-driven', RUN_ID), {
      recursive: true
    })

    const { moved } = setAsideRunState({
      workspaceRoot: root,
      runId: RUN_ID,
      parkedOn: '2026-12-15'
    })

    expect(moved.map(({ to }) => to)).toEqual([
      join('workareas', 'govuk-upgrades', `${RUN_ID}.parked-2026-12-15`),
      join(
        'workareas',
        'nightly',
        'changelog-driven',
        `${RUN_ID}.parked-2026-12-15`
      )
    ])
  })

  test('Should move nothing for a run with no state', () => {
    const root = emptyWorkspace()

    expect(
      setAsideRunState({
        workspaceRoot: root,
        runId: RUN_ID,
        parkedOn: '2026-12-15'
      })
    ).toEqual({ runId: RUN_ID, moved: [] })
  })

  test('Should refuse, moving nothing, when the parked name is already taken', () => {
    const root = emptyWorkspace()
    writeWorkspaceFile(root, NPM_EVIDENCE, '{"rows":[]}')
    mkdirSync(
      join(root, 'workareas', 'npm-upgrades', `${RUN_ID}.parked-2026-12-15`),
      { recursive: true }
    )

    expect(() =>
      setAsideRunState({
        workspaceRoot: root,
        runId: RUN_ID,
        parkedOn: '2026-12-15'
      })
    ).toThrow(
      expect.objectContaining({
        code: 'REFUSED',
        message: `${join('workareas', 'npm-upgrades', `${RUN_ID}.parked-2026-12-15`)} already exists, so the run's state cannot be set aside there. Look at both folders and remove the one you do not need.`
      })
    )
    expect(existsSync(join(root, NPM_EVIDENCE))).toBe(true)
  })

  test('Should refuse a run id holding a path', () => {
    expect(() =>
      setAsideRunState({
        workspaceRoot: emptyWorkspace(),
        runId: 'EUDPA-802-x/../../etc',
        parkedOn: '2026-12-15'
      })
    ).toThrow(expect.objectContaining({ code: 'USAGE' }))
  })

  test('Should refuse a parked date that is not YYYY-MM-DD', () => {
    expect(() =>
      setAsideRunState({
        workspaceRoot: emptyWorkspace(),
        runId: RUN_ID,
        parkedOn: '15 December'
      })
    ).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message:
          '--parked-on must be a date as YYYY-MM-DD, such as 2026-12-15. You gave "15 December".'
      })
    )
  })
})
