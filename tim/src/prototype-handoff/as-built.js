const NOT_ON_THE_PAGE = 'Not on the page'

const SNAPSHOT_LINE =
  /^\s*-\s+([a-z]+)(?:\s+"([^"]*)")?(?:\s+\[[^\]]*\])*:?\s*(.*)$/

const itemOf = (line) => {
  const [, role, name, text] = SNAPSHOT_LINE.exec(line) ?? []
  return role ? { role, name: name ?? text ?? '' } : null
}

const itemsOf = (snapshot) =>
  snapshot
    .split('\n')
    .map(itemOf)
    .filter((item) => item && item.name !== '')

const commonSuffixLengths = ({ built, designed }) => {
  const lengths = Array.from({ length: built.length + 1 }, () =>
    new Array(designed.length + 1).fill(0)
  )
  for (let builtIndex = built.length - 1; builtIndex >= 0; builtIndex--) {
    for (
      let designedIndex = designed.length - 1;
      designedIndex >= 0;
      designedIndex--
    ) {
      lengths[builtIndex][designedIndex] =
        built[builtIndex].name === designed[designedIndex].name
          ? lengths[builtIndex + 1][designedIndex + 1] + 1
          : Math.max(
              lengths[builtIndex + 1][designedIndex],
              lengths[builtIndex][designedIndex + 1]
            )
    }
  }
  return lengths
}

const anchorsOf = ({ built, designed }) => {
  const lengths = commonSuffixLengths({ built, designed })
  const anchors = []
  let builtIndex = 0
  let designedIndex = 0
  while (builtIndex < built.length && designedIndex < designed.length) {
    if (built[builtIndex].name === designed[designedIndex].name) {
      anchors.push({ built: builtIndex, designed: designedIndex })
      builtIndex++
      designedIndex++
    } else if (
      lengths[builtIndex + 1][designedIndex] >=
      lengths[builtIndex][designedIndex + 1]
    ) {
      builtIndex++
    } else {
      designedIndex++
    }
  }
  return anchors
}

const differencesBetweenAnchors = ({ role, built, designed }) =>
  Array.from(
    { length: Math.max(built.length, designed.length) },
    (_, index) => ({
      what: role,
      built: built[index]?.name ?? NOT_ON_THE_PAGE,
      designed: designed[index]?.name ?? NOT_ON_THE_PAGE
    })
  )

const differencesOfRole = ({ role, built, designed }) => {
  const endOfLists = { built: built.length, designed: designed.length }
  const boundaries = [...anchorsOf({ built, designed }), endOfLists]
  return boundaries.flatMap((boundary, index) => {
    const previous = boundaries[index - 1]
    const start = previous
      ? { built: previous.built + 1, designed: previous.designed + 1 }
      : { built: 0, designed: 0 }
    return differencesBetweenAnchors({
      role,
      built: built.slice(start.built, boundary.built),
      designed: designed.slice(start.designed, boundary.designed)
    })
  })
}

const rolesOf = (...lists) => [...new Set(lists.flat().map(({ role }) => role))]

/**
 * How the built page differs from the designed one: one entry for each
 * element of a role whose text differs, is only on the built page or is only
 * on the designed page. Elements of a role are matched in order by equal
 * text first, and those left between the same matched elements are paired
 * as text that differs. Equal pages give no entries.
 *
 * @param {{built: string, designed: string}} snapshots - ARIA snapshots of each page's main content
 * @returns {{what: string, built: string, designed: string}[]}
 */
export const asBuiltDifferences = ({ built, designed }) => {
  const builtItems = itemsOf(built)
  const designedItems = itemsOf(designed)
  return rolesOf(designedItems, builtItems).flatMap((role) =>
    differencesOfRole({
      role,
      built: builtItems.filter((item) => item.role === role),
      designed: designedItems.filter((item) => item.role === role)
    })
  )
}
