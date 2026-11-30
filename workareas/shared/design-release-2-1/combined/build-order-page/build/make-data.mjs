/**
 * Builds data.js for the Design Release 2.1 build-order page.
 *
 * Everything the page shows is derived here from the backlogs, so the page stays
 * true as themes are built. Nothing is hand-maintained except themes.meta.json,
 * which supplies each theme's display name and Jira ticket.
 *
 * What it works out:
 *   - every theme, its rows and how many are done, blocked, deferred or dropped;
 *   - which themes a theme waits on, from the rows' own dependsOn and
 *     externalDependsOn;
 *   - each theme's level, as the longest path from a theme that waits on nothing;
 *   - the transitive reduction, so the page draws a dependency once rather than
 *     once per path that already implies it;
 *   - which themes have every dependency met and can start now;
 *   - the geometry: node boxes, and an orthogonal route for every drawn line.
 *
 * Run it with `npm run build` in this folder, then republish the page.
 */

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { readScope, inputFile, writeScopedPage } from '../../scope.mjs'
import { backlogFiles, declaredDependencies } from '../../deps.mjs'

const canonicalBuild = path.dirname(fileURLToPath(import.meta.url))
const canonicalPage = path.resolve(canonicalBuild, '..')
const workarea = path.resolve(canonicalPage, '..', '..')

// The build directory to work in, so a journey copy of the page can run this
// same generator over its own scope. Defaults to this generator's own.
const here = process.argv[2] ? path.resolve(process.argv[2]) : canonicalBuild
const pageDir = path.resolve(here, '..')

const scope = readScope(here)

const META_FILE = inputFile(here, canonicalBuild, 'themes.meta.json')

/** The theme a row with none of its own is shown under. */
const UNASSIGNED_THEME = 'unassigned'
const TICKETS_FILE = path.join(workarea, 'tickets', 'tickets.json')
const SPLIT_FILE = path.join(workarea, 'themes', 'themes.json')
const OUT_FILE = path.join(pageDir, 'data.js')

const JIRA_BROWSE = 'https://eaflood.atlassian.net/browse'

/**
 * How each domain reads on a theme's card: a glyph a reader can tell apart at a
 * glance, and the words behind it for the legend and the accessible label.
 *
 * "stub" is not a domain. It is a theme whose only ticket is the one raised at
 * split time to supply the branch name, not yet split by domain — worth showing,
 * because a card with only a stub is a card whose business ticket is still a
 * placeholder.
 *
 * "common" is not a domain either. It is a ticket summarising behaviour both
 * frontends share, already counted in the theme's domain tickets.
 */
const DOMAIN_BADGE = {
  animals: { emoji: '🐄', label: 'Live animals' },
  plants: { emoji: '🌱', label: 'High-risk plants' },
  ins: { emoji: '🚪', label: 'Front door' },
  admin: { emoji: '🗂️', label: 'Animals admin' },
  common: { emoji: '🔗', label: 'Common to both frontends' },
  stub: { emoji: '🎫', label: 'Stub only, not yet split by domain' }
}

const DOMAIN_ORDER = ['animals', 'plants', 'ins', 'admin', 'common', 'stub']

/* ---------------------------------------------------------------- reading --- */

/**
 * Reads a JSON file, failing loudly. A silent fallback here would publish a page
 * with themes or rows missing and no sign anything went wrong.
 */
function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (err) {
    throw new Error('cannot read ' + file + ': ' + err.message)
  }
}

const meta = readJson(META_FILE).themes
const files = backlogFiles(workarea)

const everyRow = []
for (const file of files) {
  const backlog = readJson(file)
  if (!Array.isArray(backlog.increments)) throw new Error('no increments in ' + file)
  for (const inc of backlog.increments) everyRow.push({ ...inc, from: path.relative(workarea, file) })
}

// A row may carry no theme: one merged into another, and one set aside holding
// requirements a re-distil handed a theme that had already started, which
// SHAPE.md will not let a new theme pick up while the pointer stands. Scope
// nobody has scheduled is worth showing, so it gets a theme of its own rather
// than stopping the build or being dropped.
for (const row of everyRow) if (!row.theme) row.theme = UNASSIGNED_THEME

