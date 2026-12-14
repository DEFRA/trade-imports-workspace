import { isDeepStrictEqual } from 'node:util'

const isLeaf = (value) =>
  value === null ||
  typeof value !== 'object' ||
  Object.hasOwn(value, 'nunjucks')

const leavesOf = (value, path = '') => {
  if (isLeaf(value)) return [[path, value]]
  return Object.entries(value).flatMap(([key, child]) =>
    leavesOf(child, path ? `${path}.${key}` : key)
  )
}

const wordChangesOf = (baseWords, nextWords) => {
  const base = new Map(leavesOf(baseWords))
  const next = new Map(leavesOf(nextWords))
  const reworded = [...next]
    .filter(
      ([key, now]) => base.has(key) && !isDeepStrictEqual(base.get(key), now)
    )
    .map(([key, now]) => ({ key, change: 'reworded', was: base.get(key), now }))
  const added = [...next]
    .filter(([key]) => !base.has(key))
    .map(([key, now]) => ({ key, change: 'added', now }))
  const removed = [...base]
    .filter(([key]) => !next.has(key))
    .map(([key, was]) => ({ key, change: 'removed', was }))
  return [...reworded, ...added, ...removed]
}

const fieldsByName = (exported) =>
  new Map(exported.fields.map((field) => [field.name, field]))

const optionsByValue = (field) =>
  new Map((field.options ?? []).map((option) => [option.value, option]))

const optionChangesOf = (name, baseField, nextField) => {
  const base = optionsByValue(baseField)
  const next = optionsByValue(nextField)
  return [
    ...[...next.values()]
      .filter(({ value }) => !base.has(value))
      .map(({ value, label }) => ({
        change: 'option-added',
        field: name,
        value,
        label
      })),
    ...[...base.values()]
      .filter(({ value }) => !next.has(value))
      .map(({ value, label }) => ({
        change: 'option-removed',
        field: name,
        value,
        label
      })),
    ...[...next.values()]
      .filter(
        ({ value, label }) => base.has(value) && base.get(value).label !== label
      )
      .map(({ value, label }) => ({
        change: 'option-relabelled',
        field: name,
        value,
        was: base.get(value).label,
        now: label
      }))
  ]
}

const flagChangesOf = (name, baseField, nextField) =>
  ['mandatory', 'gateRead']
    .filter((flag) => baseField[flag] !== nextField[flag])
    .map((flag) => ({
      change: `field-${flag === 'gateRead' ? 'gate-read' : flag}-changed`,
      field: name,
      was: baseField[flag],
      now: nextField[flag]
    }))

const sharedFieldChangesOf = (base, next) =>
  [...fieldsByName(next)]
    .filter(([name]) => fieldsByName(base).has(name))
    .flatMap(([name, nextField]) => {
      const baseField = fieldsByName(base).get(name)
      return [
        ...flagChangesOf(name, baseField, nextField),
        ...optionChangesOf(name, baseField, nextField)
      ]
    })

const fieldMembershipChangesOf = (base, next) => [
  ...[...fieldsByName(next).keys()]
    .filter((name) => !fieldsByName(base).has(name))
    .map((name) => ({ change: 'field-added', field: name })),
  ...[...fieldsByName(base).keys()]
    .filter((name) => !fieldsByName(next).has(name))
    .map((name) => ({ change: 'field-removed', field: name }))
]

const pageChangesOf = (base, next) => [
  ...(base.kind === next.kind
    ? []
    : [{ change: 'kind-changed', was: base.kind, now: next.kind }]),
  ...(base.heading === next.heading
    ? []
    : [{ change: 'heading-changed', was: base.heading, now: next.heading }]),
  ...(isDeepStrictEqual(base.submitControls, next.submitControls)
    ? []
    : [{ change: 'submit-controls-changed' }])
]

const SHAPE_CHANGES_ENGINEERING_BUILT = [
  'field-added',
  'field-removed',
  'option-added',
  'option-removed'
]

/**
 * What changed in a real page between the export a page was taken from and
 * the export at the new pin: its words, its shape (kind, heading, fields,
 * options, submit controls) and whether its template changed.
 *
 * @param {object} base - The export the page was taken from
 * @param {object} next - The export at the new pin
 * @returns {{ words: object[], shape: object[], templateChanged: boolean, changesWhatTheRealPageAsks: boolean }}
 */
export const diffExports = (base, next) => {
  const words = wordChangesOf(base.words, next.words)
  const shape = [
    ...pageChangesOf(base, next),
    ...fieldMembershipChangesOf(base, next),
    ...sharedFieldChangesOf(base, next)
  ]
  const templateChanged = base.templateHash !== next.templateHash
  return {
    words,
    shape,
    templateChanged,
    changesWhatTheRealPageAsks:
      templateChanged ||
      shape.some(({ change }) =>
        SHAPE_CHANGES_ENGINEERING_BUILT.includes(change)
      )
  }
}
