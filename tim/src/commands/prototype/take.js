import { exportPage } from '../../prototype-page/export/index.js'
import { placeholdersFor } from '../../prototype-page/placeholders.js'
import { writeRequirements } from '../../prototype-page/requirements.js'
import {
  overlayPinOf,
  removeTakenPage,
  writeTakenPage
} from '../../prototype-page/take-files.js'
import {
  isLiveDataPage,
  overlayDirOf,
  registrationFor,
  setEntryOf
} from './overlay-set.js'

export const takePage = async ({
  workspaceRoot,
  overlayId,
  pageId,
  client,
  custom
}) => {
  const setEntry = setEntryOf(workspaceRoot, overlayId)
  const exported = await exportPage({
    client,
    overlayId,
    pageId,
    custom,
    liveData: isLiveDataPage(setEntry, pageId)
  })
  const inventoryRows = await client.inventory(overlayId)
  const overlayDir = overlayDirOf(workspaceRoot, overlayId)
  const files = writeTakenPage({
    overlayDir,
    exported,
    pin: overlayPinOf({ overlayDir, exported }),
    placeholders: placeholdersFor(exported.fields)
  })
  const requirementsFile = writeRequirements({
    workspaceRoot,
    overlayDir,
    specPrefix: setEntry.specPrefix,
    inventoryRows
  })
  return {
    overlayId,
    pageId: exported.page.id,
    files: [...files, requirementsFile]
  }
}

export const letGoOfPage = ({ workspaceRoot, overlayId, pageId }) => ({
  overlayId,
  pageId,
  removed: removeTakenPage({
    overlayDir: overlayDirOf(workspaceRoot, overlayId),
    pageId
  })
})

export const registerTake = registrationFor({
  name: 'take',
  description:
    'Take a real page into a design prototype overlay so you can change its words. Needs the prototype running.',
  example: 'tim prototype take high-risk-plants arrival-status',
  work: ({ secondId, ...args }) => takePage({ ...args, pageId: secondId }),
  custom: true
})

export const registerLetGo = registrationFor({
  name: 'let-go',
  description:
    'Give a taken page back to the real frontend by removing its files from the overlay.',
  example: 'tim prototype let-go high-risk-plants arrival-status',
  work: ({ secondId, ...args }) => letGoOfPage({ ...args, pageId: secondId }),
  needsPrototype: false
})
