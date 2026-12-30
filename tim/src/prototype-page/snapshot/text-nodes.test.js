import { load } from 'cheerio'
import { describe, expect, test } from 'vitest'
import { SURROUNDING_SPACE, textNodesOf } from './text-nodes.js'

describe('#textNodesOf', () => {
  test('gives every text node under an element in document order', () => {
    const $ = load('<div>One <b>two</b> <i><u>three</u></i></div>')

    expect(textNodesOf($('div')[0]).map(({ data }) => data)).toEqual([
      'One ',
      'two',
      ' ',
      'three'
    ])
  })
})

describe('SURROUNDING_SPACE', () => {
  test('splits a text into its leading space, its words and its trailing space', () => {
    expect(SURROUNDING_SPACE.exec('\n  Hello there \n').slice(1)).toEqual([
      '\n  ',
      'Hello there',
      ' \n'
    ])
  })
})