const rows = everyRow.filter(scope.keeps)
if (!rows.length) throw new Error('the scope in ' + path.join(here, 'scope.json') + ' keeps no rows at all')

/**
 * A row id is unique within one backlog, but two backlogs can carry the same
 * one: the split-off themes numbered their own new rows from the same sequence
 * the parent backlog was already using. Those clashes are recorded and shown on
 * the page rather than thrown, because a dependency read in the backlog it
 * names, or failing that in its own, lands on the row that was meant. A clash
 * neither settles still throws, in themeOfDependency below.
 */
const backlogsOfId = new Map()
for (const row of rows) {
  if (!backlogsOfId.has(row.id)) backlogsOfId.set(row.id, [])
  backlogsOfId.get(row.id).push(row.from)
}
const sharedIds = [...backlogsOfId]
  .filter(([, from]) => from.length > 1)
  .map(([id, from]) => ({ id, backlogs: from.sort() }))
  .sort((a, b) => a.id.localeCompare(b.id))

/* --------------------------------------------------------------- counting --- */

const themeOfRowInBacklog = new Map(rows.map((row) => [row.from + '#' + row.id, row.theme]))

const themesOfId = new Map()
for (const row of rows) {
  if (!themesOfId.has(row.id)) themesOfId.set(row.id, new Set())
  themesOfId.get(row.id).add(row.theme)
}

/** The theme a dependency names: the backlog it names, else the depending row's own. */
function themeOfDependency(dep, ownBacklog) {
  for (const backlog of [dep.backlog, ownBacklog]) {
    if (!backlog) continue
    const named = themeOfRowInBacklog.get(backlog + '#' + dep.id)
    if (named) return named
  }
  const themesNamed = themesOfId.get(dep.id)
  if (!themesNamed) return null
  if (themesNamed.size > 1) {
    throw new Error(
      'the dependency on ' + dep.id + ' in ' + ownBacklog + ' names no row in that backlog or in ' +
        (dep.backlog || 'any backlog of its own') + ', and ' + dep.id +
        ' is used by rows in themes ' + [...themesNamed].sort().join(', ') +
        '. Renumber one of them before the page can say which theme waits on which.'
    )
  }
  return [...themesNamed][0]
}

/** The theme counter each backlog status adds to, one entry per status in the backlog schema. */
const COUNTER_OF_STATUS = {
  todo: 'todo',
  done: 'done',
  blocked: 'blocked',
  deferred: 'deferred',
  dropped: 'dropped',
  rejected: 'rejected',
  'merged-into': 'merged'
}

const themes = new Map()
for (const row of rows) {
  if (!row.theme) throw new Error('row ' + row.id + ' has no theme')
  if (!themes.has(row.theme)) {
    themes.set(row.theme, {
      id: row.theme,
      rows: 0,
      done: 0,
      todo: 0,
      blocked: 0,
      deferred: 0,
      dropped: 0,
      rejected: 0,
      merged: 0
    })
  }
  const counter = COUNTER_OF_STATUS[row.status]
  if (!counter) throw new Error('row ' + row.id + ' has unknown status ' + row.status)
  const theme = themes.get(row.theme)
  theme.rows += 1
  theme[counter] += 1
}

// Which Jira ticket covers which theme, per domain. Absent on a programme whose
// tickets have not been written yet, which is not an error — the cards simply
// carry no ticket rows.
const ticketsByTheme = fs.existsSync(TICKETS_FILE) ? readJson(TICKETS_FILE).themes || {} : {}

/**
 * The themes split off to their own branch. A theme marked staleBranch there was
 * built once on that branch and will not be merged from it: the rows went back
 * to todo and the theme is played again on a fresh branch from main. The page
 * has to say so, or four themes read as never started while their branch and
 * pull requests say otherwise.
 */
const splitThemes = fs.existsSync(SPLIT_FILE) ? readJson(SPLIT_FILE).themes || [] : []
const splitById = new Map(splitThemes.map((theme) => [theme.id, theme]))

