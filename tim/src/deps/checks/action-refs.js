const USES_LINE =
  /^\s*(?:-\s+)?uses:\s*(['"]?)(?<reference>[^\s'"#]+)\1\s*(?<comment>#.*)?$/
const FULL_SHA = /^[0-9a-f]{40}$/
const VERSION_COMMENT = /^#\s*v?\d+(\.\d+)*(\s|$)/

const isLocal = (reference) =>
  reference.startsWith('./') || reference.startsWith('docker://')

const usesOf = (line) => {
  const match = USES_LINE.exec(line)
  if (!match || isLocal(match.groups.reference)) return null
  const { reference, comment = '' } = match.groups
  const at = reference.lastIndexOf('@')
  return {
    reference,
    repo: reference.slice(0, at).split('/').slice(0, 2).join('/'),
    ref: at === -1 ? '' : reference.slice(at + 1),
    comment: comment.trim()
  }
}

const problemOf = ({ reference, repo, ref, comment }, mainBranchAllowed) => {
  if (FULL_SHA.test(ref)) {
    return VERSION_COMMENT.test(comment)
      ? null
      : `${reference} has no version comment. Add the release the SHA is, such as "# v1.2.3".`
  }
  if (ref === 'main' && mainBranchAllowed.includes(repo)) return null
  const mayUseMain =
    mainBranchAllowed.length === 0
      ? 'No action may use @main.'
      : `Only ${mainBranchAllowed.join(' and ')} may use @main.`
  return `${reference} is not pinned to a full commit SHA. Pin the SHA with its release as a comment, such as "@<40-character SHA> # v1.2.3". ${mayUseMain}`
}

/**
 * Each `uses:` in a GitHub workflow or action file that is neither a full
 * commit SHA with a version comment nor `@main` on a repo
 * `mainBranchAllowed` names. A local action and a `docker://` image are
 * left out.
 *
 * @param {{file: string, text: string}} workflow
 * @param {string[]} mainBranchAllowed - GitHub owner/name of each repo whose actions and workflows may be used at @main
 * @returns {{check: 'action-refs', file: string, line: number, text: string, message: string}[]}
 */
export const unpinnedActionRefsIn = ({ file, text }, mainBranchAllowed) =>
  text.split('\n').flatMap((line, index) => {
    const uses = usesOf(line)
    const message = uses ? problemOf(uses, mainBranchAllowed) : null
    return message
      ? [
          {
            check: 'action-refs',
            file,
            line: index + 1,
            text: line.trim(),
            message
          }
        ]
      : []
  })
