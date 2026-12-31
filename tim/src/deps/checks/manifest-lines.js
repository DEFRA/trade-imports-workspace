/**
 * The 1-based line of a package.json entry: the first line, at or after
 * `fromLine`, that holds `"<key>": "<value>"`. Falls back to the first line
 * holding the key, then to `fromLine`.
 *
 * @param {string[]} lines - The manifest's lines
 * @param {string} key
 * @param {string} value
 * @param {number} [fromLine=1]
 * @returns {number}
 */
export const lineOfEntry = (lines, key, value, fromLine = 1) => {
  const keyText = `${JSON.stringify(key)}:`
  const valueText = JSON.stringify(value)
  const later = lines.map((text, index) => ({ text, line: index + 1 }))
  const candidates = later.filter(({ line }) => line >= fromLine)
  const exact = candidates.find(
    ({ text }) => text.includes(keyText) && text.includes(valueText)
  )
  const keyOnly = candidates.find(({ text }) => text.includes(keyText))
  return (exact ?? keyOnly)?.line ?? fromLine
}
