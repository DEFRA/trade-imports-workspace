import { answerKeyOf, normalisedText } from './answer-forms.js'
import { entryValueAt } from './reference-entries.js'
import { SURROUNDING_SPACE, textNodesOf } from './text-nodes.js'

const ENTRY_VARIABLE = 'entry'

const shownTextNodesOf = (item) =>
  textNodesOf(item[0]).filter((node) => node.data.trim() !== '')

const shownTextsOf = (item) =>
  shownTextNodesOf(item).map((node) => normalisedText(node.data))

const elementsOf = (item) => item.find('*').addBack().toArray()

const attributesOf = (item) =>
  elementsOf(item).flatMap((element, elementIndex) =>
    Object.entries(element.attribs ?? {})
      .filter(([, value]) => value !== '')
      .map(([name, value]) => ({ elementIndex, name, value }))
  )

const propertiesOf = (entry, parentPath = []) =>
  Object.entries(entry).flatMap(([key, value]) => {
    if (value !== null && typeof value === 'object') {
      return Array.isArray(value)
        ? []
        : propertiesOf(value, [...parentPath, key])
    }
    return [{ path: [...parentPath, key].join('.'), value: String(value) }]
  })

const attributeKeyOf = ({ elementIndex, name }) => `${elementIndex}:${name}`

const attributeOf = ({ attributes, key }) =>
  attributes.find((attribute) => attributeKeyOf(attribute) === key)?.value

const hasVaryingAttributeNotListBacked = ({
  itemAttributes,
  attributePaths
}) => {
  const listBackedKeys = new Set(attributePaths.map(attributeKeyOf))
  const keys = new Set(itemAttributes.flat().map(attributeKeyOf))
  return [...keys]
    .filter((key) => !listBackedKeys.has(key))
    .some((key) => {
      const [first, ...rest] = itemAttributes.map((attributes) =>
        attributeOf({ attributes, key })
      )
      return rest.some((value) => value !== first)
    })
}

const commonPathOf = ({ entries, valueOfItem }) =>
  propertiesOf(entries[0]).find(({ path }) =>
    entries.every((entry, index) => {
      const value = entryValueAt(entry, path)
      return (
        value !== null &&
        typeof value !== 'object' &&
        normalisedText(String(value)) === valueOfItem(index)
      )
    })
  )?.path

const windowMatchOf = ({ items, entries }) => {
  const itemTexts = items.map(shownTextsOf)
  const textCount = itemTexts[0].length
  if (
    textCount === 0 ||
    itemTexts.some((texts) => texts.length !== textCount)
  ) {
    return undefined
  }
  const textPaths = Array.from({ length: textCount }, (_, textIndex) =>
    commonPathOf({
      entries,
      valueOfItem: (index) => itemTexts[index][textIndex]
    })
  )
  if (textPaths.some((path) => path === undefined)) return undefined
  const itemAttributes = items.map(attributesOf)
  const attributePaths = itemAttributes[0].flatMap(
    ({ elementIndex, name, value }) => {
      const path = commonPathOf({
        entries,
        valueOfItem: (index) =>
          itemAttributes[index].find(
            (attribute) =>
              attribute.elementIndex === elementIndex && attribute.name === name
          )?.value
      })
      return path && String(entryValueAt(entries[0], path)) === value
        ? [{ elementIndex, name, path }]
        : []
    }
  )
  return {
    textPaths,
    attributePaths,
    hasAttributeNotListBacked: hasVaryingAttributeNotListBacked({
      itemAttributes,
      attributePaths
    })
  }
}

const matchOfList = ({ items, listName, entries }) => {
  const lastStart = items.length - entries.length
  for (let start = 0; start <= lastStart; start += 1) {
    const window = items.slice(start, start + entries.length)
    const match = windowMatchOf({ items: window, entries })
    if (match) return { listName, start, count: entries.length, ...match }
  }
  return undefined
}

const isPartOfList = ({ items, entries }) => {
  if (items.length >= entries.length) return false
  const shownFirsts = items.map((item) => shownTextsOf(item)[0])
  return (
    shownFirsts.every((text) => text !== undefined) &&
    propertiesOf(entries[0]).some(({ path }) =>
      shownFirsts.every((text) =>
        entries.some(
          (entry) => normalisedText(String(entryValueAt(entry, path))) === text
        )
      )
    )
  )
}

const controlOf = ({ $, container, group, items, match }) => {
  if (!group.control) return undefined
  const controlElement =
    group.control === 'select' ? container : items[match.start].find('input')[0]
  const valueAttribute = match.attributePaths.find(
    ({ name }) => name === 'value'
  )
  const field = $(controlElement).attr('name')
  if (!field || !valueAttribute) return undefined
  return {
    field,
    answerKey: answerKeyOf(field),
    list: match.listName,
    valueProperty: valueAttribute.path,
    labelProperty: match.textPaths[0]
  }
}

