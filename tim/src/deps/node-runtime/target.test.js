import { describe, expect, test } from 'vitest'
import { nodeSetTarget } from './target.js'

const NOW = new Date('2026-12-18T12:00:00Z')

const NODE_SET = {
  name: 'node',
  policy: 'ci-is-enough',
  runtime: {
    images: ['defradigital/node', 'defradigital/node-development'],
    tagPattern: '',
    majorPolicy: 'changelog-driven',
    securityReleasesSkipCooldown: true
  }
}

const nodeRelease = (
  version,
  date,
  { npm = '11.19.0', lts = 'Krypton', security = false } = {}
) => ({
  version,
  date,
  npm,
  lts,
  security
})

const NODE_26_13_1 = nodeRelease('26.13.1', '2026-11-12')
const NODE_26_14_0 = nodeRelease('26.14.0', '2026-12-01', { npm: '11.20.0' })
const NODE_26_15_0 = nodeRelease('26.15.0', '2026-12-08', {
  npm: '11.21.0',
  security: true
})
const NODE_26_15_1 = nodeRelease('26.15.1', '2026-12-09', { npm: '11.21.0' })
const NODE_26_16_0 = nodeRelease('26.16.0', '2026-12-15', { npm: '11.22.0' })

const imageRelease = (image, release, pushedAt) => ({
  tag: `${image}-node${release.version}`,
  image,
  node: release.version,
  pushedAt,
  release
})

const IMAGE_26_13_1 = imageRelease(
  '3.2.8',
  NODE_26_13_1,
  '2026-11-20T08:00:00Z'
)
const IMAGE_26_14_0 = imageRelease(
  '3.2.12',
  NODE_26_14_0,
  '2026-12-02T08:00:00Z'
)
const IMAGE_26_15_1 = imageRelease(
  '3.2.13',
  NODE_26_15_1,
  '2026-12-17T08:00:00Z'
)
const IMAGE_26_16_0 = imageRelease(
  '3.2.14',
  NODE_26_16_0,
  '2026-12-16T08:00:00Z'
)

const repoOn = (
  repo,
  node,
  { tag = `3.2.8-node${node}`, npm = '11.19.0' } = {}
) => ({
  repo,
  read: true,
  node,
  tag,
  image: tag ? tag.split('-')[0] : null,
  npm
})

const targetFor = ({
  repos = [repoOn('trade-imports-animals-frontend', '26.13.1')],
  imageReleases = [IMAGE_26_13_1, IMAGE_26_14_0],
  nodeReleases = [NODE_26_13_1, NODE_26_14_0],
  npmVersions = ['11.19.0', '11.20.0', '11.20.1'],
  set = NODE_SET
} = {}) =>
  nodeSetTarget({
    repos,
    imageReleases,
    nodeReleases,
    npmVersions,
    set,
    cooldownDays: 7,
    now: NOW
  })

