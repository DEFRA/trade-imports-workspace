import { describe, expect, test } from 'vitest'
import * as yaml from 'js-yaml'
import {
  mergeCustomTemplate,
  mergeJourneyYaml,
  mergePageFile,
  pageFileText,
  parsePageFile
} from './page-merge.js'

const file = ({ heading, button = 'Continue', options, text }) =>
  `---\n${yaml.dump({ type: 'radios', button, field: 'status', options, ...(text && { text }) })}---\n\n# ${heading}\n`

const opts = (...labels) =>
  labels.map((label) => ({ label, value: label.toLowerCase() }))

const BASE = file({ heading: 'Has it arrived?', options: opts('Yes', 'No') })

const frontOf = (text) => yaml.load(text.split('---')[1])

describe('#mergePageFile', () => {
  test('Should take the new page byte for byte when only engineering changed it', () => {
    const next = file({
      heading: 'Has it reached us?',
      options: opts('Yes', 'No')
    })

    expect(mergePageFile({ base: BASE, next, mine: BASE })).toEqual({
      text: next,
      clashes: []
    })
  })

  test('Should keep the designer page byte for byte when only the designer changed it', () => {
    const mine = `${BASE}\nA paragraph of the designer's own.\n`

    expect(mergePageFile({ base: BASE, next: BASE, mine })).toEqual({
      text: mine,
      clashes: []
    })
  })

  test('Should take the engineering string and keep the designer string when each changed a different string', () => {
    const next = file({
      heading: 'Has it reached us?',
      options: opts('Yes', 'No')
    })
    const mine = file({
      heading: 'Has it arrived?',
      options: opts('Yes', 'No'),
      button: 'Next'
    })

    const merged = mergePageFile({ base: BASE, next, mine })

    expect(merged.text).toContain('# Has it reached us?')
    expect(frontOf(merged.text).button).toBe('Next')
    expect(merged.clashes).toEqual([])
  })

  test('Should merge the keys of a plain map one by one', () => {
    const base = file({
      heading: 'H',
      options: opts('Yes'),
      text: { hint: 'Old hint', caption: 'Old caption' }
    })
    const next = file({
      heading: 'H',
      options: opts('Yes'),
      text: { hint: 'New hint', caption: 'Old caption' }
    })
    const mine = file({
      heading: 'H',
      options: opts('Yes'),
      text: { hint: 'Old hint', caption: 'My caption' }
    })

    const merged = mergePageFile({ base, next, mine })

    expect(frontOf(merged.text).text).toEqual({
      hint: 'New hint',
      caption: 'My caption'
    })
  })

  test('Should keep the designer string and return a clash with its path when both changed one string', () => {
    const next = file({
      heading: 'Engineering words',
      options: opts('Yes', 'No')
    })
    const mine = file({ heading: 'Your words', options: opts('Yes', 'No') })

    const merged = mergePageFile({ base: BASE, next, mine })

    expect(merged.text).toContain('# Your words')
    expect(merged.clashes).toEqual([
      {
        where: 'heading',
        path: ['heading'],
        mine: 'Your words',
        engineering: 'Engineering words'
      }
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

  test('Should keep an option engineering removed that the designer changed, with a clash', () => {
    const next = file({ heading: 'Has it arrived?', options: opts('Yes') })
    const mine = file({
      heading: 'Has it arrived?',
      options: [
        { label: 'Yes', value: 'yes' },
        { label: 'Nope', value: 'no' }
      ]
    })

    const merged = mergePageFile({ base: BASE, next, mine })

    expect(frontOf(merged.text).options.map(({ label }) => label)).toEqual([
      'Yes',
      'Nope'
    ])
    expect(merged.clashes.map(({ where }) => where)).toEqual(['options no'])
  })

  test('Should keep the designer whole options list with one clash when the options have no value to key them by', () => {
    const labelsOnly = (...labels) => labels.map((label) => ({ label }))
    const base = file({
      heading: 'H',
      options: labelsOnly('Home', 'Work', 'Other')
    })
    const next = file({
      heading: 'H',
      options: labelsOnly('Home address', 'Work', 'Other')
    })
    const mine = file({
      heading: 'H',
      options: labelsOnly('Home', 'Office', 'Other')
    })

    const merged = mergePageFile({ base, next, mine })

    expect(frontOf(merged.text).options).toEqual(
      labelsOnly('Home', 'Office', 'Other')
    )
    expect(merged.clashes.map(({ where }) => where)).toEqual(['options'])
  })

  test('Should remove an option engineering removed when the designer did not change it', () => {
    const next = file({ heading: 'Has it arrived?', options: opts('Yes') })
    const mine = file({ heading: 'My words', options: opts('Yes', 'No') })

    const merged = mergePageFile({ base: BASE, next, mine })

    expect(frontOf(merged.text).options).toEqual(opts('Yes'))
    expect(merged.text).toContain('# My words')
  })

  test.each([
    [
      'mine absent, theirs changed',
      { base: BASE, next: `${BASE}x`, mine: undefined },
      undefined,
      1
    ],
    [
      'mine absent, theirs unchanged',
      { base: BASE, next: BASE, mine: undefined },
      undefined,
      0
    ],
    [
      'theirs absent, mine unchanged',
      { base: BASE, next: undefined, mine: BASE },
      undefined,
      0
    ],
    [
      'theirs absent, mine changed',
      { base: BASE, next: undefined, mine: `${BASE}x` },
      `${BASE}x`,
      1
    ],
    [
      'base absent, mine and theirs equal',
      { base: undefined, next: BASE, mine: BASE },
      BASE,
      0
    ],
    [
      'base absent, mine and theirs different',
      { base: undefined, next: BASE, mine: `${BASE}x` },
      `${BASE}x`,
      1
    ],
    [
      'base and mine absent, theirs added',
      { base: undefined, next: BASE, mine: undefined },
      BASE,
      0
    ]
  ])(
    'Should settle an absent side without parsing: %s',
    (_title, files, text, clashCount) => {
      const merged = mergePageFile(files)

      expect(merged.text).toBe(text)
      expect(merged.clashes).toHaveLength(clashCount)
    }
  )
})

describe('#mergeCustomTemplate', () => {
  const base = '<p>Old</p>'
  const next = '<p>New</p>'
  const mine = '<p>Mine</p>'

  test('Should take the new view when the designer did not change it', () => {
    expect(mergeCustomTemplate({ base, next, mine: base })).toEqual({
      text: next,
      clashes: []
    })
  })

  test('Should keep the designer view when engineering did not change it', () => {
    expect(mergeCustomTemplate({ base, next: base, mine })).toEqual({
      text: mine,
      clashes: []
    })
  })

  test('Should keep the designer view and return a clash when both changed it', () => {
    expect(mergeCustomTemplate({ base, next, mine })).toEqual({
      text: mine,
      clashes: [{ where: 'view', path: ['view'], mine, engineering: next }]
    })
  })

  test('Should add a view engineering added and drop one engineering removed that the designer did not change', () => {
    expect(
      mergeCustomTemplate({ base: undefined, next, mine: undefined }).text
    ).toBe(next)
    expect(
      mergeCustomTemplate({ base, next: undefined, mine: base }).text
    ).toBeUndefined()
  })
})

describe('#mergeJourneyYaml', () => {
  const journey = (...ids) =>
    yaml.dump({
      id: 'demo',
      pages: ids.map((id) => ({ id, next: `${id}-next` }))
    })

  test('Should put the new snapshot pages first and the designer own entries after them', () => {
    const base = journey('a', 'b')
    const next = journey('a', 'b', 'c')
    const mine = journey('a', 'mine-only', 'b')

    const merged = mergeJourneyYaml({ base, next, mine })

    expect(yaml.load(merged.text).pages.map(({ id }) => id)).toEqual([
      'a',
      'b',
      'c',
      'mine-only'
    ])
  })

  test('Should keep the entry of a page the designer keeps although engineering removed it', () => {
    const base = journey('a', 'b')
    const next = journey('a')

    const merged = mergeJourneyYaml({
      base,
      next,
      mine: base,
      keptPageIds: ['b']
    })

    expect(yaml.load(merged.text).pages).toEqual([
      { id: 'a', next: 'a-next' },
      { id: 'b', next: 'b-next' }
    ])
    expect(merged.clashes).toEqual([])
  })

  test('Should drop the entry of a removed page that is not kept', () => {
    const base = journey('a', 'b')

    const merged = mergeJourneyYaml({ base, next: journey('a'), mine: base })

    expect(merged.text).toBe(journey('a'))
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
})
