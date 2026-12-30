const joinedFieldOf = (boundByName) => (field) => {
  const binding = boundByName.get(field.name)
  return {
    ...field,
    obligation: binding?.obligation ?? null,
    mandatory: binding?.mandatory ?? false,
    gateRead: binding?.gateRead ?? false
  }
}

const unrenderedFieldOf = (bound) => ({
  ...bound,
  kind: 'not-rendered',
  controls: []
})

export const joinReadFields = ({ readFields, bound }) => {
  const boundByName = new Map(bound.map((field) => [field.name, field]))
  const readNames = new Set(readFields.map(({ name }) => name))
  return [
    ...readFields.map(joinedFieldOf(boundByName)),
    ...bound.filter(({ name }) => !readNames.has(name)).map(unrenderedFieldOf)
  ]
}
