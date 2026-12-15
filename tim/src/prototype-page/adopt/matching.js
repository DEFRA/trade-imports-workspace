const FAMILY_OF_KIND = {
  radios: 'radios',
  checkboxes: 'checkboxes',
  select: 'select',
  input: 'text',
  text: 'text',
  number: 'text',
  email: 'text',
  tel: 'text',
  password: 'text',
  textarea: 'textarea',
  date: 'date',
  'date-picker': 'date',
  'date-parts': 'date'
}

export const headingKey = (heading) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()

export const nameKey = (name) => name.toLowerCase().replace(/[-_]/g, '')

const optionKey = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '')

const familyOf = (kind) => FAMILY_OF_KIND[kind] ?? kind

const pairByName = ({ control, realFields }) => {
  const real = realFields.find(
    (field) => nameKey(field.name) === nameKey(control.name)
  )
  return real ? [{ control, real, by: 'name' }] : []
}

/**
 * The content page's controls paired with the real page's shown fields: by
 * normalised name, or, when each page has exactly one control, by the
 * family of control.
 *
 * @param {{ controls: {name: string, kind: string|null}[], realFields: {name: string, kind: string}[] }} args
 * @returns {{ control: object, real: object, by: 'name'|'family' }[]}
 */
export const pairFields = ({ controls, realFields }) => {
  const byName = controls.flatMap((control) =>
    pairByName({ control, realFields })
  )
  const [onlyControl] = controls
  const [onlyField] = realFields
  const isSameFamily =
    controls.length === 1 &&
    realFields.length === 1 &&
    familyOf(onlyControl.kind) === familyOf(onlyField.kind)
  if (byName.length === 0 && isSameFamily) {
    return [{ control: onlyControl, real: onlyField, by: 'family' }]
  }
  return byName
}

/**
 * The designer's options paired with the real field's options, by value or
 * label once lower-cased and stripped of punctuation. `values` maps each
 * paired designer value to the real value; `unpaired` lists the designer
 * values the real field does not offer.
 */
export const pairOptions = ({ designerOptions, realOptions }) => {
  const realKeysOf = ({ value, label }) => [
    optionKey(String(value)),
    optionKey(label ?? '')
  ]
  const pairOf = (designer) => {
    const designerKeys = [optionKey(designer.value), optionKey(designer.label)]
    return realOptions.find((real) =>
      realKeysOf(real).some((key) => key && designerKeys.includes(key))
    )
  }
  const pairs = designerOptions.map((designer) => [designer, pairOf(designer)])
  return {
    values: Object.fromEntries(
      pairs
        .filter(([, real]) => real)
        .map(([designer, real]) => [designer.value, String(real.value)])
    ),
    unpaired: pairs
      .filter(([, real]) => !real)
      .map(([designer]) => designer.value)
  }
}

const matchOf = ({ content, real }) => {
  const pairs = pairFields({
    controls: content.controls,
    realFields: real.fields
  })
  const isHeadingEqual =
    headingKey(content.heading) === headingKey(real.heading)
  const isCandidate = isHeadingEqual
    ? pairs.length > 0 ||
      (content.controls.length === 0 && real.fields.length === 0)
    : content.controls.length > 0 &&
      content.controls.every((control) =>
        pairs.some((pair) => pair.control === control && pair.by === 'name')
      )
  return isCandidate ? { realId: real.id, pairs, isHeadingEqual } : null
}

const candidatesOf = ({ content, realPages }) =>
  realPages.flatMap((real) => matchOf({ content, real }) ?? [])

/**
 * Matches each content page to the real page it is, by heading and fields.
 * A page is matched with exactly one candidate that no other content page
 * has as its only candidate, ambiguous with several candidates or a
 * candidate another page also has as its only one, and unmatched with none.
 *
 * @param {{ contentPages: object[], realPages: {id: string, heading: string, fields: object[]}[] }} args
 * @returns {{ contentId: string, status: 'matched'|'ambiguous'|'unmatched', candidates: string[], match?: object }[]}
 */
export const matchPages = ({ contentPages, realPages }) => {
  const candidates = contentPages.map((content) =>
    candidatesOf({ content, realPages })
  )
  const onlyCandidateIds = candidates
    .filter((list) => list.length === 1)
    .map(([only]) => only.realId)
  const isShared = (realId) =>
    onlyCandidateIds.filter((id) => id === realId).length > 1
  return contentPages.map((content, index) => {
    const list = candidates[index]
    const ids = list.map(({ realId }) => realId)
    if (list.length === 0) {
      return { contentId: content.id, status: 'unmatched', candidates: [] }
    }
    if (list.length > 1 || isShared(list[0].realId)) {
      return { contentId: content.id, status: 'ambiguous', candidates: ids }
    }
    return {
      contentId: content.id,
      status: 'matched',
      candidates: ids,
      match: list[0]
    }
  })
}

/** In plain words, why a content page matched a real page. */
export const explainMatch = ({ realId, pairs, isHeadingEqual }) => {
  const heading = isHeadingEqual
    ? 'the headings are the same'
    : 'the headings differ but every field pairs by name'
  const fields = pairs.length
    ? `; ${pairs
        .map(
          ({ control, real, by }) =>
            `${control.name} pairs with ${real.name} by ${by}`
        )
        .join(', ')}`
    : '; neither page asks a question'
  return `${realId}: ${heading}${fields}`
}
