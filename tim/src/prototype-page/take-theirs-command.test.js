import { execa } from 'execa'
import { describe, expect, test } from 'vitest'
import { takeTheirsCommandOf } from './take-theirs-command.js'

const argumentsOfShellLine = async (line) => {
  const { stdout } = await execa('/bin/sh', [
    '-c',
    `tim() { printf '%s\\0' "$@"; }; ${line}`
  ])
  return stdout.split('\0').slice(0, -1)
}

describe('#takeTheirsCommandOf', () => {
  const clash = (overrides) => ({
    pageId: 'crossing',
    where: 'heading',
    path: ['heading'],
    kind: 'bothChanged',
    ...overrides
  })

  test('gives the journey, each place key and the page option, with plain words bare', () => {
    expect(
      takeTheirsCommandOf({
        journey: 'high-risk-plants',
        clash: clash({ path: ['fields', 'arrivalDate', 'label'] })
      })
    ).toBe(
      'tim prototype take-theirs high-risk-plants fields arrivalDate label --page crossing'
    )
  })

  test('leaves the page option out for a place in journey.yaml', () => {
    expect(
      takeTheirsCommandOf({
        journey: 'high-risk-plants',
        clash: clash({ pageId: undefined, path: ['pages', 'origin', 'next'] })
      })
    ).toBe('tim prototype take-theirs high-risk-plants pages origin next')
  })

  test('gives a command for a value or a view the designer removed', () => {
    expect(
      takeTheirsCommandOf({
        journey: 'j',
        clash: clash({ kind: 'designerRemoved', path: ['hint'] })
      })
    ).toBe('tim prototype take-theirs j hint --page crossing')
    expect(
      takeTheirsCommandOf({
        journey: 'j',
        clash: clash({ kind: 'designerRemoved', path: ['view'] })
      })
    ).toBe('tim prototype take-theirs j view --page crossing')
  })

  test('gives no command for a gone clash', () => {
    expect(
      takeTheirsCommandOf({
        journey: 'j',
        clash: clash({ kind: 'gone', path: ['page'] })
      })
    ).toBeUndefined()
  })

  test('gives no command for a whole page file the designer deleted', () => {
    expect(
      takeTheirsCommandOf({
        journey: 'j',
        clash: clash({ kind: 'designerRemoved', path: ['page'] })
      })
    ).toBeUndefined()
  })

  test('gives a command for a whole page both sides added', () => {
    expect(
      takeTheirsCommandOf({ journey: 'j', clash: clash({ path: ['page'] }) })
    ).toBe('tim prototype take-theirs j page --page crossing')
  })

  test('gives a line a shell splits back into the journey, the keys and the page, for keys with a space and a quote', async () => {
    const path = ['fields', "it's here", 'with space', 'label']

    const line = takeTheirsCommandOf({
      journey: 'high-risk-plants',
      clash: clash({ pageId: "page's name", path })
    })

    expect(await argumentsOfShellLine(line)).toEqual([
      'prototype',
      'take-theirs',
      'high-risk-plants',
      ...path,
      '--page',
      "page's name"
    ])
  })
})
