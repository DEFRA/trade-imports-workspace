# Their research, review and handoff tools (content-driven-prototype)

What the Nature Restoration Fund team's generic prototype kit gives designers, researchers and developers beyond the journeys themselves.

Source: `DEFRA/content-driven-prototype` at commit `9d3aba0` (23 October 2026), read in full. Paths below are prefixed `cdp/` for that repo and `nrf/` for `DEFRA/nrf-prototypes`.

## Summary

- Every tool is generated from one source: `content/<journey>/journey.yaml` (flow) plus `content/<journey>/pages/*.md` (copy). Nothing is hand-maintained, so the diagram, wall, scenarios, exports and handoff state cannot drift from the running prototype.
- The hub is one page per journey, `/tools/journeys/<id>`, with three tabs: **Screens** (live wall of iframes), **Flow** (ELK-drawn SVG diagram), **Scenarios** (table of every sample state and copy variant).
- `?preview=1` is the foundation: any page renders with sample answers from `journey.yaml`, without walking the journey. `&embed=1`, `&error=<key>`, `&variant=<id>` and `&_copy=<id>` pick the exact state. The wall, compare page, JPG export and frozen copies are all built on it.
- Design handoff is git-native: a `handoff: YYYY-MM-DD` line on a page marks it "Ready for dev". Git blame finds the commit, CI is meant to tag it `handoff/<journey>/<date>`, and `/handoffs/<journey>/latest/<page>` serves the content as it was at that commit, rendered with today's templates and hooks.
- Research aids live in the footer of every page: **Participant details** (name and organisation the prototype reads back), **Turn errors off**, and per-page **User research** links (such as "View the confirmation email").
- Claude Code is wired in lightly: a `/new-journey` command and a hook that forces a permission prompt before any edit to shared copy.
- Tested by 11 Playwright specs, 103 tests, green on GitHub Actions. Tests read copy from `content/`, so a reword never breaks them, and a meta-test enforces that.
- Gaps: no test for the errors-off switch, the bulk zip, the mark/undo POST or the scripts. JPG export works only locally (Playwright is a dev dependency). Per-page git calls are slow at scale; NRF's live repo has already rewritten that.

## The tools at a glance

| Tool | Who it is for | Where the user finds it | Main code | Runs on the hosted prototype? | Tested? |
|---|---|---|---|---|---|
| Tools page (hub) | everyone | homepage card: "View flow and screen wall" | `cdp/app/routes/tools.js`, `cdp/app/views/tools/journey.html` | yes | yes |
| Flow diagram | designers, devs, BAs | Flow tab | `cdp/app/assets/javascripts/tools/flow-diagram.js`, `cdp/app/lib/journey-engine/flow.js` | yes | partly (renders, exit node) |
| `flow.json` / `flow.mmd` | devs, other tools | links under the page title | `flow.js` `toFlowJson`, `toMermaid` | yes | yes |
| Screen wall | designers, crits, stakeholders | Screens tab | `journey.html` macro `wallLevels`, `screen-wall.js` | yes | yes |
| Compare side by side | content designers | card menu: "Compare side by side" | `cdp/app/views/tools/compare.html` | yes | yes |
| Scenarios | researchers | Scenarios tab, homepage card "Scenarios" | `tools.js` `scenarioViews`, `flow.js` `journeyScenarios`, `router.js` `startScenario` | yes | yes |
| Preview mode | every tool above | `?preview=1` on any page URL | `cdp/app/lib/journey-engine/router.js` `buildContext`, `previewData` | yes | indirectly, everywhere |
| JPG export (one screen, zip, CLI) | designers (Mural, Figma, decks) | card menu "Export JPG"; "Export screens as JPG" form; `npm run screenshot:journey` | `cdp/app/lib/journey-engine/screenshots.js`, `cdp/scripts/export-screens.js` | no, local only | single screen only |
| Participant details | researchers | footer link on every page; `?participant` | `cdp/app/routes/research.js`, `cdp/app/views/includes/research-participant.html`, `cdp/app/assets/javascripts/research-participant.js`, `cdp/app/lib/research.js` | yes | yes |
| User research links | researchers | "User research" footer section | `research:` in `journey.yaml`, `cdp/app/views/layouts/main.html` | yes | via journey spec |
| Turn errors off | researchers | footer link; `?errors=false` | `layouts/main.html`, `router.js` `errorsOff`, `lenientValue` | yes | no |
| Handoff dates and tags | designers to devs | card menu "Mark ready for dev"; Ready for dev table; homepage card tags | `cdp/app/lib/journey-engine/history.js`, `handoff-marks.js`, `cdp/scripts/handoff-tags.js` | read on hosted, write locally | yes (text edits, history logic) |
| Frozen copies | devs, QA, BAs | "Frozen page" link; "Ready for dev journey" on homepage card | `cdp/app/lib/journey-engine/snapshots.js`, `cdp/app/routes/handoffs.js`, `cdp/scripts/handoff-snapshots.js` | yes (baked at build) | yes |
| Changed-after-handoff flag | designers, devs | yellow tag on card, table and homepage | `history.js` `gitHistory`, `cdp/scripts/content-history.js` | yes (baked manifest) | yes (mocked git) |
| Content history manifest | the hosted prototype | none (build artefact) | `cdp/scripts/content-history.js` | build step | via history spec |
| Live reload on copy edits | content designers | browser reloads itself | `cdp/app/lib/journey-engine/watch.js` | dev only | no |
| `/new-journey` command | designers using Claude Code | `/new-journey <id> <spec>` | `cdp/.claude/commands/new-journey.md` | n/a | no |
| Written-copy guard hook | content designers (protecting their words) | permission prompt in Claude Code | `cdp/.claude/hooks/guard-written-copy.sh`, `cdp/.claude/settings.json` | n/a | no |

## How the pieces connect

