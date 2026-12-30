import { describe, expect, test } from 'vitest'
import { npmInstallFindingsIn } from './dockerfile-npm.js'

const dockerfile = (lines) => ({
  file: 'Dockerfile',
  text: [...lines, ''].join('\n')
})

const placesOf = (findings) =>
  findings.map(({ line, text }) => `${line}: ${text}`)

const TEMPLATE_STAGES = [
  `FROM defradigital/node-development:\${PARENT_VERSION} AS development`,
  'COPY --chown=node:node --chmod=755 package*.json .npmrc ./',
  'RUN npm ci',
  'COPY --chown=node:node --chmod=755 . .',
  'FROM development AS production_build',
  'RUN npm run build:frontend',
  `FROM defradigital/node:\${PARENT_VERSION} AS production`,
  'COPY --from=production_build /home/node/package*.json /home/node/.npmrc ./',
  'RUN npm ci --omit=dev'
]

describe('#npmInstallFindingsIn', () => {
  test('Should find nothing when every stage copies .npmrc before npm ci', () => {
    const findings = npmInstallFindingsIn(dockerfile(TEMPLATE_STAGES), {
      npmrcTracked: true
    })

    expect(findings).toEqual([])
  })

  test('Should name each npm ci that runs before its stage copies .npmrc, a stage on another image starting without it', () => {
    const findings = npmInstallFindingsIn(
      dockerfile([
        'FROM defradigital/node-development:3.2.8-node26.13.1 AS development',
        'COPY package*.json ./',
        'RUN npm ci',
        'COPY . .',
        'FROM defradigital/node:3.2.8-node26.13.1 AS production',
        'COPY --from=development /home/node/package*.json ./',
        'RUN npm ci --omit=dev'
      ]),
      { npmrcTracked: true }
    )

    expect(
      findings.map(({ check, line, text, message }) => ({
        check,
        line,
        text,
        message
      }))
    ).toEqual([
      {
        check: 'dockerfile-npm',
        line: 3,
        text: 'RUN npm ci',
        message:
          "npm ci runs before this stage copies .npmrc, so the install ignores the repo's npm settings, such as min-release-age. Copy .npmrc beside package*.json first."
      },
      {
        check: 'dockerfile-npm',
        line: 7,
        text: 'RUN npm ci --omit=dev',
        message:
          "npm ci runs before this stage copies .npmrc, so the install ignores the repo's npm settings, such as min-release-age. Copy .npmrc beside package*.json first."
      }
    ])
  })

  test('Should let a stage built from an earlier stage keep the .npmrc that stage copied', () => {
    const findings = npmInstallFindingsIn(
      dockerfile([
        'FROM node:26.13.1 AS deps',
        'COPY package*.json .npmrc ./',
        'FROM deps AS build',
        'RUN npm ci'
      ]),
      { npmrcTracked: true }
    )

    expect(findings).toEqual([])
  })

  test('Should name npm install, on a line continued with a backslash, and leave a global install alone', () => {
    const findings = npmInstallFindingsIn(
      dockerfile([
        'FROM node:26.13.1',
        'COPY package*.json .npmrc ./',
        'RUN npm install -g npm@11.19.0',
        'RUN apk add git \\',
        '  && npm install --ignore-scripts'
      ]),
      { npmrcTracked: true }
    )

    expect(placesOf(findings)).toEqual(['4: RUN apk add git \\'])
  })

  test('Should leave npm ci alone in a repo that tracks no .npmrc', () => {
    const findings = npmInstallFindingsIn(
      dockerfile(['FROM node:26.13.1', 'COPY package*.json ./', 'RUN npm ci']),
      { npmrcTracked: false }
    )

    expect(findings).toEqual([])
  })
})
