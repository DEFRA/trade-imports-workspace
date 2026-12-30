import { describe, expect, test } from 'vitest'
import { copyAsData } from './copy-data.js'

describe('#copyAsData', () => {
  test('Should turn a template-literal function into a Nunjucks string with its argument names', () => {
    const { data, notRead } = copyAsData({
      title: 'Arrival',
      hint: (count, name) => `You have ${count} for ${name}`
    })

    expect(data).toEqual({
      title: 'Arrival',
      hint: {
        nunjucks: 'You have {{ count }} for {{ name }}',
        args: ['count', 'name']
      }
    })
    expect(notRead).toEqual([])
  })

  test('Should read a bare-argument arrow function', () => {
    const { data, notRead } = copyAsData({
      // prettier-ignore
      greeting: name => `Hello ${name}`
    })

    expect(data.greeting).toEqual({
      nunjucks: 'Hello {{ name }}',
      args: ['name']
    })
    expect(notRead).toEqual([])
  })

  test('Should list a function with logic as not read and leave it out of the data', () => {
    const { data, notRead } = copyAsData({
      nested: { label: (count) => (count > 1 ? 'many' : 'one') },
      kept: ['a']
    })

    expect(data).toEqual({ nested: {}, kept: ['a'] })
    expect(notRead).toEqual(['nested.label'])
  })

  test('Should list a leaf whose substitution is an expression as not read', () => {
    const { data, notRead } = copyAsData({
      total: (a, b) => `Total ${a + b}`
    })

    expect(data).toEqual({})
    expect(notRead).toEqual(['total'])
  })
})
