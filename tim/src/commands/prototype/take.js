import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { TimError } from '../../errors.js'
import { exportPage } from '../../prototype-page/export/index.js'
import { placeholdersFor } from '../../prototype-page/placeholders.js'
import { writeRequirements } from '../../prototype-page/requirements.js'
import {
  removeTakenPage,
  writeTakenPage
} from '../../prototype-page/take-files.js'
import { overlayDirOf, registrationFor, setEntryOf } from './overlay-set.js'

const refuseLiveDataPage = ({ liveDataPages = [] }, pageId) => {
  if (liveDataPages.includes(pageId)) {
    throw new TimError(
      'REFUSED',
      `Page ${pageId} shows the participant's own answers, so it cannot be taken. Its real page stays in use.`
    )
  }
}

const pinOf = (overlayDir, exported) => {
  const manifestFile = join(overlayDir, 'overlay.json')
  const manifest = existsSync(manifestFile)
    ? JSON.parse(readFileSync(manifestFile, 'utf8'))
    : {}
  return manifest.pin ?? exported.pin
}

export const takePage = async ({
  workspaceRoot,
  overlayId,
  pageId,
  client,
  custom
}) => {
  const setEntry = setEntryOf(workspaceRoot, overlayId)
  refuseLiveDataPage(setEntry, pageId)
  const exported = await exportPage({ client, overlayId, pageId, custom })
  const inventoryRows = await client.inventory(overlayId)
  const overlayDir = overlayDirOf(workspaceRoot, overlayId)
  const files = writeTakenPage({
    overlayDir,
    exported,
    pin: pinOf(overlayDir, exported),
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
  work: takePage,
  custom: true
})

export const registerLetGo = registrationFor({
  name: 'let-go',
  description:
    'Give a taken page back to the real frontend by removing its files from the overlay.',
  example: 'tim prototype let-go high-risk-plants arrival-status',
  work: letGoOfPage,
  needsPrototype: false
})
