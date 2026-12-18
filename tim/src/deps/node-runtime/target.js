import semver from 'semver'
import { daysAfter } from '../../utils/days.js'
import { localDateOf } from '../holds.js'
import { installableCutoff } from '../versions.js'
import { compareImageReleases } from './releases.js'

const newestOf = (releases) => releases.toSorted(compareImageReleases).at(-1)

const laterDateOf = (left, right) =>
  new Date(left) > new Date(right) ? left : right

const releasedAt = ({ release, pushedAt }) =>
  release && pushedAt ? laterDateOf(release.date, pushedAt) : null

const pastCooldown = (cutoff) => (imageRelease) => {
  const released = releasedAt(imageRelease)
  return released !== null && new Date(released) < cutoff
}

const installableOnOf = (imageRelease, cooldownDays) => {
  const released = releasedAt(imageRelease)
  return released === null
    ? null
    : localDateOf(daysAfter(released, cooldownDays))
}

const majorOf = (version) => semver.major(version)

const lowestOf = (versions) => versions.toSorted(semver.compare).at(0)

const highestOf = (versions) => versions.toSorted(semver.compare).at(-1)

const securityFor = ({
  nodeReleases,
  line,
  lowest,
  imageReleases,
  runtime
}) => {
  const fixes = nodeReleases
    .filter(({ version, security }) => security && majorOf(version) === line)
    .filter(({ version }) => semver.gt(version, lowest))
    .map(({ version }) => version)
  if (fixes.length === 0) return null
  const floor = highestOf(fixes)
  const withImage = imageReleases.some(
    ({ node }) => majorOf(node) === line && semver.gte(node, floor)
  )
  const floorRelease = nodeReleases.find(({ version }) => version === floor)
  return {
    releases: fixes.toSorted(semver.compare),
    floor,
    skipsCooldown: runtime.securityReleasesSkipCooldown,
    reason: `nodejs.org marks ${floor} as a security release`,
    waitingForImage: withImage
      ? null
      : { node: floor, since: floorRelease.date }
  }
}

const securityFixOf = ({ onLine, security }) => {
  if (!security?.skipsCooldown) return []
  const fixed = onLine.filter(({ node }) => semver.gte(node, security.floor))
  if (fixed.length === 0) return []
  const firstFixedNode = lowestOf(fixed.map(({ node }) => node))
  return [newestOf(fixed.filter(({ node }) => node === firstFixedNode))]
}

const npmTargetOf = ({ bundled, npmVersions, currentNpms }) => {
  const sameMajor = bundled
    ? npmVersions.filter((version) => majorOf(version) === majorOf(bundled))
    : []
  const candidates = [bundled, ...sameMajor, ...currentNpms].filter(Boolean)
  return candidates.length > 0 ? highestOf(candidates) : null
}

const isLtsMajor = (nodeReleases, major) =>
  nodeReleases.some(
    ({ version, lts }) => lts !== false && majorOf(version) === major
  )

const majorCandidateOf = ({
  imageReleases,
  nodeReleases,
  line,
  runtime,
  isPast,
  cooldownDays
}) => {
  const newer = imageReleases.filter(
    ({ node }) =>
      majorOf(node) > line &&
      majorOf(node) % 2 === 0 &&
      isLtsMajor(nodeReleases, majorOf(node))
  )
  if (newer.length === 0) return null
  const newestMajor = Math.max(...newer.map(({ node }) => majorOf(node)))
  const best = newestOf(
    newer.filter(({ node }) => majorOf(node) === newestMajor)
  )
  return {
    tag: best.tag,
    image: best.image,
    node: best.node,
    lts: best.release?.lts ?? false,
    policy: runtime.majorPolicy,
    installable: isPast(best),
    installableOn: installableOnOf(best, cooldownDays)
  }
}

const jumpOf = (repo, target, line) => {
  if (majorOf(repo.node) < line) return 'major'
  if (semver.lt(repo.node, target.node)) {
    return semver.diff(repo.node, target.node)
  }
  if (repo.tag && repo.tag !== target.tag) return 'image'
  return 'npm'
}

