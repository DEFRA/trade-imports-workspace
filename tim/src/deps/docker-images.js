import { readdirSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'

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

const isSkippedFolder = (name, skipFolders) =>
  name.startsWith('.') ||
  ALWAYS_SKIPPED_FOLDERS.includes(name) ||
  skipFolders.includes(name)

const imagesOfFile = (ecosystem, text) =>
  ecosystem === 'docker' ? imagesInDockerfile(text) : imagesInComposeFile(text)

const dockerFilesUnder = (root, relativeFolder, skipFolders) =>
  readdirSync(join(root, relativeFolder), { withFileTypes: true })
    .sort((left, right) => left.name.localeCompare(right.name))
    .flatMap((entry) => {
      const relativePath = posix.join(relativeFolder, entry.name)
      if (entry.isDirectory()) {
        return isSkippedFolder(entry.name, skipFolders)
          ? []
          : dockerFilesUnder(root, relativePath, [])
      }
      const ecosystem = entry.isFile() ? ecosystemOfFile(entry.name) : undefined
      if (!ecosystem) return []
      const text = readFileSync(join(root, relativePath), 'utf8')
      return [
        { path: relativePath, ecosystem, images: imagesOfFile(ecosystem, text) }
      ]
    })

/**
 * Every Dockerfile and Compose file under a checkout, with the images
 * each names, sorted by path. Hidden folders, `node_modules`, `target` and
 * the top-level folders `skipFolders` names are not searched.
 *
 * @param {string} root - The checkout's folder
 * @param {object} [options]
 * @param {string[]} [options.skipFolders] - Folders directly under `root` to leave out
 * @returns {{path: string, ecosystem: 'docker'|'docker-compose', images: object[]}[]}
 *   `path` is relative to `root`, with `/` between folders
 */
export const findDockerFiles = (root, { skipFolders = [] } = {}) =>
  dockerFilesUnder(root, '', skipFolders)
