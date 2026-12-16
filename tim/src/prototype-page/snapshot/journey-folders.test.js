import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import {
  journeyFoldersOf,
  refuseHeldJourneyFolders
} from './journey-folders.js'

describe('#refuseHeldJourneyFolders', () => {
  const prototypes = []

  afterEach(() => {
    prototypes
      .splice(0)
      .forEach((folder) => rmSync(folder, { recursive: true, force: true }))
  })

  const prototypeWith = (paths) => {
    const prototypeDir = mkdtempSync(join(tmpdir(), 'tim-folders-'))
    prototypes.push(prototypeDir)
    paths.forEach((path) =>
      mkdirSync(join(prototypeDir, path), { recursive: true })
    )
    return prototypeDir
  }

  test.each(journeyFoldersOf('trial'))(
    'Should refuse a journey whose folder %s exists, naming it',
    (path) => {
      const prototypeDir = prototypeWith([path])

      expect(() =>
        refuseHeldJourneyFolders({ prototypeDir, journey: 'trial' })
      ).toThrow(
        `The design prototype already holds trial: ${path} exists. Nothing was written.`
      )
    }
  )

  test('Should accept a journey none of whose folders exist', () => {
    const prototypeDir = prototypeWith(['content/other'])

    expect(() =>
      refuseHeldJourneyFolders({ prototypeDir, journey: 'trial' })
    ).not.toThrow()
  })
})
