import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { readJsonFile } from './io.js'
import { splitOffOf } from './split-off.js'
import { THEMES_INDEX } from './split.js'
import { THEMES_FOLDER, themeWorkareaOf } from './themes.js'
import { workareaDirFor } from './workarea.js'

const textsIn = (list) =>
  Array.isArray(list)
    ? list.filter((value) => typeof value === 'string' && value.trim())
    : []

const themeIdsOf = (parentBacklog) =>
  Array.isArray(parentBacklog?.themes)
    ? parentBacklog.themes
        .filter((theme) => typeof theme?.id === 'string')
        .map((theme) => theme.id)
    : []

/**
 * The path of a themed programme's landing order, themes/themes.json under
 * its parent workarea.
 *
 * @param {string} workspaceRoot
 * @param {string} parentWorkarea
 * @returns {string}
 */
export const themesIndexPathOf = (workspaceRoot, parentWorkarea) =>
  join(
    workareaDirFor(workspaceRoot, parentWorkarea),
    THEMES_FOLDER,
    THEMES_INDEX
  )

/**
 * @param {string} path
 * @returns {object|null} The parsed file, or null when there is none
 */
export const readIndex = (path) =>
  existsSync(path) ? readJsonFile(path) : null

/**
 * Every workarea of a programme that may hold a backlog: the parent, each
 * theme the landing order names, each theme split off early and each theme
 * the parent still holds. Names may repeat.
 *
 * @param {string} parentWorkarea
 * @param {object|null} parentBacklog
 * @param {object|null} index - The parent's themes/themes.json, or null
 * @returns {string[]}
 */
export const programmeWorkareasOf = (parentWorkarea, parentBacklog, index) => [
  parentWorkarea,
  ...textsIn((index?.themes ?? []).map((entry) => entry?.workarea)),
  ...splitOffOf(parentBacklog).map((pointer) => pointer.workarea),
  ...themeIdsOf(parentBacklog).map((id) => themeWorkareaOf(parentWorkarea, id))
]
