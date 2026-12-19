import { describe, expect, test } from 'vitest'
import * as yaml from 'js-yaml'
import { mergedPathsOf, moveOutcomesOf } from './move-outcomes.js'

const journey = 'demo'
const pageFile = (id) => `content/demo/pages/${id}.md`
const view = (id) => `app/views/demo/${id}.html`
const YAML_PATH = 'content/demo/journey.yaml'

const page = (heading) => `---\ntype: text\n---\n\n# ${heading}\n`
const journeyYaml = (...ids) =>
  yaml.dump({ id: 'demo', pages: ids.map((id) => ({ id })) })

const outcomesOf = ({ base = {}, theirs = {}, mine = {}, recorded }) =>
  moveOutcomesOf({
    journey,
    recordedPaths: recorded ?? Object.keys(base),
    base,
    theirs,
    mine
  })

const outcomeOfPage = (outcomes, pageId) =>
  outcomes.pages.find((settled) => settled.pageId === pageId).outcome

describe('#moveOutcomesOf pages', () => {
  const base = {
    [YAML_PATH]: journeyYaml('a'),
    [pageFile('a')]: page('Old')
  }

  test('Should take the new page when only engineering changed it', () => {
    const outcomes = outcomesOf({
      base,
      theirs: { ...base, [pageFile('a')]: page('New') },
      mine: base
    })

    expect(outcomeOfPage(outcomes, 'a')).toBe('takenNew')
    expect(outcomes.writes).toContainEqual([pageFile('a'), page('New')])
  })

  test('Should list a page engineering removed and the designer did not change for deletion', () => {
    const outcomes = outcomesOf({
      base,
      theirs: { [YAML_PATH]: journeyYaml() },
      mine: base
    })

    expect(outcomeOfPage(outcomes, 'a')).toBe('removed')
    expect(outcomes.deletes).toEqual([pageFile('a')])
  })

  test('Should keep a page engineering removed whose page file the designer changed, with its entry and one clash', () => {
    const outcomes = outcomesOf({
      base,
      theirs: { [YAML_PATH]: journeyYaml() },
      mine: { ...base, [pageFile('a')]: page('Mine') }
    })

    expect(outcomeOfPage(outcomes, 'a')).toBe('keptDesigner')
    expect(outcomes.deletes).toEqual([])
    expect(outcomes.writes.map(([path]) => path)).toEqual([YAML_PATH])
    expect(yaml.load(outcomes.writes[0][1]).pages).toEqual([{ id: 'a' }])
    expect(outcomes.clashes).toEqual([
      {
        pageId: 'a',
        where: 'page',
        path: ['page'],
        kind: 'gone',
        mine: page('Mine'),
        engineering: undefined
      }
    ])
  })

  test('Should keep a page engineering removed whose custom view the designer changed', () => {
    const withView = { ...base, [view('a')]: '<p>Old</p>' }

    const outcomes = outcomesOf({
      base: withView,
      theirs: { [YAML_PATH]: journeyYaml() },
      mine: { ...withView, [view('a')]: '<p>Mine</p>' }
    })

    expect(outcomeOfPage(outcomes, 'a')).toBe('keptDesigner')
    expect(outcomes.deletes).toEqual([])
  })

  test('Should list the page file and the view of a removed page the designer left unchanged', () => {
    const withView = { ...base, [view('a')]: '<p>Old</p>' }

    const outcomes = outcomesOf({
      base: withView,
      theirs: { [YAML_PATH]: journeyYaml() },
      mine: withView
    })

    expect(outcomes.deletes.sort()).toEqual([view('a'), pageFile('a')].sort())
  })

  test('Should keep the designer deletion of a page engineering changed, write no page file and record one clash', () => {
    const outcomes = outcomesOf({
      base,
      theirs: { ...base, [pageFile('a')]: page('New') },
      mine: { [YAML_PATH]: base[YAML_PATH] }
    })

    expect(outcomeOfPage(outcomes, 'a')).toBe('keptDesigner')
    expect(outcomes.writes.map(([path]) => path)).not.toContain(pageFile('a'))
    expect(outcomes.clashes).toEqual([
      {
        pageId: 'a',
        where: 'page',
        path: ['page'],
        kind: 'designerRemoved',
        mine: undefined,
        engineering: page('New')
      }
    ])
  })

  test('Should keep the designer deletion of a page engineering did not change, with no clash', () => {
    const outcomes = outcomesOf({
      base,
      theirs: base,
      mine: { [YAML_PATH]: base[YAML_PATH] }
    })

    expect(outcomeOfPage(outcomes, 'a')).toBe('keptDesigner')
    expect(outcomes.clashes).toEqual([])
  })

  test('Should add a page only engineering has', () => {
    const outcomes = outcomesOf({
      base,
      theirs: { ...base, [pageFile('b')]: page('B') },
      mine: base
    })

    expect(outcomeOfPage(outcomes, 'b')).toBe('added')
  })
})

describe('#mergedPathsOf', () => {
  test('Should pick journey.yaml, a page file and a custom view, and not a markdown file under app/data', () => {
    const paths = [
      YAML_PATH,
      pageFile('a'),
      view('a'),
      'app/data/demo/notes.md',
      'app/data/demo/countries.json'
    ]

    expect(mergedPathsOf({ journey, paths })).toEqual([
      YAML_PATH,
      pageFile('a'),
      view('a')
    ])
  })
})

describe('#moveOutcomesOf other files', () => {
  test('Should write every other file from the new snapshot, delete one it no longer has and leave one the record does not list', () => {
    const outcomes = outcomesOf({
      base: {
        [YAML_PATH]: journeyYaml(),
        'snapshots/demo/pictures/old.jpeg': 'x'
      },
      recorded: [YAML_PATH, 'snapshots/demo/pictures/old.jpeg'],
      theirs: {
        [YAML_PATH]: journeyYaml(),
        'app/data/demo/countries.json': '[]'
      },
      mine: { [YAML_PATH]: journeyYaml() }
    })

    expect(outcomes.writes).toContainEqual([
      'app/data/demo/countries.json',
      '[]'
    ])
    expect(outcomes.deletes).toEqual(['snapshots/demo/pictures/old.jpeg'])
  })
})
