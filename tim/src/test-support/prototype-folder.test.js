import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, test } from 'vitest'
import { makePrototypeWorkspace } from './prototype-folder.js'

const made = []
afterEach(() => made.splice(0).forEach(({ remove }) => remove()))

test('Should lay out a marked workspace with the prototype, its overlay manifest and the files given', () => {
  const folder = makePrototypeWorkspace({
    overlayId: 'demo-set',
    pin: 'c'.repeat(40),
    liveDataPages: ['dashboard'],
    files: { 'content/old/journey.yaml': 'id: old\n' }
  })
  made.push(folder)

  expect(existsSync(join(folder.workspace, 'docs', 'best-practices'))).toBe(
    true
  )
  expect(
    JSON.parse(readFileSync(join(folder.overlayDir, 'overlay.json'), 'utf8'))
  ).toEqual({ pin: 'c'.repeat(40) })
  expect(
    JSON.parse(
      readFileSync(
        join(folder.prototypeRoot, 'app', 'config', 'real-frontends.json'),
        'utf8'
      )
    )
  ).toEqual({
    frontends: {
      plants: { sets: { 'demo-set': { liveDataPages: ['dashboard'] } } }
    }
  })
  expect(
    readFileSync(join(folder.prototypeRoot, 'content/old/journey.yaml'), 'utf8')
  ).toBe('id: old\n')
})
