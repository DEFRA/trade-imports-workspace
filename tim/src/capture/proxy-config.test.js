import { describe, test, expect, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { writeProxyConfig } from './proxy-config.js'

let runDir

afterEach(() => {
  if (runDir) rmSync(runDir, { recursive: true, force: true })
})

const runDirHoldingRepoConfig = () => {
  runDir = mkdtempSync(join(tmpdir(), 'tim-proxy-config-'))
  writeFileSync(
    join(runDir, 'playwright.config.js'),
    `export default {
  testDir: './fit',
  use: { baseURL: 'http://localhost:3000' },
  webServer: { command: 'npm start' },
  projects: [
    { name: 'journeys', use: { baseURL: 'http://localhost:3003' } },
    { name: 'features' }
  ]
}`
  )
  return runDir
}

const loadedConfig = async (path) =>
  (await import(`${pathToFileURL(path).href}?${Date.now()}`)).default

describe('writeProxyConfig', () => {
  test('drops the web server and sets the base URL and storage state on every project', async () => {
    const path = writeProxyConfig({
      runDir: runDirHoldingRepoConfig(),
      baseUrl: 'http://localhost:3059',
      storageState: '/tmp/password.json',
      noWebServer: true
    })

    const config = await loadedConfig(path)

    expect({
      webServer: config.webServer,
      testDir: config.testDir,
      top: config.use,
      projects: config.projects.map(({ name, use }) => ({ name, use }))
    }).toEqual({
      webServer: undefined,
      testDir: './fit',
      top: {
        baseURL: 'http://localhost:3059',
        storageState: '/tmp/password.json'
      },
      projects: [
        {
          name: 'journeys',
          use: {
            baseURL: 'http://localhost:3059',
            storageState: '/tmp/password.json'
          }
        },
        {
          name: 'features',
          use: {
            baseURL: 'http://localhost:3059',
            storageState: '/tmp/password.json'
          }
        }
      ]
    })
  })

  test('keeps the web server and the repo base URLs when only a storage state is given', async () => {
    const path = writeProxyConfig({
      runDir: runDirHoldingRepoConfig(),
      storageState: '/tmp/password.json'
    })

    const config = await loadedConfig(path)

    expect({
      webServer: config.webServer,
      journeys: config.projects[0].use
    }).toEqual({
      webServer: { command: 'npm start' },
      journeys: {
        baseURL: 'http://localhost:3003',
        storageState: '/tmp/password.json'
      }
    })
  })
})
