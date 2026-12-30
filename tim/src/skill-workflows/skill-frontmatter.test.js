import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { load } from 'js-yaml'
import { describe, expect, it } from 'vitest'

const SKILLS_FOLDER = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  '..',
  '.claude',
  'skills'
)

const skillFileOf = (name) => join(SKILLS_FOLDER, name, 'SKILL.md')

const skillNames = () =>
  readdirSync(SKILLS_FOLDER, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .filter((name) => existsSync(skillFileOf(name)))

const frontmatterOf = (name) => {
  const text = readFileSync(skillFileOf(name), 'utf8')
  const block = /^---\n([\s\S]*?)\n---\n/.exec(text)
  return block ? load(block[1]) : undefined
}

describe('workspace skill frontmatter', () => {
  it.each(skillNames())(
    '%s has frontmatter that parses, naming its folder and with a description',
    (name) => {
      const frontmatter = frontmatterOf(name)

      expect(frontmatter).toEqual(
        expect.objectContaining({
          name,
          description: expect.stringMatching(/\S/)
        })
      )
    }
  )
})
