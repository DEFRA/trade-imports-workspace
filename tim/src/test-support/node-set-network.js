import { readFileSync } from 'node:fs'
import { createDockerHubClient } from '../clients/docker-hub-client.js'
import { createNodejsDistClient } from '../clients/nodejs-dist-client.js'
import { createNpmRegistryClient } from '../clients/npm-registry-client.js'

export const DOCKER_HUB = 'https://hub.docker.com'
export const NODEJS_DIST = 'https://nodejs.org'
export const NPM_REGISTRY = 'https://registry.npmjs.org'

const fixture = (path) =>
  JSON.parse(
    readFileSync(new URL(`./fixtures/${path}`, import.meta.url), 'utf8')
  )

const tagsPage = (names) => ({
  count: names.length,
  next: null,
  previous: null,
  results: fixture('docker-hub/node-tags-page-1.json').results.filter(
    ({ name }) => names.includes(name)
  )
})

const NPM_DOCUMENT = {
  name: 'npm',
  versions: { '11.19.0': {}, '11.21.0': {}, '11.21.3': {} },
  time: {
    '11.19.0': '2026-10-01T00:00:00.000Z',
    '11.21.0': '2026-11-20T00:00:00.000Z',
    '11.21.3': '2026-12-01T00:00:00.000Z'
  }
}

/**
 * Answer Docker Hub, nodejs.org and the npm registry as the Node set reads
 * them: both base images with tags for Node 26.13.1 and 26.15.1, the
 * nodejs.org index fixture, and three npm 11 releases.
 *
 * @param {(origin: string) => import('nock').Scope} mockPool - From `installHttpMocks`
 * @param {object} [options]
 * @param {string[]} [options.developmentTags] - The tags defradigital/node-development has
 */
export const answerNodeSetNetwork = (
  mockPool,
  { developmentTags = ['3.2.13-node26.15.1', '3.2.8-node26.13.1'] } = {}
) => {
  mockPool(DOCKER_HUB)
    .get('/v2/namespaces/defradigital/repositories/node/tags')
    .query(true)
    .reply(200, tagsPage(['3.2.13-node26.15.1', '3.2.8-node26.13.1']))
    .get('/v2/namespaces/defradigital/repositories/node-development/tags')
    .query(true)
    .reply(200, tagsPage(developmentTags))
  mockPool(NODEJS_DIST)
    .get('/dist/index.json')
    .reply(200, fixture('nodejs-dist/index.json'))
  mockPool(NPM_REGISTRY).get('/npm').reply(200, NPM_DOCUMENT).persist()
}

/**
 * The clients the Node set reads through, pointed at the origins
 * {@link answerNodeSetNetwork} answers.
 *
 * @returns {{dockerHub: object, nodejs: object, npm: object}}
 */
export const nodeSetClients = () => ({
  dockerHub: createDockerHubClient({ baseUrl: DOCKER_HUB }),
  nodejs: createNodejsDistClient({ baseUrl: `${NODEJS_DIST}/dist` }),
  npm: createNpmRegistryClient({ registry: NPM_REGISTRY })
})
