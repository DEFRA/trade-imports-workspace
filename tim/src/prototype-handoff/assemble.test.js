import { describe, test, expect, afterEach } from 'vitest'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { assembleHandoff, handoffOfTag } from './assemble.js'
import { pageUrlPattern } from '../capture/coverage.js'
import { makeHandoffFixture } from '../test-support/handoff-fixture.js'

let fixture

afterEach(() => {
  fixture?.remove()
  fixture = undefined
})

const SNAPSHOTS = {
  designed: '- heading "Where from" [level=1]\n- button "Continue"',
  built: '- heading "Where is it from" [level=1]\n- button "Continue"'
}

const fakeReader = ({ reaches = [] } = {}) => ({
  withSnapshotReader: (work) =>
    work(async ({ pattern }) => {
      const frozen = pattern.includes('handoffs')
      if (frozen && !reaches.includes('designed')) return null
      if (!frozen && !reaches.includes('built')) return null
      return {
        url: frozen
          ? '/handoffs/a-journey/2026-10-23/origin'
          : '/notifications/GBN-1/origin',
        snapshot: frozen ? SNAPSHOTS.designed : SNAPSHOTS.built
      }
    })
})

const assemble = (options = {}) => {
  fixture = fixture ?? makeHandoffFixture()
  return assembleHandoff({
    workspaceRoot: fixture.root,
    workarea: fixture.workarea,
    tag: fixture.tag,
    app: fixture.app,
    commit: fixture.commit,
    prototypeRoot: fixture.prototypeRoot,
    ...fakeReader({ reaches: ['built', 'designed'] }),
    ...options
  })
}

describe('handoffOfTag', () => {
  test('gives the journey and the date of a handoff tag', () => {
    expect(handoffOfTag('handoff/apply-juggling-licence/2026-10-23')).toEqual({
      journeyId: 'apply-juggling-licence',
      date: '2026-10-23'
    })
  })

  test('refuses a name that is not a handoff tag', () => {
    expect(() => handoffOfTag('v1.0.0')).toThrow(/is not a handoff tag/)
  })
})

