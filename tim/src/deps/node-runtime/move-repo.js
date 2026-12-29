import { existsSync } from 'node:fs'
import { upstreamOf } from '../../constants/repos.js'
import { TimError } from '../../errors.js'
import { assertReposInScope, loadDependencySets } from '../dependency-sets.js'
import { pinMoves, writePinMoves } from './move.js'
import { currentNodeOf, nodePinScopeOf, readNodePins } from './pins.js'
import { trackedFilesOnDisk } from '../repo-files.js'
import { imageTagParser } from './releases.js'
import { nodeSetOf, nodeSetReposOf, tagsOfEachImage } from './state.js'

const parsedTagOf = (imageTagOf, tag) => {
  const parsed = imageTagOf(tag)
  if (!parsed) {
    throw new TimError(
      'USAGE',
      `${tag} is not a base image tag the node set's tagPattern reads, such as 3.2.13-node26.15.1.`
    )
  }
  return parsed
}

const assertTagInEveryImage = async (dockerHub, images, tag) => {
  const tagsPerImage = await tagsOfEachImage(dockerHub, images)
  const missing = images.filter(
    (_image, index) => !tagsPerImage[index].some(({ name }) => name === tag)
  )
  if (missing.length > 0) {
    throw new TimError(
      'NOT_FOUND',
      `Docker Hub has no ${tag} tag for ${missing.join(' or ')}. Move to a tag every base image has.`
    )
  }
}

const assertSomethingToMove = ({ tag, npm }) => {
  if (!tag && !npm) {
    throw new TimError(
      'USAGE',
      'Give the base image tag to move to with --to, the npm version with --npm, or both.'
    )
  }
}

const nodeToKeep = (repo, current) => {
  if (current.node === null) {
    throw new TimError(
      'PARSE',
      `Can't find ${repo}'s Node version to keep. Give the base image tag to move to with --to.`
    )
  }
  return current.node
}

const assertMovesOnItsOwn = (workspaceRoot, repo) => {
  const upstream = upstreamOf(workspaceRoot, repo)
  if (upstream) {
    throw new TimError(
      'USAGE',
      `${repo} takes its Node pins from ${upstream} when it syncs. Move ${upstream}, then sync ${repo} from it.`
    )
  }
}

const checkoutFolderOf = (workspaceRoot, repo) => {
  const scope = nodePinScopeOf(workspaceRoot, repo)
  if (!existsSync(scope.folder)) {
    throw new TimError(
      'NOT_FOUND',
      `${repo} has no checkout at ${scope.folder}. Clone it first.`
    )
  }
  return scope
}

/**
 * Move one repo's Node pins, in its checkout as it is on disk, to a base
 * image tag: the tag, the Node version it carries and, when given, an npm
 * version. Markdown lines naming the repo's current Node version move
 * with it. With no tag, the repo keeps its Node and tag and only npm
 * moves. A pin `readNodePins` marks `managed: false` stays as it is, and
 * `left` lists it. Commits nothing.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.repo - A repo the Node set covers with no `upstream` in `repos.json`, or `tim`
 * @param {string} [args.tag] - A base image tag every image of the set has; required when `npm` is not given
 * @param {string} [args.npm] - The npm version `packageManager` moves to; required when `tag` is not given
 * @param {{tags: Function}} args.dockerHub - From `createDockerHubClient`
 * @returns {Promise<{repo: string, from: {node: string|null, tag: string|null, npm: string|null}, to: {node: string, tag: string|null, npm: string|null}, changed: object[], left: {file: string, line: number, text: string}[]}>}
 * @throws {TimError} USAGE for a repo out of scope, a repo that takes its pins from an upstream, neither a tag nor an npm version, or a tag the pattern does not read, NOT_FOUND for a tag an image lacks or a repo with no checkout, PARSE for a pin in a form it cannot move or, with no tag, a repo whose Node it cannot read
 */
export const moveRepoNodePins = async ({
  workspaceRoot,
  repo,
  tag,
  npm,
  dockerHub
}) => {
  const set = nodeSetOf(loadDependencySets(workspaceRoot))
  assertReposInScope([repo], nodeSetReposOf(workspaceRoot, set), 'node')
  assertMovesOnItsOwn(workspaceRoot, repo)
  const { runtime } = set
  const imageTagOf = imageTagParser(runtime.tagPattern)
  assertSomethingToMove({ tag, npm })
  const tagNode = tag ? parsedTagOf(imageTagOf, tag).node : null
  const { folder, holdsPins } = checkoutFolderOf(workspaceRoot, repo)
  if (tag) await assertTagInEveryImage(dockerHub, runtime.images, tag)
  const source = trackedFilesOnDisk(folder)
  const current = currentNodeOf(
    await readNodePins({ source, holdsPins }),
    imageTagOf
  )
  const node = tagNode ?? nodeToKeep(repo, current)
  const moveDocs = current.node !== null && current.node !== node
  const pins = await readNodePins({
    source,
    holdsPins,
    docVersions: moveDocs ? [current.node] : []
  })
  const changed = pinMoves(pins, {
    tag,
    node,
    npm: npm ?? null,
    fromNode: current.node
  })
  writePinMoves(folder, changed)
  return {
    repo,
    from: { node: current.node, tag: current.tag, npm: current.npm },
    to: { node, tag: tag ?? current.tag, npm: npm ?? null },
    changed,
    left: pins
      .filter(({ managed }) => !managed)
      .map(({ file, line, text }) => ({ file, line, text }))
  }
}
