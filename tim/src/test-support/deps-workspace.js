import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execa } from 'execa'
import { createCliWorkspace } from './tim-cli.js'
import { prettierJson } from '../deps/json-layout.js'
import { depsCheckoutPath } from '../deps/checkout.js'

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

export const CROSS_SPAWN_ALLOW = {
  advisory: 'GHSA-ghv9-86vm-4v8m',
  package: 'cross-spawn',
  fixedIn: '7.1.0',
  repos: ['trade-imports-animals-frontend'],
  reason:
    'Windows-only command injection in cross-spawn; we only run it in dev and CI tooling on Linux',
  owner: 'Sam Farrington',
  link: 'https://github.com/advisories/GHSA-ghv9-86vm-4v8m',
  since: '2026-12-01',
  expiry: '2026-12-09'
}

export const CROSS_SPAWN_7_1_0_PUBLISHED = '2026-11-28T18:48:48.000Z'

export const HAND_WRITTEN_JOI_RECORD = {
  'GHSA-4528-x5fx-h6hg': {
    active: true,
    notes:
      'joi email({ multiple: true }) denial of service: hapi-pulse 4.0.0, its latest release, pins joi ~18.2.1 and blankie 5.0.0 pins @hapi/joi ^17.1.0, and no version either allows is fixed. Our own joi is on the fixed 18.3.2. Owner: Sam Farrington',
    expiry: '2027-01-25'
  }
}

export const HAND_WRITTEN_AUDIT_CI_TEXT = [
  '{',
  '  "$schema": "https://github.com/IBM/audit-ci/raw/main/docs/schema.json",',
  '  "high": true,',
  '  "report-type": "summary",',
  '  "allowlist": [',
  '    {',
  '      "GHSA-4528-x5fx-h6hg": {',
  '        "active": true,',
  `        "notes": "${HAND_WRITTEN_JOI_RECORD['GHSA-4528-x5fx-h6hg'].notes}",`,
  '        "expiry": "2027-01-25"',
  '      }',
  '    }',
  '  ]',
  '}',
  ''
].join('\n')

export const AUDIT_CI_TEXT = [
  '{',
  '  "$schema": "https://github.com/IBM/audit-ci/raw/main/docs/schema.json",',
  '  "high": true,',
  '  "report-type": "summary",',
  '  "allowlist": []',
  '}',
  ''
].join('\n')

/**
 * The fixture dependency sets with these allows.
 *
 * @param {object[]} allows
 * @returns {object}
 */
export const fixtureDependencySetsAllowing = (allows) => ({
  ...fixtureDependencySets(),
  allows
})

/**
 * Write a repo's `audit-ci.jsonc` in a workspace, making its folder under
 * `repos/` when it has none.
 *
 * @param {string} workspaceRoot
 * @param {string} repo
 * @param {string} [text] - The file's text, `AUDIT_CI_TEXT` unless given
 * @returns {string} The file's path
 */
export const writeAuditCi = (workspaceRoot, repo, text = AUDIT_CI_TEXT) => {
  const path = join(depsCheckoutPath(workspaceRoot, repo), 'audit-ci.jsonc')
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
  return path
}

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
      name: 'trade-imports-plants-prototype',
      stack: 'node',
      npmUpgradeDefault: false
    }
  ]
}

/**
 * A temporary workspace holding dependency sets (the fixture unless given),
 * a small `repos.json` and a checkout folder for each repo named in
 * `cloned`: a clone under `repos/`, or the workspace's own `tim` folder.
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
  for (const repo of cloned) mkdirSync(depsCheckoutPath(root, repo))
  return root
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

/**
 * Overwrite files in a repo made by `createEvidenceRepo`, as an edit
 * would, without staging them.
 *
 * @param {string} repoPath
 * @param {Record<string, string>} files - Contents by relative path
 */
export const editEvidenceRepo = (repoPath, files) => writeFiles(repoPath, files)
