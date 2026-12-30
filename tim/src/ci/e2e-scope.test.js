import { describe, expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  idmNote,
  idmOutputLine,
  normaliseSuites,
  normaliseTags,
  resolveIdm,
  resolveScope,
  scopeNote,
  scopeOutputLines,
  scopeWords
} from './e2e-scope.js'

const committedScope = JSON.parse(
  readFileSync(
    new URL('../../../config/e2e-tests-pr-scope.json', import.meta.url),
    'utf8'
  )
)

const scopeFor = (repository, scopeConfig) =>
  resolveScope({
    repository,
    manual: false,
    readScopeConfig: () => scopeConfig
  })

describe('#scopeWords', () => {
  test('Should join a comma- and space-separated first line with single spaces', () => {
    expect(scopeWords(' a,b\t c ,\nd')).toBe('a b c')
  })
})

describe('#resolveScope', () => {
  test('Should take the workflow inputs on a manual run without reading the scope file', () => {
    const scope = resolveScope({
      repository: 'DEFRA/trade-imports-workspace',
      manual: true,
      suites: 'tests/ins/',
      tags: '@smoke',
      readScopeConfig: () => {
        throw new Error('read the scope file')
      }
    })

    expect(scope).toEqual({
      where: 'the workflow inputs',
      suites: 'tests/ins/',
      tags: '@smoke'
    })
  })

  test('Should refuse an entry whose suites are not a list of strings', () => {
    expect(() => scopeFor('DEFRA/x', { x: { suites: 'tests/ins/' } })).toThrow(
      'The x entry in config/e2e-tests-pr-scope.json has a suites value that is not a list of strings.'
    )
  })

  test('Should refuse a scope file that is not an object', () => {
    expect(() => scopeFor('DEFRA/x', ['default'])).toThrow(
      'config/e2e-tests-pr-scope.json must hold one object, keyed by repo name.'
    )
  })

  test('Should read the default entry for an inherited object key such as toString', () => {
    expect(
      scopeFor('DEFRA/toString', { default: { suites: ['all'] } })
    ).toEqual({
      where: 'the default entry in config/e2e-tests-pr-scope.json',
      suites: 'all',
      tags: ''
    })
  })
})

describe('#resolveIdm', () => {
  const idmFor = (repository, scopeConfig) =>
    resolveIdm({
      repository,
      manual: false,
      readScopeConfig: () => scopeConfig
    })

  test.each([
    [{ x: { suites: ['all'], idm: true } }, true],
    [{ x: { suites: ['all'], idm: false } }, false],
    [{ x: { suites: ['all'] } }, false]
  ])('Should read the repo entry %j as idm %s', (scopeConfig, idm) => {
    expect(idmFor('DEFRA/x', scopeConfig)).toEqual({
      where: 'the x entry in config/e2e-tests-pr-scope.json',
      idm
    })
  })

  test("Should read the default entry's idm for a repo with no entry", () => {
    expect(
      idmFor('DEFRA/y', { default: { suites: ['all'], idm: true } })
    ).toEqual({
      where: 'the default entry in config/e2e-tests-pr-scope.json',
      idm: true
    })
  })

  test('Should refuse an idm that is not true or false', () => {
    expect(() => idmFor('DEFRA/x', { x: { idm: 'yes' } })).toThrow(
      'The x entry in config/e2e-tests-pr-scope.json has an idm value that is not true or false.'
    )
  })

  test.each([
    ['true', true],
    ['false', false]
  ])(
    'Should take the workflow input %j as idm %s on a manual run without reading the scope file',
    (input, idm) => {
      expect(
        resolveIdm({
          repository: 'DEFRA/trade-imports-workspace',
          manual: true,
          idm: input,
          readScopeConfig: () => {
            throw new Error('read the scope file')
          }
        })
      ).toEqual({ where: 'the workflow inputs', idm })
    }
  )

  test.each([
    ['', ''],
    ['True', 'True'],
    ['yes', 'yes'],
    [undefined, '']
  ])('Should refuse the workflow input %j on a manual run', (input, shown) => {
    expect(() =>
      resolveIdm({
        repository: 'DEFRA/trade-imports-workspace',
        manual: true,
        idm: input,
        readScopeConfig: () => ({})
      })
    ).toThrow(`Set IDM to true or false, not '${shown}'.`)
  })
})

describe('#idmNote and #idmOutputLine', () => {
  test('Should say whether the @idm specs run, and print idm=true or idm=false', () => {
    const runs = { where: 'the workflow inputs', idm: true }
    const doesNotRun = { where: 'the workflow inputs', idm: false }

    expect([
      idmNote(runs),
      idmOutputLine(runs),
      idmNote(doesNotRun),
      idmOutputLine(doesNotRun)
    ]).toEqual([
      '@idm specs from the workflow inputs: run',
      'idm=true',
      '@idm specs from the workflow inputs: not run',
      'idm=false'
    ])
  })
})

describe('the committed scope file', () => {
  test.each(Object.keys(committedScope))(
    'Should resolve the idm choice of %s without a refusal',
    (key) => {
      expect(() =>
        resolveIdm({
          repository: `DEFRA/${key}`,
          manual: false,
          readScopeConfig: () => committedScope
        })
      ).not.toThrow()
    }
  )

  test.each(Object.keys(committedScope))(
    'Should give %s a scope whose suites and tags normalise',
    (key) => {
      const { suites, tags } = scopeFor(`DEFRA/${key}`, committedScope)

      const suitePaths = suites === 'all' ? [] : normaliseSuites(suites)
      const { pattern } = normaliseTags(tags)

      expect({
        suitesUnderTests: suitePaths.every((path) => path.startsWith('tests/')),
        patternOfTags: /^(@[A-Za-z0-9_-]+(\|@[A-Za-z0-9_-]+)*)?$/.test(pattern)
      }).toEqual({ suitesUnderTests: true, patternOfTags: true })
    }
  )
})

describe('#scopeNote and #scopeOutputLines', () => {
  test('Should say none for an empty list in the note and leave the output line empty', () => {
    const scope = { where: 'the workflow inputs', suites: '', tags: '@a' }

    expect([scopeNote(scope), scopeOutputLines(scope)]).toEqual([
      'Test scope from the workflow inputs: suites=none tags=@a',
      'suites=\ntags=@a'
    ])
  })
})

describe('#normaliseSuites', () => {
  test('Should give a folder a trailing slash and leave a spec file alone', () => {
    expect(normaliseSuites('tests/animals tests/ins/a.spec.js')).toEqual([
      'tests/animals/',
      'tests/ins/a.spec.js'
    ])
  })

  test('Should refuse a path that climbs out of tests', () => {
    expect(() => normaliseSuites('tests/../etc')).toThrow(
      "Invalid suite 'tests/../etc'."
    )
  })
})

describe('#normaliseTags', () => {
  test('Should join the tags into one grep pattern, dropping repeats', () => {
    expect(normaliseTags('@a,@b @a')).toEqual({
      tags: ['@a', '@b'],
      pattern: '@a|@b'
    })
  })

  test('Should refuse a tag that carries regex characters', () => {
    expect(() => normaliseTags('@a.*')).toThrow("Invalid tag '@a.*'.")
  })
})
