import { TimError } from '../errors.js'

const sameRepo = (declared, repo) =>
  declared.path === repo.path && declared.github === repo.github

/**
 * Declare one repo in a backlog's envelope, so its rows can build it. A key
 * already declared with the same path and GitHub repo is left as it is.
 *
 * @param {object} args
 * @param {{repos?: object}} args.backlog
 * @param {string} args.key - The repo key rows name, such as referencedata
 * @param {{path: string, github: string}} args.repo
 * @returns {{backlog: object, added: boolean}}
 * @throws {TimError} USAGE when the key is declared with another path or GitHub repo
 */
export const addRepo = ({ backlog, key, repo }) => {
  const declared = backlog.repos?.[key]
  if (declared && sameRepo(declared, repo)) return { backlog, added: false }
  if (declared) {
    throw new TimError(
      'USAGE',
      `${key} is already declared as ${declared.path} (${declared.github}). Pick another key, or change the rows that use it first.`
    )
  }
  return {
    backlog: { ...backlog, repos: { ...backlog.repos, [key]: repo } },
    added: true
  }
}
