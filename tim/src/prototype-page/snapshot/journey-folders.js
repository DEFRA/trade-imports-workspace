import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { TimError } from '../../errors.js'

export const journeyFoldersOf = (journey) => [
  `content/${journey}`,
  `snapshots/${journey}`,
  `app/views/${journey}`,
  `app/lib/${journey}`,
  `app/data/${journey}`,
  `app/assets/${journey}`
]

/**
 * @param {object} args
 * @param {string} args.prototypeDir
 * @param {string} args.journey - The journey id the folders would be written under
 * @throws {TimError} USAGE when the design prototype already holds a folder of the journey
 */
export const refuseHeldJourneyFolders = ({ prototypeDir, journey }) => {
  const held = journeyFoldersOf(journey).filter((path) =>
    existsSync(join(prototypeDir, path))
  )
  if (held.length > 0) {
    throw new TimError(
      'USAGE',
      `The design prototype already holds ${journey}: ${held.join(' and ')} exists. Nothing was written.`
    )
  }
}
