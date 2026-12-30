import { imageReferenceOf, imagesInComposeFile } from '../docker-images.js'

/**
 * The Compose files the workspace stack runs from.
 */
export const STACK_COMPOSE_FILE = /^docker\/stack\/[^/]+\.compose\.ya?ml$/

const stackImageNamesOf = (stackComposeFiles) =>
  stackComposeFiles.flatMap(({ text }) =>
    imagesInComposeFile(text)
      .filter(({ tag }) => tag !== undefined)
      .map(({ image }) => image)
  )

/**
 * The test code that can start a container: Java and TypeScript under
 * `src/test/`, and in a Node repo a `*.test.js`, `*.test.mjs` or
 * `*.test.ts` file, or JavaScript or TypeScript in a `test-helpers` folder
 * or anywhere under a top-level `test` folder.
 */
export const TEST_SOURCE_FILE =
  /^src\/test\/.+\.(java|ts)$|\.test\.(js|mjs|ts)$|(^|\/)test-helpers\/.+\.(js|mjs|ts)$|^test\/.+\.(js|mjs|ts)$/

const JAVA_TEST_SOURCE_FILE = /^src\/test\/.+\.(java|ts)$/

const imageFileFor = (testSourceFile, imageName) => {
  const fileName = `${imageName.split('/').at(-1)}.Dockerfile`
  return JAVA_TEST_SOURCE_FILE.test(testSourceFile)
    ? `src/test/resources/containers/${fileName}`
    : `containers/${fileName} in the repo's test-helpers folder`
}

const IMAGE_STRING_ARGUMENT =
  /(?:DockerImageName\.parse|(?<![.\w])parse|Container(?:<[^<>()]*>)?)\(\s*(["'])([^"'$\s]+)\1/g

const taggedImageOf = (reference) => {
  const image = imageReferenceOf(reference)
  return image?.tag === undefined ? [] : [{ ...image, reference }]
}

const STRING_LITERAL = /(["'])([^"'$\s]+)\1/g

const COMMENT_LINE = /^\s*(\*|\/\/|\/\*)/

const isStackImageString = (reference, stackImageNames) => {
  const image = imageReferenceOf(reference)
  return (
    image?.tag !== undefined &&
    !/^\d+$/.test(image.tag) &&
    stackImageNames.includes(image.image)
  )
}

const imageStringsOnLine = (line, stackImageNames) => {
  const passedToContainers = [...line.matchAll(IMAGE_STRING_ARGUMENT)].map(
    (match) => match[2]
  )
  const quoted = COMMENT_LINE.test(line)
    ? []
    : [...line.matchAll(STRING_LITERAL)]
  const namingStackImages = quoted
    .map((match) => match[2])
    .filter((reference) => isStackImageString(reference, stackImageNames))
  return [...new Set([...passedToContainers, ...namingStackImages])].flatMap(
    taggedImageOf
  )
}

const literalFinding = ({ file, index, line, image }) => ({
  check: 'stack-images',
  file,
  line: index + 1,
  text: line.trim(),
  message: `The tests write the image ${image.reference} as a string, so Dependabot cannot move it. Write it in ${imageFileFor(file, image.name)} and read it from there.`
})

/**
 * Each image test code writes as a string, when the string names a tag:
 * one passed to `DockerImageName.parse`, a static `parse` or a container's
 * constructor, and any other quoted string outside a comment line, such
 * as a constant's value, that names an image the workspace stack runs at
 * a tag other than a bare number. The finding names the Dockerfile to write it in: under
 * `src/test/resources/containers/` for Java and TypeScript, else under
 * `containers/` in the repo's `test-helpers` folder.
 *
 * @param {{file: string, text: string}[]} testSourceFiles - Files matching {@link TEST_SOURCE_FILE}
 * @param {{file: string, text: string}[]} stackComposeFiles - Files matching {@link STACK_COMPOSE_FILE}
 * @returns {{check: 'stack-images', file: string, line: number, text: string, message: string}[]}
 */
export const testImageLiteralsIn = (testSourceFiles, stackComposeFiles) => {
  const stackImageNames = stackImageNamesOf(stackComposeFiles)
  return testSourceFiles.flatMap(({ file, text }) =>
    text
      .split('\n')
      .flatMap((line, index) =>
        imageStringsOnLine(line, stackImageNames).map((image) =>
          literalFinding({ file, index, line, image })
        )
      )
  )
}
