import { writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const PROXY_CONFIG_FILE = 'tim-proxy.playwright.config.mjs'

const configSource = ({ baseUrl, storageState, noWebServer }) => {
  const overrides = {
    ...(baseUrl ? { baseURL: baseUrl } : {}),
    ...(storageState ? { storageState } : {})
  }
  return `import repoConfig from './playwright.config.js'

const { webServer, ...rest } = repoConfig
const overrides = ${JSON.stringify(overrides)}
const withOverrides = (use) => ({ ...use, ...overrides })

export default {
  ...rest,
  ...(${Boolean(noWebServer)} ? {} : { webServer }),
  use: withOverrides(rest.use),
  projects: (rest.projects ?? []).map((project) => ({
    ...project,
    use: withOverrides(project.use)
  }))
}
`
}

/**
 * Write a Playwright config into a folder tim owns. It takes the repo's own
 * `playwright.config.js` from that folder and sets `baseURL` and
 * `storageState` on the top level and on every project. With `noWebServer` it
 * drops the config's `webServer`.
 *
 * @param {object} args
 * @param {string} args.runDir - The folder holding the repo's `playwright.config.js`
 * @param {string} [args.baseUrl]
 * @param {string} [args.storageState] - Path to a Playwright storage state file
 * @param {boolean} [args.noWebServer]
 * @returns {string} The path of the config written
 */
export const writeProxyConfig = ({
  runDir,
  baseUrl,
  storageState,
  noWebServer
}) => {
  const path = join(runDir, PROXY_CONFIG_FILE)
  writeFileSync(path, configSource({ baseUrl, storageState, noWebServer }))
  return path
}
