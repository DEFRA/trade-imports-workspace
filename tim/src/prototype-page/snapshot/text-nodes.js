export const SURROUNDING_SPACE = /^(\s*)([\s\S]*?)(\s*)$/

export const textNodesOf = (node) =>
  (node.children ?? []).flatMap((child) =>
    child.type === 'text' ? [child] : textNodesOf(child)
  )
