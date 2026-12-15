import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import * as yaml from 'js-yaml'
import {
  customTemplateOf,
  journeyEntryOf,
  pageMarkdownOf
} from '../page-files.js'
import { blobIdOf } from './blob-id.js'

const SHORT_SHA_LENGTH = 7

const journeyDocumentOf = ({ journey, set, source, exportedPages }) => ({
  id: journey,
  name: set.setId,
  start: exportedPages[0].page.id,
  homepage: {
    family: 'other',
    version: 1,
    status: 'in-design',
    title: set.setId,
    description: `Taken from ${set.frontend} at ${source.commit.slice(0, SHORT_SHA_LENGTH)}.`
  },
  pages: exportedPages.map((exported, index) =>
    journeyEntryOf(exported, {
      nextPageId: exportedPages[index + 1]?.page.id
    })
  )
})

const pageFilesOf = ({ journey, exported }) => [
  [`content/${journey}/pages/${exported.page.id}.md`, pageMarkdownOf(exported)],
  ...(exported.kind === 'custom'
    ? [
        [
          `app/views/${journey}/${exported.page.id}.html`,
          customTemplateOf(exported)
        ]
      ]
    : [])
]

export const snapshotFilesOf = ({ journey, set, source, exportedPages }) => [
  [
    `content/${journey}/journey.yaml`,
    yaml.dump(journeyDocumentOf({ journey, set, source, exportedPages }))
  ],
  ...exportedPages.flatMap((exported) => pageFilesOf({ journey, exported }))
]

export const writeSnapshotFiles = (prototypeDir, writtenFiles) =>
  Object.fromEntries(
    writtenFiles.map(([path, content]) => {
      const file = join(prototypeDir, path)
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, content)
      return [path, blobIdOf(content)]
    })
  )
