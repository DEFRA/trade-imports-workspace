import { describe, test, expect, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { recordedSuite, SUITE_PAGE_PATH } from './recorded-suite.js'

const PAGE_ADDRESSES = {
  dashboard: '/demo-set',
  hub: '/demo-set/notifications/{journeyId}'
}
const PAGES = [
  { id: 'dashboard', slug: '' },
  { id: 'hub', slug: 'hub' }
]

describe('recordedSuite readTrace', () => {
  let outputDir

  afterEach(() => rmSync(outputDir, { recursive: true, force: true }))

  test('reports only the hub for a walk that loaded the hub address', async () => {
    outputDir = mkdtempSync(join(tmpdir(), 'tim-recorded-suite-'))
    const suite = recordedSuite({
      walks: [
        {
          test: 'hub-walk',
          loads: [{ path: '/demo-set/notifications/J-1', html: '<main/>' }]
        }
      ]
    })
    await suite.runFit({ outputDir })

    const reached = await suite.readTrace({
      tracePath: join(outputDir, 'hub-walk', 'trace.zip'),
      pages: PAGES,
      pagePath: SUITE_PAGE_PATH,
      pageAddresses: PAGE_ADDRESSES
    })

    expect(reached).toEqual(['hub'])
  })
})
