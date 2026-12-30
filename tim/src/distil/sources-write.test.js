import { describe, test, expect, afterEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { writeSources } from './sources-write.js'
import { makeDistilWorkspace } from '../test-support/distil-workspace.js'

let workspace

afterEach(() => {
  workspace?.remove()
  workspace = undefined
})

const documentSource = (id, role = 'a document') => ({
  id,
  kind: 'document',
  locator: 'workareas/shared/demo/sources/notes.md',
  scope: 'the whole file',
  role
})

const write = (sources) => {
  workspace = workspace ?? makeDistilWorkspace()
  return writeSources({
    sourcesPath: workspace.layout.sources,
    schema: workspace.schemas.sources,
    sources
  })
}

const sourcesFile = () => workspace.readJson(workspace.layout.sources)

describe('writeSources', () => {
  test('appends a new source to sources and to precedence', () => {
    const result = write([documentSource('document:ledger')])

    expect({
      result,
      lastSource: sourcesFile().sources.at(-1).id,
      lastRank: sourcesFile().precedence.at(-1)
    }).toEqual({
      result: { added: ['document:ledger'], replaced: [] },
      lastSource: 'document:ledger',
      lastRank: 'document:ledger'
    })
  })

  test('replaces a source with the same id and keeps its rank', () => {
    write([documentSource('document:ledger', 'first role')])
    const precedenceBefore = sourcesFile().precedence

    const result = write([documentSource('document:ledger', 'second role')])

    expect({
      result,
      role: sourcesFile().sources.find(({ id }) => id === 'document:ledger')
        .role,
      precedenceKept: sourcesFile().precedence
    }).toEqual({
      result: { added: [], replaced: ['document:ledger'] },
      role: 'second role',
      precedenceKept: precedenceBefore
    })
  })

  test('refuses a source that breaks the schema and leaves the file as it was', () => {
    workspace = makeDistilWorkspace()
    const before = readFileSync(workspace.layout.sources, 'utf8')

    expect(() =>
      write([{ ...documentSource('document:ledger'), kind: 'not-a-kind' }])
    ).toThrow(
      expect.objectContaining({
        code: 'LINT',
        message: expect.stringContaining(
          'sources.json sources[document:ledger].kind is "not-a-kind"'
        )
      })
    )
    expect(readFileSync(workspace.layout.sources, 'utf8')).toBe(before)
  })

  test('replaces one of two existing sources in place and leaves precedence alone', () => {
    write([documentSource('document:a', 'first'), documentSource('document:b')])
    const precedenceBefore = sourcesFile().precedence

    write([documentSource('document:a', 'replaced')])

    expect({
      added: sourcesFile().sources.slice(-2),
      precedence: sourcesFile().precedence
    }).toEqual({
      added: [
        documentSource('document:a', 'replaced'),
        documentSource('document:b')
      ],
      precedence: precedenceBefore
    })
  })
})
