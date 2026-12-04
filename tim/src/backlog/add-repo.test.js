import { describe, expect, test } from 'vitest'
import { addRepo } from './add-repo.js'

const frontend = {
  path: 'repos/trade-imports-animals-frontend',
  github: 'DEFRA/trade-imports-animals-frontend'
}
const referenceData = {
  path: 'repos/trade-imports-reference-data',
  github: 'DEFRA/trade-imports-reference-data'
}

describe('#addRepo', () => {
  test('declares a new repo beside the ones the envelope holds', () => {
    const result = addRepo({
      backlog: { repos: { frontend }, increments: [] },
      key: 'referencedata',
      repo: referenceData
    })

    expect(result).toEqual({
      backlog: {
        repos: { frontend, referencedata: referenceData },
        increments: []
      },
      added: true
    })
  })

  test('declares the first repo of an envelope that has none', () => {
    const result = addRepo({
      backlog: { increments: [] },
      key: 'referencedata',
      repo: referenceData
    })

    expect(result.backlog.repos).toEqual({ referencedata: referenceData })
  })

  test('leaves a repo already declared the same way as it is', () => {
    const backlog = { repos: { referencedata: referenceData } }

    expect(
      addRepo({ backlog, key: 'referencedata', repo: referenceData })
    ).toEqual({ backlog, added: false })
  })

  test('refuses a key already declared as another repo', () => {
    expect(() =>
      addRepo({
        backlog: { repos: { referencedata: frontend } },
        key: 'referencedata',
        repo: referenceData
      })
    ).toThrow(
      'referencedata is already declared as repos/trade-imports-animals-frontend (DEFRA/trade-imports-animals-frontend). Pick another key, or change the rows that use it first.'
    )
  })
})
