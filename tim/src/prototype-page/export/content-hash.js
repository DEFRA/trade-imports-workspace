import { createHash } from 'node:crypto'

const canonicalOf = (value) => {
  if (Array.isArray(value)) return value.map(canonicalOf)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, canonicalOf(value[key])])
  )
}

export const hashOf = (value) =>
  createHash('sha256')
    .update(JSON.stringify(canonicalOf(value)))
    .digest('hex')
