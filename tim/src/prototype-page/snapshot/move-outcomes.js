import {
  clashOf,
  mergeCustomTemplate,
  mergeJourneyYaml,
  mergePageFile
} from '../page-merge.js'

export const pageFilePathOf = ({ journey, pageId }) =>
  `content/${journey}/pages/${pageId}.md`

export const viewPathOf = ({ journey, pageId }) =>
  `app/views/${journey}/${pageId}.html`

export const journeyYamlPathOf = (journey) => `content/${journey}/journey.yaml`

const pageIdsOf = ({ journey, paths }) => {
  const folder = `content/${journey}/pages/`
  return paths
    .filter((path) => path.startsWith(folder) && path.endsWith('.md'))
    .map((path) => path.slice(folder.length, -'.md'.length))
}

const sidesOf = ({ journey, pageId, texts }) => ({
  file: texts[pageFilePathOf({ journey, pageId })],
  view: texts[viewPathOf({ journey, pageId })]
})

const isSame = (sides, other) =>
  sides.file === other.file && sides.view === other.view

const isRemovedByEngineeringButChangedByDesigner = ({ base, theirs, mine }) =>
  base.file !== undefined &&
  theirs.file === undefined &&
  mine.file !== undefined &&
  !isSame(mine, base)

const outcomeOf = ({ base, theirs, mine, isKeptWhole }) => {
  if (isKeptWhole) return 'keptDesigner'
  if (theirs.file === undefined) return 'removed'
  if (base.file === undefined && mine.file === undefined) return 'added'
  if (mine.file === undefined && base.file !== undefined) return 'keptDesigner'
  if (isSame(mine, base) && isSame(theirs, base)) return 'unchanged'
  if (isSame(mine, base)) return 'takenNew'
  if (isSame(theirs, base)) return 'keptDesigner'
  return 'merged'
}

const settledPageOf = ({ journey, pageId, base, theirs, mine }) => {
  const sides = {
    base: sidesOf({ journey, pageId, texts: base }),
    theirs: sidesOf({ journey, pageId, texts: theirs }),
    mine: sidesOf({ journey, pageId, texts: mine })
  }
  const isKeptWhole = isRemovedByEngineeringButChangedByDesigner(sides)
  const outcome = outcomeOf({ ...sides, isKeptWhole })
  if (isKeptWhole) {
    return {
      pageId,
      outcome,
      isKeptWhole,
      texts: [],
      clashes: [
        clashOf({ path: ['page'], mine: sides.mine.file, next: undefined })
      ]
    }
  }
  const file = mergePageFile({
    base: sides.base.file,
    next: sides.theirs.file,
    mine: sides.mine.file
  })
  const view = mergeCustomTemplate({
    base: sides.base.view,
    next: sides.theirs.view,
    mine: sides.mine.view
  })
  return {
    pageId,
    outcome,
    isKeptWhole,
    texts: [
      [pageFilePathOf({ journey, pageId }), file.text],
      [viewPathOf({ journey, pageId }), view.text]
    ],
    clashes: [...file.clashes, ...view.clashes]
  }
}

const isMergedPath = ({ journey, pageIds, path }) =>
  path === journeyYamlPathOf(journey) ||
  pageIds.some(
    (pageId) =>
      path === pageFilePathOf({ journey, pageId }) ||
      path === viewPathOf({ journey, pageId })
  )

/**
 * @param {object} args
 * @param {string} args.journey
 * @param {string[]} args.paths
 * @returns {string[]} The paths that a move merges: `journey.yaml`, and the page file and custom view of each page the paths hold a page file for
 */
export const mergedPathsOf = ({ journey, paths }) => {
  const pageIds = pageIdsOf({ journey, paths })
  return paths.filter((path) => isMergedPath({ journey, pageIds, path }))
}

/**
 * Works out what a move does to each file of a journey. A page file, a custom
 * view and `journey.yaml` are merged three ways. A page engineering removed
 * that the designer changed is kept whole: its page file, its view and its
 * `journey.yaml` entry. A page only the designer has joins the new flow after
 * the page it followed. Every other file the record lists is the new
 * snapshot's, and is deleted when the new snapshot no longer has it. A file
 * the record does not list is not touched.
 *
 * @param {object} args
 * @param {string} args.journey
 * @param {string[]} args.recordedPaths - Every path the old record lists
 * @param {Record<string, string>} args.base - The merged paths as written at the recorded commit
 * @param {Record<string, string | Buffer>} args.theirs - Every file of the new snapshot
 * @param {Record<string, string>} args.mine - The merged paths as the journey holds them now
 * @returns {{
 *   writes: Array<[string, string | Buffer]>,
 *   deletes: string[],
 *   pages: Array<{ pageId: string, outcome: string }>,
 *   joinedPages: Array<{ pageId: string, followedPageId: string | undefined }>,
 *   clashes: Array<{ pageId?: string, where: string, path: string[], kind: 'bothChanged' | 'gone' | 'designerRemoved', mine: any, engineering: any }>
 * }}
 */
export const moveOutcomesOf = ({
  journey,
  recordedPaths,
  base,
  theirs,
  mine
}) => {
  const pageIds = [
    ...new Set(
      pageIdsOf({
        journey,
        paths: [...Object.keys(base), ...Object.keys(theirs)]
      })
    )
  ]
  const pages = pageIds.map((pageId) =>
    settledPageOf({ journey, pageId, base, theirs, mine })
  )
  const keptPageIds = pages
    .filter(({ isKeptWhole }) => isKeptWhole)
    .map(({ pageId }) => pageId)
  const yamlPath = journeyYamlPathOf(journey)
  const journeyYaml = mergeJourneyYaml({
    base: base[yamlPath],
    next: theirs[yamlPath],
    mine: mine[yamlPath],
    keptPageIds
  })
  const mergedTexts = [
    [yamlPath, journeyYaml.text],
    ...pages.flatMap(({ texts }) => texts)
  ]
  const isMerged = (path) => isMergedPath({ journey, pageIds, path })
  const takenFromTheirs = Object.entries(theirs).filter(
    ([path]) => !isMerged(path)
  )
  return {
    writes: [
      ...mergedTexts.filter(([, text]) => text !== undefined),
      ...takenFromTheirs
    ],
    deletes: [
      ...mergedTexts
        .filter(
          ([path, text]) => text === undefined && mine[path] !== undefined
        )
        .map(([path]) => path),
      ...recordedPaths.filter((path) => !isMerged(path) && !(path in theirs))
    ],
    pages: pages.map(({ pageId, outcome }) => ({ pageId, outcome })),
    joinedPages: journeyYaml.joins,
    clashes: [
      ...journeyYaml.clashes,
      ...pages.flatMap(({ pageId, clashes }) =>
        clashes.map((clash) => ({ pageId, ...clash }))
      )
    ]
  }
}
