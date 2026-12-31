import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import {
  frontendOf,
  pageMaturityReader,
  specPrefixOfRepo
} from '../spec/checks/page-maturity.js'
import { scenarioSignedOffDate } from '../spec/checks/maturity.js'
import { parseSpecMarkdown } from '../spec/corpus.js'

const specFileOf = ({ workspaceRoot, repo, pageId }) =>
  join(
    workspaceRoot,
    'openspec',
    'specs',
    specPrefixOfRepo(repo),
    'journey-pages',
    pageId,
    'spec.md'
  )

const signedOffDatesOf = (specFile) =>
  existsSync(specFile)
    ? [
        ...new Set(
          parseSpecMarkdown(readFileSync(specFile, 'utf8'))
            .flatMap(({ scenarios }) => scenarios)
            .map(scenarioSignedOffDate)
            .filter(Boolean)
        )
      ].sort()
    : []

/**
 * What the real frontend and the behaviour spec say about one page: the
 * maturity its `page.js` declares, and each date a scenario of its page spec
 * was signed off, oldest first.
 *
 * @param {object} args
 * @param {string} args.workspaceRoot
 * @param {string} args.repo - The frontend repo, such as trade-imports-plants-frontend
 * @param {string} args.pageId - The real page's id
 * @returns {{maturity: string|null, signedOff: string[]}}
 */
export const realPageStateOf = ({ workspaceRoot, repo, pageId }) => {
  const sourceDir = frontendOf(specPrefixOfRepo(repo))?.sourceDir
  return {
    maturity: sourceDir
      ? (pageMaturityReader(workspaceRoot).declarationsOf(
          repo,
          sourceDir,
          pageId
        )[0]?.maturity ?? null)
      : null,
    signedOff: signedOffDatesOf(specFileOf({ workspaceRoot, repo, pageId }))
  }
}
