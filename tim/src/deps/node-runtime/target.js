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

const changelogsAfter = (fromMajor, toMajor) =>
  Array.from(
    { length: toMajor - fromMajor },
    (_, index) => `CHANGELOG_V${fromMajor + index + 1}.md`
  )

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
    installableOn: installableOnOf(best, cooldownDays),
    changelogs: changelogsAfter(line, newestMajor)
  }
}

const jumpOf = (repo, target, line) => {
  if (majorOf(repo.node) < line) return 'major'
  if (semver.lt(repo.node, target.node)) {
    return semver.diff(repo.node, target.node)
  }
  return 'image'
}

const hasImageRelease = (repo) => Boolean(repo.tag && semver.valid(repo.image))

const runsOlderThan = (repo, target) => {
  if (semver.lt(repo.node, target.node)) return true
  return hasImageRelease(repo) && compareImageReleases(repo, target) < 0
}

const bundledNpmOf = (nodeReleases, node) =>
  nodeReleases.find(({ version }) => version === node)?.npm ?? null

const npmFloorOf = ({ repo, target, nodeReleases }) => {
  const floors = [target.npm, bundledNpmOf(nodeReleases, repo.node)].filter(
    Boolean
  )
  return floors.length > 0 ? highestOf(floors) : null
}

const tagCarryingNodeOf = (repo, imageReleases) => {
  if (repo.tag) return repo.tag
  const carrying = imageReleases.filter(({ node }) => node === repo.node)
  return carrying.length > 0 ? newestOf(carrying).tag : null
}

const upToDate = (repo) => ({
  ...repo,
  behind: false,
  jump: null,
  policy: null,
  to: null
})

const runtimeStanding = ({ repo, target, line, setPolicy, runtime }) => {
  const jump = jumpOf(repo, target, line)
  const to = { tag: target.tag, node: target.node, npm: target.npm }
  if (jump === 'major') {
    return {
      ...repo,
      behind: true,
      jump,
      policy: runtime.majorPolicy,
      to,
      changelogs: changelogsAfter(majorOf(repo.node), line)
    }
  }
  return { ...repo, behind: true, jump, policy: setPolicy, to }
}

const npmStanding = ({
  repo,
  target,
  setPolicy,
  imageReleases,
  nodeReleases
}) => {
  const npmFloor = npmFloorOf({ repo, target, nodeReleases })
  if (!repo.npm || !npmFloor || semver.gte(repo.npm, npmFloor)) {
    return upToDate(repo)
  }
  return {
    ...repo,
    behind: true,
    jump: 'npm',
    policy: setPolicy,
    to: {
      tag: tagCarryingNodeOf(repo, imageReleases),
      node: repo.node,
      npm: npmFloor
    }
  }
}

const withStanding = (request) => (repo) => {
  if (!repo.read || !repo.node || !request.target) return upToDate(repo)
  if (runsOlderThan(repo, request.target)) {
    return runtimeStanding({ ...request, repo })
  }
  return npmStanding({ ...request, repo })
}

const targetFrom = ({
  chosen,
  isPast,
  cooldownDays,
  security,
  npm,
  setPolicy
}) => {
  const skipsCooldown = !isPast(chosen) && security !== null
  return {
    tag: chosen.tag,
    image: chosen.image,
    node: chosen.node,
    npm,
    policy: setPolicy,
    installable: isPast(chosen) || skipsCooldown,
    installableOn: installableOnOf(chosen, cooldownDays),
    skipsCooldown,
    reason: skipsCooldown
      ? `${security.reason}, so it skips the cooldown`
      : null
  }
}

const reposOnMajor = (running, major) =>
  running.filter(({ node }) => majorOf(node) === major)