for (const theme of themes.values()) {
  if (!meta[theme.id]) throw new Error('no themes.meta.json entry for theme ' + theme.id)
  theme.name = meta[theme.id].name
  theme.ticket = meta[theme.id].ticket
  const split = splitById.get(theme.id)
  theme.branch = split ? split.branch : null
  theme.staleBranch = Boolean(split && split.staleBranch)
  // Dropped, rejected and merged rows sit outside the total: they are not work anyone will do.
  theme.excluded = theme.dropped + theme.rejected + theme.merged
  theme.live = theme.rows - theme.excluded

  const forTheme = ticketsByTheme[theme.id] || {}
  theme.tickets = Object.keys(forTheme)
    .sort((a, b) => DOMAIN_ORDER.indexOf(a) - DOMAIN_ORDER.indexOf(b))
    .map((domain) => {
      const badge = DOMAIN_BADGE[domain]
      if (!badge) {
        throw new Error(
          'tickets.json gives theme ' + theme.id + ' a ticket for "' + domain +
            '", which has no badge. Add it to DOMAIN_BADGE in make-data.mjs rather than letting a card show a ticket nobody can place.'
        )
      }
      return {
        domain,
        key: forTheme[domain],
        url: JIRA_BROWSE + '/' + forTheme[domain],
        emoji: badge.emoji,
        label: badge.label
      }
    })
}

/* ----------------------------------------------------------------- graph ---- */

/**
 * Theme-to-theme dependencies, from the cross-row dependencies of rows still to
 * be worked. A dropped, rejected or merged row orders nothing.
 */
const NOT_WORK = new Set(['dropped', 'rejected', 'merged-into'])
const edges = new Set()
for (const row of rows) {
  if (NOT_WORK.has(row.status)) continue
  for (const dep of declaredDependencies(workarea, row)) {
    const parent = themeOfDependency(dep, row.from)
    if (!parent || parent === row.theme) continue
    edges.add(parent + '>' + row.theme)
  }
}

const pairs = [...edges].map((edge) => edge.split('>'))
const parentsOf = new Map([...themes.keys()].map((id) => [id, []]))
const childrenOf = new Map([...themes.keys()].map((id) => [id, []]))
for (const [parent, child] of pairs) {
  parentsOf.get(child).push(parent)
  childrenOf.get(parent).push(child)
}

/** Longest path from a root, so a theme always sits below everything it waits on. */
const levelCache = new Map()
function levelOf(id, trail = []) {
  if (levelCache.has(id)) return levelCache.get(id)
  if (trail.includes(id)) throw new Error('dependency cycle: ' + [...trail, id].join(' -> '))
  const parents = parentsOf.get(id)
  const level = parents.length === 0 ? 1 : 1 + Math.max(...parents.map((p) => levelOf(p, [...trail, id])))
  levelCache.set(id, level)
  return level
}
for (const id of themes.keys()) themes.get(id).level = levelOf(id)

/** Everything a theme waits on, directly or through another theme. */
function ancestorsOf(id) {
  const found = new Set()
  const stack = [...parentsOf.get(id)]
  while (stack.length) {
    const next = stack.pop()
    if (found.has(next)) continue
    found.add(next)
    stack.push(...parentsOf.get(next))
  }
  return found
}

/**
 * Drops a dependency the graph already implies: if a theme reaches its parent
 * through any other parent, the direct line repeats what is already drawn.
 */
const reduced = pairs.filter(([parent, child]) => {
  return !parentsOf.get(child).some((other) => other !== parent && ancestorsOf(other).has(parent))
})

for (const id of themes.keys()) {
  const theme = themes.get(id)
  theme.follows = reduced.filter(([, child]) => child === id).map(([parent]) => parent)
  theme.followsAll = [...parentsOf.get(id)].sort()
  theme.inherits = ancestorsOf(id).size
}

/* ----------------------------------------------------------------- state ---- */

for (const theme of themes.values()) {
  if (theme.live > 0 && theme.done === theme.live) theme.state = 'done'
  else if (theme.done > 0) theme.state = 'part'
  else if (theme.blocked > 0 && theme.blocked >= theme.live / 2) theme.state = 'blocked'
  else theme.state = 'open'
}

// Ready means nothing a theme waits on is still open, so nothing stops it
// starting. A theme that waits on nothing is ready as soon as it is not started.
// This needs its own pass: it reads other themes' state, which the loop above
// only finishes assigning once it has been round them all.
for (const theme of themes.values()) {
  theme.ready =
    theme.state === 'open' && theme.followsAll.every((parent) => themes.get(parent).state === 'done')
}

