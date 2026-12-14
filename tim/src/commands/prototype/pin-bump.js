import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as yaml from 'js-yaml'
import { TimError } from '../../errors.js'
import { run } from '../../exec/exec.js'
import { exportPage } from '../../prototype-page/export/index.js'
import { diffExports } from '../../prototype-page/page-diff.js'
import { pageMarkdownOf } from '../../prototype-page/page-files.js'
import {
  mergeCustomTemplate,
  mergePageFile
} from '../../prototype-page/page-merge.js'
import {
  builtDifferentlyEntryOf,
  builtDifferentlyNewPageEntryOf,
  wordsOf
} from '../../prototype-page/pin-bump-report.js'
import { writeRequirements } from '../../prototype-page/requirements.js'
import {
  rewriteTakenPage,
  writeTakenRecord
} from '../../prototype-page/take-files.js'
import { repoPath } from '../../constants/repos.js'
import {
  DESIGN_PROTOTYPE_REPO,
  overlayDirOf,
  registrationFor,
  setEntryOf
} from './overlay-set.js'

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'))

const takenRecordsOf = (overlayDir) => {
  const folder = join(overlayDir, 'taken')
  return existsSync(folder)
    ? readdirSync(folder)
        .filter((name) => name.endsWith('.json'))
        .sort()
        .map((name) => readJson(join(folder, name)))
    : []
}

const isCustomPage = (overlayDir, pageId) =>
  existsSync(join(overlayDir, 'views', `${pageId}.html`))

const backfillMissingBaseRecords = async ({
  overlayDir,
  overlayId,
  client,
  runningPin,
  log
}) => {
  const backfillable = takenRecordsOf(overlayDir).filter(
    (record) => !record.export && record.pin === runningPin
  )
  for (const record of backfillable) {
    const pageId = record.page.id
    const exported = await exportPage({
      client,
      overlayId,
      pageId,
      custom: isCustomPage(overlayDir, pageId)
    })
    writeTakenRecord({ overlayDir, exported, pin: record.pin })
    log('Backfilled the base record of a taken page', { overlayId, pageId })
  }
}

const readBaseExports = (overlayDir) =>
  new Map(
    takenRecordsOf(overlayDir)
      .filter((record) => record.export)
      .map((record) => [record.page.id, record.export])
  )

const runOverlayNew = async (workspaceRoot, overlayId) => {
  const { exitCode, stderr } = await run(
    'npm',
    ['run', 'overlay:new', '--', overlayId],
    { cwd: repoPath(workspaceRoot, DESIGN_PROTOTYPE_REPO) }
  )
  if (exitCode !== 0) {
    throw new TimError(
      'UNKNOWN',
      `Cannot move ${overlayId} to a newer commit: npm run overlay:new failed. ${stderr.trim()}`
    )
  }
}

const sleep = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds))

const waitForMove = async ({ client, overlayId, from, to }) => {
  const pollIntervalMs = 1000
  const deadlineMinutes = 20
  const deadline = Date.now() + deadlineMinutes * 60 * 1000
  while (Date.now() < deadline) {
    const status = await client.status(overlayId)
    if (status.move?.failure) {
      throw new TimError(
        'REFUSED',
        `The prototype could not move ${overlayId} to ${to}: ${status.move.failure}. It still runs ${from}.`
      )
    }
    if (status.pin === to && !status.move) return
    await sleep(pollIntervalMs)
  }
  throw new TimError(
    'NETWORK',
    `The prototype did not finish moving ${overlayId} to ${to} within ${deadlineMinutes} minutes. It may still be preparing it. Check the terminal that runs npm run dev.`
  )
}

const pageReportEntryOf = ({ pageId, diff, merged, template }) => ({
  page: pageId,
  words: diff.words,
  shape: diff.shape,
  templateChanged: diff.templateChanged,
  clashes: merged.clashes,
  templateNeedsPerson: template?.needsPerson ?? false
})

const hasSomethingToReport = (report) =>
  report.words.length > 0 ||
  report.shape.length > 0 ||
  report.templateChanged ||
  report.clashes.length > 0 ||
  report.templateNeedsPerson

