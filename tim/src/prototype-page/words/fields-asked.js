import { load } from 'cheerio'
import { parsePageFile } from '../page-merge.js'
import { fieldNameOf, macroCallsIn } from './macro-calls.js'

const valuesOf = (items = []) => items.map(({ value }) => value)

const uniqueFields = (fields) =>
  Object.entries(Object.groupBy(fields, ({ name }) => name)).map(
    ([name, group]) => ({
      name,
      options: [...new Set(group.flatMap(({ options }) => options))]
    })
  )

const pageFileFieldsOf = (front) => [
  ...(front.field
    ? [{ name: front.field, options: valuesOf(front.options) }]
    : []),
  ...(front.fields ?? []).map(({ name, options }) => ({
    name,
    options: valuesOf(options)
  }))
]

const macroFieldsOf = (template) =>
  macroCallsIn(template).flatMap(({ args }) => {
    const name = fieldNameOf(args)
    return name ? [{ name, options: valuesOf(args.items) }] : []
  })

const selectOptionsOf = ($, control) =>
  control
    .find('option')
    .map((_, option) => $(option).attr('value'))
    .get()
    .filter(Boolean)

const controlOptionsOf = ($, control) => {
  if (control.is('select')) return selectOptionsOf($, control)
  const isChoice = ['radio', 'checkbox'].includes(control.attr('type'))
  return isChoice ? [control.attr('value')].filter(Boolean) : []
}

const controlFieldsOf = (template) => {
  const $ = load(template)
  return $('input, select, textarea')
    .get()
    .map((element) => $(element))
    .filter(
      (control) => control.attr('name') && control.attr('type') !== 'hidden'
    )
    .map((control) => ({
      name: control.attr('name'),
      options: controlOptionsOf($, control)
    }))
}

/**
 * The form fields a page file and template ask for, each once and with the
 * option values it offers. Fields come from the page file, the GOV.UK macro
 * calls in the template and the form controls of a laid-out template. A
 * hidden input is not a field.
 *
 * @param {{ pageFile: string, template?: string }} files
 * @returns {{ name: string, options: string[] }[]}
 */
export const fieldsAskedOf = ({ pageFile, template = '' }) => {
  const { front } = parsePageFile(pageFile)
  return uniqueFields([
    ...pageFileFieldsOf(front),
    ...macroFieldsOf(template),
    ...controlFieldsOf(template)
  ])
}