/* -------------------------------------------------------------- geometry ---- */

const NODE_W = 150
const NODE_H = 60
const TICKET_ROW_H = 15
const TICKET_PAD = 7
const CORRIDOR = 64
const TOP = 44
const CANVAS_W = 900
const LANE_GAP = 16
const CLEARANCE = 14

/** A card is as tall as its ticket rows need; one with no tickets stays short. */
const heightOf = (theme) =>
  theme.tickets.length ? NODE_H + TICKET_PAD + theme.tickets.length * TICKET_ROW_H : NODE_H

const levels = [...new Set([...themes.values()].map((theme) => theme.level))].sort((a, b) => a - b)

/**
 * Orders each level so a theme sits near the themes it waits on. Two barycentre
 * passes are enough at this size and keep the result stable run to run.
 */
const order = new Map(levels.map((level) => [level, [...themes.values()].filter((t) => t.level === level).map((t) => t.id).sort()]))

for (let pass = 0; pass < 2; pass += 1) {
  for (const level of levels.slice(1)) {
    const above = order.get(level - 1) || []
    const indexAbove = new Map(above.map((id, i) => [id, i]))
    const scored = order.get(level).map((id) => {
      const anchors = parentsOf.get(id).map((p) => indexAbove.get(p)).filter((i) => i !== undefined)
      const score = anchors.length ? anchors.reduce((a, b) => a + b, 0) / anchors.length : above.length / 2
      return { id, score }
    })
    scored.sort((a, b) => a.score - b.score || a.id.localeCompare(b.id))
    order.set(level, scored.map((entry) => entry.id))
  }
}

// Each level starts a clear corridor below the tallest card of the one above,
// so a level holding a three-ticket card pushes the rest of the diagram down
// rather than overlapping it.
const levelHeight = new Map(
  levels.map((level) => [level, Math.max(...order.get(level).map((id) => heightOf(themes.get(id))))])
)

const levelTop = new Map()
levels.forEach((level, i) => {
  const previous = levels[i - 1]
  levelTop.set(level, i === 0 ? TOP : levelTop.get(previous) + levelHeight.get(previous) + CORRIDOR)
})

/** The clear band below a level, where a line may run sideways. */
const corridorOf = (level) => ({
  from: levelTop.get(level) + levelHeight.get(level),
  to: levelTop.get(level + 1) ?? levelTop.get(level) + levelHeight.get(level) + CORRIDOR
})

const box = new Map()
for (const level of levels) {
  const ids = order.get(level)
  const gap = (CANVAS_W - ids.length * NODE_W) / (ids.length + 1)
  ids.forEach((id, i) => {
    const x = Math.round(gap + i * (NODE_W + gap))
    const y = levelTop.get(level)
    const h = heightOf(themes.get(id))
    box.set(id, { x, y, w: NODE_W, h, cx: x + NODE_W / 2, top: y, bottom: y + h })
  })
}

/** True when a straight vertical at x would run through a node between two rows. */
function columnIsClear(x, fromY, toY) {
  for (const [id, b] of box) {
    if (b.bottom <= fromY || b.top >= toY) continue
    if (x > b.x - CLEARANCE && x < b.x + b.w + CLEARANCE) return { blockedBy: id }
  }
  return null
}

/** The nearest x to `near` that can carry a vertical line down the given rows. */
function freeColumn(near, fromY, toY) {
  if (!columnIsClear(near, fromY, toY)) return near
  for (let step = 10; step <= CANVAS_W; step += 10) {
    for (const candidate of [near + step, near - step]) {
      if (candidate < -40 || candidate > CANVAS_W + 60) continue
      if (!columnIsClear(candidate, fromY, toY)) return candidate
    }
  }
  return near
}

// Spread each node's lines across its own edges so two never leave the same point.
const exits = new Map()
const entries = new Map()
for (const [parent, child] of reduced) {
  if (!exits.has(parent)) exits.set(parent, [])
  if (!entries.has(child)) entries.set(child, [])
  exits.get(parent).push(child)
  entries.get(child).push(parent)
}
for (const [id, list] of exits) list.sort((a, b) => box.get(a).cx - box.get(b).cx)
for (const [id, list] of entries) list.sort((a, b) => box.get(a).cx - box.get(b).cx)

