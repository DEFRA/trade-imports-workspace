import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as yaml from 'js-yaml'

const OWN_FOLDERS = ['pages', 'taken', 'views']

const journeyFileOf = (journeyDir) => join(journeyDir, 'journey.yaml')

const readJourney = ({ journeyDir, journeyId }) =>
  existsSync(journeyFileOf(journeyDir))
    ? yaml.load(readFileSync(journeyFileOf(journeyDir), 'utf8'))
    : { id: journeyId, name: journeyId, pages: [] }

export const writeJourney = (journeyDir, journey) =>
  writeFileSync(journeyFileOf(journeyDir), yaml.dump(journey))

export const addJourneyEntry = ({ journeyDir, journeyId, entry }) => {
  const journey = readJourney({ journeyDir, journeyId })
  const pages = [
    ...(journey.pages ?? []).filter(({ id }) => id !== entry.id),
    entry
  ]
  writeJourney(journeyDir, {
    ...journey,
    start: journey.start ?? entry.id,
    pages
  })
}

const removeOwnFiles = (journeyDir) => {
  rmSync(journeyFileOf(journeyDir), { force: true })
  OWN_FOLDERS.forEach((folder) =>
    rmSync(join(journeyDir, folder), { recursive: true, force: true })
  )
}

export const removeJourneyEntry = ({ journeyDir, journeyId, pageId }) => {
  if (!existsSync(journeyFileOf(journeyDir))) return
  const journey = readJourney({ journeyDir, journeyId })
  const pages = (journey.pages ?? []).filter(({ id }) => id !== pageId)
  if (pages.length === 0) {
    removeOwnFiles(journeyDir)
    return
  }
  const startIsLeft = pages.some(({ id }) => id === journey.start)
  writeJourney(journeyDir, {
    ...journey,
    start: startIsLeft ? journey.start : pages[0].id,
    pages
  })
}

export const journeyEntryIdsOf = ({ journeyDir, journeyId }) =>
  existsSync(journeyFileOf(journeyDir))
    ? (readJourney({ journeyDir, journeyId }).pages ?? []).map(({ id }) => id)
    : []
