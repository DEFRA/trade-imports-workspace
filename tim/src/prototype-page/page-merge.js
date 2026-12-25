import { isDeepStrictEqual } from 'node:util'
import * as yaml from 'js-yaml'
import {
  addedPageJoinsOf,
  danglingAddedNextsOf,
  withAddedPagesJoined,
  withFollowedPagesLeadingTo
} from './added-page-join.js'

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

const kindOfClash = ({ mine, engineering }) => {
  if (engineering === undefined) return 'gone'
  if (mine === undefined) return 'designerRemoved'
  return 'bothChanged'
}

/**
 * A clash between the designer's value and engineering's at a place. Its kind
 * is `gone` where engineering removed what the designer changed,
 * `designerRemoved` where the designer removed what engineering changed, and
 * `bothChanged` where both changed it.
 *
 * @param {{ path: string[], mine: any, next: any }} args - `next` is engineering's value
 * @returns {{ where: string, path: string[], kind: 'bothChanged' | 'gone' | 'designerRemoved', mine: any, engineering: any }}
 */
export const clashOf = ({ path, mine, next }) => ({
  where: whereOf(path),
  path,
  kind: kindOfClash({ mine, engineering: next }),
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

const sameKey = (left, right) => String(left) === String(right)

const stepInto = (container, key, listName) => {
  const itemKey = KEYED_LISTS[listName]
  return Array.isArray(container) && itemKey
    ? container.find((item) => sameKey(item[itemKey], key))
    : container?.[key]
}

const valueAtPath = (root, path) =>
  path.reduce(
    (container, key, index) => stepInto(container, key, path[index - 1]),
    root
  )

const withValueAtPath = ({
  container,
  path: [key, ...rest],
  listName,
  value
}) => {
  const itemKey = KEYED_LISTS[listName]
  const isList =
    itemKey && (Array.isArray(container) || container === undefined)
  const writeInto = (current) =>
    rest.length === 0
      ? value
      : withValueAtPath({
          container: current,
          path: rest,
          listName: key,
          value
        })
  if (isList) {
    const items = container ?? []
    const index = items.findIndex((item) => sameKey(item[itemKey], key))
    if (index === -1) return [...items, writeInto(undefined)]
    return items.map((item, at) => (at === index ? writeInto(item) : item))
  }
  const map = isPlainMap(container) ? container : {}
  return { ...map, [key]: writeInto(map[key]) }
}

const isHeadingPath = (path) => path.length === 1 && path[0] === 'heading'

/**
 * The value at a clash's place in a page file: the heading, or a value in the
 * front matter reached key by key, a keyed list item by its key.
 *
 * @param {object} args
 * @param {string} args.text - A page file
 * @param {string[]} args.path - A clash's `path`
 * @returns {any} undefined when the page file has no value there
 */
export const pageFileValueAt = ({ text, path }) => {
  const { front, heading } = parsePageFile(text)
  return isHeadingPath(path) ? heading : valueAtPath(front, path)
}

/**
 * A page file with one value at a clash's place written, and every other
 * string as it was. A keyed list item the page file lacks is appended.
 *
 * @param {object} args
 * @param {string} args.text - A page file
 * @param {string[]} args.path - A clash's `path`
 * @param {any} args.value
 * @returns {string}
 */
export const withPageFileValueAt = ({ text, path, value }) => {
  const parts = parsePageFile(text)
  return pageFileText(
    isHeadingPath(path)
      ? { ...parts, heading: value }
      : {
          ...parts,
          front: withValueAtPath({ container: parts.front, path, value })
        }
  )
}

/**
 * The value at a clash's place in a `journey.yaml`.
 *
 * @param {object} args
 * @param {string} args.text - A `journey.yaml`
 * @param {string[]} args.path - A clash's `path`
 * @returns {any} undefined when the document has no value there
 */
export const journeyYamlValueAt = ({ text, path }) =>
  valueAtPath(yaml.load(text), path)

/**
 * A `journey.yaml` with one value at a clash's place written, and every other
 * string as it was. A keyed list item the document lacks is appended.
 *
 * @param {object} args
 * @param {string} args.text - A `journey.yaml`
 * @param {string[]} args.path - A clash's `path`
 * @param {any} args.value
 * @returns {string}
 */
export const withJourneyYamlValueAt = ({ text, path, value }) =>
  yaml.dump(withValueAtPath({ container: yaml.load(text), path, value }))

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
 * @returns {{ text: string | undefined, clashes: ReturnType<typeof clashOf>[] }}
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
 * @returns {{ text: string | undefined, clashes: ReturnType<typeof clashOf>[] }}
 */
export const mergeCustomTemplate = ({ base, next, mine }) =>
  mergeWholeTexts({ base, next, mine, path: ['view'] })

/**
 * Three-way merge of a journey's `journey.yaml`, string by string, with the
 * `pages` list keyed by `id` and the entries in the new snapshot's order. A
 * page only the designer added sits directly after the page it followed that
 * the new snapshot still has, and a page the designer added that follows no
 * such page sits after the new snapshot's entries. A page entry of
 * `keptPageIds` stays as the designer has it, with no clash.
 *
 * @param {{ base: string, next: string, mine: string, keptPageIds?: string[] }} args
 * @returns {{ text: string, clashes: ReturnType<typeof clashOf>[], joins: { pageId: string, followedPageId: string | undefined }[] }}
 *   `joins` lists each added page and the page it follows; empty where only
 *   one side changed the file
 */
export const mergeJourneyYaml = ({ base, next, mine, keptPageIds = [] }) => {
  const mergeDocuments = ({
    base: baseText,
    next: nextText,
    mine: mineText
  }) => {
    const [baseDocument, nextDocument, mineDocument] = [
      baseText,
      nextText,
      mineText
    ].map((text) => yaml.load(text))
    const joins = addedPageJoinsOf({
      base: baseDocument.pages ?? [],
      next: nextDocument.pages ?? [],
      mine: mineDocument.pages ?? []
    })
    const context = {
      clashes: [],
      keptWheres: keptPageIds.map((id) => whereOf(['pages', id]))
    }
    const mineAsBaseLeadsToAdded = mineDocument.pages
      ? {
          ...mineDocument,
          pages: withFollowedPagesLeadingTo({
            mine: mineDocument.pages,
            base: baseDocument.pages ?? [],
            joins
          })
        }
      : mineDocument
    const merged = mergeEntries({
      path: [],
      base: baseDocument,
      next: nextDocument,
      mine: mineAsBaseLeadsToAdded,
      context
    })
    const joined = merged.pages
      ? {
          ...merged,
          pages: withAddedPagesJoined({ pages: merged.pages, joins })
        }
      : merged
    if (joined.pages) {
      danglingAddedNextsOf({ pages: joined.pages, joins }).forEach(
        ({ path, next: addedNext }) =>
          context.clashes.push(
            clashOf({ path, mine: addedNext, next: undefined })
          )
      )
    }
    return {
      text: yaml.dump(joined),
      clashes: context.clashes,
      joins: joins.map(({ pageId, followedPageId }) => ({
        pageId,
        followedPageId
      }))
    }
  }
  if (keptPageIds.length > 0) return mergeDocuments({ base, next, mine })
  return {
    joins: [],
    ...mergeWholeTexts({
      base,
      next,
      mine,
      path: ['journey.yaml'],
      mergeAllPresent: mergeDocuments
    })
  }
}
