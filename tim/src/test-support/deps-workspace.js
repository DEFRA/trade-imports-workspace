import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execa, execaSync } from 'execa'
import { createCliWorkspace } from './tim-cli.js'
import { prettierJson } from '../deps/json-layout.js'
import { WORKSPACE_NPM_PROJECT, depsCheckoutPath } from '../deps/checkout.js'

export const CHECKOUT_WORKSPACE_ROOT = fileURLToPath(
  new URL('../../../', import.meta.url)
)

const FIXTURE_PATH = fileURLToPath(
  new URL('../deps/fixtures/dependency-sets.json', import.meta.url)
)

export const fixtureDependencySetsText = () =>
  readFileSync(FIXTURE_PATH, 'utf8')

export const fixtureDependencySets = () =>
  JSON.parse(fixtureDependencySetsText())

export const AXE_HOLD = {
  package: '@axe-core/playwright',
  versions: '4.14.x',
  repos: ['trade-imports-animals-frontend'],
  reason:
    "axe 4.14 flags govuk-frontend's enhanced file upload button, which no govuk-frontend release fixes yet.",
  failingTest: 'FIT accessibility tests (label-content-name-mismatch)',
  clashesWith: 'govuk-frontend',
  link: 'https://github.com/DEFRA/trade-imports-animals-frontend/pull/492',
  since: '2026-11-19'
}

export const SPRINGDOC_HOLD = {
  package: 'org.springdoc:springdoc-openapi-starter-webmvc-ui',
  versions: '[3.0.0,4.0.0)',
  repos: ['trade-imports-animals-backend'],
  reason:
    'springdoc-openapi 3 needs Spring Boot 4, and the service runs Spring Boot 3.5.',
  failingTest: 'E2E Tests',
  clashesWith: 'org.springframework.boot:spring-boot-starter-parent',
  link: 'https://github.com/DEFRA/trade-imports-animals-backend/pull/144',
  since: '2026-11-27'
}

export const HTTPCOMPONENTS_SET = {
  name: 'apache-httpcomponents',
  members: [
    'org.apache.httpcomponents.client5:*',
    'org.apache.httpcomponents.core5:*'
  ],
  scope: 'repo',
  policy: 'ci-is-enough',
  reason: 'httpclient5 fails at runtime on an older httpcore5.'
}

export const OUTBOUND_PROXY_SET = {
  name: 'outbound-proxy',
  members: ['undici', 'global-agent'],
  scope: 'repo',
  policy: 'ci-is-enough',
  reason: 'Every outbound call goes through the proxy these packages wire.'
}

/**
 * The fixture dependency sets with these sets added after its own.
 *
 * @param {object[]} sets
 * @returns {object}
 */
export const fixtureDependencySetsAdding = (sets) => {
  const dependencySets = fixtureDependencySets()
  return { ...dependencySets, sets: [...dependencySets.sets, ...sets] }
}

export const MOJ_SASS_IMPORTER_APPROVAL = {
  package: '@ministryofjustice/frontend',
  versions: '13.x',
  repos: ['trade-imports-animals-frontend'],
  change:
    "Add NodePackageImporter to sassOptions.importers in webpack.config.js, imported from the repo's Sass package.",
  inPlacePattern: 'new NodePackageImporter()',
  approvedBy: 'Sam Farrington',
  approvedOn: '2026-12-15',
  reason: "13.0.0's Sass imports govuk-frontend through pkg: URLs.",
  link: 'https://github.com/DEFRA/trade-imports-animals-frontend/pull/501'
}

export const SPRINGDOC_APPROVAL = {
  package: 'org.springdoc:springdoc-openapi-starter-webmvc-ui',
  versions: '[3.0.0,4.0.0)',
  repos: ['trade-imports-animals-backend'],
  change: 'Rename springdoc.swagger-ui.path to springdoc.swagger-ui.url.',
  inPlacePattern: 'springdoc.swagger-ui.url',
  approvedBy: 'Sam Farrington',
  approvedOn: '2026-12-15',
  reason: 'The path moves with springdoc-openapi 3.'
}

/**
 * The fixture dependency sets with these approved changes.
 *
 * @param {object[]} approvedChanges
 * @returns {object}
 */
export const fixtureDependencySetsApproving = (approvedChanges) => ({
  ...fixtureDependencySets(),
  approvedChanges
})

/**
 * The fixture dependency sets with these holds.
 *
 * @param {object[]} holds
 * @returns {object}
 */
export const fixtureDependencySetsHolding = (holds) => ({
  ...fixtureDependencySets(),
  holds
})

const REPOS_JSON = {
  reposDir: 'repos',
  githubOrg: 'DEFRA',
  repos: [
    {
      name: 'trade-imports-animals-frontend',
      stack: 'node',
      npmUpgradeDefault: true
    },
    {
      name: 'trade-imports-animals-backend',
      stack: 'java',
      npmUpgradeDefault: false
    },
    {
      name: 'trade-imports-plants-frontend',
      stack: 'node',
      npmUpgradeDefault: false
    },
    {
      name: 'trade-imports-plants-prototype',
      stack: 'node',
      npmUpgradeDefault: false,
      upstream: 'trade-imports-plants-frontend'
    }
  ]
}