const mergeTakenPage = async ({
  overlayDir,
  overlayId,
  client,
  base,
  pageId,
  kitOnlyFields
}) => {
  const isCustom = isCustomPage(overlayDir, pageId)
  const next = await exportPage({
    client,
    overlayId,
    pageId,
    custom: isCustom,
    liveData: base.liveData === true
  })
  const merged = mergePageFile({
    base: pageMarkdownOf(base),
    next: pageMarkdownOf(next),
    mine: readFileSync(join(overlayDir, 'pages', `${pageId}.md`), 'utf8')
  })
  const template = isCustom
    ? mergeCustomTemplate({
        baseExport: base,
        nextExport: next,
        mine: readFileSync(join(overlayDir, 'views', `${pageId}.html`), 'utf8')
      })
    : undefined
  const diff = diffExports(base, next)
  return {
    rewrite: {
      exported: next,
      pageFile: merged.text,
      template: template?.template
    },
    report: pageReportEntryOf({ pageId, diff, merged, template }),
    builtDifferently: builtDifferentlyEntryOf({
      page: pageId,
      diff,
      kitOnlyFields
    })
  }
}

const mergeTakenPageNamingFailure = async (args) => {
  try {
    return await mergeTakenPage(args)
  } catch (error) {
    throw Object.assign(
      new TimError(
        error instanceof TimError ? error.code : 'UNKNOWN',
        error.message,
        error
      ),
      { pageId: args.pageId }
    )
  }
}

const mergeAllTakenPages = ({
  overlayDir,
  overlayId,
  client,
  bases,
  kitOnlyFields,
  ids,
  log
}) => {
  const isMergeable = (pageId) =>
    bases.has(pageId) && ids.afterIds.includes(pageId)
  ids.takenIds
    .filter((pageId) => !isMergeable(pageId))
    .forEach((pageId) =>
      log(
        'Skipped a taken page with no base or no place in the new inventory',
        {
          overlayId,
          pageId
        }
      )
    )
  return Promise.all(
    ids.takenIds.filter(isMergeable).map((pageId) =>
      mergeTakenPageNamingFailure({
        overlayDir,
        overlayId,
        client,
        base: bases.get(pageId),
        pageId,
        kitOnlyFields: kitOnlyFields[pageId] ?? []
      })
    )
  )
}

const builtDifferentlyEntriesForNewRealPages = ({ overlayDir, ids }) => {
  const journeyFile = join(overlayDir, 'journey.yaml')
  const pages = existsSync(journeyFile)
    ? (yaml.load(readFileSync(journeyFile, 'utf8'))?.pages ?? [])
    : []
  return pages
    .filter(({ id, after }) => after && !ids.takenIds.includes(id))
    .filter(
      ({ id }) => ids.afterIds.includes(id) && !ids.beforeIds.includes(id)
    )
    .map(({ id }) => builtDifferentlyNewPageEntryOf({ page: id }))
}

const reportDataOf = ({
  overlayId,
  from,
  to,
  merges,
  ids,
  bases,
  overlayDir
}) => ({
  overlay: overlayId,
  from,
  to,
  pages: merges.map(({ report }) => report).filter(hasSomethingToReport),
  gainedPages: ids.afterIds.filter((id) => !ids.beforeIds.includes(id)),
  lostPages: ids.beforeIds.filter((id) => !ids.afterIds.includes(id)),
  builtDifferently: [
    ...merges.map(({ builtDifferently }) => builtDifferently).filter(Boolean),
    ...builtDifferentlyEntriesForNewRealPages({ overlayDir, ids })
  ],
  needsRetake: ids.takenIds.filter((id) => !bases.has(id))
})

const writeReportFiles = ({ overlayDir, data, words }) => {
  const reportFiles = ['pin-bump.json', 'pin-bump.md']
  writeFileSync(
    join(overlayDir, 'pin-bump.json'),
    `${JSON.stringify(data, null, 2)}\n`
  )
  writeFileSync(join(overlayDir, 'pin-bump.md'), `${words}\n`)
  return reportFiles
}

const writeStoppedReport = ({
  overlayDir,
  overlayId,
  from,
  to,
  ids,
  stopped
}) =>
  writeReportFiles({
    overlayDir,
    data: { overlay: overlayId, from, to, beforeIds: ids.beforeIds, stopped },
    words: `The pin bump of ${overlayId} to ${to.slice(0, 7)} stopped at ${stopped.page}: ${stopped.message}\nNo page files changed. Run tim prototype pin-bump ${overlayId} again once that is fixed.`
  })

const unfinishedBumpOf = (overlayDir) => {
  const file = join(overlayDir, 'pin-bump.json')
  const report = existsSync(file) ? readJson(file) : undefined
  return report?.stopped ? report : undefined
}

