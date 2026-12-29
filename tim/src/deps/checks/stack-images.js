import { imagesInComposeFile, imagesInDockerfile } from '../docker-images.js'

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
