import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { pathToFileURL } from 'node:url'
import { copyAsData } from '../copy-data.js'
import { boundFieldsOf } from './bound-fields.js'
import { hashOf } from './content-hash.js'
import { findFeatureFolder } from './feature-folder.js'
import { joinRendered } from './join-rendered.js'
import { pageKindOf } from './page-kind.js'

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

/**
 * The export of one flow page at the running overlay's pin: its words as
 * data, its fields with their obligation, mandatory and gate-read flags
 * joined to the rendered form, the page kind, a content hash, and the path
 * of its English copy file relative to the checkout (`copyFile`, left out of
 * the hash).
 *
 * @param {object} args
 * @param {{ pageForm: Function }} args.client - Reads the real page's form
 * @param {string} args.overlayId
 * @param {string} args.pageId
 * @param {boolean} [args.custom] - Force a custom page
 * @param {boolean} [args.liveData] - The page shows the participant's own answers, so it is a custom page that carries the live-data mark
 * @returns {Promise<object>}
 */
export const exportPage = async ({
  client,
  overlayId,
  pageId,
  custom = false,
  liveData = false
}) => {
  const { set, pin, checkoutDir, page, form } = await client.pageForm(
    overlayId,
    pageId
  )
  const setDir = join(checkoutDir, SETS_FOLDER, set)
  const { folder } = await findFeatureFolder({ setDir, pageId: page.id })
  const { fields: bound, unrecognisedGates } = await boundFieldsOf({
    setDir,
    folder
  })
  const { data: words, notRead } = copyAsData(await englishCopyIn(folder))
  const rendered = form.fields ?? []
  const content = {
    pin,
    heading: form.heading ?? page.id,
    words,
    notRead,
    fields: joinRendered({ rendered, bound }),
    submitControls: form.submitControls ?? []
  }
  return {
    overlay: overlayId,
    set,
    page: {
      id: page.id,
      slug: page.slug,
      ...(page.location && { location: page.location })
    },
    kind: pageKindOf(rendered, { custom: custom || liveData }),
    ...(liveData && { liveData }),
    title: form.title ?? '',
    errors: words.errors ?? {},
    unrecognisedGates,
    sourceHash: sourceHashOf(folder),
    templateHash: templateHashOf(folder),
    hash: hashOf(content),
    copyFile: relative(checkoutDir, join(folder, COPY_FILE)),
    ...content
  }
}
