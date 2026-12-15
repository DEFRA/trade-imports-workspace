import { TimError } from '../../errors.js'
import { journeyEntryIdsOf } from '../../prototype-page/journey-file.js'
import { matchPages } from '../../prototype-page/adopt/matching.js'
import { decideRows } from '../../prototype-page/adopt/outcomes.js'
import {
  hasPageNeedingAPerson,
  listMarkdownOf,
  listOf,
  writeListFiles
} from '../../prototype-page/adopt/list.js'
import {
  matchableOf,
  readRealPages
} from '../../prototype-page/adopt/real-pages.js'
import { writeAdoption } from '../../prototype-page/adopt/writing.js'
import { takenRecordsOf } from '../../prototype-page/take-files.js'
import {
  isLiveDataPage,
  overlayDirOf,
  prototypeRoot,
  registrationFor,
  setEntryOf
} from './overlay-set.js'

const refuseWhileRoundIsOpen = ({ contentJourney, journeyId }) => {
  if (contentJourney.researchRoundOpen) {
    throw new TimError(
      'REFUSED',
      `${journeyId} marks a research round as open, so its data is pinned and it cannot move. Close the round by removing researchRound: open from content/${journeyId}/journey.yaml, then run adopt again.`
    )
  }
}

const readAdoption = async ({
  workspaceRoot,
  overlayId,
  journeyId,
  contentJourney,
  client,
  log
}) => {
  const setEntry = setEntryOf(workspaceRoot, overlayId)
  const overlayDir = overlayDirOf(workspaceRoot, overlayId)
  const inventoryRows = await client.inventory(overlayId)
  const isLiveData = (realId) => isLiveDataPage(setEntry, realId)
  const { exports, leftOut } = await readRealPages({
    client,
    overlayId,
    inventoryRows,
    isLiveData,
    log
  })
  const rows = decideRows({
    contentPages: contentJourney.pages,
    matches: matchPages({
      contentPages: contentJourney.pages,
      realPages: [...exports.values()].map(matchableOf)
    }),
    realPages: exports,
    takenIds: new Set(takenRecordsOf(overlayDir).map(({ page }) => page.id)),
    takenIdentifiers: new Set([
      ...inventoryRows.flatMap(({ id, slug }) => [id, slug]),
      ...journeyEntryIdsOf(overlayDir)
    ]),
    isLiveData
  })
  return {
    list: listOf({ overlayId, journeyId, rows, contentJourney, leftOut }),
    setEntry,
    overlayDir,
    inventoryRows,
    exports,
    isLiveData
  }
}

const needingAPersonOf = (list) =>
  list.rows
    .filter(({ outcome }) => outcome === 'needs-person')
    .map(({ page, reason }) => ({ page, reason }))

const refuseUnlessConfirmable = ({ list, confirmId, overlayDir }) => {
  if (confirmId !== list.id) {
    const files = writeListFiles({ overlayDir, list })
    throw new TimError(
      'REFUSED',
      `The list changed since you read it. The new list is in ${files.join(' and ')} in the overlay folder. Read it, then run adopt again with --confirm ${list.id}.`
    )
  }
  if (hasPageNeedingAPerson(list)) {
    const pages = needingAPersonOf(list)
      .map(({ page, reason }) => `${page} (${reason})`)
      .join('; ')
    throw new TimError(
      'REFUSED',
      `Cannot confirm while pages need a person: ${pages}. Fix them, then run adopt again without --confirm to read the new list.`
    )
  }
}

export const adoptJourney = async ({
  workspaceRoot,
  overlayId,
  journeyId,
  options,
  client,
  log = () => {}
}) => {
  const contentJourney = await client.contentJourney(overlayId, journeyId)
  refuseWhileRoundIsOpen({ contentJourney, journeyId })
  const read = await readAdoption({
    workspaceRoot,
    overlayId,
    journeyId,
    contentJourney,
    client,
    log
  })
  const { list, overlayDir } = read
  if (options.confirm === undefined) {
    return {
      overlayId,
      journeyId,
      confirmed: false,
      listId: list.id,
      files: writeListFiles({ overlayDir, list }),
      needsPerson: needingAPersonOf(list),
      words: listMarkdownOf(list)
    }
  }
  refuseUnlessConfirmable({ list, confirmId: options.confirm, overlayDir })
  const { written, removed } = await writeAdoption({
    prototypeRoot: prototypeRoot(workspaceRoot),
    overlayDir,
    overlayId,
    workspaceRoot,
    specPrefix: read.setEntry.specPrefix,
    journeyId,
    rows: list.rows,
    contentPages: contentJourney.pages,
    realExports: read.exports,
    inventoryRows: read.inventoryRows,
    client,
    isLiveData: read.isLiveData
  })
  return { overlayId, journeyId, confirmed: true, written, removed }
}

const renderAdopt = (result) =>
  result.confirmed
    ? [
        ...result.written.map((file) => `Wrote ${file}`),
        ...result.removed.map((file) => `Removed ${file}`)
      ].join('\n')
    : [...result.files.map((file) => `Wrote ${file}`), '', result.words].join(
        '\n'
      )

export const registerAdopt = registrationFor({
  name: 'adopt',
  description:
    'Move a content journey made before the base onto an overlay of the real journey, keeping your changes. The first run writes a list of what happens to every page, and running it again with --confirm <list id> writes the pages and removes the old journey. Needs the prototype running.',
  example: 'tim prototype adopt high-risk-plants old-journey',
  work: ({ secondId, ...args }) =>
    adoptJourney({ ...args, journeyId: secondId }),
  secondName: 'journey',
  extraOptions: [
    {
      flags: '--confirm <list-id>',
      description:
        'Write the pages of the list with this id and remove the old journey'
    }
  ],
  render: renderAdopt
})
