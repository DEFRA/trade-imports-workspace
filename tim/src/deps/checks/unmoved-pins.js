import { imagesOfFile } from '../docker-images.js'
import { dependabotFolderOf } from '../npm-projects.js'

/**
 * Where the Maven wrapper names the Maven release it downloads.
 */
export const MAVEN_WRAPPER_FILE = '.mvn/wrapper/maven-wrapper.properties'

const unmovedPin = ({ file, lines, index, message }) => ({
  check: 'unmoved-pins',
  file,
  line: index + 1,
  text: lines[index].trim(),
  message
})

const isAccepted = (accepted, pin) =>
  accepted.some(
    (entry) =>
      entry.kind === pin.kind &&
      (pin.kind !== 'floating-image' || entry.image === pin.image)
  )

const wrapperPins = ({ file, text }) => {
  const lines = text.split('\n')
  const index = lines.findIndex((line) => line.startsWith('distributionUrl='))
  if (index === -1) return []
  return [
    {
      kind: 'maven-wrapper',
      finding: unmovedPin({
        file,
        lines,
        index,
        message:
          "The Maven wrapper pins the Maven release it downloads, and no bot moves it: Dependabot's maven ecosystem reads only pom.xml."
      })
    }
  ]
}

const npmProjectPins = ({ file, text }, npmFolders) => {
  const folder = dependabotFolderOf(file)
  if (npmFolders.includes(folder)) return []
  return [
    {
      kind: 'npm-project',
      finding: unmovedPin({
        file,
        lines: text.split('\n'),
        index: 0,
        message: `No Dependabot npm update covers ${folder}, so nothing moves the versions this package.json pins. Have tim deps dependabot give the folder an npm update (maven.npmProjectsNaming in config/dependency-sets.json), or remove the project.`
      })
    }
  ]
}

const isFloatingTag = (tag) =>
  tag === undefined || !/\d/.test(tag) || tag.split(/[-.]/).includes('latest')

const escapedForPattern = (text) =>
  text.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')

const lineIndexNaming = (lines, reference) => {
  const naming = new RegExp(
    `(^|[\\s'"])${escapedForPattern(reference)}($|[\\s'"#@])`
  )
  return lines.findIndex(
    (line) => naming.test(line) && !line.includes(`${reference}@`)
  )
}

const floatingImagePins = ({ file, text, ecosystem }) => {
  const lines = text.split('\n')
  return imagesOfFile(ecosystem, text)
    .filter(({ tag }) => isFloatingTag(tag))
    .map(({ image, tag }) => {
      const reference = tag === undefined ? image : `${image}:${tag}`
      return { reference, index: lineIndexNaming(lines, reference) }
    })
    .filter(({ index }) => index !== -1)
    .map(({ reference, index }) => ({
      kind: 'floating-image',
      image: reference,
      finding: unmovedPin({
        file,
        lines,
        index,
        message: `${reference} names no version, so no bot moves it and each pull takes whatever was published last. Pin a version tag, which Dependabot moves.`
      })
    }))
}

/**
 * Each pin in a repo that no bot moves, less those `accepted` lists:
 *
 * - the Maven release `.mvn/wrapper/maven-wrapper.properties` downloads
 * - a `package.json` in a folder no npm update in the generated
 *   Dependabot config covers
 * - a Dockerfile or Compose image with no tag, a tag with no version
 *   number, or a `latest` tag, unless a digest pins it
 *
 * @param {object} files
 * @param {{file: string, text: string}[]} files.wrapperFiles - Files at {@link MAVEN_WRAPPER_FILE}
 * @param {{file: string, text: string}[]} files.packageJsonFiles - Each tracked `package.json`
 * @param {{file: string, text: string, ecosystem: 'docker'|'docker-compose'}[]} files.dockerFiles - Each tracked Dockerfile and Compose file
 * @param {string[]} npmFolders - The folders the generated config's npm update covers, as Dependabot names them
 * @param {{kind: string, image?: string}[]} accepted - `acceptedUnmovedPins` from `loadDependencySets`
 * @returns {{check: 'unmoved-pins', file: string, line: number, text: string, message: string}[]}
 */
export const unmovedPinsIn = (
  { wrapperFiles, packageJsonFiles, dockerFiles },
  npmFolders,
  accepted
) =>
  [
    ...wrapperFiles.flatMap(wrapperPins),
    ...packageJsonFiles.flatMap((file) => npmProjectPins(file, npmFolders)),
    ...dockerFiles.flatMap(floatingImagePins)
  ]
    .filter((pin) => !isAccepted(accepted, pin))
    .map(({ finding }) => finding)
