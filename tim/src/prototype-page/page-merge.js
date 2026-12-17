import { isDeepStrictEqual } from 'node:util'
import * as yaml from 'js-yaml'

const PAGE_FILE = /^---\n([\s\S]*?)\n---\n\n?([\s\S]*)$/
const KEYED_LISTS = { options: 'value', fields: 'name', pages: 'id' }

export const parsePageFile = (text) => {
  const [, frontText, body] = PAGE_FILE.exec(text)
  const [headingLine, ...rest] = body.split('\n')
  return {
    front: yaml.load(frontText) ?? {},
    heading: headingLine.replace(/^# /, ''),
    rest: rest.join('\n')
  }
}

export const pageFileText = ({ front, heading, rest }) =>
  `---\n${yaml.dump(front)}---\n\n# ${heading}\n${rest}`

const isPlainMap = (value) =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const whereOf = (path) => path.join(' ')

const clashOf = ({ path, mine, next }) => ({
  where: whereOf(path),
  path,
  mine,
  engineering: next
})

const isKept = ({ keptWheres }, path) => keptWheres.includes(whereOf(path))

const holdsKept = ({ keptWheres }, path) =>
  keptWheres.some((kept) => kept.startsWith(`${whereOf(path)} `))

const mergeEntries = ({ path, base, next, mine, context }) => {
  const keys = [
    ...new Set([
      ...Object.keys(mine),
      ...Object.keys(next),
      ...Object.keys(base)
    ])
  ]
  return Object.fromEntries(
    keys
      .map((key) => [
        key,
        mergeValue({
          path: [...path, key],
          base: base[key],
          next: next[key],
          mine: mine[key],
          context
        })
      ])
      .filter(([, value]) => value !== undefined)
  )
}

const mergeKeyedList = ({ path, itemKey, base, next, mine, context }) => {
  const byKey = (list = []) =>
    new Map(list.map((item) => [item[itemKey], item]))
  const [baseItems, nextItems, mineItems] = [base, next, mine].map(byKey)
  const keys = [...new Set([...nextItems.keys(), ...mineItems.keys()])]
  return keys
    .map((key) =>
      mergeValue({
        path: [...path, key],
        base: baseItems.get(key),
        next: nextItems.get(key),
        mine: mineItems.get(key),
        context
      })
    )
    .filter((item) => item !== undefined)
}

const isKeyedBy = (itemKey) => (list) =>
  Array.isArray(list) &&
  list.every((item) => isPlainMap(item) && item[itemKey] !== undefined)

const mergeValuesBothChanged = ({ path, base, next, mine, context }) => {
  const itemKey = KEYED_LISTS[path.at(-1)]
  const lists = [base ?? [], next, mine]
  if (itemKey && lists.every(isKeyedBy(itemKey))) {
    return mergeKeyedList({ path, itemKey, base, next, mine, context })
  }
  if (isPlainMap(next) && isPlainMap(mine) && isPlainMap(base ?? {})) {
    return mergeEntries({ path, base: base ?? {}, next, mine, context })
  }
  context.clashes.push(clashOf({ path, mine, next }))
  return mine
}

const mergeValue = ({ path, base, next, mine, context }) => {
  if (isKept(context, path)) return mine
  if (!holdsKept(context, path)) {
    if (isDeepStrictEqual(mine, base)) return next
    if (isDeepStrictEqual(next, base) || isDeepStrictEqual(next, mine)) {
      return mine
    }
  }
  return mergeValuesBothChanged({ path, base, next, mine, context })
}

const mergeWholeTexts = ({ base, next, mine, path, mergeAllPresent }) => {
  if (mine === base) return { text: next, clashes: [] }
  if (next === base || next === mine) return { text: mine, clashes: [] }
  const allPresent = [base, next, mine].every((text) => text !== undefined)
  if (allPresent && mergeAllPresent) {
    return mergeAllPresent({ base, next, mine })
  }
  return { text: mine, clashes: [clashOf({ path, mine, next })] }
}

const mergePageFileTexts = ({ base, next, mine }) => {
  const [baseParts, nextParts, mineParts] = [base, next, mine].map(
    parsePageFile
  )
  const context = { clashes: [], keptWheres: [] }
  const front = mergeEntries({
    path: [],
    base: baseParts.front,
    next: nextParts.front,
    mine: mineParts.front,
    context
  })
  const heading = mergeValue({
    path: ['heading'],
    base: baseParts.heading,
    next: nextParts.heading,
    mine: mineParts.heading,
    context
  })
  return {
    text: pageFileText({ front, heading, rest: mineParts.rest }),
    clashes: context.clashes
  }
}

/**
 * Three-way merge, string by string, of a page file. `base` is the page file
 * as written at the recorded commit, `next` as written at the new commit and
 * `mine` is the designer's now. Any of them is undefined where that side has
 * no such page.
 *
 * Where only one side changed the page, that side's text is returned byte for
 * byte. Where both changed it, each string is merged: engineering's changed
 * strings are taken and the designer's kept. Where both changed one string, a
 * string engineering removed that the designer changed, or a string the
 * designer removed that engineering changed, the designer's is kept and a
 * clash is returned with its place as a path. The body below the heading is
 * the designer's.
 *
 * @param {{ base?: string, next?: string, mine?: string }} files
 * @returns {{ text: string | undefined, clashes: { where: string, path: string[], mine: any, engineering: any }[] }}
 */
export const mergePageFile = ({ base, next, mine }) =>
  mergeWholeTexts({
    base,
    next,
    mine,
    path: ['page'],
    mergeAllPresent: mergePageFileTexts
  })

/**
 * Three-way merge of a custom view, as whole texts. Any of `base`, `next` and
 * `mine` is undefined where that side has no such view. Where both sides
 * changed it, the designer's is kept and a clash is returned.
 *
 * @param {{ base?: string, next?: string, mine?: string }} files
 * @returns {{ text: string | undefined, clashes: { where: string, path: string[], mine: any, engineering: any }[] }}
 */
export const mergeCustomTemplate = ({ base, next, mine }) =>
  mergeWholeTexts({ base, next, mine, path: ['view'] })

/**
 * Three-way merge of a journey's `journey.yaml`, string by string, with the
 * `pages` list keyed by `id` and the entries in the new snapshot's order, then
 * the designer's own entries. A page entry of `keptPageIds` stays as the
 * designer has it, with no clash.
 *
 * @param {{ base: string, next: string, mine: string, keptPageIds?: string[] }} args
 * @returns {{ text: string, clashes: { where: string, path: string[], mine: any, engineering: any }[] }}
 */
export const mergeJourneyYaml = ({ base, next, mine, keptPageIds = [] }) => {
  const mergeDocuments = ({
    base: baseText,
    next: nextText,
    mine: mineText
  }) => {
    const context = {
      clashes: [],
      keptWheres: keptPageIds.map((id) => whereOf(['pages', id]))
    }
    const merged = mergeEntries({
      path: [],
      base: yaml.load(baseText),
      next: yaml.load(nextText),
      mine: yaml.load(mineText),
      context
    })
    return { text: yaml.dump(merged), clashes: context.clashes }
  }
  if (keptPageIds.length > 0) return mergeDocuments({ base, next, mine })
  return mergeWholeTexts({
    base,
    next,
    mine,
    path: ['journey.yaml'],
    mergeAllPresent: mergeDocuments
  })
}