/**
 * A temporary workspace holding dependency sets (the fixture unless given),
 * a small `repos.json` and a git checkout for each repo named in `cloned`:
 * a clone under `repos/`, or, for `tim`, the workspace itself.
 *
 * @param {object} [options]
 * @param {object} [options.dependencySets]
 * @param {string} [options.dependencySetsText] - The file's text byte for byte, in place of `dependencySets`
 * @param {string[]} [options.cloned]
 * @returns {string} The workspace root
 */
export const createDepsWorkspace = ({
  dependencySets = fixtureDependencySets(),
  dependencySetsText = prettierJson(dependencySets),
  cloned = ['trade-imports-animals-frontend']
} = {}) => {
  const root = createCliWorkspace('tim-deps-')
  mkdirSync(join(root, 'config'))
  writeFileSync(
    join(root, 'config', 'dependency-sets.json'),
    dependencySetsText
  )
  writeFileSync(join(root, 'repos.json'), JSON.stringify(REPOS_JSON))
  for (const repo of cloned) {
    mkdirSync(depsCheckoutPath(root, repo))
    const gitFolder =
      repo === WORKSPACE_NPM_PROJECT ? root : depsCheckoutPath(root, repo)
    execaSync('git', ['init', '--quiet'], { cwd: gitFolder })
  }
  return root
}

/**
 * Write files into a git checkout and add them to its index, so they are
 * tracked.
 *
 * @param {string} folder - A git checkout
 * @param {Record<string, string>} files - Contents by relative path
 */
export const trackFiles = (folder, files) => {
  writeFiles(folder, files)
  execaSync('git', ['add', '--', ...Object.keys(files)], { cwd: folder })
}

const writeFiles = (folder, files) => {
  for (const [path, contents] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true })
    writeFileSync(join(folder, path), contents)
  }
}

/**
 * Make `repos/<repo>` in a workspace a git repo whose index holds the
 * `tracked` files, with the `untracked` files beside them. Nothing is
 * committed.
 *
 * @param {string} workspaceRoot
 * @param {string} repo
 * @param {object} files
 * @param {Record<string, string>} files.tracked - Contents by relative path
 * @param {Record<string, string>} [files.untracked]
 * @returns {Promise<string>} The repo's path
 */
export const createEvidenceRepo = async (
  workspaceRoot,
  repo,
  { tracked, untracked = {} }
) => {
  const repoPath = join(workspaceRoot, 'repos', repo)
  mkdirSync(repoPath, { recursive: true })
  await execa('git', ['init', '--quiet'], { cwd: repoPath })
  writeFiles(repoPath, tracked)
  await execa('git', ['add', '--', ...Object.keys(tracked)], {
    cwd: repoPath
  })
  writeFiles(repoPath, untracked)
  return repoPath
}

export const EVIDENCE_REPO = 'trade-imports-animals-frontend'
export const OLD_HEADER_CLASS = 'govuk-header__link--service-name'

export const layoutUsing = (linkClass) =>
  '{% from "govuk/components/header/macro.njk" import govukHeader %}\n' +
  `<a class="${linkClass}">One</a>\n<a class="${linkClass}">Two</a>\n`

/**
 * A workspace whose `repos/trade-imports-animals-frontend` tracks a layout
 * using the old header class on two lines, and two `package-lock.json`
 * files naming it, with an untracked file naming it too.
 *
 * @returns {Promise<{root: string, repoPath: string}>}
 */
export const createHeaderEvidenceWorkspace = async () => {
  const root = createDepsWorkspace({ cloned: [] })
  const lockfile = `{ "packages": { "${OLD_HEADER_CLASS}": {} } }\n`
  const repoPath = await createEvidenceRepo(root, EVIDENCE_REPO, {
    tracked: {
      'src/layout.njk': layoutUsing(OLD_HEADER_CLASS),
      'package-lock.json': lockfile,
      'nested/package-lock.json': lockfile
    },
    untracked: { 'untracked.txt': `${OLD_HEADER_CLASS}\n` }
  })
  return { root, repoPath }
}

export const OLD_CHECKOUT_LINE = 'uses: actions/checkout@v6'

/**
 * A workspace whose `repos/trade-imports-animals-frontend` tracks a
 * workflow using the old checkout action, and a doc quoting that line.
 *
 * @returns {Promise<{root: string, repoPath: string}>}
 */
export const createWorkflowEvidenceWorkspace = async () => {
  const root = createDepsWorkspace({ cloned: [] })
  const repoPath = await createEvidenceRepo(root, EVIDENCE_REPO, {
    tracked: {
      '.github/workflows/ci.yml': `steps:\n  - ${OLD_CHECKOUT_LINE}\n`,
      'docs/ci.md': `Each job starts with \`${OLD_CHECKOUT_LINE}\`.\n`
    }
  })
  return { root, repoPath }
}

/**
 * Overwrite files in a repo made by `createEvidenceRepo`, as an edit
 * would, without staging them.
 *
 * @param {string} repoPath
 * @param {Record<string, string>} files - Contents by relative path
 */
export const editEvidenceRepo = (repoPath, files) => writeFiles(repoPath, files)
