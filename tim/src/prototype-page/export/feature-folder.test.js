import { basename, join } from 'node:path'
import { describe, expect, test } from 'vitest'
import {
  FIXTURE_CHECKOUT,
  FIXTURE_SET
} from '../../test-support/prototype-stand-in.js'
import { findFeatureFolder } from './feature-folder.js'

const setDir = join(FIXTURE_CHECKOUT, 'src/server/app/sets', FIXTURE_SET)

describe('#findFeatureFolder', () => {
  test('Should find the folder whose page.js exports the page id', async () => {
    const { folder, page } = await findFeatureFolder({
      setDir,
      pageId: 'origin'
    })

    expect(basename(folder)).toBe('origin')
    expect(page).toEqual({ id: 'origin', slug: 'origin' })
  })

  test('Should refuse a page id no folder exports', async () => {
    await expect(
      findFeatureFolder({ setDir, pageId: 'nowhere' })
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})
