import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { TimError } from '../../errors.js'
import { prototypeRoot } from '../prototype-root.js'
import { baselineTextOf } from '../not-built-yet/baseline.js'
import {
  journeyYamlValueAt,
  pageFileValueAt,
  withJourneyYamlValueAt,
  withPageFileValueAt
} from '../page-merge.js'
import {
  journeyYamlPathOf,
  pageFilePathOf,
  viewPathOf
} from './move-outcomes.js'
import { readSnapshotRecord } from './record.js'

const isPlace = (path, name) => path.length === 1 && path[0] === name

const isWholeFilePlace = ({ page, path }) =>
  page !== undefined && (isPlace(path, 'page') || isPlace(path, 'view'))

const fileOf = ({ journey, page, path }) => {
  if (page === undefined) return journeyYamlPathOf(journey)
  return isPlace(path, 'view')
    ? viewPathOf({ journey, pageId: page })
    : pageFilePathOf({ journey, pageId: page })
}

export const wordsForPlace = ({ page, path }) =>
  page === undefined
    ? `${path.join(' ')} in journey.yaml`
    : `${path.join(' ')} on ${page}`

const valueAt = ({ page, text, path }) =>
  page === undefined
    ? journeyYamlValueAt({ text, path })
    : pageFileValueAt({ text, path })

const withValueAt = ({ page, text, path, value }) =>
  page === undefined
    ? withJourneyYamlValueAt({ text, path, value })
    : withPageFileValueAt({ text, path, value })

const engineeringTextOf = async ({
  prototypeDir,
  record,
  journey,
  page,
  path
}) => {
  const engineeringText = await baselineTextOf({
    prototypeDir,
    record,
    path: fileOf({ journey, page, path })
  })
  if (engineeringText !== undefined) return engineeringText
  if (isPlace(path, 'view')) {
    throw new TimError(
      'USAGE',
      `Engineering has no view for ${page} in ${journey}, so there is nothing to take. Nothing was written.`
    )
  }
  throw new TimError(
    'NOT_FOUND',
    `The record of ${journey} has no ${page === undefined ? 'journey.yaml' : `page file for ${page}`}, so there is nothing of engineering's to take. Nothing was written.`
  )
}

const designerTextOf = ({ prototypeDir, journey, page, path }) => {
  const file = join(prototypeDir, fileOf({ journey, page, path }))
  if (existsSync(file)) return readFileSync(file, 'utf8')
  if (isPlace(path, 'view')) return undefined
  throw new TimError(
    'USAGE',
    `You deleted ${page === undefined ? 'journey.yaml' : `the page file for ${page}`} in ${journey}. Taking engineering's version cannot put it back in the flow. Nothing was written.`
  )
}

const textAfterTaking = ({ page, path, engineeringText, designerText }) => {
  if (isWholeFilePlace({ page, path })) return engineeringText
  const engineeringValue = valueAt({ page, text: engineeringText, path })
  if (engineeringValue === undefined) {
    throw new TimError(
      'USAGE',
      `Engineering removed ${wordsForPlace({ page, path })} in the journey, so there is nothing to take. Nothing was written.`
    )
  }
  const designerValue = valueAt({ page, text: designerText, path })
  return isDeepStrictEqual(designerValue, engineeringValue)
    ? designerText
    : withValueAt({ page, text: designerText, path, value: engineeringValue })
}

/**
 * Takes engineering's version of one place into the designer's file, from the
 * text the journey's record holds, and leaves every other string as the
 * designer has it. A place `view` takes engineering's whole view, and a place
 * `page` engineering's whole page file. Nothing is committed.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.journey - A journey with a record
 * @param {string} [args.page] - The page the place is on; left out for a place in `journey.yaml`
 * @param {string[]} args.path - The place, one key for each step of a clash's `path`
 * @param {(message: string, fields: object) => void} [args.log]
 * @returns {Promise<{ journey: string, page: string | undefined, path: string[], wrote: boolean }>}
 *   `wrote` is false where the designer's file already holds engineering's version
 * @throws {TimError} NOT_FOUND when the journey has no record, or its record has no file for the page; USAGE when engineering has nothing at the place or the designer deleted the page file
 */
export const takeTheirs = async ({
  workspaceRoot,
  journey,
  page,
  path,
  log = () => {}
}) => {
  const prototypeDir = prototypeRoot(workspaceRoot)
  const place = path.join(' ')
  try {
    const record = readSnapshotRecord({ prototypeDir, journey })
    const engineeringText = await engineeringTextOf({
      prototypeDir,
      record,
      journey,
      page,
      path
    })
    const designerText = designerTextOf({ prototypeDir, journey, page, path })
    const text = textAfterTaking({ page, path, engineeringText, designerText })
    const wrote = text !== designerText
    if (wrote) {
      const file = join(prototypeDir, fileOf({ journey, page, path }))
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, text)
    }
    log('Took the engineering version of a place', {
      journey,
      page,
      place,
      wrote
    })
    return { journey, page, path, wrote }
  } catch (error) {
    const message =
      error instanceof TimError
        ? 'Refused to take the engineering version of a place'
        : 'Failed to take the engineering version of a place'
    log(message, { journey, page, place, err: error })
    throw error
  }
}
