const RECOGNISED_GATES = new Set([
  'equalsGate',
  'includesGate',
  'presentGate',
  'alwaysInScope'
])

const obligationIdsIn = (value) => {
  if (Array.isArray(value)) return value.flatMap(obligationIdsIn)
  if (value === null || typeof value !== 'object') return []
  return Object.entries(value).flatMap(([key, item]) =>
    key === 'obligationId' && typeof item === 'string'
      ? [item]
      : obligationIdsIn(item)
  )
}

const isRecognised = (metadata) => RECOGNISED_GATES.has(metadata?.gateType)

/**
 * The obligation ids that some obligation's `applyTo` gate reads. A gate whose
 * metadata is missing or of a kind not known here marks its own obligation
 * and every obligation it names as read, and its obligation's name is listed
 * in `unrecognised`.
 *
 * @param {Array<{id: string, name: string, applyTo?: Function}>} obligations
 * @returns {{ readIds: Set<string>, unrecognised: string[] }}
 */
export const gateReadsOf = (obligations) => {
  const gated = obligations.filter(
    ({ applyTo }) => typeof applyTo === 'function'
  )
  const unrecognisedGated = gated.filter(
    ({ applyTo }) => !isRecognised(applyTo.metadata)
  )
  const readIds = new Set([
    ...gated.flatMap(({ applyTo }) => obligationIdsIn(applyTo.metadata)),
    ...unrecognisedGated.map(({ id }) => id)
  ])
  return {
    readIds,
    unrecognised: unrecognisedGated.map(({ name }) => name)
  }
}