const startingStateOf = async ({ workspaceRoot, overlayId, client, log }) => {
  const overlayDir = overlayDirOf(workspaceRoot, overlayId)
  const { pin: runningPin } = await client.status(overlayId)
  await backfillMissingBaseRecords({
    overlayDir,
    overlayId,
    client,
    runningPin,
    log
  })
  return {
    overlayDir,
    runningPin,
    bases: readBaseExports(overlayDir),
    rowsBefore: await client.inventory(overlayId),
    kitOnlyFields: await client.kitOnlyFields(overlayId)
  }
}

const moveOverlay = async ({
  workspaceRoot,
  overlayId,
  client,
  runningPin,
  overlayDir
}) => {
  await runOverlayNew(workspaceRoot, overlayId)
  const { pin: to } = readJson(join(overlayDir, 'overlay.json'))
  const unfinished = unfinishedBumpOf(overlayDir)
  const isFinishing = to === runningPin && unfinished?.to === to
  if (to === runningPin && !isFinishing) return { to, isMoved: false }
  if (!isFinishing) {
    await waitForMove({ client, overlayId, from: runningPin, to })
  }
  return { to, isMoved: true, unfinished: isFinishing ? unfinished : undefined }
}

const writeMergedBump = ({
  overlayDir,
  workspaceRoot,
  overlayId,
  merges,
  rowsAfter,
  data
}) => {
  const pageFiles = merges.flatMap(({ rewrite }) =>
    rewriteTakenPage({ overlayDir, pin: data.to, ...rewrite })
  )
  const requirementsFile = writeRequirements({
    workspaceRoot,
    overlayDir,
    specPrefix: setEntryOf(workspaceRoot, overlayId).specPrefix,
    inventoryRows: rowsAfter
  })
  const words = wordsOf(data)
  return {
    files: [
      ...pageFiles,
      requirementsFile,
      ...writeReportFiles({ overlayDir, data, words })
    ],
    words
  }
}

const idsOf = ({ start, unfinished, rowsAfter, overlayDir }) => ({
  beforeIds: unfinished?.beforeIds ?? start.rowsBefore.map(({ id }) => id),
  afterIds: rowsAfter.map(({ id }) => id),
  takenIds: takenRecordsOf(overlayDir).map(({ page }) => page.id)
})

const stopAtFailedPage = ({ overlayDir, overlayId, from, to, ids, error }) => {
  const stopped = { page: error.pageId, message: error.message }
  writeStoppedReport({ overlayDir, overlayId, from, to, ids, stopped })
  throw new TimError(
    error.code,
    `Stopped at page ${stopped.page}: ${stopped.message} ${overlayId} now runs ${to}, and no page files changed. Fix that, then run tim prototype pin-bump ${overlayId} again to finish.`,
    error
  )
}

export const pinBump = async ({
  workspaceRoot,
  overlayId,
  client,
  log = () => {}
}) => {
  const start = await startingStateOf({ workspaceRoot, overlayId, client, log })
  const { overlayDir, runningPin, bases } = start
  const moved = await moveOverlay({
    workspaceRoot,
    overlayId,
    client,
    runningPin,
    overlayDir
  })
  if (!moved.isMoved) return { overlayId, moved: false, pin: runningPin }
  const { to, unfinished } = moved
  const from = unfinished?.from ?? runningPin
  const rowsAfter = await client.inventory(overlayId)
  const ids = idsOf({ start, unfinished, rowsAfter, overlayDir })
  const merges = await mergeAllTakenPages({
    overlayDir,
    overlayId,
    client,
    bases,
    kitOnlyFields: start.kitOnlyFields,
    ids,
    log
  }).catch((error) =>
    stopAtFailedPage({ overlayDir, overlayId, from, to, ids, error })
  )
  const data = reportDataOf({
    overlayId,
    from,
    to,
    merges,
    ids,
    bases,
    overlayDir
  })
  const written = writeMergedBump({
    overlayDir,
    workspaceRoot,
    overlayId,
    merges,
    rowsAfter,
    data
  })
  return {
    overlayId,
    moved: true,
    from,
    to,
    files: written.files,
    report: data,
    words: written.words
  }
}

const renderPinBump = (result) =>
  result.moved
    ? [...result.files.map((file) => `Wrote ${file}`), '', result.words].join(
        '\n'
      )
    : `${result.overlayId} is already at the newest commit, ${result.pin.slice(0, 7)}. Nothing changed.`

export const registerPinBump = registrationFor({
  name: 'pin-bump',
  description:
    'Move a design prototype overlay to the newest real commit, merge the pages you took and read what changed. Needs the prototype running.',
  example: 'tim prototype pin-bump high-risk-plants',
  work: pinBump,
  takesPage: false,
  render: renderPinBump
})
