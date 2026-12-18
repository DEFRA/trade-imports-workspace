import semver from 'semver'

/**
 * A reader of base image tags: the image release and the Node version a
 * tag carries, as the set's `runtime.tagPattern` captures them, or null
 * for a tag the pattern does not match.
 *
 * @param {string} tagPattern - With `(?<image>…)` and `(?<node>…)` groups
 * @returns {(tag: string) => {image: string, node: string}|null}
 */
export const imageTagParser = (tagPattern) => {
  const pattern = new RegExp(tagPattern)
  return (tag) => {
    const groups = pattern.exec(tag)?.groups
    if (!semver.valid(groups?.image) || !semver.valid(groups?.node)) {
      return null
    }
    return { image: groups.image, node: groups.node }
  }
}

const laterOf = (left, right) => {
  if (!left) return right
  if (!right) return left
  return new Date(left) > new Date(right) ? left : right
}

const pushedAtByTag = (tags) =>
  new Map(tags.map(({ name, pushedAt }) => [name, pushedAt]))

const inEveryImage = (tagMaps) => (name) =>
  tagMaps.every((tagMap) => tagMap.has(name))

const latestPushOf = (tagMaps, name) =>
  tagMaps.reduce((latest, tagMap) => laterOf(latest, tagMap.get(name)), null)

/**
 * Orders base image releases by Node version, then image release.
 *
 * @param {{node: string, image: string}} left
 * @param {{node: string, image: string}} right
 * @returns {number}
 */
export const compareImageReleases = (left, right) =>
  semver.compare(left.node, right.node) ||
  semver.compare(left.image, right.image)

/**
 * The base image releases every image of the set has a tag for, oldest
 * first, each joined to its Node release. `pushedAt` is the latest push of
 * the tag across the images, so the release is only as old as its newest
 * image. `release` is null when nodejs.org does not list the Node version.
 *
 * @param {object} args
 * @param {{name: string, pushedAt: string|null}[][]} args.tagsOfEachImage - One list per image, from the Docker Hub client
 * @param {(tag: string) => {image: string, node: string}|null} args.imageTagOf - From {@link imageTagParser}
 * @param {{version: string, date: string, npm: string|null, lts: string|false, security: boolean}[]} args.nodeReleases - From the nodejs.org client
 * @returns {{tag: string, image: string, node: string, pushedAt: string|null, release: object|null}[]}
 */
export const baseImageReleases = ({
  tagsOfEachImage,
  imageTagOf,
  nodeReleases
}) => {
  const tagMaps = tagsOfEachImage.map(pushedAtByTag)
  const releaseByVersion = new Map(
    nodeReleases.map((release) => [release.version, release])
  )
  const [firstImage = new Map()] = tagMaps
  return [...firstImage.keys()]
    .filter(inEveryImage(tagMaps))
    .map((tag) => ({ tag, parsed: imageTagOf(tag) }))
    .filter(({ parsed }) => parsed !== null)
    .map(({ tag, parsed }) => ({
      tag,
      ...parsed,
      pushedAt: latestPushOf(tagMaps, tag),
      release: releaseByVersion.get(parsed.node) ?? null
    }))
    .sort(compareImageReleases)
}
