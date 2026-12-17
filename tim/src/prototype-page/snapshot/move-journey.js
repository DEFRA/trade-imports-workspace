import {
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { dirname, join } from 'node:path'
import { TimError } from '../../errors.js'
import { run as execRun } from '../../exec/exec.js'
import { prototypeRoot } from '../prototype-root.js'
import { realSetOf } from '../../commands/prototype/real-frontends.js'
import {
  commitOfTree,
  headCommitOf,
  isGitCheckout,
  moveHeadTo,
  treeWithFolders,
  treeWithFoldersAsOnDisk
} from '../../git/plumbing-commit.js'
import {
  builtDifferentlyOf,
  builtItemsOf
} from '../not-built-yet/after-move.js'
import { baselineTextOf } from '../not-built-yet/baseline.js'
import {
  journeyDifferencesOf,
  writeNotBuiltYetList
} from '../not-built-yet/compare-journey.js'
import { blobIdOf } from './blob-id.js'
import { refuseMissingCaptureSettings } from './capture-of.js'
import { copiedJourneyYamlOf } from './copy-journey.js'
import { journeyFoldersOf } from './journey-folders.js'
import {
  journeyYamlPathOf,
  mergedPathsOf,
  moveOutcomesOf
} from './move-outcomes.js'
import { moveReportOf, pageCountsOf } from './move-report.js'
import {
  notBuiltYetPathOf,
  picturePathOf,
  pictureFileNameOf,
  readSnapshotRecord,
  recordPathOf,
  snapshotRecordText,
  writeSnapshotRecord
} from './record.js'
import { resolveCommit, shortCommitOf } from './source.js'
import { snapshotAt } from './take-snapshot.js'

const uncheckedGitIn = (prototypeDir, run) => (args) =>
  run('git', ['-C', prototypeDir, ...args])

const refuseUnusableCheckout = async ({ prototypeDir, journey, run }) => {
  if (!(await isGitCheckout(prototypeDir))) {
    throw new TimError(
      'USAGE',
      `The design prototype is not a git checkout, so ${journey} cannot be moved in one commit. Nothing was written.`
    )
  }
  const git = uncheckedGitIn(prototypeDir, run)
  const staged = await git(['diff', '--cached', '--quiet'])
  if (staged.exitCode !== 0) {
    throw new TimError(
      'USAGE',
      `The design prototype has staged changes. Commit them or take them out of the staging area, then move ${journey}. Nothing was written.`
    )
  }
  const folders = journeyFoldersOf(journey)
  const changed = await git([
    'status',
    '--porcelain',
    '--untracked-files=all',
    '--',
    ...folders
  ])
  if (changed.stdout.trim() !== '') {
    const paths = changed.stdout
      .split('\n')
      .filter(Boolean)
      .map((line) => line.slice(3))
    throw new TimError(
      'USAGE',
      `${journey} has changes that are not committed: ${paths.join(', ')}. Commit them or put them aside first, so the move can be undone with git. Nothing was written.`
    )
  }
}

const refuseSameCommit = ({ journey, record, commit }) => {
  if (commit === record.source.commit) {
    throw new TimError(
      'USAGE',
      `${journey} is already at ${commit}. Name a different commit with --to. Nothing was written.`
    )
  }
}

const refuseBeforeWriting = async ({
  workspaceRoot,
  prototypeDir,
  journey,
  to,
  run,
  log
}) => {
  try {
    const record = readSnapshotRecord({ prototypeDir, journey })
    await refuseUnusableCheckout({ prototypeDir, journey, run })
    const set = realSetOf(workspaceRoot, record.source.set)
    refuseMissingCaptureSettings({ journey, set })
    const { commit, branch } = await resolveCommit({
      repoDir: set.repoFolder,
      set,
      journey,
      at: to,
      run
    })
    refuseSameCommit({ journey, record, commit })
    return { record, set, commit, branch }
  } catch (error) {
    log('Refused a move', { journey, to, err: error })
    throw error
  }
}

const textsOnDisk = ({ prototypeDir, journey, paths }) =>
  Object.fromEntries(
    mergedPathsOf({ journey, paths })
      .filter((path) => existsSync(join(prototypeDir, path)))
      .map((path) => [path, readFileSync(join(prototypeDir, path), 'utf8')])
  )

const recordedTexts = async ({ prototypeDir, journey, record }) =>
  Object.fromEntries(
    await Promise.all(
      mergedPathsOf({ journey, paths: Object.keys(record.files) }).map(
        async (path) => [
          path,
          await baselineTextOf({ prototypeDir, record, path })
        ]
      )
    )
  )

const newSnapshotOf = async ({
  workspaceRoot,
  prototypeDir,
  journey,
  oldRecord,
  set,
  commit,
  branch,
  log,
  seams,
  now
}) => {
  const { files, record } = await snapshotAt({
    workspaceRoot,
    prototypeDir,
    set,
    journey,
    commit,
    branch,
    log,
    seams,
    now
  })
  if (!oldRecord.copiedFrom) return { files, record }
  const yamlPath = journeyYamlPathOf(journey)
  const copiedFiles = files.map(([path, content]) => [
    path,
    path === yamlPath
      ? copiedJourneyYamlOf({
          text: content,
          journey: oldRecord.copiedFrom.journey,
          name: journey
        })
      : content
  ])
  const copiedYaml = Object.fromEntries(copiedFiles)[yamlPath]
  return {
    files: copiedFiles,
    record: {
      ...record,
      copiedFrom: oldRecord.copiedFrom,
      files: { ...record.files, [yamlPath]: blobIdOf(copiedYaml) }
    }
  }
}

const writeFiles = ({ prototypeDir, writes, deletes }) => {
  deletes.forEach((path) => rmSync(join(prototypeDir, path), { force: true }))
  writes.forEach(([path, content]) => {
    const file = join(prototypeDir, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content)
  })
}

const picturesNamedBy = ({ journey, record, bytesAt }) =>
  Object.fromEntries(
    Object.keys(record.pages)
      .map((pageId) => pictureFileNameOf(record, pageId))
      .filter((fileName) => fileName !== undefined)
      .map((fileName) => [
        fileName,
        bytesAt(picturePathOf({ journey, fileName }))
      ])
      .filter(([, bytes]) => bytes !== undefined)
  )

const oldPicturesOf = ({ prototypeDir, journey, record }) =>
  picturesNamedBy({
    journey,
    record,
    bytesAt: (path) =>
      existsSync(join(prototypeDir, path))
        ? readFileSync(join(prototypeDir, path))
        : undefined
  })

const newPicturesOf = ({ journey, theirs }) => {
  const filesByPath = Object.fromEntries(theirs.files)
  return picturesNamedBy({
    journey,
    record: theirs.record,
    bytesAt: (path) => filesByPath[path]
  })
}

const logJoinedPage = ({
  journey,
  log,
  joinedPage: { pageId, followedPageId }
}) => {
  if (followedPageId) {
    log('Joined an added page to the new flow', {
      journey,
      page: pageId,
      followedPage: followedPageId
    })
    return
  }
  log(
    'Left an added page after the new flow, it follows no page the new snapshot has',
    { journey, page: pageId }
  )
}

const logOutcomes = ({ journey, log, outcomes }) => {
  outcomes.pages
    .filter(({ outcome }) => outcome !== 'unchanged')
    .forEach(({ pageId, outcome }) =>
      log('Moved page', { journey, page: pageId, outcome })
    )
  outcomes.clashes.forEach(({ pageId, where, kind }) =>
    log('Kept the designer words over a clash', {
      journey,
      page: pageId,
      place: where,
      kind
    })
  )
  outcomes.joinedPages.forEach((joinedPage) =>
    logJoinedPage({ journey, log, joinedPage })
  )
}

const commitTheirs = async ({
  prototypeDir,
  journey,
  files,
  toCommit,
  frontend
}) => {
  const head = await headCommitOf(prototypeDir)
  const tree = await treeWithFolders({
    repoDir: prototypeDir,
    folders: journeyFoldersOf(journey),
    files
  })
  const theirsCommit = await commitOfTree({
    repoDir: prototypeDir,
    tree,
    parents: [head],
    message: `${journey} as ${frontend} has it at ${shortCommitOf(toCommit)}`
  })
  return { head, theirsCommit }
}

const commitMove = async ({
  prototypeDir,
  journey,
  head,
  theirsCommit,
  fromCommit,
  toCommit,
  frontend
}) => {
  const tree = await treeWithFoldersAsOnDisk({
    repoDir: prototypeDir,
    folders: journeyFoldersOf(journey)
  })
  const commit = await commitOfTree({
    repoDir: prototypeDir,
    tree,
    parents: [head, theirsCommit],
    message: `Move ${journey} from ${shortCommitOf(fromCommit)} to ${shortCommitOf(toCommit)} of ${frontend}`
  })
  await moveHeadTo({ repoDir: prototypeDir, commit })
  return commit
}

const planMove = async ({
  workspaceRoot,
  prototypeDir,
  journey,
  record,
  set,
  commit,
  branch,
  log,
  seams,
  now
}) => {
  try {
    const { items: itemsBeforeMove } = await journeyDifferencesOf({
      workspaceRoot,
      journey,
      prototypeDir,
      log
    })
    const theirs = await newSnapshotOf({
      workspaceRoot,
      prototypeDir,
      journey,
      oldRecord: record,
      set,
      commit,
      branch,
      log,
      seams,
      now
    })
    const outcomes = moveOutcomesOf({
      journey,
      recordedPaths: Object.keys(record.files),
      base: await recordedTexts({ prototypeDir, journey, record }),
      theirs: Object.fromEntries(theirs.files),
      mine: textsOnDisk({
        prototypeDir,
        journey,
        paths: [
          ...Object.keys(record.files),
          ...theirs.files.map(([path]) => path)
        ]
      })
    })
    logOutcomes({ journey, log, outcomes })
    const { head, theirsCommit } = await commitTheirs({
      prototypeDir,
      journey,
      files: [
        ...theirs.files,
        [recordPathOf(journey), snapshotRecordText(theirs.record)]
      ],
      toCommit: commit,
      frontend: set.frontend
    })
    return {
      theirs,
      outcomes,
      head,
      theirsCommit,
      itemsBeforeMove,
      oldPictures: oldPicturesOf({ prototypeDir, journey, record })
    }
  } catch (error) {
    log('Move stopped before writing', { journey, to: commit, err: error })
    throw error
  }
}

const filesChangedBy = (outcomes, extraPaths) => [
  ...outcomes.writes,
  ...outcomes.deletes,
  ...extraPaths
]

const writeListAfterMove = async ({
  workspaceRoot,
  prototypeDir,
  journey,
  record,
  set,
  commit,
  plan: { theirs, outcomes, itemsBeforeMove },
  log,
  now
}) => {
  const { items } = await journeyDifferencesOf({
    workspaceRoot,
    journey,
    prototypeDir,
    log
  })
  const built = builtItemsOf({
    oldItems: itemsBeforeMove,
    newItems: items,
    newRecord: theirs.record
  })
  const builtDifferently = builtDifferentlyOf({
    clashes: outcomes.clashes,
    oldRecord: record,
    newRecord: theirs.record
  })
  const { file } = await writeNotBuiltYetList({
    prototypeDir,
    journey,
    frontend: set.frontend,
    commit,
    items,
    lastMove: {
      from: record.source.commit,
      to: commit,
      built,
      builtDifferently
    },
    now
  })
  return { file, items, built, builtDifferently }
}

const writeMoveReport = ({
  prototypeDir,
  journey,
  record,
  commit,
  plan: { theirs, outcomes, oldPictures },
  list,
  log,
  now
}) => {
  const report = moveReportOf({
    journey,
    fromCommit: record.source.commit,
    toCommit: commit,
    movedAt: now(),
    outcomes,
    list,
    oldRecord: record,
    newRecord: theirs.record,
    oldPictures,
    newPictures: newPicturesOf({ journey, theirs })
  })
  const reportFolder = join(prototypeDir, report.folder)
  if (existsSync(reportFolder)) {
    log('Replaced an earlier move report', { journey, reportId: report.id })
  }
  rmSync(reportFolder, { recursive: true, force: true })
  writeFiles({ prototypeDir, writes: report.files, deletes: [] })
  return report
}

const writeAndCommitMove = async ({
  workspaceRoot,
  prototypeDir,
  journey,
  record,
  set,
  commit,
  plan,
  log,
  now
}) => {
  const { theirs, outcomes, head, theirsCommit } = plan
  try {
    writeFiles({
      prototypeDir,
      writes: outcomes.writes,
      deletes: outcomes.deletes
    })
    writeSnapshotRecord({ prototypeDir, journey, record: theirs.record })
    const list = await writeListAfterMove({
      workspaceRoot,
      prototypeDir,
      journey,
      record,
      set,
      commit,
      plan,
      log,
      now
    })
    const report = writeMoveReport({
      prototypeDir,
      journey,
      record,
      commit,
      plan,
      list,
      log,
      now
    })
    const moveCommit = await commitMove({
      prototypeDir,
      journey,
      head,
      theirsCommit,
      fromCommit: record.source.commit,
      toCommit: commit,
      frontend: set.frontend
    })
    return { moveCommit, list, report }
  } catch (error) {
    log('Move stopped after it began writing', {
      journey,
      to: commit,
      err: error
    })
    throw new TimError(
      'UNKNOWN',
      `Moving ${journey} stopped part-way: ${error.message} The journey's folders (${journeyFoldersOf(journey).join(', ')}) hold changes that are not committed. Put them back with git, then try again.`,
      error
    )
  }
}

/**
 * Moves a journey that has a record onto a newer commit of its real frontend.
 * Page by page and string by string it merges the new snapshot with the
 * journey as the designer left it, against the recorded snapshot: a page only
 * engineering changed takes the new one, a page only the designer changed
 * stays, and where both changed different strings engineering's are taken and
 * the designer's kept. A page only the designer added joins the new flow after
 * the page it followed. Everything the record lists beyond pages, views and
 * `journey.yaml` is the new snapshot's. The journey and its record are
 * written in one commit with two parents, the commit the prototype was on and
 * a commit holding the new snapshot, so git holds the new snapshot and
 * `git revert -m 1 HEAD` undoes the move. The move works the journey's Not
 * built yet list out again in that commit: Built holds the items the new
 * snapshot now has, and Built differently one entry for each clash.
 * The move keeps its report in the same commit, in the journey's moves folder
 * under an id of the day, the from commit and the to commit: the report's data
 * and text, and the old and new picture of each page it reports. A move with
 * the id of an earlier report replaces that report's folder.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.journey - A journey with a record
 * @param {string} [args.to] - The commit to move onto; the set's branch tip when left out
 * @param {(message: string, fields: object) => void} [args.log]
 * @param {Function} [args.run]
 * @param {Function} [args.runFit] - The FIT-suite seam of the capture
 * @param {Function} [args.readTrace] - The trace-reading seam of the capture
 * @param {() => Date} [args.now]
 * @returns {Promise<{ journey: string, from: string, to: string, commit: string, pages: Record<string, number>, clashes: Array<{ pageId?: string, where: string, path: string[], kind: 'bothChanged' | 'gone' | 'designerRemoved', mine: any, engineering: any }>, joinedPages: Array<{ pageId: string, followedPageId: string | undefined }>, list: { file: string, items: object[], built: object[], builtDifferently: object[] }, report: { id: string, folder: string }, files: number }>}
 *   `clashes` lists each place the designer's version was kept, with both
 *   versions; `joinedPages` lists each page the designer added and the page it
 *   now follows; `list` is the Not built yet list the move wrote; `report` is
 *   the id and folder of the report the move kept
 * @throws {TimError} NOT_FOUND when the journey has no record, the commit cannot be found or the commit the journey is recorded at is in neither the clone nor origin; USAGE when the prototype has staged changes, the journey has uncommitted changes, the prototype is not a git checkout or the journey is already at the commit; UNKNOWN when a step after the first write fails
 */
export const moveJourney = async ({
  workspaceRoot,
  journey,
  to,
  log = () => {},
  run = execRun,
  runFit,
  readTrace,
  now = () => new Date()
}) => {
  const prototypeDir = prototypeRoot(workspaceRoot)
  const { record, set, commit, branch } = await refuseBeforeWriting({
    workspaceRoot,
    prototypeDir,
    journey,
    to,
    run,
    log
  })
  const plan = await planMove({
    workspaceRoot,
    prototypeDir,
    journey,
    record,
    set,
    commit,
    branch,
    log,
    seams: { run, runFit, readTrace },
    now
  })
  const { moveCommit, list, report } = await writeAndCommitMove({
    workspaceRoot,
    prototypeDir,
    journey,
    record,
    set,
    commit,
    plan,
    log,
    now
  })
  const pageCounts = pageCountsOf(plan.outcomes.pages)
  const { clashes, joinedPages } = plan.outcomes
  log('Moved journey', {
    journey,
    from: record.source.commit,
    to: commit,
    commit: moveCommit,
    report: report.id,
    pages: pageCounts,
    clashes: clashes.length,
    joinedPages: joinedPages.length,
    items: list.items.length,
    built: list.built.length,
    builtDifferently: list.builtDifferently.length
  })
  return {
    journey,
    from: record.source.commit,
    to: commit,
    commit: moveCommit,
    pages: pageCounts,
    clashes,
    joinedPages,
    list,
    report: { id: report.id, folder: report.folder },
    files: filesChangedBy(plan.outcomes, [
      recordPathOf(journey),
      notBuiltYetPathOf(journey),
      ...report.files.map(([path]) => path)
    ]).length
  }
}
