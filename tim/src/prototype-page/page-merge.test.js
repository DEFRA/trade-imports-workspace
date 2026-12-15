import { describe, expect, test } from 'vitest'
import * as yaml from 'js-yaml'
import { customTemplateOf } from './page-files.js'
import {
  mergeCustomTemplate,
  mergePageFile,
  pageFileText,
  parsePageFile
} from './page-merge.js'

const file = ({ heading, button = 'Continue', options }) =>
  `---\n${yaml.dump({ type: 'radios', button, field: 'status', options })}---\n\n# ${heading}\n`

const opts = (...labels) =>
  labels.map((label) => ({ label, value: label.toLowerCase() }))

const BASE = file({ heading: 'Has it arrived?', options: opts('Yes', 'No') })

const frontOf = (text) => yaml.load(text.split('---')[1])

describe('#mergePageFile', () => {
  test('Should take the value a key only engineering changed', () => {
    const next = file({
      heading: 'Has it reached us?',
      options: opts('Yes', 'No')
    })

    const merged = mergePageFile({ base: BASE, next, mine: BASE })

    expect(merged.text).toContain('# Has it reached us?')
    expect(merged.clashes).toEqual([])
  })

  test('Should keep the value a key only the designer changed', () => {
    const next = file({
      heading: 'Has it arrived?',
      options: opts('Yes', 'No'),
      button: 'Next'
    })
    const mine = file({ heading: 'Your words', options: opts('Yes', 'No') })

    const merged = mergePageFile({ base: BASE, next, mine })

    expect(merged.text).toContain('# Your words')
    expect(frontOf(merged.text).button).toBe('Next')
  })

  test('Should keep the designer value and report both when both changed a key', () => {
    const next = file({
      heading: 'Engineering words',
      options: opts('Yes', 'No')
    })
    const mine = file({ heading: 'Your words', options: opts('Yes', 'No') })

    const merged = mergePageFile({ base: BASE, next, mine })

    expect(merged.text).toContain('# Your words')
    expect(merged.clashes).toEqual([
      { where: 'heading', mine: 'Your words', engineering: 'Engineering words' }
    ])
  })

  test('Should add an option engineering added and keep the designer label on another', () => {
    const next = file({
      heading: 'Has it arrived?',
      options: opts('Yes', 'No', 'Unknown')
    })
    const mine = file({
      heading: 'Has it arrived?',
      options: [{ label: 'Yes please', value: 'yes' }, ...opts('No')]
    })

    const merged = mergePageFile({ base: BASE, next, mine })

    expect(frontOf(merged.text).options).toEqual([
      { label: 'Yes please', value: 'yes' },
      { label: 'No', value: 'no' },
      { label: 'Unknown', value: 'unknown' }
    ])
  })

  test('Should remove an option engineering removed when the designer did not change it', () => {
    const next = file({ heading: 'Has it arrived?', options: opts('Yes') })

    const merged = mergePageFile({ base: BASE, next, mine: BASE })

    expect(frontOf(merged.text).options).toEqual(opts('Yes'))
  })

  test('Should leave the designer file as it was when engineering changed nothing', () => {
    const mine = `${BASE}\nA paragraph of the designer's own.\n`

    expect(mergePageFile({ base: BASE, next: BASE, mine })).toEqual({
      text: mine,
      clashes: []
    })
  })
})

const exportedOf = (label) => ({
  kind: 'custom',
  heading: 'Heading',
  submitControls: [],
  fields: [
    {
      name: 'status',
      kind: 'input',
      label,
      hint: '',
      controls: ['status']
    }
  ]
})

describe('#mergeCustomTemplate', () => {
  const baseExport = exportedOf('Old label')
  const nextExport = exportedOf('New label')

  test('Should replace a template still as written from the old export', () => {
    const merged = mergeCustomTemplate({
      baseExport,
      nextExport,
      mine: customTemplateOf(baseExport)
    })

    expect(merged).toEqual({
      template: customTemplateOf(nextExport),
      needsPerson: false
    })
    expect(merged.template).toContain('New label')
  })

  test('Should keep a template the designer changed and say it needs a person', () => {
    const mine = '{# the designer wrote this #}'

    expect(mergeCustomTemplate({ baseExport, nextExport, mine })).toEqual({
      template: mine,
      needsPerson: true
    })
  })

  test('Should keep a template the designer changed without needing a person when the real one did not change', () => {
    const mine = '{# the designer wrote this #}'

    expect(
      mergeCustomTemplate({ baseExport, nextExport: baseExport, mine })
    ).toEqual({ template: mine, needsPerson: false })
  })
})

describe('#pageFileText', () => {
  test('Should write the text parsePageFile reads back to the same parts', () => {
    const parts = {
      front: { type: 'radios', field: 'status', options: opts('Yes', 'No') },
      heading: 'Has it arrived?',
      rest: 'Some body words.\n'
    }

    const text = pageFileText(parts)

    expect(parsePageFile(text)).toEqual(parts)
    expect(text).toBe(
      `---\n${yaml.dump(parts.front)}---\n\n# Has it arrived?\nSome body words.\n`
    )
  })

  test('Should write the same text a merge writes when only the heading changed', () => {
    const next = file({
      heading: 'Has it reached us?',
      options: opts('Yes', 'No')
    })

    const merged = mergePageFile({ base: BASE, next, mine: BASE })

    expect(merged.text).toBe(next)
  })
})