/** Spaces n connection points across a node's edge, inside its corners. */
function slot(id, list) {
  const b = box.get(id)
  const usable = b.w - 40
  const n = list.length
  return (other) => {
    const i = list.indexOf(other)
    if (n === 1) return b.cx
    return Math.round(b.x + 20 + (usable * i) / (n - 1))
  }
}

const laneUsage = new Map()

/** Picks a horizontal lane in the gap below a row that no other line is using. */
function lane(level, span) {
  const { from: gapTop, to: gapBottom } = corridorOf(level)
  const slots = Math.max(1, Math.floor((gapBottom - gapTop) / LANE_GAP) - 1)
  if (!laneUsage.has(level)) laneUsage.set(level, [])
  const used = laneUsage.get(level)
  for (let i = 0; i < slots; i += 1) {
    const y = gapTop + LANE_GAP * (i + 1)
    const clash = used.some((entry) => entry.y === y && entry.from < span[1] && span[0] < entry.to)
    if (!clash) {
      used.push({ y, from: span[0], to: span[1] })
      return y
    }
  }
  return gapTop + Math.round((gapBottom - gapTop) / 2)
}

const paths = []
for (const [parent, child] of reduced) {
  const from = box.get(parent)
  const to = box.get(child)
  const exitX = slot(parent, exits.get(parent))(child)
  const entryX = slot(child, entries.get(child))(parent)
  const spansOneRow = themes.get(child).level - themes.get(parent).level === 1

  if (spansOneRow && exitX === entryX) {
    paths.push({ parent, child, d: `M ${exitX} ${from.bottom} V ${to.top}` })
    continue
  }

  if (spansOneRow) {
    const y = lane(themes.get(parent).level, [Math.min(exitX, entryX), Math.max(exitX, entryX)])
    paths.push({ parent, child, d: `M ${exitX} ${from.bottom} V ${y} H ${entryX} V ${to.top}` })
    continue
  }

  // Crossing more than one row: drop into the first gap, run across to a column
  // that is clear all the way down, then come back in along the row above.
  const firstLane = lane(themes.get(parent).level, [Math.min(exitX, entryX), Math.max(exitX, entryX)])
  const column = freeColumn(entryX, firstLane, to.top - 1)
  const parts = [`M ${exitX} ${from.bottom}`, `V ${firstLane}`]
  if (column !== exitX) parts.push(`H ${column}`)
  if (column !== entryX) {
    // Come back in along the gap above the child, so the turn is not inside a row.
    const lastLane = lane(themes.get(child).level - 1, [Math.min(column, entryX), Math.max(column, entryX)])
    parts.push(`V ${lastLane}`, `H ${entryX}`)
  }
  parts.push(`V ${to.top}`)
  paths.push({ parent, child, d: parts.join(' ') })
}

/* ---------------------------------------------------------------- retired --- */

/**
 * A theme that was split off and now has no rows in any backlog: its rows were
 * ported in full onto the rows of another theme, which carries their criteria.
 * It cannot be drawn, having neither counts nor dependencies, so it is listed
 * instead — otherwise a theme with a branch and open pull requests simply
 * vanishes from the page.
 */
const themesWithRows = new Set(everyRow.map((row) => row.theme))
const retired = splitThemes
  .filter((theme) => !themesWithRows.has(theme.id))
  .map((theme) => ({
    id: theme.id,
    name: meta[theme.id] ? meta[theme.id].name : theme.id,
    ticket: meta[theme.id] ? meta[theme.id].ticket : null,
    branch: theme.branch,
    staleBranch: Boolean(theme.staleBranch)
  }))

/* ------------------------------------------------------------- what is cut --- */

/**
 * What the scope leaves out, so a journey copy can say so rather than looking
 * like the whole programme with fewer rows. A theme the scope drops entirely is
 * named; a theme it only thins is counted.
 */
const cutRows = everyRow.filter((row) => !scope.keeps(row))
const cutThemes = [...new Set(cutRows.map((row) => row.theme))]
  .map((id) => ({
    id,
    name: meta[id] ? meta[id].name : id,
    cut: cutRows.filter((row) => row.theme === id).length,
    whole: !themes.has(id)
  }))
  .sort((a, b) => b.cut - a.cut || a.name.localeCompare(b.name))

