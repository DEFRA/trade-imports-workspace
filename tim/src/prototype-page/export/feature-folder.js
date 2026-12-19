import { readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { TimError } from '../../errors.js'

const FEATURE_PAGE_FILE = /(^|\/)features\/[^/]+\/page\.js$/

const isPageNamed = (pageId) => (value) =>
  value !== null && typeof value === 'object' && value.id === pageId

const pageFilesIn = (setDir) =>
  readdirSync(setDir, { recursive: true })
    .filter((file) => FEATURE_PAGE_FILE.test(file))
    .map((file) => join(setDir, file))

const pageNamed = async (pageFile, pageId) => {
  const exported = await import(pathToFileURL(pageFile).href)
  return Object.values(exported).find(isPageNamed(pageId))
}

export const findFeatureFolder = async ({ setDir, pageId }) => {
  for (const pageFile of pageFilesIn(setDir)) {
    const page = await pageNamed(pageFile, pageId)
    if (page) return { folder: dirname(pageFile), page }
  }
  throw new TimError(
    'NOT_FOUND',
    `Cannot find a feature folder for page ${pageId} under ${setDir}.`
  )
}
