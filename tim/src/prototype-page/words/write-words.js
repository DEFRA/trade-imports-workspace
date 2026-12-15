import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { writeJsonAtomic } from '../../backlog/io.js'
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
 * @param {string} args.overlayId
 * @returns {{ sourcesPath: string, folder: string, sourceId: string, locator: string }}
 * @throws {TimError} USAGE for a workarea that is not a path under workareas/; NOT_FOUND when it has no sources.json
 */
export const wordsTargetOf = ({ workspaceRoot, workarea, overlayId }) => {
  const { workareaPath, sourcesPath } = workareaSourcesPathOf(
    workspaceRoot,
    workarea
  )
  const relativeFolder = `${workareaRelativePathOf(workarea)}/sources/words/${overlayId}`
  return {
    sourcesPath,
    folder: join(workareaPath, 'sources', 'words', overlayId),
    sourceId: `document:words-${overlayId}`,
    locator: `${relativeFolder}/${LIST_FILE}`
  }
}

const sourceOf = ({ target, overlayId, list, hasPatch }) => ({
  id: target.sourceId,
  kind: 'document',
  locator: target.locator,
  scope: `the whole file: every string changed on the taken pages of the overlay ${overlayId} (${list.pages.map(({ page, pin }) => `${page} at ${pin}`).join(', ') || 'none taken'}), against each page's recorded base${hasPatch ? `. ${PATCH_FILE} beside it holds the copy patch for the strings tim could place` : ''}`,
  role: 'the one source for the changed words on those taken pages: a trace that shows the same page is not read for its wording'
})

/**
 * Write a words list and its patch into a workarea, and name the list in the
 * workarea's sources.json as a document source, added or replaced by id.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {ReturnType<typeof wordsTargetOf>} args.target
 * @param {string} args.overlayId
 * @param {object} args.list
 * @param {string} args.patch - Written only when it is not empty; an earlier patch is removed otherwise
 * @returns {{ files: string[], sources: { added: string[], replaced: string[] } }}
 */
export const writeWords = ({
  workspaceRoot,
  target,
  overlayId,
  list,
  patch
}) => {
  mkdirSync(target.folder, { recursive: true })
  const listFile = join(target.folder, LIST_FILE)
  const patchFile = join(target.folder, PATCH_FILE)
  writeJsonAtomic(listFile, list)
  if (patch === '') {
    rmSync(patchFile, { force: true })
  } else {
    writeFileSync(patchFile, patch)
  }
  const sources = writeSources({
    sourcesPath: target.sourcesPath,
    schema: loadDistilSchemas(workspaceRoot).sources,
    sources: [sourceOf({ target, overlayId, list, hasPatch: patch !== '' })]
  })
  return { files: patch === '' ? [listFile] : [listFile, patchFile], sources }
}
