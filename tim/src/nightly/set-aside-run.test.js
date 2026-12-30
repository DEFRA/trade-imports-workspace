import { describe, test, expect } from 'vitest'
import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { writeWorkspaceFile } from '../test-support/nightly-workspace.js'
import { setAsideRunState } from './set-aside-run.js'

const RUN_ID = 'EUDPA-802-ministryofjustice-frontend-13.0.0'
const PARKED = `${RUN_ID}.parked-2026-12-15`
const ANIMALS = 'trade-imports-animals-frontend'
const INS = 'trade-imports-ins-frontend'
const NPM_RUN = join('workareas', 'npm-upgrades', RUN_ID)
const NPM_PARKED = join('workareas', 'npm-upgrades', PARKED)
const evidenceOf = (runFolder, repo) =>
  join(runFolder, repo, 'evidence', 'ministryofjustice-frontend.json')

const emptyWorkspace = () => mkdtempSync(join(tmpdir(), 'tim-set-aside-'))

const setAside = (root, repos) =>
  setAsideRunState({
    workspaceRoot: root,
    runId: RUN_ID,
    parkedOn: '2026-12-15',
    repos
  })

describe('#setAsideRunState', () => {
  test("Should move the repo's npm folder under the parked name, keeping what it holds", () => {
    const root = emptyWorkspace()
    writeWorkspaceFile(root, evidenceOf(NPM_RUN, ANIMALS), '{"rows":[]}')

    const result = setAside(root, [ANIMALS])

    expect(result).toEqual({
      runId: RUN_ID,
      repos: [ANIMALS],
      moved: [{ from: join(NPM_RUN, ANIMALS), to: join(NPM_PARKED, ANIMALS) }]
    })
    expect(
      readFileSync(join(root, evidenceOf(NPM_PARKED, ANIMALS)), 'utf8')
    ).toBe('{"rows":[]}')
  })

  test("Should leave another repo's folder and the run's own files where they are", () => {
    const root = emptyWorkspace()
    writeWorkspaceFile(root, evidenceOf(NPM_RUN, ANIMALS), '{"rows":[]}')
    writeWorkspaceFile(root, evidenceOf(NPM_RUN, INS), '{"rows":[1]}')
    writeWorkspaceFile(root, join(NPM_RUN, 'phase0.json'), '{"runs":[]}')

    setAside(root, [ANIMALS])

    expect({
      animalsLeft: existsSync(join(root, NPM_RUN, ANIMALS)),
      ins: readFileSync(join(root, evidenceOf(NPM_RUN, INS)), 'utf8'),
      phase0: readFileSync(join(root, NPM_RUN, 'phase0.json'), 'utf8')
    }).toEqual({
      animalsLeft: false,
      ins: '{"rows":[1]}',
      phase0: '{"runs":[]}'
    })
  })

  test("Should move each given repo's govuk and changelog-driven folders too", () => {
    const root = emptyWorkspace()
    mkdirSync(join(root, 'workareas', 'govuk-upgrades', RUN_ID, ANIMALS), {
      recursive: true
    })
    mkdirSync(
      join(root, 'workareas', 'nightly', 'changelog-driven', RUN_ID, INS),
      { recursive: true }
    )

    const { moved } = setAside(root, [ANIMALS, INS])

    expect(moved.map(({ to }) => to)).toEqual([
      join('workareas', 'govuk-upgrades', PARKED, ANIMALS),
      join('workareas', 'nightly', 'changelog-driven', PARKED, INS)
    ])
  })

  test('Should move nothing for a repo with no state', () => {
    const root = emptyWorkspace()

    expect(setAside(root, [ANIMALS])).toEqual({
      runId: RUN_ID,
      repos: [ANIMALS],
      moved: []
    })
  })

  test('Should refuse, moving nothing, when the parked name is already taken', () => {
    const root = emptyWorkspace()
    writeWorkspaceFile(root, evidenceOf(NPM_RUN, ANIMALS), '{"rows":[]}')
    mkdirSync(join(root, NPM_PARKED, ANIMALS), { recursive: true })

    expect(() => setAside(root, [ANIMALS])).toThrow(
      expect.objectContaining({
        code: 'REFUSED',
        message: `${join(NPM_PARKED, ANIMALS)} already exists, so the repo's state cannot be set aside there. Look at both folders and remove the one you do not need.`
      })
    )
    expect(existsSync(join(root, evidenceOf(NPM_RUN, ANIMALS)))).toBe(true)
  })

  test('Should refuse when no repo is given', () => {
    expect(() => setAside(emptyWorkspace(), [])).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message:
          'Give at least one --repo: the repos taken out of the parked entry.'
      })
    )
  })

  test('Should refuse a repo holding a path', () => {
    expect(() => setAside(emptyWorkspace(), ['../etc'])).toThrow(
      expect.objectContaining({ code: 'USAGE' })
    )
  })

  test('Should refuse a run id holding a path', () => {
    expect(() =>
      setAsideRunState({
        workspaceRoot: emptyWorkspace(),
        runId: 'EUDPA-802-x/../../etc',
        parkedOn: '2026-12-15',
        repos: [ANIMALS]
      })
    ).toThrow(expect.objectContaining({ code: 'USAGE' }))
  })

  test('Should refuse a parked date that is not YYYY-MM-DD', () => {
    expect(() =>
      setAsideRunState({
        workspaceRoot: emptyWorkspace(),
        runId: RUN_ID,
        parkedOn: '15 December',
        repos: [ANIMALS]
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