```
content/<id>/journey.yaml + pages/*.md
        │  loadJourney (loader.js, re-read per request, mtime-cached)
        ▼
  flow.js  ── getEdges, journeySections, layoutLevels, mainChain
        │        exportScreens, journeyScenarios, previewErrorStates
        ├──► /tools/journeys/<id>        (Screens | Flow | Scenarios)
        ├──► /tools/journeys/<id>/flow.json, flow.mmd
        ├──► /tools/journeys/<id>/compare/<page>
        └──► screenshots.js ──► /screens/<page>.jpg, /screens.zip, npm run screenshot:journey
                     │
                     └── drives headless Chromium over  <page>?preview=1&embed=1&...

router.js (journey dispatcher)  ◄── every preview URL above, the live journey, and the frozen copies
history.js (git blame / manifest) ──► handoff tags on wall, table, homepage
snapshots.js (git archive / baked)  ──► /handoffs/<id>/<date|latest>/<page>
```

Route mounting order matters: `cdp/app/routes.js` mounts the research routes, homepage and tools first, then hand-coded journeys, then content journeys, then `/handoffs` last so a real journey at that path would win.

---

## 1. Preview mode (`?preview=1`)

The engine every other tool stands on.

### What the user sees

- Any journey page opened with `?preview=1` shows filled in with sample answers, even pages that need earlier answers (guards are skipped).
- The participant box and User research footer still show, unless `&embed=1` is also set.

### Query parameters

| Parameter | Effect | Stored in session? |
|---|---|---|
| `preview=1` | Render with sample answers; skip the page's guard | no (engine scrubs it) |
| `embed=1` | Also hide research footer and participant box; no `hooks.preview` call; no session writes | no |
| `error=1` or `error=<key>` | Show the page's `required` error, or another key of its `errors:` block such as `max` | no |
| `variant=<id>` | Use one of the page's `preview.variants` sample data sets | no |
| `_copy=<id>` | Show copy variant `pages/<id>~<variant>.md` for this request only | no (kit never stores keys starting `_`) |
| `copy=<id>` | Show that copy variant on every page that has one for the rest of the session; `copy=default` resets | yes, on purpose |
| `_scenario=<id>` | Start a `live: true` variant for real (see Scenarios) | writes the variant's data, then redirects |

### How it is built

- `cdp/app/lib/journey-engine/router.js` `buildContext` sets `preview` only on GET, and swaps `ctx.data` for `previewData(journey, page, query.variant)` instead of `req.session.data`.
- `previewData` merges, in order: journey `preview.data` → page `preview.data` (or a bare `preview:` map) → named variant's `data`. A copy variant can pick a variant with `sample: <id>`. Deep-cloned so templates cannot mutate it.
- `ENGINE_KEYS` (`preview`, `error`, `variant`, `change`, `nav` and so on) are deleted from the session on every request, because the kit's auto-store copies every query parameter into the session.
- `handleGet` skips `page.guard` when previewing.
- `keepSampleAnswers`: a summary page opened with `?preview=1` (not embedded) copies the sample answers into the session, so its Change links work for someone opening a shared link.
- `hooks.preview(ctx)` lets a journey react to a non-embedded preview.
- `buildModel` turns `previewError` into `error` / `errors` via `validation.js` `previewErrors` and `message`, so error states need no POST.
- `cdp/app/views/journey-engine/_preview-head.html` patches `HTMLElement.prototype.focus` to `preventScroll` inside previews, so a page that moves focus (the map panel) does not drag the whole wall down.
- `copyVariantFor` in `router.js` picks the copy: `_copy` beats `copy` beats (only when not previewing) the session's `copy`. Frozen copies never vary.

### How it is tested

- Indirectly by almost every tools spec, which load preview URLs.
- `cdp/tests/e2e/copy-variants.spec.js`: `?_copy` is per request, `?copy` sticks until `?copy=default`, a preview ignores the session's copy, a frozen copy never varies.
- `cdp/tests/e2e/research-participant.spec.js`: "an embedded preview has no box", "a previewed page comes back in preview once the details are given".

---

## 2. Tools page hub (`/tools/journeys/<id>`)

### What the user sees

- Header: journey name, "N screens, generated from content/<id>/journey.yaml", links to Open the prototype, `flow.json`, `flow.mmd`.
- GOV.UK Tabs: **Screens**, **Flow**, **Scenarios**. Page widened to 1600px.
- A journey whose YAML fails to load gets `cdp/app/views/tools/journey-error.html`: an error summary listing every loader problem, or "No journey called …".
- The homepage card (`cdp/app/views/includes/journey-card.html`) links here ("View flow and screen wall"), to `#scenarios` when there are scenarios, and to `#handoffs` from its handoff tags.

### How it is built

- `cdp/app/routes/tools.js` `GET /tools/journeys/:journey`:
  - `journeySections(journey)` (in `flow.js`) splits the journey into the **main** journey, with each group (One Login, Government Gateway, or any `group:`) folded into one synthetic node, plus one **section per group**.
  - `levelViews` turns rows into card models: `pageView` (normal page), `groupView` (purple folded group), `externalView` (dashed exit to another journey).
  - `pageView` gathers per page: preview variants, copy variants, compare URL, error states, shared flag, content file, `pageHandoff` and `handoffMark`.
  - `graphJson` is inlined into a `<script type="application/json">` with `<` escaped.
  - `canExportScreens()` and `canMarkHandoffs()` switch the local-only controls on or off.

---

## 3. Flow diagram

### What the user sees

- Flow tab: a left-to-right diagram of the journey. The default path stays on one straight row; branches and exits hang below.
- Node colours: start blue, confirmation green, ordinary pages light blue, exits grey, exits to another journey dashed white, groups purple.
- Solid arrows are form submissions; dotted are links, Change links and returns to check your answers. Edge labels are the branching conditions in words.
- Clicking a node opens that screen with `?preview=1` in a new tab; clicking a purple group jumps to that group's own diagram further down.
- One zoom slider for every diagram, fitted to width on first load and remembered in `localStorage` (`journey-tools-flow-scale`).

### How it is built

- Server: `flow.js` `toFlowGraph` builds `{ mainChain, nodes, edges }`.
  - `mainChain` follows each page's default rule (the one with no `when`) from `start`.
  - Each node gets a `kind` (start, main, confirmation, exit, external, group).
  - Each edge from `getEdges` gets `kind` (next, change, link, return), `dashed`, a label from `describeCondition` (in `expressions.js`), and `onMainChain`. Main-chain nodes and edges are listed first.
