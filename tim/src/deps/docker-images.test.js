import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { execaSync } from 'execa'
import { describe, test, expect } from 'vitest'
import {
  findDockerFiles,
  imageReferenceOf,
  imagesInComposeFile,
  imagesInDockerfile
} from './docker-images.js'
import { trackFiles } from '../test-support/deps-workspace.js'

const checkoutHolding = (files) => {
  const root = mkdtempSync(join(tmpdir(), 'tim-docker-images-'))
  execaSync('git', ['init', '--quiet'], { cwd: root })
  trackFiles(root, files)
  return root
}

describe('#imageReferenceOf', () => {
  test('Should split a Docker Hub image into its name and tag', () => {
    expect(imageReferenceOf('grafana/k6:2.3.0')).toEqual({
      name: 'grafana/k6',
      tag: '2.3.0',
      image: 'grafana/k6'
    })
  })

  test('Should keep the registry host out of the name and in the image', () => {
    expect(
      imageReferenceOf('mcr.microsoft.com/playwright:v1.66.1-jammy')
    ).toEqual({
      registry: 'mcr.microsoft.com',
      name: 'playwright',
      tag: 'v1.66.1-jammy',
      image: 'mcr.microsoft.com/playwright'
    })
  })

  test('Should read an image with no tag, and a registry with a port', () => {
    expect([
      imageReferenceOf('amazon/aws-cli'),
      imageReferenceOf('localhost:5000/tools/app:1.0')
    ]).toEqual([
      { name: 'amazon/aws-cli', image: 'amazon/aws-cli' },
      {
        registry: 'localhost:5000',
        name: 'tools/app',
        tag: '1.0',
        image: 'localhost:5000/tools/app'
      }
    ])
  })

  test('Should leave out the digest', () => {
    expect(imageReferenceOf('redis:7.2.3@sha256:abc')).toEqual({
      name: 'redis',
      tag: '7.2.3',
      image: 'redis'
    })
  })

  test('Should give nothing for a reference a variable sets', () => {
    expect([
      // eslint-disable-next-line no-template-curly-in-string -- the variable is the input under test
      imageReferenceOf('defradigital/node:${PARENT_VERSION}'),
      // eslint-disable-next-line no-template-curly-in-string -- the variable is the input under test
      imageReferenceOf('conditional-data-${INCLUDE_DEV_DATA}'),
      imageReferenceOf('')
    ]).toEqual([undefined, undefined, undefined])
  })
})

describe('#imagesInDockerfile', () => {
  test('Should list the images FROM names, leaving out scratch, earlier stages and variables', () => {
    const text = [
      'ARG PARENT_VERSION=3.2.13-node26.15.1',
      'FROM zaproxy/zap-stable:2.17.0 AS zap',
      'FROM scratch AS empty',
      'FROM --platform=linux/amd64 node:26.15.1-bookworm-slim as node',
      // eslint-disable-next-line no-template-curly-in-string -- the variable is the input under test
      'FROM defradigital/node:${PARENT_VERSION} AS production',
      'FROM zap AS copy',
      'from mcr.microsoft.com/playwright:v1.66.1-jammy'
    ].join('\n')

    expect(
      imagesInDockerfile(text).map(({ image, tag }) => [image, tag])
    ).toEqual([
      ['zaproxy/zap-stable', '2.17.0'],
      ['node', '26.15.1-bookworm-slim'],
      ['mcr.microsoft.com/playwright', 'v1.66.1-jammy']
    ])
  })
})

describe('#imagesInComposeFile', () => {
  test('Should list the images image lines name, quoted or not, leaving out empty images and variables', () => {
    const text = [
      'services:',
      '  k6:',
      '    image: grafana/k6:2.3.0',
      '  stub:',
      // eslint-disable-next-line no-template-curly-in-string -- the variable is the input under test
      '    image: defradigital/trade-imports-stub:${TRADE_IMPORTS_STUB:-latest}',
      '  built:',
      "    image: ''",
      '  sql:',
      '    image: "mcr.microsoft.com/mssql/server:2022-latest" # floats'
    ].join('\n')

    expect(
      imagesInComposeFile(text).map(({ image, tag }) => [image, tag])
    ).toEqual([
      ['grafana/k6', '2.3.0'],
      ['mcr.microsoft.com/mssql/server', '2022-latest']
    ])
  })
})

describe('#findDockerFiles', () => {
  test('Should find every Dockerfile and Compose file git tracks, with its images, sorted by path', async () => {
    const root = checkoutHolding({
      Dockerfile: 'FROM grafana/k6:2.3.0\n',
      'compose.yml': 'services:\n  k6:\n    image: grafana/k6:2.3.0\n',
      'docker/stack/infrastructure.compose.yml':
        'services:\n  redis:\n    image: redis:7.2.3\n',
      'src/test/resources/floci/Dockerfile': 'FROM floci/floci:2.7.0\n',
      'README.md': 'FROM nothing:1\n'
    })

    expect(await findDockerFiles(root)).toEqual([
      {
        path: 'compose.yml',
        ecosystem: 'docker-compose',
        images: [{ name: 'grafana/k6', tag: '2.3.0', image: 'grafana/k6' }]
      },
      {
        path: 'docker/stack/infrastructure.compose.yml',
        ecosystem: 'docker-compose',
        images: [{ name: 'redis', tag: '7.2.3', image: 'redis' }]
      },
      {
        path: 'Dockerfile',
        ecosystem: 'docker',
        images: [{ name: 'grafana/k6', tag: '2.3.0', image: 'grafana/k6' }]
      },
      {
        path: 'src/test/resources/floci/Dockerfile',
        ecosystem: 'docker',
        images: [{ name: 'floci/floci', tag: '2.7.0', image: 'floci/floci' }]
      }
    ])
  })

  test('Should leave out files in hidden folders, node_modules, target or the top-level folders it is told to skip', async () => {
    const root = checkoutHolding({
      'docker/stack/compose.yml': 'services:\n  a:\n    image: redis:7\n',
      'docker/stack/.staged/compose.yml':
        'services:\n  a:\n    image: redis:6\n',
      'node_modules/pkg/Dockerfile': 'FROM node:20\n',
      'target/Dockerfile': 'FROM node:20\n',
      'repos/service/Dockerfile': 'FROM node:20\n',
      'tools/repos/Dockerfile': 'FROM node:22\n'
    })

    expect(
      (await findDockerFiles(root, { skipFolders: ['repos'] })).map(
        ({ path }) => path
      )
    ).toEqual(['docker/stack/compose.yml', 'tools/repos/Dockerfile'])
  })
})

describe('#findDockerFiles in a checkout with untracked files', () => {
  test('Should leave out a Dockerfile git does not track', async () => {
    const root = checkoutHolding({ Dockerfile: 'FROM grafana/k6:2.3.0\n' })
    writeFileSync(join(root, 'Dockerfile.scratch'), 'FROM grafana/k6:2.4.0\n')

    const paths = (await findDockerFiles(root)).map(({ path }) => path)

    expect(paths).toEqual(['Dockerfile'])
  })
})