const nonEmptyListsOf = (lists) =>
  Object.entries(lists).filter(
    ([, entries]) => Array.isArray(entries) && entries.length > 0
  )

const groupMatchIn = ({ $, container, group, lists }) => {
  const items = $(container)
    .children(group.items)
    .toArray()
    .map((element) => $(element))
  if (items.length === 0) return undefined
  const match = nonEmptyListsOf(lists)
    .map(([listName, entries]) => matchOfList({ items, listName, entries }))
    .find((found) => found !== undefined)
  if (match?.hasAttributeNotListBacked) {
    return { partial: { listName: match.listName } }
  }
  if (match) {
    const { hasAttributeNotListBacked, ...listMatch } = match
    return {
      matched: {
        ...listMatch,
        items,
        field: controlOf({ $, container, group, items, match })
      }
    }
  }
  const partialList = nonEmptyListsOf(lists).find(([, entries]) =>
    isPartOfList({ items, entries })
  )
  return partialList ? { partial: { listName: partialList[0] } } : undefined
}

const matchedAndPartialGroupsIn = ({ $, main, lists }) => {
  const groups = [
    { container: 'select', items: 'option', control: 'select' },
    {
      container: '.govuk-radios',
      items: '.govuk-radios__item',
      control: 'input'
    },
    {
      container: '.govuk-checkboxes',
      items: '.govuk-checkboxes__item',
      control: 'input'
    },
    { container: 'tbody', items: 'tr' },
    { container: '.govuk-summary-list', items: '.govuk-summary-list__row' },
    { container: 'ul, ol', items: 'li' }
  ]
  const groupMatches = groups
    .flatMap((group) =>
      main
        .find(group.container)
        .toArray()
        .map((container) => groupMatchIn({ $, container, group, lists }))
    )
    .filter((groupMatch) => groupMatch !== undefined)
  return {
    matched: groupMatches.flatMap(({ matched }) => matched ?? []),
    partial: groupMatches.flatMap(({ partial }) => partial ?? [])
  }
}

/**
 * The groups of repeated elements in a rendered page that show a whole
 * reference list, and the names of the lists other groups show part of. A
 * group matches a list when, after any items before or after the entries,
 * its items are every entry of the list in the list's order and each item
 * shows the same property of its entry as the others do. A matched group in
 * a named form control carries that control as a list-backed field.
 *
 * @param {object} args
 * @param {{$: Function, main: object}} args.rendered
 * @param {Record<string, object[]>} args.lists - Each reference list by name
 * @returns {{matched: object[], partial: Array<{listName: string}>}}
 */
export const referenceListGroupsOf = ({ rendered: { $, main }, lists }) =>
  matchedAndPartialGroupsIn({ $, main, lists })

/**
 * The list-backed fields of the matched groups, each with the page it is on.
 *
 * @param {object[]} matched
 * @param {string} pageId
 * @returns {Array<{pageId: string, field: string, answerKey: string, list: string, valueProperty: string, labelProperty: string}>}
 */
export const listBackedFieldsOf = (matched, pageId) =>
  matched
    .filter(({ field }) => field !== undefined)
    .map(({ field }) => ({ pageId, ...field }))

const referenceOf = (path) => `{{ ${ENTRY_VARIABLE}.${path} }}`

const loopedItemOf = ({ group, $ }) => {
  const [first, ...rest] = group.items.slice(
    group.start,
    group.start + group.count
  )
  const keptNodes = new Set()
  shownTextNodesOf(first).forEach((node, index) => {
    const [, leading, , trailing] = SURROUNDING_SPACE.exec(node.data)
    node.data = `${leading}${referenceOf(group.textPaths[index])}${trailing}`
    keptNodes.add(node)
  })
  const elements = elementsOf(first)
  group.attributePaths.forEach(({ elementIndex, name, path }) =>
    $(elements[elementIndex]).attr(name, referenceOf(path))
  )
  rest.forEach((item) => item.remove())
  first.before(
    `{% for ${ENTRY_VARIABLE} in journey.id | snapshotList('${group.listName}') %}`
  )
  first.after('{% endfor %}')
  keptNodes.add(first[0].prev)
  keptNodes.add(first[0].next)
  return keptNodes
}

/**
 * Rewrites each matched group as one item looped over the journey's list.
 *
 * @param {object} args
 * @param {Function} args.$
 * @param {object[]} args.matched
 * @returns {Set<object>} The text nodes of the loops, which hold no page text
 */
export const rewriteListGroups = ({ $, matched }) =>
  new Set(matched.flatMap((group) => [...loopedItemOf({ group, $ })]))