describe('assembleHandoff', () => {
  test('names the walkthrough set, the capture and the real-page state as sources, in that order', async () => {
    await assemble()

    expect(
      fixture
        .readJson(fixture.sourcesFile)
        .sources.slice(-3)
        .map(({ id, kind }) => ({ id, kind }))
    ).toEqual([
      { id: 'trace:handoff-a-journey-2026-10-23-walkthrough', kind: 'trace' },
      { id: 'trace:handoff-a-journey-2026-10-23-capture', kind: 'trace' },
      {
        id: 'document:handoff-a-journey-2026-10-23-real-pages',
        kind: 'document'
      }
    ])
  })

  test('scopes the walkthrough source to its set and page map, and the capture source to the real app at the commit', async () => {
    await assemble()

    const [walkthrough, capture] = fixture
      .readJson(fixture.sourcesFile)
      .sources.slice(-3)
    expect({
      walkthrough: walkthrough.scope,
      capture: capture.scope
    }).toEqual({
      walkthrough: `every trace in the folder (index.json lists them): the journey a-journey walked at tag ${fixture.tag} (commit 1234567), on its frozen pages /handoffs/a-journey/2026-10-23/origin, /handoffs/a-journey/2026-10-23/years-juggling. page-map.json in the folder pairs each page with the real page it maps to`,
      capture: `every trace in the folder (manifest.json lists them): the real ${fixture.app} at commit ${fixture.commit}`
    })
  })

  test('ranks the new sources last in precedence, in that order', async () => {
    await assemble()

    expect(fixture.readJson(fixture.sourcesFile).precedence.slice(-3)).toEqual([
      'trace:handoff-a-journey-2026-10-23-walkthrough',
      'trace:handoff-a-journey-2026-10-23-capture',
      'document:handoff-a-journey-2026-10-23-real-pages'
    ])
  })

  test('copies the walkthrough set and writes the page map beside it', async () => {
    const result = await assemble()

    expect({
      zip: existsSync(join(result.setFolder, 'standard-walk-through.zip')),
      handoff: existsSync(join(result.setFolder, 'handoff.json')),
      map: fixture
        .readJson(result.pageMapFile)
        .map(({ pageId, realPageId }) => ({ pageId, realPageId }))
    }).toEqual({
      zip: true,
      handoff: true,
      map: [
        { pageId: 'origin', realPageId: 'originCountry' },
        { pageId: 'years-juggling', realPageId: null }
      ]
    })
  })

  test('writes the real page state and what differs into the handoff state', async () => {
    await assemble()

    expect(fixture.readJson(fixture.stateFile)).toEqual({
      journey: 'a-journey',
      pages: {
        origin: {
          realPage: '/notifications/GBN-1/origin',
          maturity: 'agreed',
          signedOff: ['2026-11-03'],
          asBuilt: [
            {
              what: 'heading',
              built: 'Where is it from',
              designed: 'Where from'
            }
          ]
        },
        'years-juggling': { realPage: null }
      }
    })
  })

  test('writes the same page states into the workarea file the real-page state source names', async () => {
    const result = await assemble()

    expect(
      fixture.readJson(join(result.setFolder, '..', 'real-pages.json'))
    ).toEqual(fixture.readJson(fixture.stateFile))
  })

  test('asks for a plain walkthrough and a plain capture, with no running prototype, in its refusals', async () => {
    fixture = makeHandoffFixture()
    const missingCommit = '0'.repeat(40)
    const missingCapture = await assemble({ commit: missingCommit }).catch(
      ({ message }) => message
    )
    rmSync(join(fixture.prototypeRoot, '.walkthroughs'), { recursive: true })
    const missingWalkthrough = await assemble().catch(({ message }) => message)
    const handoffFile = join(
      fixture.prototypeRoot,
      '.walkthroughs',
      'traces',
      'a-journey-handoff-2026-10-23',
      'handoff.json'
    )
    const manifestFile = join(
      fixture.workareaDir,
      'traces',
      fixture.app,
      missingCommit,
      'manifest.json'
    )

    expect({ missingCapture, missingWalkthrough }).toEqual({
      missingCapture: `Can't find a capture of ${fixture.app} at ${missingCommit} at ${manifestFile}. Run tim capture ${fixture.workarea} --app ${fixture.app} --commit ${missingCommit}.`,
      missingWalkthrough: `Can't find the walkthrough of ${fixture.tag} at ${handoffFile}. Run npm run walkthrough -- --handoff ${fixture.tag} in ${fixture.prototypeRoot}.`
    })
  })

  test('says a page the capture never reached was not reached', async () => {
    fixture = makeHandoffFixture()

    await assemble(fakeReader({ reaches: ['designed'] }))

    expect(fixture.readJson(fixture.stateFile).pages.origin.asBuilt).toEqual([
      {
        what: 'page',
        built: 'Not reached by the capture',
        designed: 'On the page'
      }
    ])
  })

  test('refuses a handoff that has not been walked, naming the walk to run', async () => {
    fixture = makeHandoffFixture()
    rmSync(join(fixture.prototypeRoot, '.walkthroughs'), { recursive: true })

    await expect(assemble()).rejects.toThrow(
      /npm run walkthrough -- --handoff handoff\/a-journey\/2026-10-23/
    )
  })

  test('refuses a commit that has not been captured, naming tim capture', async () => {
    fixture = makeHandoffFixture()

    await expect(assemble({ commit: '0'.repeat(40) })).rejects.toThrow(
      /tim capture shared\/demo --app plants-frontend/
    )
  })

  test('refuses a capture with no zip and leaves sources.json as it was', async () => {
    fixture = makeHandoffFixture()
    const before = readFileSync(fixture.sourcesFile, 'utf8')
    rmSync(
      join(
        fixture.workareaDir,
        'traces',
        fixture.app,
        fixture.commit,
        'journey-walks.zip'
      )
    )

    await expect(assemble()).rejects.toThrow(
      /capture trace set in .* has no \.zip/
    )
    expect(readFileSync(fixture.sourcesFile, 'utf8')).toBe(before)
  })

  test('refuses a walkthrough zip that is not a readable trace, asking for the walkthrough again', async () => {
    fixture = makeHandoffFixture()
    const zip = join(
      fixture.prototypeRoot,
      '.walkthroughs',
      'traces',
      'a-journey-handoff-2026-10-23',
      'standard-walk-through.zip'
    )
    writeFileSync(zip, 'not a zip')

    const refusal = await assemble().catch(({ message }) => message)

    expect(refusal).toBe(
      `${zip} in the walkthrough trace set is not a Playwright trace tim can read. Run npm run walkthrough -- --handoff ${fixture.tag} again.`
    )
  })

  test('replaces its own sources when run again, without ranking them twice', async () => {
    await assemble()
    const afterFirst = fixture.readJson(fixture.sourcesFile)
    await assemble()

    const { precedence, sources } = fixture.readJson(fixture.sourcesFile)
    const sourceIds = sources.map(({ id }) => id)
    expect({
      handoffRanks: precedence.filter((id) =>
        id.includes('handoff-a-journey-2026-10-23')
      ).length,
      idsAreUnique: new Set(sourceIds).size === sourceIds.length,
      sourceCount: sources.length
    }).toEqual({
      handoffRanks: 3,
      idsAreUnique: true,
      sourceCount: afterFirst.sources.length
    })
  })

  test('refuses a workarea with no sources.json, naming the file', async () => {
    fixture = makeHandoffFixture()
    rmSync(fixture.sourcesFile)

    await expect(assemble()).rejects.toMatchObject({
      code: 'NOT_FOUND',
      message: expect.stringContaining('sources.json')
    })
  })

  test('says a page the walkthrough never reached was not reached by the walkthrough', async () => {
    fixture = makeHandoffFixture()

    await assemble(fakeReader({ reaches: ['built'] }))

    expect(fixture.readJson(fixture.stateFile).pages.origin.asBuilt).toEqual([
      {
        what: 'page',
        built: 'On the page',
        designed: 'Not reached by the walkthrough'
      }
    ])
  })

  test('keeps the pages of an earlier run in the handoff state when another run hands over other pages', async () => {
    fixture = makeHandoffFixture()
    const handoffFile = join(
      fixture.prototypeRoot,
      '.walkthroughs',
      'traces',
      'a-journey-handoff-2026-10-23',
      'handoff.json'
    )
    const handoff = fixture.readJson(handoffFile)
    const handOver = (pageId) =>
      writeFileSync(
        handoffFile,
        JSON.stringify({
          ...handoff,
          pages: handoff.pages.filter(({ id }) => id === pageId)
        })
      )

    handOver('origin')
    await assemble()
    handOver('years-juggling')
    await assemble()

    expect(Object.keys(fixture.readJson(fixture.stateFile).pages)).toEqual([
      'origin',
      'years-juggling'
    ])
  })

  test('refuses a handoff.json that is not valid JSON, naming the file', async () => {
    fixture = makeHandoffFixture()
    const handoffFile = join(
      fixture.prototypeRoot,
      '.walkthroughs',
      'traces',
      'a-journey-handoff-2026-10-23',
      'handoff.json'
    )
    writeFileSync(handoffFile, '{ not json')

    await expect(assemble()).rejects.toMatchObject({
      code: 'PARSE',
      message: expect.stringContaining('handoff.json')
    })
  })
})

