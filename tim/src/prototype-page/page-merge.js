import { isDeepStrictEqual } from 'node:util'
import * as yaml from 'js-yaml'
import { customTemplateOf } from './page-files.js'

const PAGE_FILE = /^---\n([\s\S]*?)\n---\n\n?([\s\S]*)$/
const KEYED_LISTS = { options: 'value', fields: 'name' }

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

const mergeValue = ({ where, base, next, mine, clashes }) => {
  if (isDeepStrictEqual(mine, base)) return next
  if (isDeepStrictEqual(next, base) || isDeepStrictEqual(next, mine)) {
    return mine
  }
  clashes.push({ where, mine, engineering: next })
  return mine
}

const mergeList = ({ where, key, base, next, mine, clashes }) => {
  const byKey = (list = []) => new Map(list.map((item) => [item[key], item]))
  const [baseItems, nextItems, mineItems] = [base, next, mine].map(byKey)
  const keys = [
    ...new Set([...mineItems.keys(), ...nextItems.keys(), ...baseItems.keys()])
  ]
  return keys
    .map((itemKey) =>
      mergeValue({
        where: `${where} ${itemKey}`,
        base: baseItems.get(itemKey),
        next: nextItems.get(itemKey),
        mine: mineItems.get(itemKey),
        clashes
      })
    )
    .filter((item) => item !== undefined)
}

const mergeFront = ({ base, next, mine, clashes }) => {
  const keys = [
    ...new Set([
      ...Object.keys(mine),
      ...Object.keys(next),
      ...Object.keys(base)
    ])
  ]
  const merged = keys.map((key) => {
    const values = { base: base[key], next: next[key], mine: mine[key] }
    return [
      key,
      KEYED_LISTS[key]
        ? mergeList({ where: key, key: KEYED_LISTS[key], clashes, ...values })
        : mergeValue({ where: key, clashes, ...values })
    ]
  })
  return Object.fromEntries(merged.filter(([, value]) => value !== undefined))
}

/**
 * Three-way merge, key by key, of a taken page's page file. `base` and
 * `next` are the page files written from the old and the new export, and
 * `mine` is the designer's page file now. Where only engineering changed a
 * key the new value is taken, where only the designer changed it the
 * designer's is kept, and where both changed it the designer's is kept and
 * the clash is returned.
 *
 * @param {{ base: string, next: string, mine: string }} files
 * @returns {{ text: string, clashes: { where: string, mine: any, engineering: any }[] }}
 */
export const mergePageFile = ({ base, next, mine }) => {
  if (base === next) return { text: mine, clashes: [] }
  const [baseParts, nextParts, mineParts] = [base, next, mine].map(
    parsePageFile
  )
  const clashes = []
  const front = mergeFront({
    base: baseParts.front,
    next: nextParts.front,
    mine: mineParts.front,
    clashes
  })
  const heading = mergeValue({
    where: 'heading',
    base: baseParts.heading,
    next: nextParts.heading,
    mine: mineParts.heading,
    clashes
  })
  const text = pageFileText({ front, heading, rest: mineParts.rest })
  return { text, clashes }
}

/**
 * The designer's custom template merged onto a new export. A template still as
 * written from the old export is rewritten from the new one. A template the
 * designer changed is kept, and needs a person when the new export would
 * write a different one.
 *
 * @returns {{ template: string, needsPerson: boolean }}
 */
export const mergeCustomTemplate = ({ baseExport, nextExport, mine }) => {
  const base = customTemplateOf(baseExport)
  const next = customTemplateOf(nextExport)
  if (mine === base) return { template: next, needsPerson: false }
  return { template: mine, needsPerson: next !== base }
}
