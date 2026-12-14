export const joinedWithAnd = (items) =>
  items.length === 1
    ? `${items[0]}`
    : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`
