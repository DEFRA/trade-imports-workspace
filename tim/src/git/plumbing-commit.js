import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { TimError } from '../errors.js'
import { run } from '../exec/exec.js'

const FILE_MODE = '100644'

const gitIn = async (repoDir, args, options = {}) => {
  const result = await run('git', args, { cwd: repoDir, ...options })
  if (result.exitCode !== 0) {
    throw new TimError(
      'UNKNOWN',
      `git ${args[0]} failed in ${repoDir}: ${result.stderr.trim()}`
    )
  }
  return result.stdout.trim()
}

const withTemporaryIndex = async (repoDir, build) => {
  const indexDir = mkdtempSync(join(tmpdir(), 'tim-index-'))
  const env = { GIT_INDEX_FILE: join(indexDir, 'index') }
  try {
    await gitIn(repoDir, ['read-tree', 'HEAD'], { env })
    await build(env)
    return await gitIn(repoDir, ['write-tree'], { env })
  } finally {
    rmSync(indexDir, { recursive: true, force: true })
  }
}

const removeFoldersFromIndex = ({ repoDir, folders, env }) =>
  gitIn(
    repoDir,
    ['rm', '-r', '--cached', '--quiet', '--ignore-unmatch', '--', ...folders],
    { env }
  )

/**
 * @param {string} dir
 * @returns {Promise<boolean>} Whether `dir` is inside a git work tree
 */
export const isGitCheckout = async (dir) =>
  (await run('git', ['rev-parse', '--git-dir'], { cwd: dir })).exitCode === 0

/**
 * @param {string} repoDir
 * @returns {Promise<string>} The commit id HEAD is at
 * @throws {TimError} UNKNOWN when git fails
 */
export const headCommitOf = (repoDir) => gitIn(repoDir, ['rev-parse', 'HEAD'])

/**
 * Stores bytes as a blob in the repository's object store.
 *
 * @param {object} args
 * @param {string} args.repoDir
 * @param {string | Buffer} args.content
 * @returns {Promise<string>} The blob id
 * @throws {TimError} UNKNOWN when git cannot store it
 */
export const holdBlobInGit = ({ repoDir, content }) =>
  gitIn(repoDir, ['hash-object', '-w', '--stdin'], { input: content })

/**
 * Builds a tree that is HEAD's tree with the given folders replaced by the
 * given files. The index and the work tree are not touched.
 *
 * @param {object} args
 * @param {string} args.repoDir
 * @param {string[]} args.folders
 * @param {Array<[string, string | Buffer]>} args.files - Path and content of each file the folders now hold
 * @returns {Promise<string>} The tree id
 * @throws {TimError} UNKNOWN when git fails
 */
export const treeWithFolders = ({ repoDir, folders, files }) =>
  withTemporaryIndex(repoDir, async (env) => {
    await removeFoldersFromIndex({ repoDir, folders, env })
    for (const [path, content] of files) {
      const blobId = await holdBlobInGit({ repoDir, content })
      await gitIn(
        repoDir,
        [
          'update-index',
          '--add',
          '--cacheinfo',
          `${FILE_MODE},${blobId},${path}`
        ],
        { env }
      )
    }
  })

/**
 * Builds a tree that is HEAD's tree with the given folders as the work tree
 * holds them. The index and the work tree are not touched.
 *
 * @param {object} args
 * @param {string} args.repoDir
 * @param {string[]} args.folders
 * @returns {Promise<string>} The tree id
 * @throws {TimError} UNKNOWN when git fails
 */
export const treeWithFoldersAsOnDisk = ({ repoDir, folders }) =>
  withTemporaryIndex(repoDir, async (env) => {
    await removeFoldersFromIndex({ repoDir, folders, env })
    const heldFolders = folders.filter((folder) =>
      existsSync(join(repoDir, folder))
    )
    if (heldFolders.length === 0) return
    await gitIn(repoDir, ['add', '--all', '--', ...heldFolders], { env })
  })

/**
 * Makes a commit of a tree on no branch.
 *
 * @param {object} args
 * @param {string} args.repoDir
 * @param {string} args.tree
 * @param {string[]} args.parents
 * @param {string} args.message
 * @returns {Promise<string>} The commit id
 * @throws {TimError} UNKNOWN when git fails
 */
export const commitOfTree = ({ repoDir, tree, parents, message }) =>
  gitIn(repoDir, [
    'commit-tree',
    tree,
    ...parents.flatMap((parent) => ['-p', parent]),
    '-m',
    message
  ])

/**
 * Moves the checked-out branch to a commit and brings the index in step with
 * it. The work tree is not touched.
 *
 * @param {object} args
 * @param {string} args.repoDir
 * @param {string} args.commit
 * @throws {TimError} UNKNOWN when git fails
 */
export const moveHeadTo = async ({ repoDir, commit }) => {
  await gitIn(repoDir, ['update-ref', 'HEAD', commit])
  await gitIn(repoDir, ['read-tree', 'HEAD'])
}
