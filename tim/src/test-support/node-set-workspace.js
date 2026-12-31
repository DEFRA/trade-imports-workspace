import { execa } from 'execa'
import { join } from 'node:path'
import { commitAll, git, writeFiles } from './branched-repo.js'
import { createDepsWorkspace, fixtureDependencySets } from './deps-workspace.js'

export const NODE_SET_REPO = 'trade-imports-animals-frontend'

export const DOCKERFILE = [
  'ARG PARENT_VERSION=3.2.8-node26.13.1',
  'ARG PORT=3000',
  '',
  `FROM defradigital/node-development:\${PARENT_VERSION} AS development`,
  `FROM defradigital/node:\${PARENT_VERSION} AS production`,
  ''
].join('\n')

export const PACKAGE_JSON = [
  '{',
  '  "name": "trade-imports-animals-frontend",',
  '  "engines": {',
  '    "node": ">=26.13.1",',
  '    "npm": ">=11.6.2"',
  '  },',
  '  "packageManager": "npm@11.19.0",',
  '  "dependencies": {',
  '    "node": "1.0.0"',
  '  }',
  '}',
  ''
].join('\n')

export const CHECK_WORKFLOW = [
  'jobs:',
  '  build:',
  '    steps:',
  '      - uses: actions/setup-node@v6',
  '        with:',
  '          node-version-file: .nvmrc',
  ''
].join('\n')

export const LIGHTHOUSE_WORKFLOW = [
  'jobs:',
  '  lighthouse:',
  '    strategy:',
  '      matrix:',
  '        node: [26]',
  '    steps:',
  '      - uses: actions/setup-node@v6',
  '        with:',
  '          node-version: 26',
  '      - uses: actions/setup-node@v6',
  '        with:',
  `          node-version: \${{ matrix.node }}`,
  ''
].join('\n')

export const README = [
  '# Animals',
  '',
  'Node 26.13.1 or later, and npm 11.6.2 or later.',
  'Not to be confused with 126.13.1 or 26.13.10.',
  ''
].join('\n')

export const REPO_FILES = {
  Dockerfile: DOCKERFILE,
  '.nvmrc': 'v26.13.1\n',
  'package.json': PACKAGE_JSON,
  '.github/workflows/check-pull-request.yml': CHECK_WORKFLOW,
  '.github/workflows/lighthouse.yml': LIGHTHOUSE_WORKFLOW,
  'README.md': README,
  'CHANGELOG.md': '- Node 26.13.1\n'
}

export const TIM_PACKAGE_JSON = [
  '{',
  '  "name": "tim",',
  '  "engines": {',
  '    "node": ">=26.13.1"',
  '  }',
  '}',
  ''
].join('\n')

export const WORKSPACE_FILES = {
  'tim/package.json': TIM_PACKAGE_JSON,
  '.github/workflows/tim-ci.yml': [
    'jobs:',
    '  test:',
    '    steps:',
    '      - uses: actions/setup-node@v6',
    '        with:',
    '          node-version: 26',
    ''
  ].join('\n')
}

const commitOnMain = async (folder, files) => {
  await execa('git', ['init', '--quiet', '-b', 'main', folder])
  writeFiles(folder, files)
  await commitAll(folder, 'main')
  await git(folder, 'update-ref', 'refs/remotes/origin/main', 'HEAD')
}

export const UPSTREAM_SYNCED_REPO = 'trade-imports-plants-prototype'

/**
 * A temporary deps workspace whose root is a git repo holding tim's Node
 * pins, and whose `repos/trade-imports-animals-frontend` is a git repo
 * holding a frontend's Node pins at 26.13.1, each committed on main with
 * `origin/main` pointing at it.
 *
 * @param {object} [options]
 * @param {Record<string, string>} [options.repoFiles] - Contents by path, in place of the frontend's
 * @param {Record<string, Record<string, string>>} [options.otherRepos] - Contents by path of each further repo under `repos/`, by name
 * @param {object} [options.dependencySets] - In place of the fixture dependency sets
 * @param {Record<string, string>} [options.workspaceFiles] - Contents by path, committed at the workspace root beside tim's Node pins
 * @returns {Promise<{root: string, repoPath: string}>}
 */
export const createNodeSetWorkspace = async ({
  repoFiles = REPO_FILES,
  otherRepos = {},
  dependencySets = fixtureDependencySets(),
  workspaceFiles = {}
} = {}) => {
  const root = createDepsWorkspace({ dependencySets, cloned: [] })
  const repoPath = join(root, 'repos', NODE_SET_REPO)
  await commitOnMain(repoPath, repoFiles)
  for (const [repo, files] of Object.entries(otherRepos)) {
    await commitOnMain(join(root, 'repos', repo), files)
  }
  await commitOnMain(root, {
    ...WORKSPACE_FILES,
    ...workspaceFiles,
    '.gitignore': 'repos/\n'
  })
  return { root, repoPath }
}