const excluded = {
  rows: cutRows.length,
  themes: cutThemes.filter((theme) => theme.whole).length,
  thinned: cutThemes.filter((theme) => !theme.whole).length,
  byTheme: cutThemes
}

/* ----------------------------------------------------------------- totals --- */

const all = [...themes.values()]
const totals = {
  themes: all.length,
  levels: levels.length,
  rows: all.reduce((n, t) => n + t.rows, 0),
  live: all.reduce((n, t) => n + t.live, 0),
  done: all.reduce((n, t) => n + t.done, 0),
  blocked: all.reduce((n, t) => n + t.blocked, 0),
  deferred: all.reduce((n, t) => n + t.deferred, 0),
  dropped: all.reduce((n, t) => n + t.dropped, 0),
  rejected: all.reduce((n, t) => n + t.rejected, 0),
  merged: all.reduce((n, t) => n + t.merged, 0),
  excluded: all.reduce((n, t) => n + t.excluded, 0),
  ticketed: all.filter((t) => t.ticket).length,
  ready: all.filter((t) => t.ready).length,
  staleBranches: all.filter((t) => t.staleBranch).length,
  retired: retired.length,
  edgesRecorded: pairs.length,
  edgesDrawn: reduced.length,
  sharedIds: sharedIds.length
}
totals.percent = Math.round((totals.done / totals.live) * 100)

const data = {
  // Date only, so a rebuild on the same day is not a diff.
  generatedAt: new Date().toISOString().slice(0, 10),
  totals,
  levels,
  themes: all.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name)),
  geometry: {
    nodeW: NODE_W,
    nodeH: NODE_H,
    canvasW: CANVAS_W,
    viewBox: `-60 10 ${CANVAS_W + 140} ${
      levelTop.get(levels[levels.length - 1]) + levelHeight.get(levels[levels.length - 1]) + 40
    }`,
    boxes: Object.fromEntries([...box].map(([id, b]) => [id, { x: b.x, y: b.y, w: b.w, h: b.h, cx: b.cx }])),
    // The axis labels each level against where its cards actually start, since
    // a level holding a tall card is no longer a fixed pitch from the last.
    levelBands: Object.fromEntries(levels.map((level) => [level, { top: levelTop.get(level), height: levelHeight.get(level) }])),
    ticketRowH: TICKET_ROW_H,
    ticketPad: TICKET_PAD,
    top: TOP,
    paths
  },
  sharedIds,
  retired,
  scope: { id: scope.id, title: scope.title, of: scope.of, rule: scope.rule },
  excluded,
  sources: files.map((file) => path.relative(workarea, file))
}

fs.writeFileSync(OUT_FILE, 'window.DR21_BUILD_ORDER = ' + JSON.stringify(data, null, 2) + '\n')

const scopedPage = writeScopedPage(pageDir, canonicalPage, scope)
if (scopedPage) console.log('page written from the whole-programme markup: ' + path.relative(workarea, scopedPage))

console.log(
  'build-order data written: ' +
    totals.themes +
    ' themes over ' +
    totals.levels +
    ' levels, ' +
    totals.done +
    ' of ' +
    totals.live +
    ' rows built (' +
    totals.percent +
    '%), ' +
    totals.edgesDrawn +
    ' of ' +
    totals.edgesRecorded +
    ' dependencies drawn'
)
for (const theme of data.themes) {
  if (theme.ready) console.log('  ready to start: ' + theme.name + ' (' + theme.live + ' rows)')
}
for (const shared of sharedIds) {
  console.log('  id used by more than one backlog: ' + shared.id + ' in ' + shared.backlogs.join(' and '))
}
if (scope.id !== 'all') {
  const rowWord = (n) => n + (n === 1 ? ' row' : ' rows')
  console.log(
    '  scope ' + scope.id + ' leaves out ' + rowWord(excluded.rows) + ': ' +
      excluded.themes + ' themes dropped whole, ' + excluded.thinned + ' thinned'
  )
  for (const theme of excluded.byTheme) {
    console.log('    ' + theme.name + ': ' + rowWord(theme.cut) + (theme.whole ? ', the whole theme' : ''))
  }
}
