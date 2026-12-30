# How the plants prototype starts a design release from main, and keeps it current

Ground notes for the fresh-from-main study.
Read from the code on 10 December 2026.
The local prototype checkout is on `main` at `2a34ca0`, 1 squash-merged sync behind `origin/main`.

## Summary

- A design release is a **file copy** of the real journey folder, made in one command. It is full fidelity on day one.
- The copy is a **snapshot**. Nothing ever updates its pages. "Keeping current" means starting a new release and replaying your commits into it.
- The weekly sync updates the **real journey and the shared platform** under the releases. That is where the cost is: a platform change can break every release.
- **Drift is measured, not fixed.** `designer:release list` shows both live releases are 24 visible things behind.
- **No real designer has ever caught up, frozen, carried or handed off.** One designer started 2 releases and made 3 changes.
- Nothing checks that a release does something the **real service cannot**. Only gaps the designer writes down, and fake services that declare themselves, reach the real team.

## The mechanism, step by step

| Step | Command | What it does | Code |
| --- | --- | --- | --- |
| Start | `npm run new:set -- <id> --from high-risk-plants --purpose working` | Copies `sets/high-risk-plants/` to `sets/<id>/` and `routes-high-risk-plants.js` to `routes-<id>.js`. Mounts it, adds it to the chooser, adds 2 lines to `overrides.json` `ours` | `trade-imports-plants-prototype/scripts/new-set/copy-set.js`, `register-set.js`, `update-overrides.js` |
| Trim | (part of start) | Leaves out `spec/`, `docs/`, unit tests, FIT specs and any JS not reachable by import from the routes file. Keeps `assets/` and the happy-path fixture | `copy-set.js` `planCopy`, `reachableFrom` |
| Rename | (part of start) | Rewrites the set id in kebab, camel and sentence case. Swaps every UUID (obligation ids) for a fresh one, recorded in `release.json` `uuidMap` | `trade-imports-plants-prototype/scripts/new-set/transform.js` |
| Record | (part of start) | Writes `release.json`: `from`, `root`, `fromCommit` (prototype HEAD), `upstreamCommit`, `createdAt`, `purpose`, `frozen`, `uuidMap` | `trade-imports-plants-prototype/scripts/new-set/release-record.js` |
| Freeze | `designer:release -- freeze <id> --as <new>` | Marks frozen, makes a working copy. Checks and pre-commit refuse later edits | `scripts/designer/release/freeze.js` |
| Carry | `designer:release -- carry --from A --to B --commit <sha>` | Takes a commit's diff in A, rewrites ids and UUIDs for B through both `uuidMap`s, applies it 3-way. Same root only | `scripts/designer/release/carry.js` |
| Changes | `designer:release -- changes <id>` | Lists a release's commits on every branch, for carrying | `scripts/designer/release/changes.js` |
| Drift | `designer:release -- drift <id>` | `git diff --name-only <fromCommit> HEAD -- sets/high-risk-plants`, mapped to page slugs and "other parts" | `scripts/designer/release/drift.js` |
| Retire | `designer:release -- retire <id>` | `git rm` the folder, routes file, mount, chooser line, `ours` lines and example data | `scripts/designer/release/retire.js` |
| Remount | `designer:release -- remount` | Rebuilds the 3 shared registry files after 2 branches each started a release | `scripts/designer/release/remount.js` |

Size of one copy: 149 files and about 8,100 lines (commit `676329e`, "Start design release plants-working").
Today `plants-working` holds 163 files, 19 templates. The real journey holds 294 files and 26 feature folders.

CI makes a throwaway "design release canary" from the real journey on every pull request, then checks and walks it (`trade-imports-plants-prototype/.github/workflows/check-pull-request.yml`, job `release-canary`).
So "can I still start a fresh release from main" is proven on every change.

## What a release copies, and what it shares

| Layer | In the release? | Moves with upstream? |
| --- | --- | --- |
| Pages: templates, `copy.en.js`/`copy.cy.js`, controllers, `page.js` | Copied | No |
| Flow, task list, obligations, journey config | Copied | No |
| Happy-path fixture (example answers) | Copied | No |
| Engine, model, bridge, flow, shared kit, layout, `paths.js` | Shared, not copied | Yes, weekly |
| Real services (`address-book`, `countries`, `ports`, `persistence`) and their stubs | Shared | Yes, weekly |
| Prototype-owned services (`transporters`, `templates`, `ins-address-book`, `notification-search`) | Shared, prototype's own | No |
| `prototype-support/release-journey.js` | Shared, prototype's own | No. It keeps old platform behaviour alive for releases |

