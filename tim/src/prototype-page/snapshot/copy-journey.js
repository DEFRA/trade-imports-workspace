import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync
} from 'node:fs'
import { dirname, join } from 'node:path'
import * as yaml from 'js-yaml'
import { TimError } from '../../errors.js'
import { holdBlobInGit, isGitCheckout } from '../../git/plumbing-commit.js'
import { JOURNEY_NAME_PATTERN } from '../journey-name.js'
import { prototypeRoot } from '../prototype-root.js'
import {
  journeyFoldersOf,
  refuseHeldJourneyFolders
} from './journey-folders.js'
import {
  movesFolderPathOf,
  realChangesFolderPathOf,
  notBuiltYetPathOf,
  readSnapshotRecord,
  recordPathOf,
  writeSnapshotRecord
} from './record.js'
import { blobIdOf } from './blob-id.js'

const RESERVED_ADDRESSES = [
  'tools',
  'handoffs',
  'walkthroughs',
  'research',
  'vendor',
  'public',
  'snapshot-pictures',
  'prototype-admin',
  'plugin-assets',
  'extension-assets',
  'manage-prototype'
]

const registeredJourneyIdsOf = (prototypeDir) => {
  const file = join(prototypeDir, 'app', 'config', 'shared', 'journeys.yaml')
  if (!existsSync(file)) return []
  return (yaml.load(readFileSync(file, 'utf8'))?.journeys ?? []).map(
    ({ id }) => id
  )
}

const refuseUnusableName = ({ prototypeDir, name }) => {
  if (!JOURNEY_NAME_PATTERN.test(name)) {
    throw new TimError(
      'USAGE',
      `${name} cannot name a journey. Use lower-case letters, numbers and hyphens, such as high-risk-plants-trial.`
    )
  }
  if (RESERVED_ADDRESSES.includes(name)) {
    throw new TimError(
      'USAGE',
      `${name} is an address the design prototype uses itself. Choose another name.`
    )
  }
  if (registeredJourneyIdsOf(prototypeDir).includes(name)) {
    throw new TimError(
      'USAGE',
      `${name} is a journey the design prototype already lists in app/config/shared/journeys.yaml. Choose another name.`
    )
  }
}

const filesUnder = (prototypeDir, folder) => {
  const root = join(prototypeDir, folder)
  if (!existsSync(root)) return []
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      join(entry.parentPath, entry.name).slice(prototypeDir.length + 1)
    )
}

const movedPathOf = ({ journey, name }) => {
  const moves = journeyFoldersOf(journey).map((folder, index) => [
    folder,
    journeyFoldersOf(name)[index]
  ])
  return (path) => {
    const [from, to] =
      moves.find(([folder]) => path.startsWith(`${folder}/`)) ?? []
    return from ? `${to}${path.slice(from.length)}` : path
  }
}

/**
 * A journey's `journey.yaml` as its copy holds it: the copy's own `id`, the
 * copy's id as the homepage variant, and each custom page's template under the
 * copy's folder.
 *
 * @param {object} args
 * @param {string} args.text - The journey's `journey.yaml`
 * @param {string} args.journey - The journey copied
 * @param {string} args.name - The copy's id
 * @returns {string}
 */
export const copiedJourneyYamlOf = ({ text, journey, name }) => {
  const document = yaml.load(text)
  return yaml.dump({
    ...document,
    id: name,
    homepage: { ...document.homepage, variant: name },
    pages: document.pages.map((page) => ({
      ...page,
      ...(page.template && {
        template: page.template.replace(`${journey}/`, `${name}/`)
      })
    }))
  })
}

const copiedRecordOf = ({
  record,
  journey,
  movedPath,
  now,
  copiedJourneyYamlBlobId
}) => ({
  ...record,
  copiedFrom: { journey, copiedAt: now().toISOString() },
  referenceLists: Object.fromEntries(
    Object.entries(record.referenceLists).map(([list, path]) => [
      list,
      movedPath(path)
    ])
  ),
  stylesheet: movedPath(record.stylesheet),
  images: record.images.map(movedPath),
  files: Object.fromEntries(
    Object.entries(record.files).map(([path, blobId]) => [
      movedPath(path),
      path === journeyYamlPathOf(journey) ? copiedJourneyYamlBlobId : blobId
    ])
  )
})

