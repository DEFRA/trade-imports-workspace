import { describe, expect, test } from 'vitest'
import { useSnapshotFixture } from '../test-support/snapshot-fixture.js'
import { prototypeRoot } from './prototype-root.js'

const fixture = useSnapshotFixture()

describe('#prototypeRoot', () => {
  test('Should give the design prototype folder under the workspace repos folder', () => {
    expect(prototypeRoot(fixture.root)).toBe(fixture.prototypeDir)
  })
})
