import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import * as yaml from 'js-yaml'
import {
  customTemplateOf,
  journeyEntryOf,
  pageMarkdownOf
} from '../page-files.js'
import { blobIdOf } from './blob-id.js'
import { picturePathOf } from './record.js'
import { shortCommitOf } from './source.js'
import { rulesSkippingPartsOf } from './status-plan.js'

const previewOf = (sampleAnswers) =>
  Object.keys(sampleAnswers).length > 0
    ? { preview: { data: sampleAnswers } }
    : {}

const nextFlowPageIdOf = (exported, flowPages) =>
  exported.outsideFlow
    ? undefined
    : flowPages[flowPages.indexOf(exported) + 1]?.page.id

const journeyDocumentOf = ({
  journey,
  set,
  source,
  exportedPages,
  walkAnswers,
  listBackedSampleAnswers,
  plan
}) => {
  const flowPages = exportedPages.filter(({ outsideFlow }) => !outsideFlow)
  return {
    id: journey,
    name: set.name,
    start: exportedPages[0].page.id,
    homepage: {
      family: 'other',
      version: 1,
      status: 'in-design',
      title: set.name,
      description: `Taken from ${set.frontend} at ${shortCommitOf(source.commit)}.`
    },
    ...previewOf({
      ...walkAnswers.sampleAnswers,
      ...listBackedSampleAnswers
    }),
    pages: exportedPages.map((exported) =>
      journeyEntryOf(exported, {
        nextPageId: nextFlowPageIdOf(exported, flowPages),
        nextRules: rulesSkippingPartsOf({
          plan,
          pageId: exported.page.id,
          rules: walkAnswers.nextRulesByPageId[exported.page.id]
        }),
        doneKey: plan.doneKeyByPageId[exported.page.id]
      })
    )
  }
}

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

const pictureFilesOf = ({ journey, exportedPages }) =>
  exportedPages
    .flatMap(({ picture, errorStates }) => [
      picture,
      ...errorStates.map((errorState) => errorState.picture)
    ])
    .filter(Boolean)
    .map((picture) => [
      picturePathOf({ journey, fileName: picture.fileName }),
      picture.image
    ])

const hooksFilesOf = ({ journey, exportedPages }) =>
  exportedPages.some(({ laidOutFromTrace }) => laidOutFromTrace)
    ? [
        [
          `app/lib/${journey}/hooks.js`,
          "module.exports = require('../snapshot-journeys/snapshot-view-hook')\n"
        ]
      ]
    : []

export const snapshotFilesOf = ({
  journey,
  set,
  source,
  exportedPages,
  walkAnswers,
  listBackedSampleAnswers = {},
  referenceFiles = [],
  plan
}) => [
  [
    `content/${journey}/journey.yaml`,
    yaml.dump(
      journeyDocumentOf({
        journey,
        set,
        source,
        exportedPages,
        walkAnswers,
        listBackedSampleAnswers,
        plan
      })
    )
  ],
  ...exportedPages.flatMap((exported) => pageFilesOf({ journey, exported })),
  ...pictureFilesOf({ journey, exportedPages }),
  ...hooksFilesOf({ journey, exportedPages }),
  ...referenceFiles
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
