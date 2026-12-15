import { pageFileText, parsePageFile } from '../page-merge.js'

const renamedOf = (renames, name) => renames[name] ?? name

const optionWithRealValue = (option, optionValues) => ({
  ...option,
  value: optionValues[option.value] ?? option.value
})

const frontWithRealNames = ({ front, renames, optionValues }) => ({
  ...front,
  ...(front.field !== undefined && { field: renamedOf(renames, front.field) }),
  ...(front.fields && {
    fields: front.fields.map((field) => ({
      ...field,
      name: renamedOf(renames, field.name)
    }))
  }),
  ...(front.options && {
    options: front.options.map((option) =>
      optionWithRealValue(option, optionValues)
    )
  })
})

/**
 * The designer's page file with each paired field named as the real page
 * names it and each paired option holding the real option's value. The
 * heading, hints, labels, button and body stay as the designer wrote them. A
 * file with nothing to rename comes back unchanged.
 *
 * @param {object} args
 * @param {string} args.text - The designer's page file
 * @param {Record<string, string>} args.renames - Designer field name to real field name
 * @param {Record<string, string>} args.optionValues - Designer option value to real option value
 * @returns {string}
 */
export const adoptedPageFile = ({ text, renames, optionValues }) => {
  const hasChange =
    Object.keys(renames).length > 0 ||
    Object.entries(optionValues).some(([from, to]) => from !== to)
  if (!hasChange) return text
  const { front, heading, rest } = parsePageFile(text)
  return pageFileText({
    front: frontWithRealNames({ front, renames, optionValues }),
    heading,
    rest
  })
}

const RULE_KEYS = ['next', 'back', 'guard']

/** The links of a custom page that go to a page this adoption writes. */
export const carriedLinksOf = ({ links = [], writtenPageIds }) =>
  links.filter(({ goto }) => writtenPageIds.includes(goto))

const withoutRules = (entry) =>
  Object.fromEntries(
    Object.entries(entry).filter(([key]) => !RULE_KEYS.includes(key))
  )

const FORM_TYPE = 'form'
const CUSTOM_TYPE = 'custom'

const entryShapeOf = ({ page, overlayId, pageId, fieldName, links }) => {
  if (page.type === CUSTOM_TYPE) {
    return { template: `${overlayId}/views/${pageId}`, links }
  }
  if (page.type === FORM_TYPE) return { sessionKey: `${pageId}Answers` }
  return fieldName === undefined ? {} : { field: fieldName }
}

/**
 * The overlay's journey.yaml entry for a content page that takes a real
 * page: the designer's type, the real field name, any stated placeholders,
 * and for a custom page its template and the links that go to pages this
 * adoption writes.
 */
export const takenEntryOf = ({
  page,
  realId,
  overlayId,
  realFieldName,
  placeholders,
  writtenPageIds
}) => ({
  id: realId,
  type: page.type,
  ...entryShapeOf({
    page,
    overlayId,
    pageId: realId,
    fieldName: realFieldName ?? page.controls[0]?.name,
    links: carriedLinksOf({ links: page.links, writtenPageIds })
  }),
  ...(Object.keys(placeholders).length > 0 && { placeholders })
})

/**
 * The overlay's journey.yaml entry for a new page: the content journey's
 * own entry without its rules, the template of a custom page moved to the
 * overlay, and the page it follows.
 */
export const newEntryOf = ({ page, overlayId, after, writtenPageIds }) => {
  const entry = withoutRules(page.entry)
  return {
    ...entry,
    ...(page.type === CUSTOM_TYPE && {
      template: `${overlayId}/views/${page.id}`,
      links: carriedLinksOf({ links: page.links, writtenPageIds })
    }),
    after
  }
}
