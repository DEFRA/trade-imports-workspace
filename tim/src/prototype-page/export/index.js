import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import { copyAsData } from '../copy-data.js'
import { boundFieldsOf } from './bound-fields.js'
import { hashOf } from './content-hash.js'
import { sortErrorKeys } from './error-keys.js'
import { findFeatureFolder } from './feature-folder.js'
import { joinReadFields } from './join-read-fields.js'
import { pageKindOf } from './page-kind.js'
import { templateFieldsOf } from './template-fields.js'

const SETS_FOLDER = join('src', 'server', 'app', 'sets')
const COPY_FILE = join('copy', 'copy.en.js')
const SOURCE_FILES = ['page.js', COPY_FILE, 'evaluation.js']

const sourceHashOf = (folder) =>
  hashOf(
    SOURCE_FILES.filter((file) => existsSync(join(folder, file))).map((file) =>
      readFileSync(join(folder, file), 'utf8')
    )
  )

const templateHashOf = (folder) =>
  hashOf(
    readdirSync(folder)
      .filter((file) => file.endsWith('.njk'))
      .sort()
      .map((file) => readFileSync(join(folder, file), 'utf8'))
  )

const englishCopyIn = async (folder) => {
  const exported = await import(pathToFileURL(join(folder, COPY_FILE)).href)
  return exported.copy ?? exported.default
}

const headingOf = ({ words, fields, page }) =>
  [words.title, fields[0]?.label].find(
    (text) => typeof text === 'string' && text !== ''
  ) ?? page.id

const fieldsNotReadOf = (fields) =>
  fields
    .filter(({ notRead }) => notRead.length > 0)
    .map(({ name, notRead }) => ({ field: name, parts: notRead }))

const exportShapeOf = ({
  journey,
  set,
  page,
  kind,
  content,
  errors,
  sortedErrorKeys: { byField, modelled, notModelled },
  fieldsNotRead,
  unrecognisedGates,
  sourceHash,
  templateHash,
  copyFile
}) => ({
  journey,
  set,
  page: {
    id: page.id,
    slug: page.slug,
    ...(page.location && { location: page.location })
  },
  kind,
  title: content.heading,
  errors,
  fieldErrors: byField,
  fieldErrorKeys: modelled,
  rulesNotModelled: notModelled,
  fieldsNotRead,
  unrecognisedGates,
  sourceHash,
  templateHash,
  hash: hashOf(content),
  ...(copyFile && { copyFile }),
  ...content
})

const pageContentOf = ({
  pin,
  heading,
  words = {},
  notRead = [],
  fields = [],
  submitControls = []
}) => ({ pin, heading, words, notRead, fields, submitControls })

/**
 * The export of one real page at the pin its real page was read at: its
 * words as data, its fields read from the feature folder's templates with
 * their obligation, mandatory and gate-read flags, the page kind, the copy
 * error messages the content engine can say (`fieldErrors`, by field name and
 * situation) and the ones it cannot (`rulesNotModelled`), the parts of each
 * field that could not be read (`fieldsNotRead`), a content hash, and the
 * path of its English copy file relative to the checkout (`copyFile`, left
 * out of the hash).
 *
 * @param {object} args
 * @param {string} args.journey - The content journey the page is written into
 * @param {object} args.realPage - The read of the real page: its `set`, `pin`, `checkoutDir` (the extracted tree at the pin) and `page` (`id`, `slug` and optional `location`)
 * @param {boolean} [args.custom] - Force a custom page
 * @returns {Promise<object>}
 * @throws {TimError} NOT_FOUND when no feature folder holds the page
 */
export const exportPage = async ({
  journey,
  realPage: { set, pin, checkoutDir, page },
  custom = false
}) => {
  const setDir = join(checkoutDir, SETS_FOLDER, set)
  const { folder } = await findFeatureFolder({ setDir, pageId: page.id })
  const { fields: bound, unrecognisedGates } = await boundFieldsOf({
    setDir,
    folder
  })
  const { data: words, notRead } = copyAsData(await englishCopyIn(folder))
  const { fields: readFields, submitControls } = templateFieldsOf({
    folder,
    words
  })
  const content = pageContentOf({
    pin,
    heading: headingOf({ words, fields: readFields, page }),
    words,
    notRead,
    fields: joinReadFields({ readFields, bound }),
    submitControls
  })
  return exportShapeOf({
    journey,
    set,
    page,
    kind: pageKindOf(readFields, { custom }),
    content,
    errors: words.errors ?? {},
    sortedErrorKeys: sortErrorKeys({
      errors: words.errors,
      fields: readFields
    }),
    fieldsNotRead: fieldsNotReadOf(readFields),
    unrecognisedGates,
    sourceHash: sourceHashOf(folder),
    templateHash: templateHashOf(folder),
    copyFile: relative(checkoutDir, join(folder, COPY_FILE))
  })
}

/**
 * The export of a real page that has no feature folder: a custom page with no
 * words, fields, errors or copy file, headed by its id.
 *
 * @param {object} args
 * @param {string} args.journey - The content journey the page is written into
 * @param {object} args.realPage - The read of the real page: its `set`, `pin` and `page` (`id` and `slug`)
 * @returns {object}
 */
export const exportPageWithNoCopy = ({
  journey,
  realPage: { set, pin, page }
}) => {
  const emptyHash = hashOf([])
  return exportShapeOf({
    journey,
    set,
    page,
    kind: 'custom',
    content: pageContentOf({ pin, heading: page.id }),
    errors: {},
    sortedErrorKeys: { byField: {}, modelled: [], notModelled: [] },
    fieldsNotRead: [],
    unrecognisedGates: [],
    sourceHash: emptyHash,
    templateHash: emptyHash
  })
}
