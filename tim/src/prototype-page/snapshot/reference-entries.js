/**
 * The value an entry of a reference list holds at a dotted property path,
 * such as `address.town`.
 *
 * @param {object} entry
 * @param {string} dottedPath
 * @returns {unknown}
 */
export const entryValueAt = (entry, dottedPath) =>
  dottedPath.split('.').reduce((current, key) => current?.[key], entry)

/**
 * Whether an entry holds a value, as text, at a dotted property path.
 *
 * @param {object} entry
 * @param {string} dottedPath
 * @param {unknown} value
 * @returns {boolean}
 */
export const entryHoldsValue = (entry, dottedPath, value) =>
  String(entryValueAt(entry, dottedPath)) === String(value)
