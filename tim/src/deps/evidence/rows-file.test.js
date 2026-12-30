import { readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { TimError } from '../../errors.js'
import {
  EVIDENCE_REPO,
  OLD_CHECKOUT_LINE,
  OLD_HEADER_CLASS,
  createHeaderEvidenceWorkspace,
  createWorkflowEvidenceWorkspace,
  editEvidenceRepo,
  layoutUsing
} from '../../test-support/deps-workspace.js'
import { addEvidenceRowToFile, recountEvidenceFile } from './rows-file.js'

const NEW_HEADER_CLASS = 'govuk-header__service-name'

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const rowsFileIn = (workspaceRoot) =>
  join(workspaceRoot, 'workareas', 'maven', 'rows.json')

const readRows = (path) => JSON.parse(readFileSync(path, 'utf8'))

const addRename = (file, fields = {}) =>
  addEvidenceRowToFile({
    workspaceRoot: root,
    file,
    repo: EVIDENCE_REPO,
    item: 'Rename the header class',
    outcome: 'applied',
    pattern: OLD_HEADER_CLASS,
    ...fields
  })

describe('#addEvidenceRowToFile', () => {
  test('Should create the file and its folder holding the row, with the hits the pattern has now', async () => {
    root = (await createHeaderEvidenceWorkspace()).root
    const file = rowsFileIn(root)

    await addRename(file)

    expect(readRows(file)).toEqual([
      {
        item: 'Rename the header class',
        pattern: OLD_HEADER_CLASS,
        hitsBefore: 2,
        hitsAfter: null,
        outcome: 'applied',
        reason: ''
      }
    ])
  })

  test('Should replace the row with the same item and pattern, keeping the hits counted before the change', async () => {
    const workspace = await createHeaderEvidenceWorkspace()
    root = workspace.root
    const file = rowsFileIn(root)
    await addRename(file)
    editEvidenceRepo(workspace.repoPath, {
      'src/layout.njk': layoutUsing(NEW_HEADER_CLASS)
    })

    const added = await addRename(file, { reason: 'Renamed in the layout.' })

    expect({
      rowCount: added.rowCount,
      replaced: added.replaced?.item,
      rows: readRows(file).map(({ hitsBefore, reason }) => ({
        hitsBefore,
        reason
      }))
    }).toEqual({
      rowCount: 1,
      replaced: 'Rename the header class',
      rows: [{ hitsBefore: 2, reason: 'Renamed in the layout.' }]
    })
  })

  test('Should add a row for the same item with another pattern', async () => {
    root = (await createHeaderEvidenceWorkspace()).root
    const file = rowsFileIn(root)
    await addRename(file)

    await addRename(file, {
      outcome: 'not-applicable',
      pattern: 'govuk-header__old-logo',
      reason: 'The layout has no old logo.'
    })

    expect(readRows(file).map(({ pattern }) => pattern)).toEqual([
      OLD_HEADER_CLASS,
      'govuk-header__old-logo'
    ])
  })

  test('Should record a row a person accepted with no pattern', async () => {
    root = (await createHeaderEvidenceWorkspace()).root
    const file = rowsFileIn(root)

    const added = await addRename(file, {
      pattern: undefined,
      reason: 'The new header colour is taken as it comes.',
      acceptedBy: 'Sam Farrington',
      acceptedOn: '2026-12-08'
    })

    expect(added.row).toEqual({
      item: 'Rename the header class',
      pattern: null,
      hitsBefore: null,
      hitsAfter: null,
      outcome: 'applied',
      reason: 'The new header colour is taken as it comes.',
      acceptedBy: 'Sam Farrington',
      acceptedOn: '2026-12-08'
    })
  })

  test('Should refuse an applied row whose pattern has no hits', async () => {
    root = (await createHeaderEvidenceWorkspace()).root

    const adding = addRename(rowsFileIn(root), { pattern: 'nothing-holds-me' })

    await expect(adding).rejects.toThrow(
      new TimError(
        'USAGE',
        'The pattern "nothing-holds-me" has no hits, so there is nothing to apply. Record the item as not-applicable.'
      )
    )
  })
})

describe('#recountEvidenceFile', () => {
  test('Should write each row its hits after the change and call the rows clean once the pattern is gone', async () => {
    const workspace = await createHeaderEvidenceWorkspace()
    root = workspace.root
    const file = rowsFileIn(root)
    await addRename(file)
    editEvidenceRepo(workspace.repoPath, {
      'src/layout.njk': layoutUsing(NEW_HEADER_CLASS)
    })

    const verdict = await recountEvidenceFile({
      workspaceRoot: root,
      file,
      repo: EVIDENCE_REPO
    })

    expect({
      allClean: verdict.allClean,
      hitsAfter: readRows(file)[0].hitsAfter
    }).toEqual({ allClean: true, hitsAfter: 0 })
  })

  test('Should not call a row clean while its pattern still has hits', async () => {
    root = (await createHeaderEvidenceWorkspace()).root
    const file = rowsFileIn(root)
    await addRename(file)

    const verdict = await recountEvidenceFile({
      workspaceRoot: root,
      file,
      repo: EVIDENCE_REPO
    })

    expect(verdict.rows).toEqual([
      {
        item: 'Rename the header class',
        outcome: 'applied',
        clean: false,
        problem: 'The pattern still has 2 hits.'
      }
    ])
  })

  test('Should count a row recorded within a folder only in that folder, then and on the recount', async () => {
    const workspace = await createWorkflowEvidenceWorkspace()
    root = workspace.root
    const file = rowsFileIn(root)
    await addEvidenceRowToFile({
      workspaceRoot: root,
      file,
      repo: EVIDENCE_REPO,
      item: 'Move the checkout action to v7',
      outcome: 'applied',
      pattern: OLD_CHECKOUT_LINE,
      within: '.github'
    })
    editEvidenceRepo(workspace.repoPath, {
      '.github/workflows/ci.yml': 'steps:\n  - uses: actions/checkout@v7\n'
    })

    const verdict = await recountEvidenceFile({
      workspaceRoot: root,
      file,
      repo: EVIDENCE_REPO
    })

    expect({ allClean: verdict.allClean, rows: readRows(file) }).toEqual({
      allClean: true,
      rows: [
        {
          item: 'Move the checkout action to v7',
          pattern: OLD_CHECKOUT_LINE,
          within: '.github',
          hitsBefore: 1,
          hitsAfter: 0,
          outcome: 'applied',
          reason: ''
        }
      ]
    })
  })

  test('Should refuse a file that is not there', async () => {
    root = (await createHeaderEvidenceWorkspace()).root
    const file = rowsFileIn(root)

    const recounting = recountEvidenceFile({
      workspaceRoot: root,
      file,
      repo: EVIDENCE_REPO
    })

    await expect(recounting).rejects.toThrow(
      new TimError('NOT_FOUND', `Can't find the evidence rows at ${file}.`)
    )
  })
})
