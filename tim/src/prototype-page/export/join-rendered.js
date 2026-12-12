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

/**
 * Joins the real form's rendered fields to the bound fields by field name.
 * A rendered field with no binding is not mandatory and not gate-read. A
 * bound field the form does not render is kept with kind "not-rendered".
 */
export const joinRendered = ({ rendered, bound }) => {
  const boundByName = new Map(bound.map((field) => [field.name, field]))
  const renderedNames = new Set(rendered.map(({ name }) => name))
  return [
    ...rendered.map(joinedFieldOf(boundByName)),
    ...bound
      .filter(({ name }) => !renderedNames.has(name))
      .map(unrenderedFieldOf)
  ]
}
