import { existsSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import semver from 'semver'
import { run } from '../../exec/exec.js'
import { WORKSPACE_NPM_PROJECT } from '../checkout.js'

const WORKFLOW_FILE = /^\.github\/workflows\/[^/]+\.ya?ml$/

const isDockerfile = (path) => basename(path).startsWith('Dockerfile')

const RECORD_FOLDER = /(^|\/)(adrs?|analysis)\//

const isMarkdown = (path) =>
  path.endsWith('.md') &&
  basename(path) !== 'CHANGELOG.md' &&
  !RECORD_FOLDER.test(path)

const isRepoPinFile = (path, { docs }) =>
  isDockerfile(path) ||
  path === '.nvmrc' ||
  path === 'package.json' ||
  WORKFLOW_FILE.test(path) ||
  (docs && isMarkdown(path))

const isWorkspacePinFile = (path) =>
  path === 'tim/package.json' || WORKFLOW_FILE.test(path)

/**
 * Where a repo of the Node set keeps its pins: the folder to read, and
 * which of its tracked files can hold one. `tim` is the workspace: its
 * `tim/package.json` and its own GitHub workflows. Any other repo is its
 * clone under `repos/`: its Dockerfiles, `.nvmrc`, `package.json`, GitHub
 * workflows and, with `docs`, its Markdown files other than CHANGELOG.md
 * and those in an `adr`, `adrs` or `analysis` folder, which record the past.
 *
 * @param {string} workspaceRoot
 * @param {string} repo
 * @returns {{folder: string, holdsPins: (path: string, options?: {docs?: boolean}) => boolean}}
 */
export const nodePinScopeOf = (workspaceRoot, repo) =>
  repo === WORKSPACE_NPM_PROJECT
    ? { folder: workspaceRoot, holdsPins: isWorkspacePinFile }
    : {
        folder: join(workspaceRoot, 'repos', repo),
        holdsPins: (path, { docs = false } = {}) =>
          isRepoPinFile(path, { docs })
      }

const linesOf = (text) => text.split('\n')

const gitLines = async (folder, args) => {
  const result = await run('git', args, { cwd: folder })
  return result.exitCode === 0 ? linesOf(result.stdout).filter(Boolean) : []
}

/**
 * The tracked files of a checkout at a git ref, and a reader for each.
 *
 * @param {string} folder
 * @param {string} ref
 * @returns {{files: () => Promise<string[]>, read: (path: string) => Promise<string|null>}}
 */
export const pinSourceAt = (folder, ref) => ({
  files: () => gitLines(folder, ['ls-tree', '-r', '--name-only', ref]),
  read: async (path) => {
    const result = await run('git', ['show', `${ref}:./${path}`], {
      cwd: folder
    })
    return result.exitCode === 0 ? result.stdout : null
  }
})

/**
 * The tracked files of a checkout as they are on disk, edits included,
 * and a reader for each.
 *
 * @param {string} folder
 * @returns {{files: () => Promise<string[]>, read: (path: string) => Promise<string|null>}}
 */
export const workingTreePinSource = (folder) => ({
  files: () => gitLines(folder, ['ls-files']),
  read: async (path) => {
    const fullPath = join(folder, path)
    return existsSync(fullPath) ? readFileSync(fullPath, 'utf8') : null
  }
})

const UNMANAGED_KINDS = new Set(['nodeArg', 'fromNodeImage'])

const pin = (file, index, kind, text, value) => ({
  file,
  line: index + 1,
  kind,
  text,
  value,
  managed: !UNMANAGED_KINDS.has(kind)
})

const DOCKERFILE_KEYS = [
  [/^ARG PARENT_VERSION=(\S+)\s*$/, 'parentVersion'],
  [/^ARG \w*(?:NODE_VERSION|_PARENT_VERSION)=(\S+)\s*$/, 'nodeArg'],
  [
    /^FROM\s+(?:--platform=\S+\s+)?(?:docker\.io\/)?(?:library\/|defradigital\/)?node(?:-development)?:([^\s$]+)(?=\s|$)/,
    'fromNodeImage'
  ]
]

const dockerfileLinePins = (file, line, index) => {
  const found = DOCKERFILE_KEYS.map(([pattern, kind]) => [
    pattern.exec(line),
    kind
  ]).find(([match]) => match)
  return found ? [pin(file, index, found[1], line, found[0][1])] : []
}

const dockerfilePins = (file, text) =>
  linesOf(text).flatMap((line, index) => dockerfileLinePins(file, line, index))

const nvmrcPins = (file, text) => {
  const lines = linesOf(text)
  const index = lines.findIndex((line) => line.trim() !== '')
  return index === -1
    ? []
    : [pin(file, index, 'nvmrc', lines[index], lines[index].trim())]
}

const lineIndexAfter = (lines, start, needle) =>
  lines.findIndex((line, index) => index >= start && line.includes(needle))

const enginesPins = (file, lines, engines) => {
  const enginesLine = lineIndexAfter(lines, 0, '"engines"')
  return [
    ['node', 'enginesNode'],
    ['npm', 'enginesNpm']
  ]
    .filter(([key]) => typeof engines?.[key] === 'string')
    .map(([key, kind]) => {
      const index = lineIndexAfter(lines, enginesLine, `"${key}": `)
      return pin(file, index, kind, lines[index], engines[key])
    })
}

const packageManagerPins = (file, lines, packageManager) => {
  if (typeof packageManager !== 'string') return []
  const index = lineIndexAfter(lines, 0, '"packageManager"')
  return [pin(file, index, 'packageManager', lines[index], packageManager)]
}

const packageJsonPins = (file, text) => {
  const lines = linesOf(text)
  const { engines, packageManager } = JSON.parse(text)
  return [
    ...enginesPins(file, lines, engines),
    ...packageManagerPins(file, lines, packageManager)
  ]
}

const WORKFLOW_KEYS = [
  [/^\s*-?\s*node-version:\s*(\S.*?)\s*$/, 'workflowNodeVersion'],
  [/^\s*-?\s*node-version-file:\s*(\S.*?)\s*$/, 'workflowNodeVersionFile']
]

const workflowPins = (file, text) =>
  linesOf(text).flatMap((line, index) =>
    WORKFLOW_KEYS.flatMap(([pattern, kind]) => {
      const match = pattern.exec(line)
      return match ? [pin(file, index, kind, line, match[1])] : []
    })
  )

const escapeForPattern = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * A pattern that finds a version as a whole version, not inside a longer
 * one: `26.13.1` but not `126.13.1` or `26.13.10`.
 *
 * @param {string} version
 * @returns {RegExp} With the global flag
 */
export const wholeVersionPattern = (version) =>
  new RegExp(`(?<![\\d.])${escapeForPattern(version)}(?![\\d]|\\.\\d)`, 'g')

const docMentionPins = (file, text, versions) =>
  linesOf(text).flatMap((line, index) =>
    versions
      .filter((version) => wholeVersionPattern(version).test(line))
      .map((version) => pin(file, index, 'docMention', line, version))
  )

const pinsInFile = (path, text, docVersions) => {
  if (isDockerfile(path)) return dockerfilePins(path, text)
  if (basename(path) === '.nvmrc') return nvmrcPins(path, text)
  if (basename(path) === 'package.json') return packageJsonPins(path, text)
  if (WORKFLOW_FILE.test(path)) return workflowPins(path, text)
  return docMentionPins(path, text, docVersions)
}

/**
 * Every Node pin in the files a scope says can hold one: the Dockerfile
 * `ARG PARENT_VERSION`, `.nvmrc`, `engines.node`, `engines.npm`,
 * `packageManager`, a workflow's `node-version` and `node-version-file`,
 * and, given `docVersions`, each Markdown line that names one of them.
 * These are `managed: true`. A Dockerfile `ARG` whose name ends in
 * `NODE_VERSION` or `_PARENT_VERSION`, and a `FROM` line on `node`,
 * `defradigital/node` or `defradigital/node-development` with a tag
 * written out, are `managed: false`: `tim deps node move` cannot move them.
 *
 * @param {object} args
 * @param {{files: () => Promise<string[]>, read: (path: string) => Promise<string|null>}} args.source - From {@link pinSourceAt} or {@link workingTreePinSource}
 * @param {(path: string, options?: {docs?: boolean}) => boolean} args.holdsPins - From {@link nodePinScopeOf}
 * @param {string[]} [args.docVersions] - The Node versions to look for in Markdown files; none reads no Markdown
 * @returns {Promise<{file: string, line: number, kind: string, text: string, value: string, managed: boolean}[]>}
 */
export const readNodePins = async ({ source, holdsPins, docVersions = [] }) => {
  const docs = docVersions.length > 0
  const paths = (await source.files()).filter((path) =>
    holdsPins(path, { docs })
  )
  const pinsPerFile = await Promise.all(
    paths.map(async (path) => {
      const text = await source.read(path)
      return text === null ? [] : pinsInFile(path, text, docVersions)
    })
  )
  return pinsPerFile.flat()
}

const nvmrcVersionOf = (value) => semver.valid(semver.clean(value) ?? '')

const enginesFloorOf = (value) => {
  const exact = /^>=\s*v?(\d+\.\d+\.\d+)$/.exec(value.trim())
  return exact ? exact[1] : null
}

const leadingVersionOf = (value) =>
  /^(\d+\.\d+\.\d+)(?![\d.])/.exec(value)?.[1] ?? null

const writtenNodeVersionOf = (value, imageTagOf) =>
  value.includes('-node')
    ? (imageTagOf(value)?.node ?? null)
    : leadingVersionOf(value)

const exactNodeVersionsOf = (pins, imageTagOf) =>
  pins.flatMap(({ kind, value }) => {
    if (kind === 'nvmrc') return [nvmrcVersionOf(value)]
    if (kind === 'parentVersion') return [imageTagOf(value)?.node ?? null]
    if (kind === 'enginesNode') return [enginesFloorOf(value)]
    if (UNMANAGED_KINDS.has(kind)) {
      return [writtenNodeVersionOf(value, imageTagOf)]
    }
    return []
  })

const npmOf = (pins) => {
  const packageManager = pins.find(({ kind }) => kind === 'packageManager')
  const match = /^npm@(\d+\.\d+\.\d+)/.exec(packageManager?.value ?? '')
  return match ? match[1] : null
}

const lowestFloorOf = (pins) => {
  const engines = pins.find(({ kind }) => kind === 'enginesNode')
  if (!engines || !semver.validRange(engines.value)) return null
  return semver.minVersion(engines.value)?.version ?? null
}

/**
 * The Node one repo runs, read from its pins: the version `.nvmrc` names,
 * else the one its base image tag carries, else the floor `engines.node`
 * sets. `consistent` is false when its exact pins name two versions.
 *
 * @param {object[]} pins - From {@link readNodePins}
 * @param {(tag: string) => {image: string, node: string}|null} imageTagOf - From `imageTagParser`
 * @returns {{node: string|null, tag: string|null, image: string|null, npm: string|null, consistent: boolean}}
 */
export const currentNodeOf = (pins, imageTagOf) => {
  const exact = exactNodeVersionsOf(pins, imageTagOf).filter(Boolean)
  const tag = pins.find(({ kind }) => kind === 'parentVersion')?.value ?? null
  const nvmrc = pins.find(({ kind }) => kind === 'nvmrc')
  const fromImage = tag ? imageTagOf(tag) : null
  return {
    node:
      (nvmrc ? nvmrcVersionOf(nvmrc.value) : null) ??
      fromImage?.node ??
      lowestFloorOf(pins),
    tag,
    image: fromImage?.image ?? null,
    npm: npmOf(pins),
    consistent: new Set(exact).size <= 1
  }
}
