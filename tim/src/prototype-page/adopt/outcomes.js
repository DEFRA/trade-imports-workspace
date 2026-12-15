import { TimError } from '../../errors.js'
import { placeholdersFor } from '../placeholders.js'
import { explainMatch, pairOptions } from './matching.js'

const NOT_RENDERED = 'not-rendered'

const fieldsAfterAdopting = ({ exported, pairs }) => {
  const pairedNames = pairs.map(({ real }) => real.name)
  return exported.fields.map((field) =>
    field.kind !== NOT_RENDERED && !pairedNames.includes(field.name)
      ? { ...field, kind: NOT_RENDERED }
      : field
  )
}

const placeholdersAfterAdopting = ({ exported, pairs }) =>
  placeholdersFor(fieldsAfterAdopting({ exported, pairs }))

const isRefusal = (error) =>
  error instanceof TimError && error.code === 'REFUSED'

const notCarriedOf = (page) => ({
  rules: Boolean(page.next),
  links: (page.links ?? []).map(({ goto }) => goto)
})

const baseRow = (page) => ({
  page: page.id,
  heading: page.heading,
  outcome: null,
  realPage: null,
  why: null,
  renames: {},
  kitOnly: [],
  unpairedOptions: [],
  optionValues: {},
  placeholders: {},
  after: null,
  reason: null,
  template: page.template,
  notCarried: notCarriedOf(page)
})

const needsPerson = (page, reason) => ({
  ...baseRow(page),
  outcome: 'needs-person',
  reason
})

const renamesOf = (pairs) =>
  Object.fromEntries(
    pairs
      .filter(({ control, real }) => control.name !== real.name)
      .map(({ control, real }) => [control.name, real.name])
  )

const optionRowOf = ({ page, pairs }) => {
  if (pairs.length !== 1 || page.options.length === 0) return {}
  const { values, unpaired } = pairOptions({
    designerOptions: page.options,
    realOptions: pairs[0].real.options ?? []
  })
  return { optionValues: values, unpairedOptions: unpaired }
}

const refusalOfMatchedPage = ({
  page,
  realId,
  pairs,
  takenIds,
  isLiveData
}) => {
  if (takenIds.has(realId)) {
    return `${realId} is already taken in this overlay. Let it go first with tim prototype let-go`
  }
  if (isLiveData && page.type !== 'custom') {
    return `${realId} shows the participant's own answers, so it must be a custom page, and this page is a ${page.type} page`
  }
  const renamedInTemplate =
    page.type === 'custom' &&
    pairs.find(({ control, real }) => control.name !== real.name)
  if (renamedInTemplate) {
    return `its template names ${renamedInTemplate.control.name}, which pairs with the real field ${renamedInTemplate.real.name}. Change the template to use the real name`
  }
  return null
}

const takenRow = ({ page, match, why, placeholders }) => {
  const { realId, pairs } = match
  const pairedNames = pairs.map(({ control }) => control.name)
  return {
    ...baseRow(page),
    outcome: 'taken',
    realPage: realId,
    why,
    renames: renamesOf(pairs),
    kitOnly: page.controls
      .map(({ name }) => name)
      .filter((name) => !pairedNames.includes(name)),
    ...optionRowOf({ page, pairs }),
    placeholders
  }
}

const matchedRow = ({ page, match, realExported, takenIds, isLiveData }) => {
  const { realId, pairs } = match
  const why = explainMatch(match)
  const refusal = refusalOfMatchedPage({
    page,
    realId,
    pairs,
    takenIds,
    isLiveData
  })
  if (refusal) return { ...needsPerson(page, refusal), realPage: realId, why }
  if (!page.changedSincePort) {
    return { ...baseRow(page), outcome: 'real', realPage: realId, why }
  }
  try {
    return takenRow({
      page,
      match,
      why,
      placeholders: placeholdersAfterAdopting({ exported: realExported, pairs })
    })
  } catch (error) {
    if (!isRefusal(error)) throw error
    return { ...needsPerson(page, error.message), realPage: realId, why }
  }
}

const placeAfter = (previous) => {
  if (previous?.outcome === 'new') return previous.page
  if (previous?.outcome === 'taken' || previous?.outcome === 'real') {
    return previous.realPage
  }
  return null
}

const refusalOfNewPage = ({ page, after, previous, takenIdentifiers }) => {
  if (after === null) {
    return previous
      ? `the page before it, ${previous.page}, needs a person, so there is no real page for it to follow`
      : 'it is the first page, so there is no real page for it to follow'
  }
  if (takenIdentifiers.has(page.id)) {
    return `its id ${page.id} is the id or slug of a real page, or of a page already in the overlay`
  }
  return null
}

const newRow = ({ page, previous, takenIdentifiers }) => {
  const after = placeAfter(previous)
  const refusal = refusalOfNewPage({ page, after, previous, takenIdentifiers })
  if (refusal) return needsPerson(page, refusal)
  return {
    ...baseRow(page),
    outcome: 'new',
    why: 'no real page matches it',
    kitOnly: page.controls.map(({ name }) => name),
    after
  }
}

const rowOf = ({ page, matchResult, previous, context }) => {
  if (matchResult.status === 'ambiguous') {
    return needsPerson(
      page,
      `it could be ${matchResult.candidates.join(' or ')}, so a person decides which`
    )
  }
  if (matchResult.status === 'unmatched') {
    return newRow({
      page,
      previous,
      takenIdentifiers: context.takenIdentifiers
    })
  }
  const { realId } = matchResult.match
  return matchedRow({
    page,
    match: matchResult.match,
    realExported: context.realPages.get(realId),
    takenIds: context.takenIds,
    isLiveData: context.isLiveData(realId)
  })
}

const withLinksToNewPagesCarried = (rows) => {
  const newPageIds = rows
    .filter(({ outcome }) => outcome === 'new')
    .map(({ page }) => page)
  return rows.map((row) => ({
    ...row,
    notCarried: {
      ...row.notCarried,
      links: row.notCarried.links.filter((goto) => !newPageIds.includes(goto))
    }
  }))
}

/**
 * What happens to each page of the content journey, in journey order:
 * `taken` (a taken page that keeps the designer's words), `real` (back to
 * the real page, nothing written), `new` (a new page after the page before
 * it), or `needs-person` with the reason.
 *
 * @param {object} args
 * @param {object[]} args.contentPages - The pages the prototype read, in journey order
 * @param {object[]} args.matches - `matchPages` results, one per content page
 * @param {Map<string, object>} args.realPages - Each real page's export, by id
 * @param {Set<string>} args.takenIds - Real pages already taken in the overlay
 * @param {Set<string>} args.takenIdentifiers - Real page ids and slugs, and ids already in the overlay's journey.yaml
 * @param {(realId: string) => boolean} args.isLiveData
 */
export const decideRows = ({
  contentPages,
  matches,
  realPages,
  takenIds,
  takenIdentifiers,
  isLiveData
}) =>
  withLinksToNewPagesCarried(
    contentPages.reduce(
      (rows, page, index) => [
        ...rows,
        rowOf({
          page,
          matchResult: matches[index],
          previous: rows.at(-1),
          context: { realPages, takenIds, takenIdentifiers, isLiveData }
        })
      ],
      []
    )
  )
