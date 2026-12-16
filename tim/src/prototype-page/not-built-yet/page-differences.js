import { copyLeafPathOf, isSameLocation, whereOf } from '../snapshot/record.js'
import { changedStringsOf } from '../words/changed-strings.js'
import { fieldsAskedOf } from '../words/fields-asked.js'

const withoutNames = (fields, others) =>
  fields.filter(({ name }) => !others.some((other) => other.name === name))

const withoutValues = (options, others) =>
  options.filter((value) => !others.includes(value))

const fieldItemsOf = ({ baseFields, nowFields }) => [
  ...withoutNames(nowFields, baseFields).map(({ name }) => ({
    kind: 'new-field',
    field: name
  })),
  ...withoutNames(baseFields, nowFields).map(({ name }) => ({
    kind: 'removed-field',
    field: name,
    needsCheck: true
  }))
]

const optionItemsOf = ({ baseFields, nowFields }) =>
  nowFields.flatMap(({ name, options }) => {
    const baseOptions = baseFields.find((field) => field.name === name)?.options
    if (!baseOptions) return []
    return [
      ...withoutValues(options, baseOptions).map((value) => ({
        kind: 'new-option',
        field: name,
        option: value
      })),
      ...withoutValues(baseOptions, options).map((value) => ({
        kind: 'removed-option',
        field: name,
        option: value
      }))
    ]
  })

const stringItemOf = ({ location, from, to, strings, realTextOf }) => {
  const recorded = strings.find((string) =>
    isSameLocation(string.location, location)
  )
  const copyKey = recorded ? copyLeafPathOf(recorded) : undefined
  const base = (copyKey ? realTextOf(copyKey) : undefined) ?? from
  if (base === to) return []
  return [
    {
      kind: 'changed-string',
      where: whereOf(location),
      ...(copyKey && { copyKey }),
      ...(base !== undefined && { from: base }),
      to
    }
  ]
}

const changedStringItemsOf = ({ baseline, now, strings, realTextOf }) => {
  const { changes, newWords } = changedStringsOf({
    basePageFile: baseline.pageFile,
    pageFile: now.pageFile,
    baseTemplate: baseline.template,
    template: now.template
  })
  return [...changes, ...newWords].flatMap(({ location, from, to }) =>
    stringItemOf({ location, from, to, strings, realTextOf })
  )
}

const templateItemsOf = ({ baseline, now, hasStructuralItems }) =>
  baseline.template !== undefined &&
  now.template !== undefined &&
  baseline.template !== now.template &&
  !hasStructuralItems
    ? [{ kind: 'template-changed' }]
    : []

/**
 * What a designer changed on one page against what tim wrote: new, removed
 * and changed fields and options, changed strings with the real copy's text as
 * their base, and a view whose words changed while its fields did not.
 * A removed field needs a person to check it, since the real flow may read it.
 *
 * @param {object} args
 * @param {{ pageFile: string, template?: string }} args.baseline - The files as tim wrote them
 * @param {{ pageFile: string, template?: string }} args.now
 * @param {{ location: object, copyKey: string }[]} args.strings - The page's strings from the record
 * @param {(copyKey: string) => string | undefined} args.realTextOf - The real copy's literal text at a key
 * @returns {object[]}
 */
export const pageDifferencesOf = ({ baseline, now, strings, realTextOf }) => {
  const baseFields = fieldsAskedOf(baseline)
  const nowFields = fieldsAskedOf(now)
  const structural = [
    ...fieldItemsOf({ baseFields, nowFields }),
    ...optionItemsOf({ baseFields, nowFields })
  ]
  return [
    ...structural,
    ...changedStringItemsOf({ baseline, now, strings, realTextOf }),
    ...templateItemsOf({
      baseline,
      now,
      hasStructuralItems: structural.length > 0
    })
  ]
}
