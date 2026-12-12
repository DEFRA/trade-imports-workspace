export const scalar = ({ field, obligation }) =>
  Object.freeze({ kind: 'scalar', field, obligation })

export const feature = (name, bindings) =>
  Object.freeze({ name, bindings: Object.freeze([...bindings]) })
