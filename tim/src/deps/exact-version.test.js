import { describe, expect, test } from 'vitest'
import {
  compareExactVersions,
  exactVersionOf,
  isStableVersion,
  jumpBetweenExactVersions
} from './exact-version.js'

const jump = (from, to) =>
  jumpBetweenExactVersions(exactVersionOf(from), exactVersionOf(to))

const compare = (left, right) =>
  Math.sign(compareExactVersions(exactVersionOf(left), exactVersionOf(right)))

describe('#exactVersionOf', () => {
  test.each([
    ['4.2.0', { text: '4.2.0', core: '4.2.0', fourth: 0 }],
    ['v4.2.0', { text: '4.2.0', core: '4.2.0', fourth: 0 }],
    ['5.9.0.7382', { text: '5.9.0.7382', core: '5.9.0', fourth: 7382 }],
    ['v4', { text: '4', core: '4.0.0', fourth: 0 }],
    ['7', { text: '7', core: '7.0.0', fourth: 0 }],
    ['2025.1', { text: '2025.1', core: '2025.1.0', fourth: 0 }],
    ['6.6.1.Final', { text: '6.6.1.Final', core: '6.6.1', fourth: 0 }],
    ['33.3.1-jre', { text: '33.3.1-jre', core: '33.3.1', fourth: 0 }],
    ['3.0.0-RC1', { text: '3.0.0-RC1', core: '3.0.0-RC1', fourth: 0 }]
  ])('Should read %s', (text, version) => {
    expect(exactVersionOf(text)).toEqual(version)
  })

  test.each([['^4.2.0'], ['4.x'], ['latest'], [''], [undefined]])(
    'Should read %s as no exact version',
    (text) => {
      expect(exactVersionOf(text)).toBeNull()
    }
  )
})

describe('#compareExactVersions', () => {
  test('Should order four-part versions by their first three numbers, then the fourth', () => {
    expect([
      compare('5.9.0.7382', '5.9.0.7390'),
      compare('5.9.0.9999', '5.10.0.1'),
      compare('5.9.0.7382', '5.9.0.7382')
    ]).toEqual([-1, -1, 0])
  })
})

describe('#jumpBetweenExactVersions', () => {
  test.each([
    ['5.9.0.7382', '5.9.0.7390', 'patch'],
    ['5.9.0.7382', '5.10.0.1', 'minor'],
    ['4', '7', 'major'],
    ['v4', 'v4.1', 'minor'],
    ['2.10.1', '3.0.0-RC1', 'prerelease']
  ])('Should call %s to %s a %s', (from, to, expected) => {
    expect(jump(from, to)).toBe(expected)
  })
})

describe('#isStableVersion', () => {
  test.each([
    ['2.0.5', true],
    ['6.6.1.Final', true],
    ['3.0.0-RC1', false],
    ['1.0.0-SNAPSHOT', false],
    ['not-a-version', false]
  ])('Should call %s stable: %s', (text, stable) => {
    expect(isStableVersion(text)).toBe(stable)
  })
})