- Client: `cdp/app/assets/javascripts/tools/flow-diagram.js`.
  - Loads `elkjs@0.9.3` from the jsDelivr CDN (`journey.html` foot). No build step.
  - Measures every label off-screen first (on `document.body`, because the tab may be hidden), so every node shares the tallest label's height.
  - ELK `layered` algorithm, direction RIGHT, orthogonal routing, `NETWORK_SIMPLEX` node placement, model-order cycle breaking.
  - Fixed west and east ports at mid-height on every node, so a straight main edge means an aligned row.
  - Main-chain edges get straightness and direction priority 100, others 1.
  - Renders SVG by hand: `rect` plus `foreignObject` HTML labels, arrow marker, `<a>` per node.
  - Sets `data-rendered="true"` on the container when done.
- Exports from the same graph:
  - `GET /tools/journeys/<id>/flow.mmd`: Mermaid `flowchart LR` with click links and class colours (`toMermaid`). Exits get ids `ext0`, `ext1` because paths are not valid Mermaid ids.
  - `GET /tools/journeys/<id>/flow.json`: screens plus `transitions.onPage` and `transitions.offPage` (`toFlowJson`). Comment says it matches the shape of the `figma-journey` skill's `flow.json` (in NRF, `nrf/.claude/commands/figma-journey/` is a folder with a `SKILL.md`, not a single command file), so Figma tooling can consume it.

### How it is tested

- `cdp/tests/e2e/renew-juggling-licence.spec.js`, "journey tools show exits to other journeys":
  - `flow.json` lists the exit as an off-page transition.
  - the diagram renders (`#flow-diagram[data-rendered="true"]`, 20 second timeout) and draws exactly one external exit; the wall shows one external card.
  - `flow.mmd` gives the exit a valid node id and class.
  - each sign-in service is a group with its own section.
- Not tested: layout quality, zoom, the main chain staying straight.

---

## 4. Screen wall

### What the user sees

- Screens tab: every screen rendered live as a scaled-down iframe, laid out in rows. Each row is a step on the default path ("Step 1", "Step 2"…), followed by the screens that branch off it, each captioned with how you reach it ("↳ None - I cannot juggle"). Unreached pages go in a final "Not reached" row.
- Zoom slider, default 40%, remembered in `localStorage` (`journey-tools-wall-scale`).
- Card types, told apart by colour:

| Card | Look | What it is |
|---|---|---|
| Page | white | one screen, `?preview=1&embed=1` |
| Exit | dashed grey frame | a page with no `next` |
| Copy variant | orange top border | `pages/<id>~<name>.md`, beside its page |
| Preview variant | normal, captioned with the variant label | same page with other sample data |
| Group | purple placeholder | a folded group, links to its own wall section below |
| External | dashed placeholder, no iframe | exit to another journey's path |
| Handed over | turquoise top border and "Ready for dev" tag | page has a committed `handoff:` |
| Changed since handoff | yellow top border and tag | copy edited after the handoff commit |

- Clicking a screen opens it in a new tab (a transparent "shield" link sits over the iframe, so the iframe itself is never interactive).
- Each card has a ⋯ menu (`<details>`, one open at a time):
  - **Show**: Latest / Error state (with a select when the page has several error keys, each option showing its message) / "As handed over on <date>". Switching swaps the iframe in place and re-points Open, Copy link and Export.
  - **Open in new tab**, **Copy link** (uses `PUBLIC_BASE_URL` so the link works for others; falls back to `execCommand('copy')` on plain http).
  - **Export JPG** with a "Stamp with today's date" tick box (local only).
  - **Compare side by side** when the page has copy variants.
  - **Ready for dev** panel (local only, see section 10).
  - The content file name (`how-many-balls.md` or the shared path).
- Above the wall: the **Ready for dev** table (section 10) and the **Export screens as JPG** form (section 7).
- Group sections below the main wall, each with its own wall: "shared with other journeys from content/shared/<group>/".

### How it is built

- Layout: `flow.js` `layoutLevels` places each main-chain page at the head of a row, then walks off-chain pages breadth-first with a human `via` caption; change-link-only pages join the row of the page that links to them.
- Markup: `wallLevels` macro in `cdp/app/views/tools/journey.html`. Scaling is pure CSS: each iframe is 1000×760 and `transform: scale(var(--wall-scale))`; the card frame is `1000px * scale` wide.
- Behaviour: `cdp/app/assets/javascripts/tools/screen-wall.js` (480 lines, no framework):
  - zoom; busy state on the bulk export button (30 seconds);
  - clipboard with fallback and feedback states (Copied, Copy failed, Exporting…);
  - single-screen export by `fetch` → blob → synthetic download, so the button can say "Exporting…", with `?stamp=1` added when ticked;
  - view switching (`showView`, `pickError`) via `data-url`, `data-copy`, `data-export`, `data-label` on each radio;
  - "Copy frozen URLs" for the Ready for dev table;
  - mark/undo handoff POST, then reload with scroll, each wall's sideways scroll and the open menu restored from `sessionStorage`.
- Iframes are `loading="lazy"`.

### How it is tested

- `cdp/tests/e2e/copy-variants.spec.js`: the variant card sits beside the page, with the right iframe src and file name; both cards link to compare.
- `cdp/tests/e2e/tools-handoff.spec.js`: every handed-over card is tagged and no other; the card menu offers "Mark ready for dev" on an unstamped page.
- `cdp/tests/e2e/handoffs-frozen.spec.js`: the card's "As handed over" view swaps the iframe and back.
- `cdp/tests/e2e/renew-juggling-licence.spec.js`: one iframe per page plus one per preview and copy variant; external cards have none.
- Trick: `gotoTools` in `cdp/tests/e2e/helpers/journey.js` routes every `embed=1` request to an empty 200, so wall tests do not render dozens of iframes.

---

## 5. Compare side by side

