import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { baselineTextOf } from '../not-built-yet/baseline.js'
import { blobIdOf } from './blob-id.js'
import { copiedJourneyYamlOf } from './copy-journey.js'
import { journeyYamlPathOf, mergedPathsOf } from './move-outcomes.js'
import { picturePathOf, pictureFileNameOf } from './record.js'
import { snapshotAt } from './take-snapshot.js'

/**
 * @param {object} args
 * @param {string} args.prototypeDir
 * @param {string} args.journey
 * @param {{ files: Record<string, string> }} args.record - The journey's record
 * @returns {Promise<Record<string, string | undefined>>} The text of each of the journey's files as tim wrote it at the recorded commit, read by blob id from the prototype's git, by path from the prototype's root
 */
export const recordedTexts = async ({ prototypeDir, journey, record }) =>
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

/**
 * Takes a snapshot of the journey's real frontend at a commit without writing
 * it. For a copy of a journey, its journey file is rewritten to the copy's name
 * and its record keeps where it was copied from.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.prototypeDir
 * @param {string} args.journey
 * @param {{ copiedFrom?: { journey: string } }} args.oldRecord - The journey's record before the snapshot
 * @param {object} args.set
 * @param {string} args.commit
 * @param {string} args.branch
 * @param {(message: string, fields: object) => void} args.log
 * @param {{ run?: Function, runFit?: Function, readTrace?: Function }} args.seams
 * @param {() => Date} args.now
 * @returns {Promise<{ files: Array<[string, string | Buffer]>, record: object }>} The new snapshot's files by path from the prototype's root, and its record
 */
export const newSnapshotOf = async ({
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

/**
 * @param {object} args
 * @param {string} args.prototypeDir
 * @param {string} args.journey
 * @param {{ pages: Record<string, { picture?: string | null }> }} args.record
 * @returns {Record<string, Buffer>} The bytes of each picture the record names that the prototype holds, by file name
 */
export const oldPicturesOf = ({ prototypeDir, journey, record }) =>
  picturesNamedBy({
    journey,
    record,
    bytesAt: (path) =>
      existsSync(join(prototypeDir, path))
        ? readFileSync(join(prototypeDir, path))
        : undefined
  })

/**
 * @param {object} args
 * @param {string} args.journey
 * @param {{ files: Array<[string, string | Buffer]>, record: object }} args.newSnapshot - A snapshot from `newSnapshotOf`
 * @returns {Record<string, string | Buffer>} The bytes of each picture the snapshot's record names that its files hold, by file name
 */
export const newPicturesOf = ({ journey, newSnapshot }) => {
  const filesByPath = Object.fromEntries(newSnapshot.files)
  return picturesNamedBy({
    journey,
    record: newSnapshot.record,
    bytesAt: (path) => filesByPath[path]
  })
}
