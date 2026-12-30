export const equalsGate = (gateObligation, value, whenTrue, whenFalse) => {
  const gate = (fulfilments) =>
    fulfilments[gateObligation.id] === value ? whenTrue : whenFalse
  gate.metadata = {
    gateType: 'equalsGate',
    obligationId: gateObligation.id,
    value,
    whenTrue,
    whenFalse
  }
  return gate
}