const copiedListOf = ({ prototypeDir, journey, name }) => {
  const file = join(prototypeDir, notBuiltYetPathOf(journey))
  return existsSync(file)
    ? { ...JSON.parse(readFileSync(file, 'utf8')), journey: name }
    : undefined
}

const writeBytes = (prototypeDir, path, content) => {
  const file = join(prototypeDir, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
}

const journeyYamlPathOf = (journey) => `content/${journey}/journey.yaml`

const readRecordRefusingUnusableCopy = ({
  prototypeDir,
  journey,
  name,
  log
}) => {
  try {
    const record = readSnapshotRecord({ prototypeDir, journey })
    refuseUnusableName({ prototypeDir, name })
    refuseHeldJourneyFolders({ prototypeDir, journey: name })
    return record
  } catch (error) {
    log('Refused a copy', { journey, name, err: error })
    throw error
  }
}

/**
 * Copies a journey that has a record to its own address with its own record,
 * which names the same source commit. A copy starts with no move reports and no
 * real-changes report: the original's stay with the original. The copy's
 * journey file is rewritten, so its blob is stored in the prototype's git for a
 * later comparison to read.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.journey - A journey with a record
 * @param {string} args.name - The copy's journey id
 * @param {(message: string, fields: object) => void} [args.log]
 * @param {() => Date} [args.now]
 * @returns {Promise<{ journey: string, name: string, commit: string, address: string, files: string[] }>}
 * @throws {TimError} NOT_FOUND when the journey has no record; USAGE when the name cannot be used or a folder of the copy exists
 */
export const copyJourney = async ({
  workspaceRoot,
  journey,
  name,
  log = () => {},
  now = () => new Date()
}) => {
  const prototypeDir = prototypeRoot(workspaceRoot)
  const record = readRecordRefusingUnusableCopy({
    prototypeDir,
    journey,
    name,
    log
  })
  const movedPath = movedPathOf({ journey, name })
  const recordPath = recordPathOf(journey)
  const listPath = notBuiltYetPathOf(journey)
  const copiedPaths = journeyFoldersOf(journey)
    .flatMap((folder) => filesUnder(prototypeDir, folder))
    .filter(
      (path) =>
        path !== recordPath &&
        path !== listPath &&
        !path.startsWith(`${movesFolderPathOf(journey)}/`) &&
        !path.startsWith(`${realChangesFolderPathOf(journey)}/`)
    )
  const copiedJourneyYaml = copiedJourneyYamlOf({
    text: readFileSync(join(prototypeDir, journeyYamlPathOf(journey)), 'utf8'),
    journey,
    name
  })
  for (const path of copiedPaths) {
    writeBytes(
      prototypeDir,
      movedPath(path),
      path === journeyYamlPathOf(journey)
        ? copiedJourneyYaml
        : readFileSync(join(prototypeDir, path))
    )
  }
  if (await isGitCheckout(prototypeDir)) {
    await holdBlobInGit({ repoDir: prototypeDir, content: copiedJourneyYaml })
  }
  writeSnapshotRecord({
    prototypeDir,
    journey: name,
    record: copiedRecordOf({
      record,
      journey,
      movedPath,
      now,
      copiedJourneyYamlBlobId: blobIdOf(copiedJourneyYaml)
    })
  })
  const list = copiedListOf({ prototypeDir, journey, name })
  if (list) {
    writeBytes(
      prototypeDir,
      notBuiltYetPathOf(name),
      `${JSON.stringify(list, null, 2)}\n`
    )
  }
  log('Copied journey', {
    journey,
    name,
    commit: record.source.commit,
    files: copiedPaths.length
  })
  return {
    journey,
    name,
    commit: record.source.commit,
    address: `/${name}`,
    files: [
      ...copiedPaths.map(movedPath),
      recordPathOf(name),
      ...(list ? [notBuiltYetPathOf(name)] : [])
    ]
  }
}