const isBehindOn = (repo, target) => {
  if (semver.lt(repo.node, target.node)) return true
  if (repo.tag && repo.image && semver.valid(repo.image)) {
    if (compareImageReleases(repo, target) < 0) return true
  }
  return Boolean(repo.npm && target.npm && semver.lt(repo.npm, target.npm))
}

const upToDate = (repo) => ({
  ...repo,
  behind: false,
  jump: null,
  policy: null
})

const withStanding =
  ({ target, line, setPolicy, runtime }) =>
  (repo) => {
    if (!repo.read || !repo.node || !target || !isBehindOn(repo, target)) {
      return upToDate(repo)
    }
    const jump = jumpOf(repo, target, line)
    return {
      ...repo,
      behind: true,
      jump,
      policy: jump === 'major' ? runtime.majorPolicy : setPolicy
    }
  }

const targetFrom = ({
  chosen,
  isPast,
  cooldownDays,
  security,
  npm,
  setPolicy
}) => ({
  tag: chosen.tag,
  image: chosen.image,
  node: chosen.node,
  npm,
  policy: setPolicy,
  installable: isPast(chosen),
  installableOn: installableOnOf(chosen, cooldownDays),
  skipsCooldown: !isPast(chosen) && security !== null,
  reason:
    !isPast(chosen) && security !== null
      ? `${security.reason}, so it skips the cooldown`
      : null
})

/**
 * The version the Node set moves to, and how far behind each repo is.
 *
 * The current line is the highest Node major any repo runs. The target is
 * the newest base image release on that line that every image has, whose
 * Node release and image push are both older than the cooldown. When
 * nodejs.org marks a release on the line newer than some repo's Node as a
 * security release, and `runtime.securityReleasesSkipCooldown` is set, the
 * newest image release of the first Node at or above it is a target
 * whatever its age. A security release with no image yet is
 * `waitingForImage`. A repo on a lower major
 * moves to the current line under `runtime.majorPolicy`. A newer even
 * major that nodejs.org marks LTS, with an image, is `major`: never the
 * target.
 *
 * @param {object} args
 * @param {{repo: string, read: boolean, node: string|null, tag: string|null, image: string|null, npm: string|null}[]} args.repos
 * @param {object[]} args.imageReleases - From `baseImageReleases`
 * @param {object[]} args.nodeReleases - From the nodejs.org client
 * @param {string[]} args.npmVersions - The npm releases past the cooldown
 * @param {object} args.set - The node set from `loadDependencySets`, with its `runtime`
 * @param {number} args.cooldownDays
 * @param {Date} args.now
 * @returns {{line: number|null, target: object|null, security: object|null, major: object|null, repos: object[]}}
 */
export const nodeSetTarget = ({
  repos,
  imageReleases,
  nodeReleases,
  npmVersions,
  set,
  cooldownDays,
  now
}) => {
  const { runtime, policy: setPolicy } = set
  const running = repos.filter(({ read, node }) => read && node)
  if (running.length === 0) {
    return {
      line: null,
      target: null,
      security: null,
      major: null,
      repos: repos.map(upToDate)
    }
  }
  const line = Math.max(...running.map(({ node }) => majorOf(node)))
  const isPast = pastCooldown(installableCutoff(now, cooldownDays))
  const onLine = imageReleases.filter(({ node }) => majorOf(node) === line)
  const lowest = lowestOf(
    running.map(({ node }) => node).filter((node) => majorOf(node) === line)
  )
  const security = securityFor({
    nodeReleases,
    line,
    lowest,
    imageReleases,
    runtime
  })
  const pool = [
    ...onLine.filter(isPast),
    ...securityFixOf({ onLine, security })
  ]
  const chosen = pool.length > 0 ? newestOf(pool) : null
  const target = chosen
    ? targetFrom({
        chosen,
        isPast,
        cooldownDays,
        security,
        setPolicy,
        npm: npmTargetOf({
          bundled: chosen.release?.npm ?? null,
          npmVersions,
          currentNpms: running.map(({ npm }) => npm).filter(Boolean)
        })
      })
    : null
  return {
    line,
    target,
    security,
    major: majorCandidateOf({
      imageReleases,
      nodeReleases,
      line,
      runtime,
      isPast,
      cooldownDays
    }),
    repos: repos.map(withStanding({ target, line, setPolicy, runtime }))
  }
}