### What the user sees

- `/tools/journeys/<id>/compare/<page>`: one column per copy of the page (Default, then each `~variant`), each a live iframe labelled with its file name and an "Open in new tab" link.
- Controls: Width (Desktop 1000 / Mobile 375), Sample (the page's preview variants), "Show error state".
- With no variants yet, it explains how to make one: save a copy as `<page>~b.md` and reword it; it appears without a restart.
- Back link to the card on the wall (`#screen-<page>`).

### How it is built

- Route in `cdp/app/routes/tools.js`. Each column uses `?preview=1&embed=1&_copy=<id>`, so comparing never changes a running research session's copy.
- Inline script in `cdp/app/views/tools/compare.html` scales each iframe to its column (`--compare-scale`, never above 1) and rebuilds every src when error or sample changes.
- Copy variants are validated by the loader (`buildCopyVariants`): a variant may change words only, not `type`, option `value`s, fields, `field` or `sessionKey`. The one exception: a check-answers variant may drop its declaration checkbox (`cdp/content/README.md`).

### How it is tested

- `cdp/tests/e2e/copy-variants.spec.js` "the compare page shows every copy of the page": column count, variant iframe src, Mobile sets `data-width=375`, error tick adds `&error=`, unknown page is 404.
- `cdp/tests/e2e/journey-engine.spec.js` "journey engine: copy variants": loader lists variants and refuses one that changes behaviour.

---

## 6. Scenarios

### What the user sees

- Scenarios tab: for each page that has preview variants or copy variants, a GOV.UK table:
  - first row "Standard" (or the page's `preview.label`, such as "Experienced juggler") with its description;
  - one row per preview variant ("A beginner with no phone number");
  - one row per copy variant, marked "alternative copy".
- Optional extra columns from `scenarios.columns` in `journey.yaml` show each scenario's sample answer for a key (for example "Years juggling").
- Links per row: open (new tab), Copy link, "Use for the session" (starts the journey with that copy everywhere, `?copy=<id>` or `?copy=default`), Compare side by side.
- A variant with `live: true` opens **for real** at `<page>?_scenario=<id>`: the participant carries on from there.

### How it is built

- `flow.js` `journeyScenarios` (page order, skip pages with no variants).
- `tools.js` `scenarioViews` reads each column with `getPath(previewData(...), key)`.
- `router.js` `startScenario`: clears every key in the journey's `session:` list, writes the variant's `data`, runs `hooks.scenario` (to sign the user in, say), then redirects to the bare page so reload changes nothing.
- Example: `cdp/content/apply-juggling-licence/journey.yaml`, `years-juggling` has a live "veteran" variant; `check-your-answers` has a "beginner" variant.

### How it is tested

- `cdp/tests/e2e/tools-scenarios.spec.js`: homepage card opens the tab; rows list standard then variants, linked by name; descriptions show; a column shows each scenario's sample answer, computed from `previewData`; a live scenario's link is `?_scenario=`, drops the query, pre-fills the field and Continue goes to the right next page.

---

## 7. Export screens to JPG

Three ways in, one capture engine.

### What the user sees

| Entry point | Options | Output |
|---|---|---|
| Card menu "Export JPG" | whichever view is showing (latest, error, handed over), stamp tick box | one `<journey>-<page>[~copy][-variant][-error][-handoff].jpg` |
| "Export screens as JPG" form above the wall | Which copy (Latest / As handed over), Screen size (Desktop 1000px / Mobile 375px), Sections (main journey and each group), Include error states, Stamp with today's date | `<journey>[-handoff][-mobile][-sections]-screens.zip`, one folder per section, files numbered in wall order |
| `npm run screenshot:journey <id> [-- --base-url --out --mobile --no-errors]` | the same minus sections and handoff | files in `screenshots/<id>[-mobile]/` |

- Every question page gets one extra file per error key it defines (`--error`, `--error-max`); every preview and copy variant gets its own file.
- The stamp is a small light-blue "Exported: 15 Oct 2026" box drawn level with the GOV.UK logo (below the header on the staff layout), so screens on a whiteboard carry their date.
- On the hosted prototype the form is replaced by: "The JPG export runs locally only…".

### How it is built

- `cdp/app/lib/journey-engine/flow.js` `exportScreens` lists every capture as `{ id, section, url, file, error, variant, copy }` in wall order, URLs all `?preview=1&embed=1…`. Uses `_copy` so captures never touch the session's copy.
- `cdp/app/lib/journey-engine/screenshots.js`:
  - `require('@playwright/test').chromium` at runtime; `canExportScreens()` checks `require.resolve` so the button hides when Playwright is absent (the CDP image runs `npm ci --omit=dev`, `cdp/Dockerfile`).
  - Launches headless Chromium per export, `deviceScaleFactor: 2`, `waitUntil: 'networkidle'`, waits 3 seconds more on custom and document pages (maps), full-page JPEG at quality 85 except the full-screen map.
  - `addStamp` runs in the page to position the stamp.
  - `asHandedOver` swaps each URL for its frozen copy, drops pages without one and copy variants, suffixes `--handoff`.
- `cdp/app/routes/tools.js`: `screens.zip` streams through `archiver`; `screens/:page.jpg` returns one capture. Both build the base URL from the request's own host.
- `cdp/scripts/export-screens.js` calls the same `captureScreens` against a running dev server.

### How it is tested

- `cdp/tests/e2e/copy-variants.spec.js` "the JPG export names the variant after its file…": `exportScreens` entry and URL; real `GET …/screens/<page>.jpg?copy=b` returns `image/jpeg` with the right file name; unknown copy is 404.
- `cdp/tests/e2e/handoffs-frozen.spec.js`: `asHandedOver` keeps only frozen pages with `--handoff` names; exporting a page with no frozen copy is 404.
- Not tested: `screens.zip` end to end, mobile, stamp position, the CLI script.

---

## 8. Participant details

### What the user sees

- "Participant details" in the footer meta links of every page (not embedded previews).
- Opens a native `<dialog>` styled apart from GOV.UK (labelled "User research") asking for first name, last name and organisation ("The business they work for, or the client they act for").
- "Use these details" saves and returns to the same page, query string and all, so a previewed page stays in preview. "Not now", Escape or a backdrop click closes it. "Forget them" clears.
- The prototype then reads the participant's name back wherever it would make one up: the One Login account name, the Government Gateway name page, the applicant's name on `your-details`.
- On a staff journey (`participant: staff` in `journey.yaml`) the box speaks to the participant ("Tell us about you", "Remove my details") and the staff header shows their name and organisation.
- `?participant` on any URL opens the box on load: a facilitator can send a link that asks first.

### How it is built

- `cdp/app/routes/research.js`:
  - middleware strips `participant` from the session (the kit auto-stores query keys) and sets `res.locals.participantModal`;
  - `POST /research/participant`: fields are named `_first-name`, `_last-name`, `_organisation` so the kit's auto-store ignores them; `participantFrom` trims and builds `fullName`; stored as `session.data.researchParticipant`; `_forget` or all blank deletes it;
  - `safeReturnPath` allows only `/…` paths, not `//` or other hosts (open-redirect guard).
- `cdp/app/routes.js` sets `res.locals.currentUrl` and `participantHref` so the box returns with the query intact, minus its own flag.
- `cdp/app/views/includes/research-participant.html`: the dialog is a macro, rendered open in the page when `participantModal` (works without JavaScript) or kept inside a `<template>` otherwise, so its "First name" box never sits beside the journey's own (which would also confuse test label lookups).
- `cdp/app/assets/javascripts/research-participant.js`: clones the template, `showModal()`, closes on backdrop click, removes itself on close.
- `cdp/app/lib/research.js` `participantOf(data)` returns blanks when unset, so hooks fall back to stand-ins. Used by `cdp/app/lib/mock-sign-in.js` and `cdp/app/lib/apply-juggling-licence/hooks.js`.
- Lives in the session, so "Clear data" forgets it; signing out does not.

### How it is tested

- `cdp/tests/e2e/research-participant.spec.js` (9 tests): footer link and `?participant` open it; details kept for the session and forgettable; previewed page returns in preview; embedded preview has no box; only internal return paths; the name page starts with the participant's name; One Login account and Government Gateway name page take it; staff journey wording and header.

---

## 9. User research links and the errors-off switch

### User research links

- **User sees**: a "User research" section at the top of the footer, styled apart from the service's links, for example "View the confirmation email (opens in new tab)" on the confirmation page.
- **Built**: `research: [{ text, href, newTab }]` on a page in `journey.yaml`, validated by `buildResearchLinks` in `cdp/app/lib/journey-engine/loader.js`; rendered in `cdp/app/views/layouts/main.html`. Hidden on embedded previews and when `?research=false` is set for the session.
- **Tested**: `followResearchLink` helper in `cdp/tests/e2e/helpers/journey.js`, used by the apply journey spec.

### Turn errors off

- **User sees**: "Turn errors off" in every footer. Clicked, the participant can press Continue on any page without answering; blank answers are filled from sample data so later pages and guards still work. The link then reads "Turn errors on".
- **Built**: the link reloads the page with `?errors=false`; the kit stores that in the session as `data.errors`. `router.js` `errorsOff(data)` skips re-rendering the error, and `lenientValue` keeps whatever was typed and fills blanks from `previewData`. File uploads store nothing.
- **Tested**: no spec covers it. `cdp/ISSUES.md` records a manual check after the Express 5 move.
- **Caveat** (`cdp/content/README.md`): sample answers must be complete enough for every guard, or the participant hits a redirect.

---

## 10. Design handoff: dates, tags, frozen copies and change flags

The most distinctive part of the kit. Four mechanisms on one source of truth: a `handoff: YYYY-MM-DD` line on a page entry in `journey.yaml`.

### What the user sees

- **Marking** (local dev server only): the card's ⋯ menu has a "Ready for dev" panel:
  - "Mark ready for dev" (hint: "Adds `handoff: 2026-12-10` to journey.yaml");
  - after marking: "Not committed yet. Commit and push journey.yaml to hand it over. Undo";
  - on a page changed since: "Hand over again" (re-dates to today) and "Remove".
- **Status tags**:
  - turquoise "Ready for dev" on the card, the table and the homepage card ("3 pages ready for dev");
  - yellow "Changed since handoff" when the page's own markdown file was touched by a commit after the handoff commit, or, once the handoff line is committed, has uncommitted edits. Edits made alongside an uncommitted handoff line count as part of that handoff (`cdp/app/lib/journey-engine/history.js` `gitHistory`).
- **Ready for dev table** (a Details above the wall): page, date handed over, status (with "changed 2026-11-02" or "uncommitted edits"), git tag `handoff/<journey>/<date>`, and links: See screen, Open, **Copy at handoff** (GitHub blob at the tag), **Frozen page**. Tick boxes and "Copy N frozen URLs" put the links on the clipboard one per line, to paste into a story.
- **Frozen page** at `/handoffs/<journey>/latest/<page>`: the page exactly as handed over, with a turquoise "Frozen" phase banner: "Copy as handed over on 23 October 2026. Working copy · Commit abc1234 · Handoffs". Back, Continue and Change all stay inside the frozen copy. A page that was never handed over shows a grey "Not handed over" banner instead.
- **Dated form** `/handoffs/<journey>/<date>/<page>` pins one handoff for good; `latest` follows each page's newest handoff, so it is the one to put on a story.
- **Homepage**: "Ready for dev journey" link opens the whole journey in handoff mode at `/handoffs/<id>/latest?preview=1`.
- **Wall**: the card's Show menu offers "As handed over on <date>"; the bulk export offers "As handed over (ready for dev screens only)".

### How it is built

| Mechanism | File | How |
|---|---|---|
| Write the date | `cdp/app/lib/journey-engine/handoff-marks.js` | Edits `journey.yaml` as **text**, one line, so comments survive (js-yaml would drop them). `findEntry` locates the page's `- id:` in the top-level `pages:` list only (not a variant's `- id:`). `undo` reads the line from `git show HEAD:…`. Calls `watch.js` `skipReload` so the write does not reload every tab. Available only when `NODE_ENV` is not production and git exists. |
| Mark endpoint | `cdp/app/routes/tools.js` | `POST /tools/journeys/:journey/pages/:page/handoff/:action` with `mark` (today), `remove` (null), `undo` (committed value). Returns JSON. |
| Was it handed over, and has it changed? | `cdp/app/lib/journey-engine/history.js` | `git blame --porcelain -L <line>` on the `handoff:` line gives the stamp commit and time (all-zero hash means uncommitted). `git log -1 <stamp>..HEAD -- <md file>` finds later commits; `git status --porcelain` finds uncommitted edits, which count only once the stamp is committed. Only the page's own `.md` is checked. Cached 10 seconds per page. |
| Hosted answer without git | `cdp/scripts/content-history.js` → `app/data/content-history.json` | Same `gitHistory` per page at build time, plus every `handoff/*` tag and the repo URL. `history.js` reads the manifest first when it exists. |
| Git tags | `cdp/scripts/handoff-tags.js` | Diffs `content/*/journey.yaml` between `BEFORE_SHA` (the push's `github.event.before`) and HEAD; for each page whose date is new or changed, creates `handoff/<journey>/<date>` on HEAD, not on the stamp commit (one tag per journey per date); `--push` pushes them; `--dry-run`. `BEFORE_SHA` defaults to `HEAD~1`. First push (all-zero before) scans every file. A push whose Publish run fails never gets its tag: the next run diffs only its own before and after. |
| Frozen copy | `cdp/app/lib/journey-engine/snapshots.js` | `git archive <commit> -- content` piped to `tar` into `.tmp/handoffs/<commit>` locally (staged then renamed, so a half-written snapshot is never seen), or read from `app/data/handoffs/<commit>` when baked. `loadJourney(id, { contentDir, basePath: /handoffs/<id>/<date> })` loads the old content with today's templates, hooks and engine. Only content is frozen. |
| Which commit? | `snapshots.js` `resolveHandoffCommit` | 1. the visited page's own stamp commit for that date; 2. else the newest stamp commit for that date (so Continue keeps working); 3. else the tag's commit (keeps old URLs alive after a re-handoff). `latest` uses each page's own newest stamp. |
| Serving it | `cdp/app/routes/handoffs.js` | `router.use('/handoffs/:journeyId/:date')`, then the same `dispatch` as the live journey. A guarded frozen page opened cold from a story redirects to itself with `?preview=1` instead of to sign in (`router.js` `handleGet`). |
| Baking snapshots | `cdp/scripts/handoff-snapshots.js` | Reads every stamp and tag commit from the manifest and extracts each into `app/data/handoffs/`. Idempotent. |
| Banner | `cdp/app/views/journey-engine/_frozen-banner.html` | Frozen or Not handed over phase banner, with Working copy, commit and Handoffs links. |
| Repo links | `history.js` `repoUrl` | `REPO_URL` env, else `git remote get-url origin` (SSH turned to https), else the manifest. GitHub link shapes (`/tree/`, `/blob/`, `/commit/`). |

### CI wiring (`cdp/.github/workflows/publish.yml`, on push to `main`)

1. Checkout with `fetch-depth: 0` (blame and log need full history).
2. `npm ci`.
3. `node scripts/handoff-tags.js --push` with `BEFORE_SHA`. Needs `contents: write`.
4. `npm run handoff:manifest`.
5. `npm run handoff:snapshots`.
6. `DEFRA/cdp-build-action/build@main` builds and publishes the image, which now carries `app/data/`.

Evidence it works, and where it has not:

- The manifest and snapshot steps have run for real. Both green Publish runs on 23 October logged "Wrote app/data/content-history.json (3 handed-over pages)" and "1 snapshot in app/data/handoffs" (`gh run view 39936703767`, `gh run view 39947545507`).
- The tag step has never created a tag in CI. Both green runs logged "No new handoffs".
- The repo does have the tag `handoff/apply-juggling-licence/2026-10-23`, on commit `5981854` (the stamp commit). That commit's own Publish run failed at `npm ci` before the tag step (`gh run view 39936269882`). The tag was absent when the next run checked out at 10:06 and present by 11:38, so it was pushed from outside CI, most likely by running the script by hand.

### How it is tested

- `cdp/tests/e2e/tools-handoff.spec.js` (14 tests):
  - the example has handed-over pages, and `journeyHandoffs` lists exactly them;
  - the wall tags every handed-over card and no other;
  - the table lists date, git tag and Copy at handoff link (or none when there is no repo URL);
  - the homepage card counts pages and opens handoff mode with the banner;
  - `handoffLine` finds the right entry; manifest beats git; no git still says ready; a later commit means changed (git mocked through `options.exec`);
  - `writeHandoff` adds exactly one line, moves a date in place, round-trips, refuses unknown pages and bad dates.
- `cdp/tests/e2e/handoffs-frozen.spec.js` (16 tests): the page served as handed over with its banner; a guarded page opens with sample answers; the dated URL pins the same copy; a never-handed-over page says so; mount roots redirect to start; the snapshot equals `git show <commit>:<file>`; tools links; the wall's handed-over view; `asHandedOver`; 404s for bad dates; commit resolution order (page, then date, then tag, then null).
- Frozen specs skip until a `handoff:` date is committed. CI runs them because the example's dates are committed (103 passed, none skipped, run `39947545576`).
- Not tested: the mark/undo/remove POST end to end (it would write `journey.yaml`), the "Copy frozen URLs" button, `handoff-tags.js`, `content-history.js` and `handoff-snapshots.js` as scripts (they are exercised by every Publish run instead).

### Known weaknesses

- "Changed" means "a commit touched the markdown after the stamp", not "the words differ". A reformat or a revert still turns the tag yellow. NRF's live `nrf/app/lib/journey-engine/history.js` compares content with the stamp commit's content instead.
- Four git processes per page, run while the request waits, cached 10 seconds. NRF measured 276 git calls for the homepage and 146 for one wall, and replaced it with a background snapshot (`nrf/app/lib/journey-engine/history.js`, 575 lines against 387 here).
- Marking only writes the file; the designer must still commit and push to `main` for the handoff to count. The tag only appears after Publish runs.
- Only content is frozen. A later template or hook change shows in an old frozen copy.

---

## 11. Content history and live reload

### Content history

- Covered above: `cdp/scripts/content-history.js` writes `app/data/content-history.json` with, per handed-over page, `on`, `stampedAt`, `stampCommit`, `lastChanged`, `changed`, `uncommitted`, plus `tags` and `repoUrl`. It is history for handed-over pages only, not a general "what changed this week" log.
- Comparing two handoffs is left to git: `git diff handoff/a handoff/b -- content/` (comment in `cdp/scripts/handoff-tags.js`).

### Live reload

- **User sees**: edit a `.md` or `journey.yaml`, the open browser tab reloads by itself. New journey folders still need one restart to mount.
- **Built**: `cdp/app/lib/journey-engine/watch.js` runs `fs.watch(content/, { recursive: true })` in development only, debounced 150ms, and touches `.tmp/public/journey-engine-reload.txt`, which the kit's browser-sync already watches. `skipReload(file)` suppresses one event for a write the app makes itself (handoff marks). The loader re-reads content per request (mtime-cached), so no restart is needed.
- **Tested**: no spec. `cdp/ISSUES.md` notes a manual check that kit 14's browser-sync still watches `.tmp/public/**`.

---

## 12. Claude Code integration

### `/new-journey` command

- **User sees**: in Claude Code, `/new-journey register-a-boat "<description or path to spec>"` builds a whole journey.
- **Built**: `cdp/.claude/commands/new-journey.md`, a 41-line prompt with `id` and `spec` parameters:
  1. read `content/README.md` and the example journeys first; use only what the guide describes;
  2. ask when page type, branching or wording is unclear; never invent copy, write visible placeholders such as `[Hint about what counts]` and list them;
  3. write `journey.yaml` (homepage block, `session:`, complete `preview.data`) and one `.md` per page, with `required` errors, explicit option `value:`s, Back link decisions, `changeable` and `$summary` rules;
  4. put bespoke behaviour in `app/lib/<id>/hooks.js`, reusing `mockSignIn()`;
  5. check: load the journey with `node -e "require(...).loadJourney(id)"` until no problems, restart, eyeball `/tools/journeys/<id>`, run `smoke.spec.js`, `npm run format`;
  6. summarise URLs, pages, placeholders, and anything the engine could not express.
- **Tested**: not tested. Its safety comes from the loader refusing a bad journey and the smoke spec picking up every journey automatically.
- NRF's live repo has more commands (`nrf/.claude/commands/`: `code-review`, `content-review`, `figma-journey`, `screenshot-prototype`, `journey-updates`, `phase-review`, `fix-journey-prompt`, `sync-instructions`); the fresh kit kept only this one.

### Written-copy guard hook

- **User sees**: when Claude tries to change a file under `content/shared/**/*.md`, Claude Code asks permission, even in auto or accept-edits mode, with the reason "Written copy guard: … is content-designer copy. Do not change wording … unless the user has explicitly asked …".
- **Built**:
  - `cdp/.claude/settings.json` registers a `PreToolUse` hook on `Edit|Write|MultiEdit|NotebookEdit|Bash`, 10 second timeout.
  - `cdp/.claude/hooks/guard-written-copy.sh` (bash + `jq`): for edit tools, checks `file_path` against `(^|/)content/shared/…\.md$`, excluding `README.md`; for Bash, only when the command looks mutating (redirects, `sed -i`, `perl -i`, `mv`, `cp`, `rm`, `tee`, `truncate`, `patch`, `git checkout|restore|revert|reset|stash|apply|cherry-pick`), it greps the first `content/shared/*.md` path. Returns `permissionDecision: "ask"`, never deny.
  - A journey's own pages are deliberately **not** gated, so a change the user asked for lands without friction. Widening it is a one-line regex change (comment in the script).
  - `cdp/CLAUDE.md` backs it with a rule: never edit a `content/**/*.md` without an explicit request for that copy change, propose before/after wording instead, and name every copy file changed in the summary.
- **Tested**: not tested. The Bash path matching is heuristic: a command that writes through a variable or a script file slips past.

---

## 13. Tests and CI around the tools

### Test set-up

- `cdp/playwright.config.js`: own dev server on port 3300 (`reuseExistingServer` locally), chromium only, **one worker, not parallel** because specs share the kit's file session store and some write into `content/`, one retry on CI, trace on first retry.
- `cdp/tests/README.md` maps each spec to what it covers; engine specs skip when an example journey is deleted, so a team can delete the examples.

| Spec | Tools it covers |
|---|---|
| `tools-handoff.spec.js` | handoff tags, table, homepage, history logic, marking text edits |
| `handoffs-frozen.spec.js` | frozen copies, commit resolution, export as handed over |
| `tools-scenarios.spec.js` | Scenarios tab, columns, live scenarios |
| `copy-variants.spec.js` | `?copy`/`?_copy`, wall variant cards, compare, single JPG |
| `research-participant.spec.js` | participant box and its uses |
| `renew-juggling-licence.spec.js` | flow diagram render, `flow.json`, `flow.mmd`, groups, exits |
| `smoke.spec.js` | every journey loads; picks up new journeys automatically |
| `test-conventions.spec.js` | meta-test: specs must not hard-code copy |

### Copy-proof tests

- `cdp/tests/e2e/helpers/journey.js` `copyOf(id)` reads headings, errors, labels, buttons and links from `content/` so a reword never breaks a test: `answer`, `fillField`, `submit`, `expectHeading`, `expectError`, `changeLink`, `followResearchLink`, `expectBodyCopy`.
- `cdp/tests/e2e/test-conventions.spec.js` scans every spec with regexes and fails on a heading or error summary asserted against a string literal, or `getByLabel(/regex/)`. `// copy-ok` at the end of a line is the escape hatch. It also tests that its own rules catch the idioms.

### CI

- `cdp/.github/workflows/test.yml` on PR and push to `main`: full history checkout, `npm ci`, `format:check`, install Chromium, `npm run test:e2e`, upload the HTML report. Latest run: 103 passed in 56 seconds.
- `cdp/.github/workflows/publish.yml`: the handoff steps then the CDP build action (section 10).
- `cdp/.husky/pre-commit`: `npx lint-staged`, which runs `prettier --check` on staged files only. `.npmrc` has `ignore-scripts=true`, so `npx husky` must be run once by hand.

---

## 14. What the live NRF repo has that the fresh kit lacks (tools only)

Pointers for whoever reads `nrf-prototypes` in depth. Line counts from both checkouts.

| Area | Fresh kit | NRF live (`nrf/`, last commit 10 December 2026) |
|---|---|---|
| Handoff history | per-page git calls, "changed" = later commit | background git snapshot, "changed" = content differs (`app/lib/journey-engine/history.js`, 575 lines) |
| Screen wall | iframes with `src` | adds a `srcdoc` fallback for Cursor's built-in browser, one card at a time and only those in view (`app/assets/javascripts/tools/screen-wall.js`, 597 lines) |
| Screenshots | `screenshots.js` 293 lines | 352 lines |
| Live reload | 93 lines | 132 lines (`watch.js`) |
| Extra scripts | none | `scripts/mural-flow.js`, `mural-test.js`, `sync-to-figma.js`, `screenshot-capture.js` |
| Claude commands | `new-journey` | eight commands including `figma-journey`, `screenshot-prototype`, `content-review` |
| Figma capture | dropped | footer loads Figma's html-to-design capture script (`cdp/ISSUES.md`, phase 1) |

## 15. Things that matter if we copy these tools

- **Everything depends on a declarative journey.** The flow diagram, wall rows, scenarios, export list and handoff lines all read `journey.yaml`. A prototype whose flow lives in route code (ours) needs another source of that graph before any of these tools work.
- **Preview mode is the enabler.** Without a way to render any page in any state from a URL (sample data, error key, variant, copy), the wall, compare, export and frozen copies cannot exist.
- **Git is the database for handoff.** It needs full-history checkouts in CI, write permission for tags, and a build step that bakes the answers into the image.
- **JPG export needs a browser on the server.** They keep it local-only rather than ship Playwright in the image.
- **External CDN dependency.** The flow diagram loads ELK from jsDelivr at runtime.
- **Tests are written for designers' edits.** The copy-proof helpers and the conventions meta-test are what let content designers reword pages without breaking CI.

---

## Added by the checker

Points the notes above missed or understated. Every one was checked against the source.

### Handoff pipeline gaps

- **The CI tag step loses tags after a failed run.** `cdp/scripts/handoff-tags.js` diffs `journey.yaml` between the push's before and after commits only. The first push's Publish run failed at `npm ci`, the next run saw no new dates, and the only tag that exists was pushed from outside CI (see section 10).
- **Tags go on HEAD, frozen copies use the stamp commit.** `handoff-tags.js` tags HEAD of the push. `cdp/app/lib/journey-engine/snapshots.js` serves the commit `git blame` names for the `handoff:` line, and falls back to the tag only when no stamp commit matches. When one push holds several commits, the tag and the frozen copy can point at different commits.
- **"Changed" watches one file.** `gitHistory` checks only the page's own `contentFile`. An edit to its copy variants (`<page>~<name>.md`) or to `journey.yaml` (branching, sample data) does not turn the tag yellow, though both are frozen with the content.
- **A deleted journey loses its frozen copies.** `cdp/app/routes/handoffs.js` calls `next()` when the journey id is not in today's `getJourneyIds()`.

### Research aids

- **"Turn errors off" drops the query string.** The link is `currentPath + "?errors=false"` (`cdp/app/views/layouts/main.html`; `currentPath` is `req.path`, set in `cdp/app/routes.js`). Clicking it on a page opened with `?preview=1` reloads it out of preview.
- **Errors off works on the hosted prototype too.** Nothing gates it by environment, unlike marking and JPG export.

### Written-copy guard hook

- **It fails open without `jq`.** `cdp/.claude/hooks/guard-written-copy.sh` runs with `set -euo pipefail`. Without `jq` the script exits with an error code other than 2, which Claude Code treats as non-blocking, so the edit goes ahead.
- **Its "mutating" test is broad.** Any `>` counts, so `2>&1` in a read-only command also triggers the path search. That causes extra prompts, never fewer.

### Preview mode

- **Preview is not entirely session-free.** `keepSampleAnswers` in `cdp/app/lib/journey-engine/router.js` copies the sample answers into the session when a summary page is opened with `?preview=1` and no `embed=1`. Someone who opens a shared check-your-answers preview link mid-session has their own answers overwritten.
- **Preview applies to GET only.** `buildContext` sets `preview` only when the request is not a POST, so submitting a previewed page validates and stores against the real session.

### Claim verdicts, in brief

| Claim | Verdict |
|---|---|
| Tools generated from `journey.yaml` and pages | confirmed (handoff state also needs git or the baked manifest) |
| Preview swaps in merged sample answers and skips the guard | confirmed, with the summary-page exception above |
| ELK 0.9.3 from jsDelivr, main chain priority 100 | confirmed |
| JPG export local only | confirmed |
| Marking edits one line as text, local and git only | confirmed; the POST also returns 404 when marking is unavailable |
| "Changed" means a later commit, not different words | confirmed |
| Frozen copies freeze content only, through the same dispatcher | confirmed |
| Handoff pipeline has run for real | corrected: manifest and snapshot yes, CI tagging never has |
| 103 Playwright tests passed | confirmed (run `39947545576`, 55.6 seconds, one worker, none skipped) |
| Hook gates `content/shared/**/*.md` only, "ask" never deny | confirmed |
| No tests for errors off, zip, mark POST, scripts | confirmed |
| NRF rewrote handoff history after measuring 276 git calls | confirmed (`nrf/app/lib/journey-engine/history.js`, last changed 8 December 2026) |
