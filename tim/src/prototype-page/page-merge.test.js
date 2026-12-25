import { describe, expect, test } from 'vitest'
import * as yaml from 'js-yaml'
import {
  journeyYamlValueAt,
  mergeCustomTemplate,
  mergeJourneyYaml,
  mergePageFile,
  pageFileText,
  pageFileValueAt,
  parsePageFile,
  withJourneyYamlValueAt,
  withPageFileValueAt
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
        kind: 'bothChanged',
        mine: 'Your words',
        engineering: 'Engineering words'
      }
    ])
  })

  test('Should return a clash of kind gone for a field engineering removed that the designer changed', () => {
    const withFields = (...fields) =>
      `---\n${yaml.dump({ fields })}---\n\n# H\n`
    const base = withFields(
      { name: 'a', label: 'A' },
      { name: 'b', label: 'B' }
    )
    const next = withFields({ name: 'a', label: 'A' })
    const mine = withFields(
      { name: 'a', label: 'A' },
      { name: 'b', label: 'My B' }
    )

    const merged = mergePageFile({ base, next, mine })

    expect(merged.clashes).toEqual([
      {
        where: 'fields b',
        path: ['fields', 'b'],
        kind: 'gone',
        mine: { name: 'b', label: 'My B' },
        engineering: undefined
      }
    ])
  })

  test('Should return a clash of kind designerRemoved for a value the designer removed that engineering changed', () => {
    const base = `---\n${yaml.dump({ button: 'Continue', hint: 'Old' })}---\n\n# H\n`
    const next = `---\n${yaml.dump({ button: 'Continue', hint: 'New' })}---\n\n# H\n`
    const mine = `---\n${yaml.dump({ button: 'Continue' })}---\n\n# H\n`

    const merged = mergePageFile({ base, next, mine })

    expect(merged.clashes).toEqual([
      {
        where: 'hint',
        path: ['hint'],
        kind: 'designerRemoved',
        mine: undefined,
        engineering: 'New'
      }
    ])
  })

  test('Should return a clash of kind designerRemoved at page for a whole page file the designer deleted that engineering changed', () => {
    const merged = mergePageFile({
      base: BASE,
      next: `${BASE}x`,
      mine: undefined
    })

    expect(merged.clashes).toEqual([
      {
        where: 'page',
        path: ['page'],
        kind: 'designerRemoved',
        mine: undefined,
        engineering: `${BASE}x`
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
      clashes: [
        {
          where: 'view',
          path: ['view'],
          kind: 'bothChanged',
          mine,
          engineering: next
        }
      ]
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

  test('Should put an added page directly after the page listed before it when no next leads to it', () => {
    const base = journey('a', 'b')
    const next = journey('a', 'b', 'c')
    const mine = journey('a', 'mine-only', 'b')

    const merged = mergeJourneyYaml({ base, next, mine })

    expect(yaml.load(merged.text).pages.map(({ id }) => id)).toEqual([
      'a',
      'mine-only',
      'b',
      'c'
    ])
    expect(merged.joins).toEqual([{ pageId: 'mine-only', followedPageId: 'a' }])
  })

  test('Should join an added page after its followed page with the next values and no clash', () => {
    const pagesOf = (...entries) => yaml.dump({ id: 'demo', pages: entries })
    const base = pagesOf(
      { id: 'a', next: 'b' },
      { id: 'b', next: 'c' },
      { id: 'c' }
    )
    const next = pagesOf({ id: 'a', next: 'c' }, { id: 'c' })
    const mine = pagesOf(
      { id: 'a', next: 'added' },
      { id: 'added', next: 'b' },
      { id: 'b', next: 'c' },
      { id: 'c' }
    )

    const merged = mergeJourneyYaml({ base, next, mine })

    expect(yaml.load(merged.text).pages).toEqual([
      { id: 'a', next: 'added' },
      { id: 'added', next: 'c' },
      { id: 'c' }
    ])
    expect(merged.clashes).toEqual([])
  })

  describe('a followed page with a when rule', () => {
    const pagesOf = (...entries) => yaml.dump({ id: 'demo', pages: entries })
    const base = pagesOf(
      {
        id: 'origin',
        next: [{ when: 'X', goto: 'p' }, { goto: 'b' }]
      },
      { id: 'p' },
      { id: 'q' },
      { id: 'r' },
      { id: 'b' }
    )
    const designerJoins = (whenGoto) =>
      pagesOf(
        {
          id: 'origin',
          next: [{ when: 'X', goto: whenGoto }, { goto: 'added' }]
        },
        { id: 'added', next: 'b' },
        { id: 'p' },
        { id: 'q' },
        { id: 'r' },
        { id: 'b' }
      )
    const engineeringRetargetsWhen = pagesOf(
      {
        id: 'origin',
        next: [{ when: 'X', goto: 'q' }, { goto: 'b' }]
      },
      { id: 'p' },
      { id: 'q' },
      { id: 'r' },
      { id: 'b' }
    )

    test('Should take engineering change to a when rule the designer left and keep the designer join', () => {
      const merged = mergeJourneyYaml({
        base,
        next: engineeringRetargetsWhen,
        mine: designerJoins('p')
      })

      expect(
        yaml.load(merged.text).pages.find(({ id }) => id === 'origin').next
      ).toEqual([{ when: 'X', goto: 'q' }, { goto: 'added' }])
      expect(merged.clashes).toEqual([])
    })

    test('Should clash where both sides changed the when rule and still join the added page by default', () => {
      const merged = mergeJourneyYaml({
        base,
        next: engineeringRetargetsWhen,
        mine: designerJoins('r')
      })

      expect(
        merged.clashes.map(({ where, kind }) => ({ where, kind }))
      ).toEqual([{ where: 'pages origin next', kind: 'bothChanged' }])
      expect(
        yaml.load(merged.text).pages.find(({ id }) => id === 'origin').next
      ).toEqual([{ when: 'X', goto: 'r' }, { goto: 'added' }])
    })
  })

  test('Should list an added page as gone from the real journey when the page it led to no longer exists', () => {
    const pagesOf = (...entries) => yaml.dump({ id: 'demo', pages: entries })
    const base = pagesOf({ id: 'a', next: 'b' }, { id: 'b' })
    const next = pagesOf({ id: 'a' })
    const mine = pagesOf(
      { id: 'a', next: 'added' },
      { id: 'added', next: 'b' },
      { id: 'b' }
    )

    const merged = mergeJourneyYaml({ base, next, mine })

    expect(
      yaml.load(merged.text).pages.find(({ id }) => id === 'added')
    ).toEqual({ id: 'added', next: 'b' })
    expect(
      merged.clashes.map(({ where, kind, mine: mineValue, engineering }) => ({
        where,
        kind,
        mine: mineValue,
        engineering
      }))
    ).toEqual([
      {
        where: 'pages added next',
        kind: 'gone',
        mine: 'b',
        engineering: undefined
      }
    ])
  })

  test('Should leave an added page after the new snapshot entries when every page it follows was removed by engineering', () => {
    const pagesOf = (...entries) => yaml.dump({ id: 'demo', pages: entries })
    const base = pagesOf({ id: 'a', next: 'b' }, { id: 'b' })
    const next = pagesOf({ id: 'c' })
    const mine = pagesOf({ id: 'a', next: 'b' }, { id: 'b' }, { id: 'added' })

    const merged = mergeJourneyYaml({ base, next, mine })

    expect(yaml.load(merged.text).pages.map(({ id }) => id)).toEqual([
      'c',
      'added'
    ])
    expect(merged.joins).toEqual([
      { pageId: 'added', followedPageId: undefined }
    ])
  })

  test('Should give no joins and the designer file byte for byte when engineering left journey.yaml as it was', () => {
    const base = journey('a', 'b')
    const mine = journey('a', 'mine-only', 'b')

    expect(mergeJourneyYaml({ base, next: base, mine })).toEqual({
      text: mine,
      clashes: [],
      joins: []
    })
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

describe('values at a clash place', () => {
  const page = `---\n${yaml.dump({
    type: 'radios',
    text: { hint: 'A hint' },
    options: [
      { label: 'Yes', value: 'yes' },
      { label: 'No', value: 'no' }
    ],
    fields: [{ name: 'with space', label: 'Spaced' }]
  })}---\n\n# The heading\n\nBody words.\n`

  test.each([
    [['heading'], 'The heading'],
    [['type'], 'radios'],
    [['text', 'hint'], 'A hint'],
    [['options', 'no'], { label: 'No', value: 'no' }],
    [['fields', 'with space', 'label'], 'Spaced'],
    [['options', 'maybe'], undefined]
  ])('Should read the page file value at %j', (path, value) => {
    expect(pageFileValueAt({ text: page, path })).toEqual(value)
  })

  test.each([
    [['heading'], 'New heading'],
    [['text', 'hint'], 'New hint'],
    [['options', 'no'], { label: 'Nope', value: 'no' }],
    [['fields', 'with space', 'label'], 'New label']
  ])(
    'Should write one page file value at %j and read it back, leaving the rest as it was',
    (path, value) => {
      const written = withPageFileValueAt({ text: page, path, value })

      expect(pageFileValueAt({ text: written, path })).toEqual(value)
      expect(parsePageFile(written).rest).toBe('\nBody words.\n')
      expect(
        withPageFileValueAt({
          text: written,
          path,
          value: pageFileValueAt({ text: page, path })
        })
      ).toBe(page)
    }
  )

  test('Should append a keyed list item the page file lacks', () => {
    const written = withPageFileValueAt({
      text: page,
      path: ['options', 'maybe'],
      value: { label: 'Maybe', value: 'maybe' }
    })

    expect(
      parsePageFile(written).front.options.map(({ value }) => value)
    ).toEqual(['yes', 'no', 'maybe'])
  })

  test('Should read and write a value in a journey.yaml document', () => {
    const text = yaml.dump({
      id: 'demo',
      pages: [
        { id: 'a', next: 'b' },
        { id: 'b', next: 'c' }
      ]
    })

    const written = withJourneyYamlValueAt({
      text,
      path: ['pages', 'a', 'next'],
      value: 'c'
    })

    expect(journeyYamlValueAt({ text, path: ['pages', 'b', 'next'] })).toBe('c')
    expect(yaml.load(written).pages).toEqual([
      { id: 'a', next: 'c' },
      { id: 'b', next: 'c' }
    ])
  })
})