The split is the root of the cost.
A release freezes the page layer but runs on a platform that keeps moving.

## The weekly sync

- `npm run sync:upstream` merges `upstream/main` (plants-frontend) onto a dated branch, then applies `overrides.json`: `deleted` paths stay deleted, `ours` paths keep our side, everything else merges normally. Then it runs CI's checks and, with `--push`, opens a pull request.
  Code: `trade-imports-plants-prototype/scripts/sync-upstream/sync.js`, `rules.js`. Schedule: `.github/workflows/sync-upstream.yml`, Mondays 04:00.
- `overrides.json` today: 14 `deleted` globs, 44 `ours` globs, 28 `patched` files each with a written "why".
- Every release folder and routes file is in `ours`, so a sync never touches a release's own files.
- It must be merged with a merge commit. A squash (sync #35, 27 November) lost the upstream parent and the next sync (#36) conflicted in 66 files. The repo now allows only merge commits and the script refuses after a squash (`docs/repos/trade-imports-plants-prototype.md`, "Merging a sync pull request").
- State today: the merge base with `upstream/main` is 1 December; upstream is 52 commits ahead. Sync #42 (7 December) is a draft labelled `needs-person`: clean merge, unit tests red.

## What happens to a release in progress when upstream changes

Proven by sync #35 (`2a34ca0`, 27 November, Sam by hand with an agent, not a designer):

- Upstream removed platform APIs the releases built on: the answers-read seam, the opening run, `nextInSection`, `nextRunTarget`, the change context and the address-book picker script.
- Fix: a new prototype-owned shim, `trade-imports-plants-prototype/src/server/prototype-support/release-journey.js` (165 lines plus 201 lines of tests). Each release's `journeys/linear/flow/navigation.js` and `state.js` now import from it.
- The port also moved both releases to new `saveActions` params, a new `recoverableSave` argument order, new address field names (`postcode`, `phone`, `email`), new stub data and port labels.
- It touched 87 files across the 2 releases (43 in `plants-working`), against 230 changed in the real journey in the same sync.

So a release in progress does not get the real team's page changes.
It does inherit platform breakage, and someone must port it by hand.
The shim grows with each removed API: it is a second copy of old real behaviour.

## Drift

`designer:release -- list` on this checkout:

| Release | Made from | Made on | Design gaps | Real journey changed since |
| --- | --- | --- | --- | --- |
| `routing` | high-risk-plants | 13 October 2026 | 5 | 24 |
| `plants-working` | high-risk-plants | 13 October 2026 | 9 | 24 |

`drift plants-working` names 20 pages (among them origin, commodities, arrival details, consignors, destinations, review, declaration, dashboard) and 4 other parts: page order and task list, obligations, example answers, shared helpers. Plus 104 unseen files (tests, notes, requirements).

What drift does well: it speaks in pages, not files, and follows a release family back to the copy from the real journey (`drift.js` `familyStart`).
What it does not do: say what changed on each page, or whether the designer touched the same page.

## Catching up

The documented route (`.claude/skills/prototype/references/design-release.md`, section E; `trade-imports-plants-prototype/docs/designers/design-releases.md`, "Picking up the real team's changes"):

1. `drift <old>` to name what changed.
2. Start a fresh release from `high-risk-plants`.
3. `changes <old>` to list the designer's commits.
4. `carry` each commit, oldest first. Clashes come back as conflict markers for the designer to settle.
5. Freeze or retire the old release.

It is a rebase of the designer's commits onto a fresh copy.
It depends on the designer having saved each change as its own commit.
Never done for real: no commit in any branch says "carried from".

## Example data (prototype-seed)

- Examples are made by posting page answers to the set's own routes, the way a trader would. No record is ever written by hand (`trade-imports-plants-prototype/AGENTS.md`, rule 5; `src/server/prototype-seed/seed-set.js`).
- A release copied from the real journey gets 5 examples with no scenario file: a new draft, a part-way draft, submitted, submitted then amended, and late. The real journey's own scenario has 9 (`src/server/prototype-seed/scenarios/high-risk-plants.js`).
- Answers come from the release's copied `journeys/linear/flow/fixtures/happy-path.json`. Extra parties, ports and countries come from `src/server/prototype-data/`.
- Real-service stub data (address book, countries, ports) is shared, so it does move weekly. Sync #35 had to update fixtures for the new stub data and port labels.
- Because examples replay the **release's own** pages, a refused answer proves only that the release's rules refuse it. It says nothing about the real service.

## Does it ever say "the prototype does something the real service cannot"?

Partly, and only where someone declares it.

| Signal | How it arises | Who writes it | Reaches the real team? |
| --- | --- | --- | --- |
| Design gaps | `sets/<id>/design-gaps.md`, one row per thing the design wants that the toolbox or service cannot build. `plants-working` has 9, for example "needs a real service: the real list marshaller reads commodityLines and arrivalDateAtPort, which the plants pages never save" | Agent, on the designer's request | Yes, in the hand-off brief |
| Prototype-owned services | Each declares `NEEDS_A_REAL_SERVICE` and a `CONTRACT` (`src/server/prototype-support/contracts.js`) | Scaffolded by `designer:service` | Yes, in the brief as "pretend services" |
| Release patterns | `patterns.md`, custom CSS/JS past GOV.UK and MoJ | Agent, under a recorded mandate | Yes, as pattern requests |
| Research mode | Rules switched off for a session | Agent | Yes, flagged |
| Hand-off impact | Old strings still pinned by real tests or by `openspec/specs/plants` (`scripts/designer/handoff/impact.js`, `build.js` `specImpactOf`) | Script | Yes, in the brief |
| Platform breakage | A sync turns the release red | Sync checks | Only to the maintainer |

Not checked anywhere:

- A release's validation, obligations or page order against the real backend's schema or the behaviour spec.
- Data a release saves that the real backend would refuse or never store.
- An engineering change in the real service that makes a release's design impossible. Drift says a page changed; it never says the release now contradicts it.

## What is proven by a real designer

| Feature | Used by a designer? | Evidence |
| --- | --- | --- |
| Start a release from main | Yes | `theboypayne` started `plants-working` and `routing`, 13 October (`676329e`, `6fc81c4`) |
| Change pages in a release | Yes, lightly | 3 commits: filter consignments page (27 Oct), routing "find" questions (28 Oct), dashboard to a Figma frame (2 Nov) |
| Design gaps | Yes, by agent on his behalf | 9 and 5 rows |
| Freeze | No | No freeze commit |
| Carry between releases | No | No "carried from" commit |
| Catch up with the real team | No | Both releases still 24 behind, untouched since 2 November |
| Retire | No | |
| Hand-off | No | `handoffs/` holds only its README |
| Keep a release working through a sync | Yes, by Sam, not a designer | Sync #35 |

Other `design/*` branches (`plants-retro`, `plants-dashboard-content`, `plants-working-arrival-date-hint`, `plants-working-consignment-addresses-t1r2`) are Sam's.

## What it costs

| Cost | Scope | Risk |
| --- | --- | --- |
| A release is 150 files of real-app code | Every release, every start | A designer's diff sits in controllers and Nunjucks, not content |
| Platform drift under frozen pages | Every sync that removes or reshapes a platform API | High. Sync #35 needed a new shim and an 87-file port. Sync #42 is red now |
| The shim `release-journey.js` | Grows by one function per removed API | It re-implements old real behaviour; it can drift from both sides |
| Catch-up by replaying commits | Per release, per catch-up | Unproven. Clashes land on the designer as conflict markers |
| Squash-merge trap | Every sync pull request | Now blocked by repo settings and the script |
| 28 patched files | Every sync | Each upstream edit to one conflicts and needs a person |
| Keep about 5 releases | Every live release loads at start-up | Each one multiplies the port cost |

## Facts that matter for the light tool

- Starting fresh from main works because it is a plain folder copy plus an id rewrite. It is cheap and CI proves it every pull request.
- A light tool can copy the same way only if the real pages can be turned into its own format. A copy of real Nunjucks and controllers is what made the plants release heavy.
- The plants prototype never updates a release's pages. Its answer to "engineering moved on" is "start again and replay". That route has never been used for real.
- The real pain is the shared platform under a frozen copy, not the copy itself.
- Drift already speaks in pages, from `git diff` over the real journey's folder, mapped through each feature's `page.js` slug. The same measure works against any source of pages with a recorded base commit.
- "Impossible in the real world" is surfaced only when declared. No check compares a release with the backend or `openspec/`.
