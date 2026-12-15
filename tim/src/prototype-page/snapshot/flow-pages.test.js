import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { FIXTURE_CHECKOUT } from '../../test-support/export-fixtures.js'
import { flowPagesOf } from './flow-pages.js'

const FLOW = 'src/server/app/sets/demo-set/journeys/linear/flow/flow.js'
const folders = []

const checkoutWith = (flowSource) => {
  const checkoutDir = mkdtempSync(join(tmpdir(), 'tim-flow-pages-'))
  folders.push(checkoutDir)
  mkdirSync(join(checkoutDir, 'flow'))
  writeFileSync(join(checkoutDir, 'flow', 'flow.js'), flowSource)
  return checkoutDir
}

afterEach(() =>
  folders.splice(0).forEach((dir) => rmSync(dir, { recursive: true }))
)

describe('#flowPagesOf', () => {
  test('Should list every page of every section in the flow file order', async () => {
    const pages = await flowPagesOf({
      checkoutDir: FIXTURE_CHECKOUT,
      flow: FLOW
    })

    expect(pages.map(({ id }) => id)).toEqual(
      expect.arrayContaining(['arrival-status', 'origin'])
    )
    expect(pages.findIndex(({ id }) => id === 'arrival-status')).toBeLessThan(
      pages.findIndex(({ id }) => id === 'origin')
    )
  })

  test('Should refuse a flow file that imports a package, naming the file', async () => {
    const checkoutDir = checkoutWith(
      "import 'some-package-that-is-not-installed'\nexport const sections = []\n"
    )

    await expect(
      flowPagesOf({ checkoutDir, flow: 'flow/flow.js' })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message: expect.stringContaining(
        "Can't read the page order from flow/flow.js"
      )
    })
  })

  test('Should log a flow file that imports a missing package, with the error itself', async () => {
    const checkoutDir = checkoutWith(
      "import 'some-package-that-is-not-installed'\nexport const sections = []\n"
    )
    const logged = []
    const log = (message, details) => logged.push([message, details])

    await expect(
      flowPagesOf({ checkoutDir, flow: 'flow/flow.js', log })
    ).rejects.toThrow('cannot be imported without installing the frontend')

    expect(logged).toEqual([
      [
        'Could not import the flow file',
        { flow: 'flow/flow.js', err: expect.any(Error) }
      ]
    ])
  })

  test('Should not say a flow file needs the frontend installed when it fails for another reason', async () => {
    const checkoutDir = checkoutWith(
      "throw new Error('the flow file is broken')\n"
    )

    await expect(
      flowPagesOf({ checkoutDir, flow: 'flow/flow.js' })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message:
        "Can't read the page order from flow/flow.js: the flow file is broken"
    })
  })

  test('Should refuse a flow file that lists no pages', async () => {
    const checkoutDir = checkoutWith('export const sections = []\n')

    await expect(
      flowPagesOf({ checkoutDir, flow: 'flow/flow.js' })
    ).rejects.toMatchObject({
      code: 'USAGE',
      message: 'The flow file flow/flow.js lists no pages.'
    })
  })
})
