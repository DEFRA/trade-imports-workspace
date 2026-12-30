import { posix } from 'node:path'
import { trackedFilesOnDisk } from './repo-files.js'

const isRegistryHost = (component) =>
  component.includes('.') ||
  component.includes(':') ||
  component === 'localhost'

const splitTagAndDigest = (nameAndTag) => {
  const [withTag, digest] = nameAndTag.split('@')
  const tagStart = withTag.lastIndexOf(':')
  return tagStart > withTag.lastIndexOf('/') && tagStart !== -1
    ? {
        path: withTag.slice(0, tagStart),
        tag: withTag.slice(tagStart + 1),
        digest
      }
    : { path: withTag, tag: undefined, digest }
}

/**
 * A Docker image reference split as Dependabot reads it: the registry
 * host when the first component names one, the image name without it,
 * and the tag. Undefined when the name or tag is set by a variable, which
 * Dependabot cannot move.
 *
 * @param {string} reference - Such as `mcr.microsoft.com/playwright:v1.66.1-jammy`
 * @returns {{registry?: string, name: string, tag?: string, image: string}|undefined}
 *   `image` is the registry and name together, as a set lists it
 */
export const imageReferenceOf = (reference) => {
  if (reference.includes('$') || reference.length === 0) return undefined
  const [first, ...rest] = reference.split('/')
  const registry = rest.length > 0 && isRegistryHost(first) ? first : undefined
  const remainder = registry ? rest.join('/') : reference
  const { path, tag } = splitTagAndDigest(remainder)
  return {
    ...(registry ? { registry } : {}),
    name: path,
    ...(tag === undefined ? {} : { tag }),
    image: registry ? `${registry}/${path}` : path
  }
}

const FROM_LINE = /^\s*FROM\s+(?:--\S+\s+)*(\S+)(?:\s+AS\s+(\S+))?/i

const fromLineOf = (line) => {
  const match = FROM_LINE.exec(line)
  return match ? { reference: match[1], stage: match[2] } : undefined
}

const isEarlierStageOrScratch = (reference, stages) =>
  reference.toLowerCase() === 'scratch' ||
  stages.includes(reference.toLowerCase())

const collectDockerfileImages = ({ stages, images }, { reference, stage }) => {
  const nextStages = stage ? [...stages, stage.toLowerCase()] : stages
  if (isEarlierStageOrScratch(reference, stages)) {
    return { stages: nextStages, images }
  }
  const image = imageReferenceOf(reference)
  return { stages: nextStages, images: image ? [...images, image] : images }
}

/**
 * The images a Dockerfile's `FROM` lines name, in order, leaving out
 * `scratch`, earlier build stages and any reference set by a variable.
 *
 * @param {string} text
 * @returns {object[]} Each as `imageReferenceOf` gives it
 */
export const imagesInDockerfile = (text) =>
  text
    .split('\n')
    .map(fromLineOf)
    .filter(Boolean)
    .reduce(collectDockerfileImages, { stages: [], images: [] }).images

const IMAGE_LINE = /^\s*image:\s*['"]?([^'"\s#]*)/

/**
 * The images a Compose file's `image:` lines name, in order, leaving out
 * an empty image and any reference set by a variable.
 *
 * @param {string} text
 * @returns {object[]} Each as `imageReferenceOf` gives it
 */
export const imagesInComposeFile = (text) =>
  text
    .split('\n')
    .map((line) => IMAGE_LINE.exec(line)?.[1])
    .filter((reference) => reference !== undefined)
    .map(imageReferenceOf)
    .filter(Boolean)

const DOCKERFILE_NAME = /dockerfile/i
const COMPOSE_FILE_NAME = /(^|\.)(docker-)?compose(\.[\w-]+)?\.ya?ml$/i

const ecosystemOfFile = (fileName) => {
  if (COMPOSE_FILE_NAME.test(fileName)) return 'docker-compose'
  if (DOCKERFILE_NAME.test(fileName)) return 'docker'
  return undefined
}

const ALWAYS_SKIPPED_FOLDERS = ['node_modules', 'target']

const isInSkippedFolder = (path, skipFolders) => {
  const folders = path.split('/').slice(0, -1)
  return (
    skipFolders.includes(folders[0]) ||
    folders.some(
      (name) => name.startsWith('.') || ALWAYS_SKIPPED_FOLDERS.includes(name)
    )
  )
}

/**
 * Whether a tracked path is a Dockerfile or a Compose file Dependabot
 * scans: `docker`, `docker-compose`, or undefined for any other file and
 * for a file in a hidden folder, `node_modules`, `target` or a top-level
 * folder `skipFolders` names.
 *
 * @param {string} path - Relative to the checkout, with `/` between folders
 * @param {object} [options]
 * @param {string[]} [options.skipFolders] - Folders directly under the checkout to leave out
 * @returns {'docker'|'docker-compose'|undefined}
 */
export const dockerEcosystemOfPath = (path, { skipFolders = [] } = {}) =>
  isInSkippedFolder(path, skipFolders)
    ? undefined
    : ecosystemOfFile(posix.basename(path))

/**
 * The images a Dockerfile or Compose file names, as `imagesInDockerfile`
 * or `imagesInComposeFile` gives them.
 *
 * @param {'docker'|'docker-compose'} ecosystem
 * @param {string} text
 * @returns {object[]}
 */
export const imagesOfFile = (ecosystem, text) =>
  ecosystem === 'docker' ? imagesInDockerfile(text) : imagesInComposeFile(text)

const readDockerFile = async (source, { path, ecosystem }) => {
  const text = await source.read(path)
  return text === null
    ? []
    : [{ path, ecosystem, images: imagesOfFile(ecosystem, text) }]
}

/**
 * Every Dockerfile and Compose file git tracks in a checkout, as it is on
 * disk, with the images each names, sorted by path. Files in hidden
 * folders, `node_modules`, `target` and the top-level folders
 * `skipFolders` names are left out.
 *
 * @param {string} root - The checkout's folder
 * @param {object} [options]
 * @param {string[]} [options.skipFolders] - Folders directly under `root` to leave out
 * @returns {Promise<{path: string, ecosystem: 'docker'|'docker-compose', images: object[]}[]>}
 *   `path` is relative to `root`, with `/` between folders
 * @throws {TimError} NOT_FOUND when `root` is not a git checkout
 */
export const findDockerFiles = async (root, { skipFolders = [] } = {}) => {
  const source = trackedFilesOnDisk(root)
  const candidates = (await source.files())
    .map((path) => ({
      path,
      ecosystem: dockerEcosystemOfPath(path, { skipFolders })
    }))
    .filter(({ ecosystem }) => ecosystem)
    .sort((left, right) => left.path.localeCompare(right.path))
  const found = await Promise.all(
    candidates.map((candidate) => readDockerFile(source, candidate))
  )
  return found.flat()
}
