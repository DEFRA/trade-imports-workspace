import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { run as execRun } from '../../exec/exec.js'
import { TimError } from '../../errors.js'
import { assetPathOf, dataPathOf } from './record.js'

const STYLESHEET_FILE = 'application.css'
const JSON_FILE = /\.json$/

const filesUnder = (folder) =>
  readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((file) => ({
      path: file
        .slice(folder.length + 1)
        .split('\\')
        .join('/'),
      content: readFileSync(file)
    }))

const isListOfEntries = (value) =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every((entry) => entry !== null && typeof entry === 'object')

const referenceListsOf = (dataFiles) =>
  Object.fromEntries(
    dataFiles
      .filter(({ path }) => JSON_FILE.test(path) && !path.includes('/'))
      .map(({ path, content }) => [
        path.replace(JSON_FILE, ''),
        JSON.parse(content.toString('utf8'))
      ])
      .filter(([, entries]) => isListOfEntries(entries))
  )

const refusalOf = ({ journey, commit, stderr }) =>
  new TimError(
    'USAGE',
    `Can't take ${journey} at ${commit}: the reference data and styles cannot be read. ${stderr.trim()}`
  )

const runReader = async ({
  run,
  prototypeDir,
  checkoutDir,
  outDir,
  set,
  commit
}) =>
  run('npm', [
    '--prefix',
    prototypeDir,
    '--silent',
    'run',
    'data:read-snapshot',
    '--',
    checkoutDir,
    outDir,
    set.frontend,
    set.setId,
    commit
  ])

/**
 * The frontend's stub reference data, its own stylesheet and its images at
 * the commit, read from the extracted tree by the design prototype.
 *
 * @param {object} args
 * @param {string} args.prototypeDir
 * @param {string} args.checkoutDir - The extracted tree at the commit
 * @param {string} args.journey
 * @param {{frontend: string, setId: string}} args.set
 * @param {string} args.commit
 * @param {Function} [args.log]
 * @param {Function} [args.run]
 * @returns {Promise<{
 *   files: Array<[string, Buffer]>,
 *   lists: Record<string, object[]>,
 *   referenceLists: Record<string, string>,
 *   stylesheet: string,
 *   images: string[]
 * }>} The files with the paths they are written at, each list by name, the path of each list's file, and the stylesheet and image paths
 * @throws {TimError} USAGE when the prototype's reader stops
 */
export const readReferenceData = async ({
  prototypeDir,
  checkoutDir,
  journey,
  set,
  commit,
  log = () => {},
  run = execRun
}) => {
  const outDir = mkdtempSync(join(tmpdir(), 'tim-snapshot-data-'))
  try {
    const { exitCode, stderr } = await runReader({
      run,
      prototypeDir,
      checkoutDir,
      outDir,
      set,
      commit
    })
    if (exitCode !== 0) {
      const refusal = refusalOf({ journey, commit, stderr })
      log('Could not read reference data', { journey, commit, err: refusal })
      throw refusal
    }
    const dataFiles = filesUnder(join(outDir, 'data'))
    const assetFiles = filesUnder(join(outDir, 'assets'))
    const lists = referenceListsOf(dataFiles)
    return {
      files: [
        ...dataFiles.map(({ path, content }) => [
          dataPathOf({ journey, fileName: path }),
          content
        ]),
        ...assetFiles.map(({ path, content }) => [
          assetPathOf({ journey, fileName: path }),
          content
        ])
      ],
      lists,
      referenceLists: Object.fromEntries(
        Object.keys(lists).map((name) => [
          name,
          dataPathOf({ journey, fileName: `${name}.json` })
        ])
      ),
      stylesheet: assetPathOf({ journey, fileName: STYLESHEET_FILE }),
      images: assetFiles
        .filter(({ path }) => path !== STYLESHEET_FILE)
        .map(({ path }) => assetPathOf({ journey, fileName: path }))
    }
  } finally {
    rmSync(outDir, { recursive: true, force: true })
  }
}