describe('#nodeSetTarget', () => {
  test('Should target the newest base image release on the current line past the cooldown, as ci-is-enough', () => {
    const { line, target } = targetFor()

    expect({ line, target }).toEqual({
      line: 26,
      target: {
        tag: '3.2.12-node26.14.0',
        image: '3.2.12',
        node: '26.14.0',
        npm: '11.20.1',
        policy: 'ci-is-enough',
        installable: true,
        installableOn: '2026-12-09',
        skipsCooldown: false,
        reason: null
      }
    })
  })

  test('Should mark a repo on an older Node of the line as behind by that jump, under the set policy', () => {
    const { repos } = targetFor()

    expect(repos[0]).toMatchObject({
      behind: true,
      jump: 'minor',
      policy: 'ci-is-enough'
    })
  })

  test('Should leave out a newer release that is still inside the cooldown and is not a security fix', () => {
    const { target } = targetFor({
      imageReleases: [IMAGE_26_13_1, IMAGE_26_14_0, IMAGE_26_16_0],
      nodeReleases: [NODE_26_13_1, NODE_26_14_0, NODE_26_16_0]
    })

    expect(target.node).toBe('26.14.0')
  })

  test('Should target the first image at or above a security release whatever its age, and say why', () => {
    const { target, security } = targetFor({
      imageReleases: [IMAGE_26_13_1, IMAGE_26_14_0, IMAGE_26_15_1],
      nodeReleases: [NODE_26_13_1, NODE_26_14_0, NODE_26_15_0, NODE_26_15_1]
    })

    expect({ target, security }).toEqual({
      target: {
        tag: '3.2.13-node26.15.1',
        image: '3.2.13',
        node: '26.15.1',
        npm: '11.21.0',
        policy: 'ci-is-enough',
        installable: true,
        installableOn: '2026-12-24',
        skipsCooldown: true,
        reason:
          'nodejs.org marks 26.15.0 as a security release, so it skips the cooldown'
      },
      security: {
        releases: ['26.15.0'],
        floor: '26.15.0',
        skipsCooldown: true,
        reason: 'nodejs.org marks 26.15.0 as a security release',
        waitingForImage: null
      }
    })
  })

  test('Should wait for an image when no base image carries a security release yet', () => {
    const { target, security } = targetFor({
      nodeReleases: [NODE_26_13_1, NODE_26_14_0, NODE_26_15_0]
    })

    expect({
      node: target.node,
      waitingForImage: security.waitingForImage
    }).toEqual({
      node: '26.14.0',
      waitingForImage: { node: '26.15.0', since: '2026-12-08' }
    })
  })

  test('Should keep a security release inside the cooldown when the runtime does not let it skip', () => {
    const { target } = targetFor({
      imageReleases: [IMAGE_26_13_1, IMAGE_26_14_0, IMAGE_26_15_1],
      nodeReleases: [NODE_26_13_1, NODE_26_14_0, NODE_26_15_0, NODE_26_15_1],
      set: {
        ...NODE_SET,
        runtime: { ...NODE_SET.runtime, securityReleasesSkipCooldown: false }
      }
    })

    expect(target.node).toBe('26.14.0')
  })

  test('Should report no security release once every repo on the line runs it or newer', () => {
    const { security } = targetFor({
      repos: [repoOn('trade-imports-animals-frontend', '26.15.1')],
      imageReleases: [IMAGE_26_15_1],
      nodeReleases: [NODE_26_15_0, NODE_26_15_1]
    })

    expect(security).toBeNull()
  })

  test('Should move a repo on a lower major to the current line under the major policy', () => {
    const { repos } = targetFor({
      repos: [
        repoOn('trade-imports-animals-frontend', '26.13.1'),
        repoOn('trade-imports-ins-administration', '24.22.3')
      ]
    })

    expect(repos[1]).toMatchObject({
      behind: true,
      jump: 'major',
      policy: 'changelog-driven',
      changelogs: ['CHANGELOG_V25.md', 'CHANGELOG_V26.md']
    })
  })

  test('Should target the first image on a lower major that carries a security release on that major, skipping the cooldown', () => {
    const node24Fixed = nodeRelease('24.22.4', '2026-12-15', {
      npm: '10.9.9',
      lts: 'Jod',
      security: true
    })
    const { olderLines } = targetFor({
      repos: [
        repoOn('trade-imports-animals-frontend', '26.14.0', {
          tag: '3.2.12-node26.14.0',
          npm: '11.20.1'
        }),
        repoOn('trade-imports-ins-administration', '24.22.3', { npm: null })
      ],
      imageReleases: [
        IMAGE_26_13_1,
        IMAGE_26_14_0,
        imageRelease('3.2.14', node24Fixed, '2026-12-16T08:00:00Z')
      ],
      nodeReleases: [NODE_26_13_1, NODE_26_14_0, node24Fixed]
    })

    expect(olderLines).toEqual([
      {
        line: 24,
        security: {
          releases: ['24.22.4'],
          floor: '24.22.4',
          skipsCooldown: true,
          reason: 'nodejs.org marks 24.22.4 as a security release',
          waitingForImage: null
        },
        target: {
          tag: '3.2.14-node24.22.4',
          image: '3.2.14',
          node: '24.22.4',
          npm: '10.9.9',
          policy: 'ci-is-enough',
          installable: true,
          installableOn: '2026-12-23',
          skipsCooldown: true,
          reason:
            'nodejs.org marks 24.22.4 as a security release, so it skips the cooldown'
        }
      }
    ])
  })

  test('Should list a lower major with a security release no image carries yet, with no target', () => {
    const node24Fixed = nodeRelease('24.22.4', '2026-12-15', {
      lts: 'Jod',
      security: true
    })
    const { olderLines } = targetFor({
      repos: [
        repoOn('trade-imports-animals-frontend', '26.13.1'),
        repoOn('trade-imports-ins-administration', '24.22.3')
      ],
      nodeReleases: [NODE_26_13_1, NODE_26_14_0, node24Fixed]
    })

    expect(olderLines).toEqual([
      expect.objectContaining({
        line: 24,
        target: null,
        security: expect.objectContaining({
          waitingForImage: { node: '24.22.4', since: '2026-12-15' }
        })
      })
    ])
  })

  test('Should list no lower major that has no security release newer than its repos', () => {
    const { olderLines } = targetFor({
      repos: [
        repoOn('trade-imports-animals-frontend', '26.13.1'),
        repoOn('trade-imports-ins-administration', '24.22.3')
      ]
    })

    expect(olderLines).toEqual([])
  })

  test('Should move a repo on the target Node but an older image release as an image jump', () => {
    const { repos } = targetFor({
      repos: [
        repoOn('trade-imports-animals-frontend', '26.14.0', {
          tag: '3.2.11-node26.14.0',
          npm: '11.20.1'
        })
      ]
    })

    expect(repos[0]).toMatchObject({ behind: true, jump: 'image' })
  })

  test('Should leave a repo on the target tag and npm up to date', () => {
    const { repos } = targetFor({
      repos: [
        repoOn('trade-imports-animals-frontend', '26.14.0', {
          tag: '3.2.12-node26.14.0',
          npm: '11.20.1'
        })
      ]
    })

    expect(repos[0]).toMatchObject({ behind: false, jump: null })
  })

  test('Should leave a repo on a newer Node and image than the installable target up to date when its npm matches its own Node', () => {
    const { target, repos } = targetFor({
      repos: [
        repoOn('trade-imports-animals-frontend', '26.15.1', {
          tag: '3.2.13-node26.15.1',
          npm: '11.21.0'
        })
      ],
      imageReleases: [IMAGE_26_14_0, IMAGE_26_15_1],
      nodeReleases: [NODE_26_14_0, NODE_26_15_1]
    })

    expect({ target: target.tag, repo: repos[0] }).toMatchObject({
      target: '3.2.12-node26.14.0',
      repo: { behind: false, jump: null, policy: null, to: null }
    })
  })

  test("Should move a repo on a newer Node than the target only to the target's npm when it is above the npm its own Node bundles, on its own tag", () => {
    const { repos } = targetFor({
      repos: [
        repoOn('trade-imports-animals-frontend', '26.15.1', {
          tag: '3.2.13-node26.15.1',
          npm: '11.19.0'
        })
      ],
      imageReleases: [IMAGE_26_14_0, IMAGE_26_15_1],
      nodeReleases: [NODE_26_14_0, NODE_26_15_1],
      npmVersions: ['11.19.0', '11.20.0', '11.21.3']
    })

    expect(repos[0]).toMatchObject({
      behind: true,
      jump: 'npm',
      policy: 'ci-is-enough',
      to: { tag: '3.2.13-node26.15.1', node: '26.15.1', npm: '11.21.3' }
    })
  })

  test('Should give a repo with no image tag, on a newer Node than the target, an npm move on a tag that carries its own Node', () => {
    const { repos } = targetFor({
      repos: [
        repoOn('trade-imports-performance-tests', '26.15.1', {
          tag: null,
          npm: '11.19.0'
        })
      ],
      imageReleases: [IMAGE_26_14_0, IMAGE_26_15_1],
      nodeReleases: [NODE_26_14_0, NODE_26_15_1]
    })

    expect(repos[0]).toMatchObject({
      behind: true,
      jump: 'npm',
      to: { tag: '3.2.13-node26.15.1', node: '26.15.1', npm: '11.21.0' }
    })
  })

  test('Should give a repo with no image tag, on a Node no base image carries, an npm move with no tag', () => {
    const { repos } = targetFor({
      repos: [
        repoOn('trade-imports-performance-tests', '26.16.0', {
          tag: null,
          npm: '11.19.0'
        })
      ],
      nodeReleases: [NODE_26_13_1, NODE_26_14_0, NODE_26_16_0]
    })

    expect(repos[0]).toMatchObject({
      behind: true,
      jump: 'npm',
      to: { tag: null, node: '26.16.0', npm: '11.22.0' }
    })
  })

  test("Should move a repo on the target Node but a newer image release only to the target's npm, on its own tag", () => {
    const { repos } = targetFor({
      repos: [
        repoOn('trade-imports-animals-frontend', '26.14.0', {
          tag: '3.2.13-node26.14.0',
          npm: '11.20.0'
        })
      ]
    })

    expect(repos[0]).toMatchObject({
      behind: true,
      jump: 'npm',
      to: { tag: '3.2.13-node26.14.0', node: '26.14.0', npm: '11.20.1' }
    })
  })

  test('Should move a repo on a newer Node than a security release target only to the npm its own Node bundles, on its own tag', () => {
    const { target, repos } = targetFor({
      repos: [
        repoOn('trade-imports-animals-frontend', '26.13.1'),
        repoOn('trade-imports-ins-frontend', '26.16.0', {
          tag: '3.2.14-node26.16.0',
          npm: '11.21.0'
        })
      ],
      imageReleases: [IMAGE_26_13_1, IMAGE_26_14_0, IMAGE_26_15_1],
      nodeReleases: [
        NODE_26_13_1,
        NODE_26_14_0,
        NODE_26_15_0,
        NODE_26_15_1,
        NODE_26_16_0
      ]
    })

    expect({
      target: target.tag,
      skipsCooldown: target.skipsCooldown,
      repo: repos[1]
    }).toMatchObject({
      target: '3.2.13-node26.15.1',
      skipsCooldown: true,
      repo: {
        behind: true,
        jump: 'npm',
        to: { tag: '3.2.14-node26.16.0', node: '26.16.0', npm: '11.22.0' }
      }
    })
  })

  test('Should move a repo on the target tag with an older npm to the target npm on the same tag', () => {
    const { repos } = targetFor({
      repos: [
        repoOn('trade-imports-animals-frontend', '26.14.0', {
          tag: '3.2.12-node26.14.0',
          npm: '11.19.0'
        })
      ]
    })

    expect(repos[0]).toMatchObject({
      behind: true,
      jump: 'npm',
      to: { tag: '3.2.12-node26.14.0', node: '26.14.0', npm: '11.20.1' }
    })
  })

  test('Should move a repo behind the target to the target tag, Node and npm', () => {
    const { repos } = targetFor()

    expect(repos[0].to).toEqual({
      tag: '3.2.12-node26.14.0',
      node: '26.14.0',
      npm: '11.20.1'
    })
  })

  test('Should never target an npm older than a repo pins', () => {
    const { target } = targetFor({
      repos: [
        repoOn('trade-imports-animals-frontend', '26.13.1', { npm: '11.30.0' })
      ]
    })

    expect(target.npm).toBe('11.30.0')
  })

  test('Should leave a repo it could not read out of the move', () => {
    const { repos } = targetFor({
      repos: [
        repoOn('trade-imports-animals-frontend', '26.13.1'),
        {
          repo: 'trade-imports-idm-stub',
          read: false,
          node: null,
          tag: null,
          image: null,
          npm: null
        }
      ]
    })

    expect(repos[1]).toMatchObject({ behind: false, jump: null })
  })

  test('Should offer a newer even major nodejs.org marks LTS as the major, never the target', () => {
    const node28 = nodeRelease('28.1.0', '2026-11-01', {
      npm: '12.0.0',
      lts: 'Lumen'
    })
    const node27 = nodeRelease('27.4.0', '2026-11-01', {
      npm: '12.0.0',
      lts: false
    })
    const { target, major } = targetFor({
      imageReleases: [
        IMAGE_26_13_1,
        IMAGE_26_14_0,
        imageRelease('3.3.0', node27, '2026-11-02T08:00:00Z'),
        imageRelease('3.3.1', node28, '2026-11-02T08:00:00Z')
      ],
      nodeReleases: [NODE_26_13_1, NODE_26_14_0, node27, node28]
    })

    expect({ target: target.node, major }).toEqual({
      target: '26.14.0',
      major: {
        tag: '3.3.1-node28.1.0',
        image: '3.3.1',
        node: '28.1.0',
        lts: 'Lumen',
        policy: 'changelog-driven',
        installable: true,
        installableOn: '2026-11-09',
        changelogs: ['CHANGELOG_V27.md', 'CHANGELOG_V28.md']
      }
    })
  })

  test('Should offer no major while the newer major is not LTS', () => {
    const node28 = nodeRelease('28.0.0', '2026-11-01', {
      npm: '12.0.0',
      lts: false
    })
    const { major } = targetFor({
      imageReleases: [
        IMAGE_26_13_1,
        imageRelease('3.3.0', node28, '2026-11-02T08:00:00Z')
      ],
      nodeReleases: [NODE_26_13_1, node28]
    })

    expect(major).toBeNull()
  })
})
