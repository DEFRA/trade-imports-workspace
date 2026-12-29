import {
  imageReferenceOf,
  imagesInComposeFile,
  imagesInDockerfile
} from '../docker-images.js'

/**
 * Where the Java integration tests name each container image: one
 * Dockerfile per image, holding its `FROM` line.
 */
export const TEST_IMAGE_FILE =
  /^src\/test\/resources\/containers\/[^/]+\.Dockerfile$/

/**
 * The Compose files the workspace stack runs from.
 */
export const STACK_COMPOSE_FILE = /^docker\/stack\/[^/]+\.compose\.ya?ml$/

const lineNaming = (text, image, tag) => {
  const lines = text.split('\n')
  const index = lines.findIndex(
    (line) => line.includes(image) && line.includes(`:${tag}`)
  )
  return { line: index + 1, text: lines[index].trim() }
}

const taggedImagesOf = (files, imagesIn) =>
  files.flatMap(({ file, text }) =>
    imagesIn(text)
      .filter(({ tag }) => tag !== undefined)
      .map(({ image, tag }) => ({
        file,
        image,
        tag,
        ...lineNaming(text, image, tag)
      }))
  )

const mismatchFinding = (testImage, stackImage) => ({
  check: 'stack-images',
  file: testImage.file,
  line: testImage.line,
  text: testImage.text,
  message: `The tests run ${testImage.image}:${testImage.tag}, but the workspace stack runs ${stackImage.image}:${stackImage.tag} (${stackImage.file}:${stackImage.line}). Move both to one version.`
})

/**
 * Each image a test-resource Dockerfile names at a tag other than the
 * one the workspace stack's Compose files give the same image. An image
 * the stack does not run, or names by a variable, is left out.
 *
 * @param {{file: string, text: string}[]} testImageFiles - Files matching {@link TEST_IMAGE_FILE}
 * @param {{file: string, text: string}[]} stackComposeFiles - Files matching {@link STACK_COMPOSE_FILE}, with `file` relative to the workspace
 * @returns {{check: 'stack-images', file: string, line: number, text: string, message: string}[]}
 */
export const stackImageMismatchesIn = (testImageFiles, stackComposeFiles) => {
  const stackImages = taggedImagesOf(stackComposeFiles, imagesInComposeFile)
  return taggedImagesOf(testImageFiles, imagesInDockerfile).flatMap(
    (testImage) =>
      stackImages
        .filter(
          ({ image, tag }) => image === testImage.image && tag !== testImage.tag
        )
        .map((stackImage) => mismatchFinding(testImage, stackImage))
  )
}

/**
 * The test code that can start a container: Java and TypeScript under
 * `src/test/`.
 */
export const TEST_SOURCE_FILE = /^src\/test\/.+\.(java|ts)$/

const IMAGE_STRING_ARGUMENT =
  /(?:DockerImageName\.parse|(?<![.\w])parse|Container(?:<[^<>()]*>)?)\(\s*(["'])([^"'$\s]+)\1/g

const taggedImageOf = (reference) => {
  const image = imageReferenceOf(reference)
  return image?.tag === undefined ? [] : [{ ...image, reference }]
}

const imageStringsOnLine = (line) =>
  [...line.matchAll(IMAGE_STRING_ARGUMENT)].flatMap((match) =>
    taggedImageOf(match[2])
  )

const stackTagNote = (stackImages, { image, tag }) => {
  const stackImage = stackImages.find(
    (candidate) => candidate.image === image && candidate.tag !== tag
  )
  return stackImage
    ? ` The workspace stack runs ${stackImage.image}:${stackImage.tag} (${stackImage.file}:${stackImage.line}).`
    : ''
}

const literalFinding = ({ file, index, line, image, stackImages }) => ({
  check: 'stack-images',
  file,
  line: index + 1,
  text: line.trim(),
  message: `The tests write the image ${image.reference} as a string, so Dependabot cannot move it. Write it in src/test/resources/containers/${image.name.split('/').at(-1)}.Dockerfile and read it from there.${stackTagNote(stackImages, image)}`
})

/**
 * Each image test code writes as a string passed to `DockerImageName.parse`,
 * a static `parse` or a container's constructor, when the string names a
 * tag. When the workspace stack runs the same image at another tag, the
 * finding names the stack's tag too.
 *
 * @param {{file: string, text: string}[]} testSourceFiles - Files matching {@link TEST_SOURCE_FILE}
 * @param {{file: string, text: string}[]} stackComposeFiles - Files matching {@link STACK_COMPOSE_FILE}, with `file` relative to the workspace
 * @returns {{check: 'stack-images', file: string, line: number, text: string, message: string}[]}
 */
export const testImageLiteralsIn = (testSourceFiles, stackComposeFiles) => {
  const stackImages = taggedImagesOf(stackComposeFiles, imagesInComposeFile)
  return testSourceFiles.flatMap(({ file, text }) =>
    text
      .split('\n')
      .flatMap((line, index) =>
        imageStringsOnLine(line).map((image) =>
          literalFinding({ file, index, line, image, stackImages })
        )
      )
  )
}
