import { describe, expect, test } from 'vitest'
import { baseImageReleases, imageTagParser } from './releases.js'

const TAG_PATTERN =
  '^(?<image>\\d+\\.\\d+\\.\\d+)-node(?<node>\\d+\\.\\d+\\.\\d+)$'

const NODE_26_15_1 = {
  version: '26.15.1',
  date: '2026-12-09',
  npm: '11.21.0',
  lts: 'Krypton',
  security: true
}

describe('#imageTagParser', () => {
  test('Should read the image release and Node version a tag carries', () => {
    expect(imageTagParser(TAG_PATTERN)('3.2.13-node26.15.1')).toEqual({
      image: '3.2.13',
      node: '26.15.1'
    })
  })

  test.each(['latest', '3.2-node26', '3.2.13-node26.15.1-alpine'])(
    'Should read no release from the tag %s',
    (tag) => {
      expect(imageTagParser(TAG_PATTERN)(tag)).toBeNull()
    }
  )
})

describe('#baseImageReleases', () => {
  test('Should keep only the tags every image has, oldest first, each pushed when its newest image was, with its Node release', () => {
    const releases = baseImageReleases({
      tagsOfEachImage: [
        [
          { name: '3.2.13-node26.15.1', pushedAt: '2026-12-12T09:00:00Z' },
          { name: '3.2.8-node26.13.1', pushedAt: '2026-11-20T08:00:00Z' },
          { name: '3.2.14-node26.15.1', pushedAt: '2026-12-16T08:00:00Z' },
          { name: 'latest', pushedAt: '2026-12-16T08:00:00Z' }
        ],
        [
          { name: '3.2.8-node26.13.1', pushedAt: '2026-11-20T08:00:00Z' },
          { name: '3.2.13-node26.15.1', pushedAt: '2026-12-13T10:00:00Z' },
          { name: 'latest', pushedAt: '2026-12-16T08:00:00Z' }
        ]
      ],
      imageTagOf: imageTagParser(TAG_PATTERN),
      nodeReleases: [NODE_26_15_1]
    })

    expect(releases).toEqual([
      {
        tag: '3.2.8-node26.13.1',
        image: '3.2.8',
        node: '26.13.1',
        pushedAt: '2026-11-20T08:00:00Z',
        release: null
      },
      {
        tag: '3.2.13-node26.15.1',
        image: '3.2.13',
        node: '26.15.1',
        pushedAt: '2026-12-13T10:00:00Z',
        release: NODE_26_15_1
      }
    ])
  })
})
