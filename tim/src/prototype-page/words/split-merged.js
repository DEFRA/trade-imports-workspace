import { parsePageFile } from '../page-merge.js'
import { fieldNameOf, macroCallsIn } from './macro-calls.js'

const unique = (names) => [...new Set(names)]

/**
 * The names of the form fields a page file and template ask for.
 *
 * @param {{ pageFile: string, template?: string }} files
 * @returns {string[]}
 */
export const fieldNamesOf = ({ pageFile, template = '' }) => {
  const { front } = parsePageFile(pageFile)
  return unique([
    ...(front.field ? [front.field] : []),
    ...(front.fields ?? []).map(({ name }) => name),
    ...macroCallsIn(template)
      .map(({ args }) => fieldNameOf(args))
      .filter(Boolean)
  ])
}

const splitEntriesOf = ({ page, droppedFields, newPages }) =>
  droppedFields.flatMap((field) =>
    newPages
      .filter(({ fields }) => fields.includes(field))
      .map(({ pageId }) => ({
        page,
        reason: 'split',
        field,
        otherPage: pageId
      }))
  )

const mergedEntriesOf = ({ page, addedFields, takenPages }) =>
  addedFields.flatMap((field) =>
    takenPages
      .filter(
        ({ pageId, baseFields }) =>
          pageId !== page && baseFields.includes(field)
      )
      .map(({ pageId }) => ({
        page,
        reason: 'merged',
        field,
        otherPage: pageId
      }))
  )

/**
 * The taken pages a release split or merged, found from field names.
 *
 * A taken page is split when it dropped a field its base record has and a new
 * page asks for that field. It is merged when it asks for a field that
 * another taken page's base record has and its own does not.
 *
 * @param {object} args
 * @param {{ pageId: string, baseFields: string[], nowFields: string[] }[]} args.takenPages
 * @param {{ pageId: string, fields: string[] }[]} args.newPages - Pages the overlay adds
 * @returns {{ page: string, reason: 'split' | 'merged', field: string, otherPage: string }[]}
 */
export const splitAndMergedPagesOf = ({ takenPages, newPages }) =>
  takenPages.flatMap(({ pageId, baseFields, nowFields }) => [
    ...splitEntriesOf({
      page: pageId,
      droppedFields: baseFields.filter((field) => !nowFields.includes(field)),
      newPages
    }),
    ...mergedEntriesOf({
      page: pageId,
      addedFields: nowFields.filter((field) => !baseFields.includes(field)),
      takenPages
    })
  ])
