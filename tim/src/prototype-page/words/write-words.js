import { mkdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { writeFileAtomic, writeJsonAtomic } from '../../backlog/io.js'
import {
  workareaRelativePathOf,
  workareaSourcesPathOf
} from '../../capture/config.js'
import { loadDistilSchemas } from '../../distil/files.js'
import { writeSources } from '../../distil/sources-write.js'

const LIST_FILE = 'words.json'
const PATCH_FILE = 'words.patch'

/**
 * Where a words list goes in a workarea, once the workarea is known to have
 * the sources.json that names it.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.workarea - Such as shared/my-programme
 * @param {string} args.journey
 * @returns {{ sourcesPath: string, folder: string, sourceId: string, locator: string }}
 * @throws {TimError} USAGE for a workarea that is not a path under workareas/; NOT_FOUND when it has no sources.json
 */
export const wordsTargetOf = ({ workspaceRoot, workarea, journey }) => {
  const { workareaPath, sourcesPath } = workareaSourcesPathOf(
    workspaceRoot,
    workarea
  )
  const relativeFolder = `${workareaRelativePathOf(workarea)}/sources/words/${journey}`
  return {
    sourcesPath,
    folder: join(workareaPath, 'sources', 'words', journey),
    sourceId: `document:words-${journey}`,
    locator: `${relativeFolder}/${LIST_FILE}`
  }
}

const sourceOf = ({ target, journey, list, hasPatch }) => ({
  id: target.sourceId,
  kind: 'document',
  locator: target.locator,
  scope: `the whole file: every string changed on the journey ${journey}, against the real copy at ${list.commit}${hasPatch ? `. ${PATCH_FILE} beside it holds the copy patch for the strings tim could place` : ''}`,
  role: 'the one source for the changed words on that journey: a trace that shows the same page is not read for its wording'
})

/**
 * Write a words list and its patch into a workarea, and name the list in the
 * workarea's sources.json as a document source, added or replaced by id.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {ReturnType<typeof wordsTargetOf>} args.target
 * @param {string} args.journey
 * @param {object} args.list
 * @param {string} args.patch - Written only when it is not empty; an earlier patch is removed otherwise
 * @returns {{ files: string[], sources: { added: string[], replaced: string[] } }}
 */
export const writeWords = ({ workspaceRoot, target, journey, list, patch }) => {
  mkdirSync(target.folder, { recursive: true })
  const listFile = join(target.folder, LIST_FILE)
  const patchFile = join(target.folder, PATCH_FILE)
  writeJsonAtomic(listFile, list)
  if (patch === '') {
    rmSync(patchFile, { force: true })
  } else {
    writeFileAtomic(patchFile, patch)
  }
  const sources = writeSources({
    sourcesPath: target.sourcesPath,
    schema: loadDistilSchemas(workspaceRoot).sources,
    sources: [sourceOf({ target, journey, list, hasPatch: patch !== '' })]
  })
  return { files: patch === '' ? [listFile] : [listFile, patchFile], sources }
}
