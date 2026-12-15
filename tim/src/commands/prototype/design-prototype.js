import { repoPath } from '../../constants/repos.js'

export const DESIGN_PROTOTYPE_REPO = 'trade-imports-prototype'

export const prototypeRoot = (workspaceRoot) =>
  repoPath(workspaceRoot, DESIGN_PROTOTYPE_REPO)

export const verboseLogOf = ({ verbose }) =>
  verbose
    ? (message, fields) =>
        process.stderr.write(`${JSON.stringify({ message, ...fields })}\n`)
    : () => {}