const lineTargetOf = ({
  running,
  major,
  imageReleases,
  nodeReleases,
  npmVersions,
  runtime,
  setPolicy,
  isPast,
  cooldownDays
}) => {
  const onLine = imageReleases.filter(({ node }) => majorOf(node) === major)
  const onMajor = reposOnMajor(running, major)
  const security = securityFor({
    nodeReleases,
    line: major,
    lowest: lowestOf(onMajor.map(({ node }) => node)),
    imageReleases,
    runtime
  })
  const pool = [
    ...onLine.filter(isPast),
    ...securityFixOf({ onLine, security })
  ]
  const chosen = pool.length > 0 ? newestOf(pool) : null
  if (!chosen) return { security, target: null }
  const npm = npmTargetOf({
    bundled: chosen.release?.npm ?? null,
    npmVersions,
    currentNpms: onMajor.map(({ npm: pinned }) => pinned).filter(Boolean)
  })
  return {
    security,
    target: targetFrom({
      chosen,
      isPast,
      cooldownDays,
      security,
      setPolicy,
      npm
    })
  }
}

const fixesSecurity = ({ security, target }) =>
  target !== null && semver.gte(target.node, security.floor)

const olderLineOf = (request) => (major) => {
  const { security, target } = lineTargetOf({ ...request, major })
  if (security === null) return null
  return {
    line: major,
    security,
    target: fixesSecurity({ security, target }) ? target : null
  }
}

const olderLinesOf = ({ line, ...request }) =>
  [...new Set(request.running.map(({ node }) => majorOf(node)))]
    .filter((major) => major < line)
    .toSorted((left, right) => left - right)
    .map(olderLineOf(request))
    .filter(Boolean)

/**
 * The version the Node set moves to, and how far behind each repo is.
 *
 * The current line is the highest Node major any repo runs. The target is
 * the newest base image release on that line that every image has, whose
 * Node release and image push are both older than the cooldown. When
 * nodejs.org marks a release on the line newer than some repo's Node as a
 * security release, and `runtime.securityReleasesSkipCooldown` is set, the
 * newest image release of the first Node at or above it is a target
 * whatever its age, and the target is installable. A security release
 * with no image yet is `waitingForImage`. A repo on a lower major moves to
 * the current line under `runtime.majorPolicy`, reading `changelogs`, every
 * major's changelog after its own up to the line. Each lower major with a
 * security release newer than a repo on it is an `olderLines` entry, whose
 * target is the first image on that major that carries the fix, or null
 * while none does. A newer even major that nodejs.org marks LTS, with an
 * image, is `major`, with the `changelogs` it crosses: never the target.
 *
 * A repo on an older Node or image release than the target is `behind`,
 * and its `to` is the target. A repo on the target, or above it, is never
 * moved down: it is `behind` with `jump: npm` only when its npm is below
 * the higher of the target's npm and the npm its own Node bundles. Its `to`
 * keeps its own Node and tag; a repo with no tag gets the newest tag that
 * carries its Node, and `to.tag` is null when no base image carries it.
 *
 * @param {object} args
 * @param {{repo: string, read: boolean, node: string|null, tag: string|null, image: string|null, npm: string|null}[]} args.repos
 * @param {object[]} args.imageReleases - From `baseImageReleases`
 * @param {object[]} args.nodeReleases - From the nodejs.org client
 * @param {string[]} args.npmVersions - The npm releases past the cooldown
 * @param {object} args.set - The node set from `loadDependencySets`, with its `runtime`
 * @param {number} args.cooldownDays
 * @param {Date} args.now
 * @returns {{line: number|null, target: object|null, security: object|null, olderLines: {line: number, security: object, target: object|null}[], major: object|null, repos: object[]}}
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
      olderLines: [],
      major: null,
      repos: repos.map(upToDate)
    }
  }
  const line = Math.max(...running.map(({ node }) => majorOf(node)))
  const isPast = pastCooldown(installableCutoff(now, cooldownDays))
  const request = {
    running,
    imageReleases,
    nodeReleases,
    npmVersions,
    runtime,
    setPolicy,
    isPast,
    cooldownDays
  }
  const { security, target } = lineTargetOf({ ...request, major: line })
  return {
    line,
    target,
    security,
    olderLines: olderLinesOf({ ...request, line }),
    major: majorCandidateOf({
      imageReleases,
      nodeReleases,
      line,
      runtime,
      isPast,
      cooldownDays
    }),
    repos: repos.map(
      withStanding({
        target,
        line,
        setPolicy,
        runtime,
        imageReleases,
        nodeReleases
      })
    )
  }
}
