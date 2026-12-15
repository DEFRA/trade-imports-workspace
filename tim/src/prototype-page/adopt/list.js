import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { hashOf } from '../export/content-hash.js'

const NEEDS_PERSON = 'needs-person'

const OUTCOME_WORDS = {
  taken: 'becomes a taken page and keeps your words',
  real: 'goes back to the real page',
  new: 'becomes a new page',
  [NEEDS_PERSON]: 'needs a person'
}

const viewsNotMoved = ({ views, rows }) => {
  const moved = rows.map(({ template }) => template).filter(Boolean)
  return views.filter((view) => !moved.includes(view))
}

/**
 * The adoption list: one row for every page of the content journey, what
 * happens to it and why, then everything that does not carry and every real
 * page left out of matching. Its `id` is the content hash of the rest, so
 * the same adoption read twice has the same id.
 *
 * @returns {object} `{ id, overlay, journey, rows, notCarried, leftOut }`
 */
export const listOf = ({
  overlayId,
  journeyId,
  rows,
  contentJourney,
  leftOut
}) => {
  const body = {
    overlay: overlayId,
    journey: journeyId,
    rows,
    notCarried: {
      hooks: contentJourney.ownFiles.hooks,
      views: viewsNotMoved({ views: contentJourney.ownFiles.views, rows }),
      journeyKeys: contentJourney.keysThatDoNotCarry
    },
    leftOut
  }
  return { id: hashOf(body), ...body }
}

export const hasPageNeedingAPerson = (list) =>
  list.rows.some(({ outcome }) => outcome === NEEDS_PERSON)

const rowLines = (row) => {
  const detail = [
    row.realPage && `real page: ${row.realPage}`,
    row.after && `after: ${row.after}`,
    row.why && `why: ${row.why}`,
    row.reason && `reason: ${row.reason}`,
    ...Object.entries(row.renames).map(
      ([from, to]) => `field ${from} becomes ${to}`
    ),
    ...row.kitOnly.map((name) => `kept as a Kit-only answer: ${name}`),
    ...row.unpairedOptions.map(
      (value) =>
        `option ${value} has no real option, so the real app refuses it`
    ),
    ...Object.keys(row.placeholders).map(
      (name) => `placeholder for the required field ${name}`
    ),
    row.notCarried.rules && 'its rules do not carry',
    ...row.notCarried.links.map((goto) => `its link to ${goto} does not carry`)
  ].filter(Boolean)
  return [
    `- ${row.page} (${row.heading}): ${OUTCOME_WORDS[row.outcome]}`,
    ...detail.map((line) => `  - ${line}`)
  ]
}

const sectionOf = (title, items) =>
  items.length > 0
    ? ['', `## ${title}`, '', ...items.map((item) => `- ${item}`)]
    : []

/** The list in plain words, for the designer to read before confirming. */
export const listMarkdownOf = (list) =>
  [
    `# Adopting ${list.journey} onto ${list.overlay}`,
    '',
    `List id: ${list.id}`,
    '',
    '## Pages',
    '',
    ...list.rows.flatMap(rowLines),
    ...sectionOf('Not carried', [
      ...list.notCarried.hooks.map(
        (file) => `hook file ${file} stays where it is`
      ),
      ...list.notCarried.views.map((file) => `view ${file} stays where it is`),
      ...list.notCarried.journeyKeys.map(
        (key) => `the journey key ${key} does not carry`
      )
    ]),
    ...sectionOf(
      'Real pages left out of matching',
      list.leftOut.map(({ page, reason }) => `${page}: ${reason}`)
    ),
    '',
    hasPageNeedingAPerson(list)
      ? 'Some pages need a person. Fix them, then run adopt again to read the new list.'
      : `To confirm, run tim prototype adopt ${list.overlay} ${list.journey} --confirm ${list.id}`
  ].join('\n')

/** Writes the list as JSON and as plain words into the overlay folder and returns the file names. */
export const writeListFiles = ({ overlayDir, list }) => {
  const names = [`adopt-${list.journey}.json`, `adopt-${list.journey}.md`]
  mkdirSync(overlayDir, { recursive: true })
  writeFileSync(
    join(overlayDir, names[0]),
    `${JSON.stringify(list, null, 2)}\n`
  )
  writeFileSync(join(overlayDir, names[1]), `${listMarkdownOf(list)}\n`)
  return names
}
