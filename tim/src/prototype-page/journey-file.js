import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as yaml from 'js-yaml'

const OWN_FOLDERS = ['pages', 'taken', 'views']

const journeyFileOf = (overlayDir) => join(overlayDir, 'journey.yaml')

const readJourney = ({ overlayDir, overlayId }) =>
  existsSync(journeyFileOf(overlayDir))
    ? yaml.load(readFileSync(journeyFileOf(overlayDir), 'utf8'))
    : { id: overlayId, name: overlayId, pages: [] }

const writeJourney = (overlayDir, journey) =>
  writeFileSync(journeyFileOf(overlayDir), yaml.dump(journey))

export const addJourneyEntry = ({ overlayDir, overlayId, entry }) => {
  const journey = readJourney({ overlayDir, overlayId })
  const pages = [
    ...(journey.pages ?? []).filter(({ id }) => id !== entry.id),
    entry
  ]
  writeJourney(overlayDir, {
    ...journey,
    start: journey.start ?? entry.id,
    pages
  })
}

const removeOwnFiles = (overlayDir) => {
  rmSync(journeyFileOf(overlayDir), { force: true })
  OWN_FOLDERS.forEach((folder) =>
    rmSync(join(overlayDir, folder), { recursive: true, force: true })
  )
}

export const removeJourneyEntry = ({ overlayDir, pageId }) => {
  if (!existsSync(journeyFileOf(overlayDir))) return
  const journey = readJourney({ overlayDir })
  const pages = (journey.pages ?? []).filter(({ id }) => id !== pageId)
  if (pages.length === 0) {
    removeOwnFiles(overlayDir)
    return
  }
  const startIsLeft = pages.some(({ id }) => id === journey.start)
  writeJourney(overlayDir, {
    ...journey,
    start: startIsLeft ? journey.start : pages[0].id,
    pages
  })
}

export const journeyEntryIdsOf = (overlayDir) =>
  existsSync(journeyFileOf(overlayDir))
    ? (readJourney({ overlayDir }).pages ?? []).map(({ id }) => id)
    : []
