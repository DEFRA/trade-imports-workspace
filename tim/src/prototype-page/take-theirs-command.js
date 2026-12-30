const shellArgumentOf = (value) => {
  const plainArgument = /^[A-Za-z0-9_./:=@%+,-]+$/
  return plainArgument.test(value)
    ? value
    : `'${value.replaceAll("'", "'\\''")}'`
}

const isDesignerDeletionOfWholeFile = ({ kind, path }) =>
  kind === 'designerRemoved' &&
  path.length === 1 &&
  ['page', 'journey.yaml'].includes(path[0])

/**
 * The command line that takes engineering's version of a clash, exactly as
 * typed in a shell: each argument that holds a space, a quote or another shell
 * character is single-quoted.
 *
 * @param {object} args
 * @param {string} args.journey
 * @param {{ kind: string, pageId?: string, path: Array<string | number> }} args.clash - A clash from a move
 * @returns {string | undefined} undefined for a clash that offers no take theirs: a gone item, and a whole page file or `journey.yaml` the designer deleted
 */
export const takeTheirsCommandOf = ({ journey, clash }) => {
  const { kind, pageId, path } = clash
  if (kind === 'gone' || isDesignerDeletionOfWholeFile(clash)) return undefined
  return [
    'tim',
    'prototype',
    'take-theirs',
    journey,
    ...path.map(String),
    ...(pageId === undefined ? [] : ['--page', pageId])
  ]
    .map(shellArgumentOf)
    .join(' ')
}