describe('assembleHandoff for a journey with a record', () => {
  const originRequirements = [{ id: 'REQ-X-1', title: 'Origin' }]
  const originPattern = pageUrlPattern({
    pagePath: '/notifications/{journeyId}/{slug}',
    slug: 'origin'
  })
  const builtDifferences = [
    { what: 'heading', built: 'Where is it from', designed: 'Where from' }
  ]
  const originState = {
    realPage: '/notifications/GBN-1/origin',
    maturity: 'agreed',
    signedOff: ['2026-11-03'],
    asBuilt: builtDifferences
  }

  const assembleRecorded = () => {
    fixture = makeHandoffFixture({ recorded: true })
    return assemble()
  }

  test('pairs each page with its recorded real page, or the real page of the recorded page it follows', async () => {
    const result = await assembleRecorded()

    expect(fixture.readJson(result.pageMapFile)).toEqual([
      {
        pageId: 'origin',
        realPageId: 'originCountry',
        realUrlPattern: originPattern
      },
      {
        pageId: 'years-juggling',
        realPageId: 'originCountry',
        realUrlPattern: originPattern
      }
    ])
  })

  test('writes each page its requirement ids and the Not built yet items that name it, into the workarea file and the handoff state', async () => {
    const result = await assembleRecorded()

    const expected = {
      journey: 'a-journey',
      pages: {
        origin: {
          ...originState,
          requirements: originRequirements,
          notBuiltYet: []
        },
        'years-juggling': {
          ...originState,
          requirements: originRequirements,
          notBuiltYet: [
            {
              kind: 'new-page',
              page: 'years-juggling',
              follows: 'origin',
              requirements: originRequirements
            }
          ]
        }
      }
    }
    expect(
      fixture.readJson(join(result.setFolder, '..', 'real-pages.json'))
    ).toEqual(expected)
    expect(fixture.readJson(fixture.stateFile)).toEqual(expected)
  })

  test('writes no requirement ids or Not built yet items for a journey with no record', async () => {
    await assemble()

    expect(
      Object.values(fixture.readJson(fixture.stateFile).pages).map((page) =>
        Object.keys(page)
      )
    ).toEqual([['realPage', 'maturity', 'signedOff', 'asBuilt'], ['realPage']])
  })
})
