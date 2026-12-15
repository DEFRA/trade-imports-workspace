import { execa } from 'execa'
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createPrototypeClient } from '../clients/prototype-client.js'
import { exportPage } from '../prototype-page/export/index.js'
import { writeTakenPage } from '../prototype-page/take-files.js'
import { makeDistilWorkspace } from './distil-workspace.js'
import { configureIdentity } from './git-fixtures.js'
import {
  FIXTURE_CHECKOUT,
  FIXTURE_SET,
  startPrototypeStandIn
} from './prototype-stand-in.js'

export const WORDS_OVERLAY = FIXTURE_SET
export const WORDS_REAL_REPO = 'trade-imports-plants-frontend'
const FEATURES_FOLDER = 'src/server/app/sets/demo-set/journeys/linear/features'

/**
 * A real export of a fixture page, made through the prototype stand-in.
 *
 * @param {string} pageId
 * @param {{ custom?: boolean, liveData?: boolean }} [options]
 * @returns {Promise<object>}
 */
export const exportFixturePage = async (pageId, options = {}) => {
  const standIn = await startPrototypeStandIn()
  try {
    return await exportPage({
      client: createPrototypeClient({ baseUrl: standIn.url }),
      overlayId: WORDS_OVERLAY,
      pageId,
      ...options
    })
  } finally {
    await standIn.stop()
  }
}

const git = (cwd, ...args) => execa('git', args, { cwd })

const writeText = (file, text) => {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, text)
}

const writeJsonFile = (file, value) =>
  writeText(file, `${JSON.stringify(value, null, 2)}\n`)

const leavesOf = (value, keyPath = []) => {
  const path = keyPath.join('.')
  if (typeof value === 'function') {
    return [{ path, kind: 'function', arity: value.length }]
  }
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) =>
      leavesOf(item, [...keyPath, key])
    )
  }
  return [{ path, kind: 'string', value }]
}

const copyOf = async (file) => (await import(pathToFileURL(file).href)).copy

const shapeOf = (leaves) =>
  leaves.map(({ path, kind, arity }) => `${path}:${kind}:${arity ?? 0}`)

export const copyParityOf = async ({ repoDir, pageId }) => {
  const folder = join(repoDir, FEATURES_FOLDER, pageId, 'copy')
  const english = leavesOf(await copyOf(join(folder, 'copy.en.js')))
  const welsh = leavesOf(await copyOf(join(folder, 'copy.cy.js')))
  return {
    englishShape: shapeOf(english),
    welshShape: shapeOf(welsh),
    strings: english
      .filter(({ kind }) => kind === 'string')
      .map(({ path, value }) => ({
        path,
        english: value,
        welsh: welsh.find((leaf) => leaf.path === path)?.value
      }))
  }
}

/**
 * A throwaway workspace for the words command: a design prototype with a
 * registry and one overlay, the fixture frontend committed in a git repo at
 * the folder the registry's clone URL names (its commit is `pin`), and a
 * workarea with a sources.json. A taken page's base record is made by the
 * real `exportPage` and carries `pin` as the pin it was taken at.
 *
 * @returns {Promise<object>}
 */
export const makeWordsFixture = async () => {
  const distil = makeDistilWorkspace()
  const { root } = distil
  const prototypeDir = join(root, 'repos', 'trade-imports-prototype')
  const overlayDir = join(prototypeDir, 'overlays', WORDS_OVERLAY)
  const repoDir = join(root, 'repos', WORDS_REAL_REPO)
  cpSync(FIXTURE_CHECKOUT, repoDir, { recursive: true })
  await git(repoDir, 'init', '--quiet', '-b', 'main')
  await configureIdentity(repoDir)
  await git(repoDir, 'add', '-A')
  await git(repoDir, 'commit', '--quiet', '-m', 'the real frontend')
  const { stdout } = await git(repoDir, 'rev-parse', 'HEAD')
  const pin = stdout.trim()
  writeJsonFile(join(prototypeDir, 'app', 'config', 'real-frontends.json'), {
    frontends: {
      plants: {
        cloneUrl: `https://github.com/DEFRA/${WORDS_REAL_REPO}.git`,
        sets: { [WORDS_OVERLAY]: { specPrefix: 'demo' } }
      }
    }
  })
  writeJsonFile(join(overlayDir, 'overlay.json'), {
    frontend: 'plants',
    set: WORDS_OVERLAY,
    pin
  })
  const editOverlayFile = (name, edit) => {
    const file = join(overlayDir, name)
    writeFileSync(file, edit(readFileSync(file, 'utf8')))
  }
  return {
    root,
    overlay: WORDS_OVERLAY,
    overlayDir,
    repoDir,
    pin,
    workarea: 'shared/demo',
    workareaDir: distil.workareaDir,
    sourcesFile: distil.layout.sources,
    readJson: distil.readJson,
    takePage: async (pageId, options = {}) => {
      const exported = await exportFixturePage(pageId, options)
      writeTakenPage({ overlayDir, exported, pin })
      return exported
    },
    editPageFile: (pageId, edit) => editOverlayFile(`pages/${pageId}.md`, edit),
    editTemplate: (pageId, edit) =>
      editOverlayFile(`views/${pageId}.html`, edit),
    remove: distil.remove
  }
}
