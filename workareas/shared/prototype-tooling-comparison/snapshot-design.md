# Snapshots and branches in the design prototype

What this is: a design for Sam to react to. It replaces running the real plants and animals frontends behind the design prototype (`repos/trade-imports-prototype`) with frozen snapshots and designer branches. It also turns the Heroku lift into a one-off setup chore.

Written 15 December 2026, from the prototype's `feat/NO_JIRA-design-prototype` branch and the tim side in this workspace.

## Summary

- **A snapshot** is a real journey frozen at a commit. It is written once as content-journey files (markdown pages, `journey.yaml`, custom templates where needed) and rendered by the prototype's own engine. No real frontend runs inside the prototype.
- **It is captured from two things tim already reads**: the frontend's source at the commit (words, fields, flow, requirement ids) and the Playwright traces `tim capture` records from the frontend's own test suite (rendered pages, errors, sample data, branches seen).
- **A branch** is a designer's named folder on top of one snapshot, holding only the pages they changed or added. Several sit side by side, each at its own address. It is today's overlay without the running app.
- **Moving a branch** onto a newer snapshot gives a page-by-page report. Where both sides changed the same words, the designer's are kept and the clash is listed.
- **The ledger shrinks** to "Not built yet", worked out by comparing a branch with its snapshot, each item with its openspec requirement ids. "Refused by the real service" and "Answered by the prototype" go.
- **The Heroku chore** catches up once at Heroku's current commit, converts all 328 Heroku pages across 7 versions plus the intro and shared pages into content journeys, then deletes every lifted file and the lift itself. The 30 pages converted so far count too: they still run Heroku's lifted code, so they are redone. It is the largest piece here: about 11 build-loop rows.
- **What is lost**: live checking by the real code, states the tests never reached, and real changes showing up without a new snapshot.
- **Rows**: 22 in all. 11 for snapshots and branches, 11 for the Heroku chore. The two tracks can run side by side.

## 1. What a snapshot captures, and how

**Decision: read the frontend's source at the commit, and join it to the Playwright traces from one `tim capture` run at snapshot time.** The real app runs only inside its own test suite, in a scratch checkout, while the snapshot is taken. It never runs inside the prototype.

| What | Where it comes from |
| --- | --- |
| Pages and their order | `flow.js` at the commit (the reader in `app/lib/real-journeys/read-navigation.mjs` already does this) |
| Words, with the copy key for each string | each feature folder's `copy/copy.en.js` (`tim/src/prototype-page/export/` already reads it) |
| Fields, mandatory flags, gate reads | `evaluation.js` and the obligations (`bound-fields.js`) joined to the rendered form |
| Validation messages | the copy's `errors` keys, plus the error states the traces show |
| Branching | the page-to-page steps seen in the traces, written as `when:` rules where one answer decides them |
| Sample view data per page | the rendered page in the trace: summary lists, tables, dashboard rows |
| Assets | the frontend's own CSS and images from the commit. GOV.UK Frontend comes from the prototype |
| Requirement ids per page | openspec, as `tim/src/prototype-page/requirements.js` already does |

A page the test suite never reaches is still written, from source alone, and marked "not seen rendered". `tim capture` already lists these gaps.

Options rejected:

| Option | Why not |
| --- | --- |
| Source only | Pages built from computed state (the arrival-details date labels, the hub, the dashboard) cannot be rendered from source. Errors that depend on earlier answers are invisible |
| Traces only | Traces hold rendered HTML, not copy keys, so words back to the frontend would break. They miss pages the suite does not reach |
| A purpose-built walker run at snapshot time | It repeats what the frontend's test suite already does, and needs tim to start each frontend itself, which is the launcher work we are deleting |
| The stub-mode view-model hook in the two frontend pull requests | It needs code in both real frontends to serve a prototype. The traces give the same sample data without it |

## 2. How a snapshot is stored and rendered

**Decision: one read-only folder per snapshot, named by journey, date and short commit.**

```
snapshots/high-risk-plants/2026-12-15-5d83352/
  snapshot.json   frontend, set, commit, branch read, date taken, page list, copy keys, requirement ids, rules not modelled
  journey.yaml    flow and branching
  pages/*.md      one page file each
  views/*.html    custom pages the content files cannot say (dashboard, hub, pickers)
  data/*.json     reference data (address book, countries, ports, commodities) and sample view data
  assets/         the frontend's own CSS and images
```

- The engine's loader reads `snapshots/*/*/journey.yaml` beside `content/*/journey.yaml`. A snapshot opens at `/snapshots/<journey>/<id>/<page>` with its own flow diagram and screen wall.
- A CI check refuses any change to a committed snapshot folder, by comparing it with the hash in `snapshot.json`.
- The newest snapshot of each journey stays, and so does every snapshot a branch sits on. Older ones are removed; git keeps them.
- The snapshot's reference data replaces `npm run data:sync`. Converted Heroku journeys read it from the newest snapshot.

Options rejected: an ordinary content journey (designers would edit the baseline, so there is nothing to compare with); storing only differences between snapshots (unreadable, and every page needs the chain replayed); tags in the frontend repos (the hosted prototype cannot read them).

## 3. A branch

**Decision: a branch is a folder that names its snapshot and holds only what changed.** It works like today's `overlays/<set>/`, without the running app.

```
branches/<name>/
  branch.yaml     snapshot it sits on, who made it, what it is for, date made
  journey.yaml    only changed page entries, new pages with after:, removed pages
  pages/*.md      changed and new pages
  views/, app hooks only where needed
```

| Action | How |
| --- | --- |
| Create | `tim prototype branch new <name> --from <journey>`, the newest snapshot unless one is named. Also a button on the snapshot's tools page |
| Change a page | `tim prototype branch edit <name> <page>` copies the snapshot's page file into the branch. No app needs to be running |
| List | homepage cards, and `/tools/branches` with each branch's snapshot and how far behind the newest it is |
| Share | the folder is committed and merged like any content change. The hosted prototype serves it at `/<name>/` |
| Retire | `tim prototype branch retire <name>` tags `branch/<name>/retired` and deletes the folder |

- Several branches on one snapshot sit side by side, each with its own address and session.
- A content journey is a branch with no snapshot. Existing content journeys stay as they are. The two converted Heroku journeys do not: they still run lifted code, so the Heroku chore redoes them (section 7).
- Handoff works as now (`handoff:` dates per page, frozen copies), but a branch page's handoff carries its difference from the snapshot and the requirement ids. That is the source the requirements pipeline reads.
- Words back still works: `snapshot.json` keeps each string's copy file and key.
- The existing overlays and taken pages become branches. `tim prototype adopt` turns a content journey into a branch.

Options rejected: Git branches (designers asked for side-by-side versions on one hosted prototype, and Git branches are not served); a full copy of the snapshot per branch (nobody can see what the designer changed, and a move becomes a merge of every page).

## 4. Moving a branch onto a newer snapshot

**Decision: `tim prototype branch move <name> --to <snapshot>` does a three-way merge per page and per string, and writes a report.** The old and new snapshots are the two bases; the branch is the designer's side. `page-diff.js` and `page-merge.js` in `tim/src/prototype-page/` already do most of this.

| Page state | What happens |
| --- | --- |
| Branch did not change it | Nothing. The branch shows the new snapshot's page |
| Branch changed it, engineering did not | Kept as the designer left it |
| Both changed different strings | Merged: engineering's strings taken, the designer's kept |
| Both changed the same string | Clash. The designer's words are kept; both versions are listed with "keep mine" and "take theirs" |
| Engineering removed a field or page the branch changed | Clash: "gone from the real service" |
| The new snapshot now matches the branch page | "Built": the move offers to drop it from the branch |

The report is `branches/<name>/move-<date>.md` and `/tools/branches/<name>/move`, with pictures of old, new and branch side by side. The move is one commit, so it is undone with git.

`/tools/snapshots/<journey>/compare/<a>/<b>` shows what engineering changed between two snapshots, page by page, without a branch.

## 5. What replaces the ledger

**Decision: a "Not built yet" list per branch, from comparing the branch with its snapshot.**

- **Not built yet**: every new page, field, option and changed string in the branch, each with the requirement ids of its snapshot page (for a new page, the snapshot page its chain starts from).
- **Built**: after a move, items the new snapshot now has.
- **Built differently**: after a move, the clashes.

Lost, and not replaced:

- **Refused by the real service.** Nothing checks an answer against the real code any more.
- **Answered by the prototype.** With no real frontend to submit to, placeholders are not needed.
- **Needs a person** for a dropped field the real flow reads to branch. The move report flags a removed field, but cannot know how the real code would branch without it.

## 6. Validation and errors inside a snapshot

**Decision: the engine checks the rules it can say; the rest are listed, not run.**

- Each page gets its real error messages from the copy's `errors` keys.
- Rules the engine already has are set from the field definitions: required, number, email, length, date range.
- Rules it cannot say (one answer checked against another, checks that depend on earlier pages, look-ups) go in `snapshot.json` as "real rule not modelled", with their message. The page's card shows them, with the trace's picture of the error where the tests reached it.
- "Turn errors off" works on snapshots and branches as on every journey.

Rejected: generating hooks from the frontend's rule code (brittle, and it is half of running the app); keeping one real frontend running just to validate (the thing being removed).

## 7. The one-off Heroku chore

**Decision: one setup chore, done once, in this order: catch up, convert everything, delete the lift.** No sync afterwards.

**Size.**

| Heroku piece | Pages | Converted so far, still on lifted code |
| --- | ---: | ---: |
| Cross-journey dashboard (`/cross-journey`) | 36 | 11 |
| Design release 1, as built | 34 | 0 |
| Design release 2 (`/design-release-2.1`, the latest) | 45 | 0 |
| Sign-in to dashboard (`/entry`) | 35 | 19 |
| Round 1, live animals (`/testing`) | 24 | 0 |
| Round 2, live animals (`/testing3`) | 39 | 0 |
| Round 1, germinals (`/testing4`, a copy of Round 2) | 39 | 0 |
| Intro and checker pages | 41 | 0 |
| Shared pages outside a version | 35 | 0 |
| **Total** | **328** | **30** |

All 328 pages are in the chore. The 30 converted so far (19 page files in `content/sign-in-to-dashboard/pages`, 11 in `content/cross-journey-dashboard/pages`) still depend on the lift:

- their hooks load `convertVersion` from `app/lib/heroku/converted-versions.js` and run lifted routes through `viaHeroku()` (`app/lib/sign-in-to-dashboard/hooks.js`, `app/lib/cross-journey-dashboard/hooks.js`)
- their views extend `heroku/layouts/main.html` and import `heroku/partials/...`, for example `app/views/cross-journey-dashboard/dashboard-actions.html`

Deleting `app/lib/heroku/` and `app/views/heroku/` would break all 30. So they are redone on the prototype's own layout, includes and data: their page files and flow mostly stay, their views and hooks are rewritten.

- Also lifted: 100 partials, 2 layouts, a 16,939-line routes file with 121 distinct routes, 49 data and helper modules, Heroku's scripts and styles.
- The lift records Heroku at `066f12b`. Heroku's current head is read at the start of the chore (the workspace's local copy of Heroku is out of date).

**Which pages need custom templates or hooks.**

- 29 of the 30 pages converted so far around the journey (`content/sign-in-to-dashboard/`, `content/cross-journey-dashboard/`) are `type: custom`. Expect the same for dashboards, the address book, templates, the hub and search pages.
- The notification's own question pages (radios, inputs, dates, reveals, add-another) mostly fit the content page types.
- Hooks are needed where Heroku's routes hold logic (lifted as `app/routes/heroku.js`, 16,939 lines): applying a template, copying a notification, add-another entries, address search and postcode lookup, dashboard state.
- Rough split: about half content pages, half custom.

**How a conversion is checked against Heroku.** The lifted copy stays running until the last row, so it is the reference; Heroku itself is not needed.

- Walk each lifted version and its converted journey with the same answers (`tests/e2e/walkthrough-heroku.spec.js` already walks the lifted side).
- A page passes when its main text is identical and its picture differs by less than a set threshold.
- Pages that fail go on a side-by-side wall. A person accepts or sends back each one.

**What is deleted at the end.**

- `app/routes/heroku.js`, `app/views/heroku/`, `app/lib/heroku/` (lifted code and our adapters, `viaHeroku()` included), the lifted assets and `heroku.scss`
- `scripts/lift-heroku/`, `scripts/prepare-heroku-data.js`, and the `lift:heroku` and `heroku-data:prepare` npm scripts in `package.json`
- the latest-version guard: the `latest` field in `heroku.json` and `--latest` in `scripts/lift-heroku/lift.js`, going with both files
- the converted-changes tracking (`app/lib/heroku/converted-versions.js`)
- `docs/heroku-lift.md`, the lifted-route tests, and `tests/e2e/walkthrough-heroku.spec.js` once the comparison has passed its last page
- the `/heroku` card points at the converted journeys instead

**Risk.** Medium to high. The routes file is where the effort hides. Near-copies help: Round 1 germinals is converted from Round 2's conversion.

## 8. What is lost against running the real app

- No answer is checked by the real code. Cross-field and conditional rules show their message but do not fire.
- A page shows only the states the frontend's tests reached. Others are rendered from source and may be plainer than the real page.
- The hub, the dashboard and check answers are worked out by the prototype from the participant's answers, not by the real view models. They can differ from the real service.
- A real change appears only when someone takes a new snapshot.
- No stub notifications or seeding: example notifications are the snapshot's sample data.

Gained: no Node version switching, port probes or second app in the container; a smaller, faster hosted prototype; every snapshot page editable offline.

## 9. Open questions

1. **Postcode lookup.** Heroku's 122 MB of postcode files are fetched at the lift commit, which is lift machinery. Default: commit a small sample of postcodes as the prototype's own data, so the lookup works for research addresses but not every UK postcode.
2. **The hub, dashboard and check answers in a branch.** Either the prototype works them out from the participant's answers (they follow what was typed, but can differ from the real service), or it shows the snapshot's sample data (drawn exactly as the real service drew it, but ignoring what was typed). Default: work them out from the answers in branches, so research sessions make sense; show the sample data on the read-only snapshot.
3. **The two frontend pull requests** (the stub-mode view-model hook and the request-contract test). Default: close both, since snapshots read the rendered pages from traces.

## 10. Rows

Snapshots and branches:

| Row | One line | Needs |
| --- | --- | --- |
| Snapshot format and engine | the loader serves a snapshot folder as a read-only journey, with its custom views, data and assets, and CI refuses edits | — |
| Take a snapshot from source | `tim prototype snapshot <journey> --at <commit>`: pages, words with keys, fields, errors and requirement ids from a scratch checkout | format |
| Join the capture traces | rendered pages, sample view data, error states and seen branches from one `tim capture` run; custom pages for what content cannot say; gaps marked | take |
| Reference data and assets in the snapshot | the stub reference data and the frontend's own CSS and images, replacing `data:sync` | take |
| First snapshots | high-risk plants, live animals and germinal products, checked against the capture's own pictures | traces, data |
| Branches | folder, engine merge over a snapshot, address, cards, tools page; new, edit, list and retire | format |
| Not built yet, handoff and words back from a branch | the ledger's replacement, with requirement ids; handoff and copy patches from branch against snapshot | branches |
| Move a branch | three-way move per page and string, clash list, keep mine or take theirs, report | branches, first snapshots |
| Compare two snapshots | what engineering changed, page by page, with pictures | first snapshots |
| Overlays become branches | today's taken pages and adopt carried over | branches, first snapshots |
| Retire running the real frontends | two repos, one branch name. Prototype: delete the real-journeys runtime, overlays, launcher and the refused list; rewrite the docs. Workspace: delete take, let-go, pin-bump and the placeholders list under `tim/src/prototype-page/`, and overlay-set under `tim/src/commands/prototype/` | move, not built yet, overlays become branches |

The Heroku chore:

| Row | One line | Needs |
| --- | --- | --- |
| Catch up and the side-by-side check | re-lift once at Heroku's head, record it, and build the text and picture comparison | — |
| Shared pieces | partials into the prototype's own includes, Heroku's data into the prototype's own data, the postcode sample | catch up |
| Intro and shared pages | the 76 pages outside a version | shared pieces |
| Sign-in to dashboard | all 35 `/entry` pages: redo the 19 converted ones off the lifted layout, partials and `viaHeroku()`, and convert the other 16 | shared pieces |
| Cross-journey dashboard | all 36 `/cross-journey` pages: redo the 11 converted ones off the lifted code, and convert the other 25 | shared pieces |
| Design release 2: the notification | its question pages, check answers and submit | shared pieces |
| Design release 2: around the journey | its dashboard, address book, templates and hub | shared pieces |
| Round 2, live animals | converted from Design release 2's pages where they match | design release 2 |
| Round 1, germinals | from Round 2's conversion | round 2 |
| Round 1, live animals, and Design release 1 as built | the two oldest versions | shared pieces |
| Delete the lift | every lifted file and the lift machinery, `/heroku` pointed at the converted journeys, docs rewritten | every conversion row |

## Calls I made

- Snapshots live at the repo root in `snapshots/`, and the engine's existing handoff `snapshots.js` is renamed so "snapshot" has one meaning.
- The reference data comes with the snapshot, so the weekly `data:sync` goes.
- A content journey is treated as a branch with no snapshot, so nothing about existing content journeys changes.
- Heroku is frozen at the catch-up commit. This follows from Sam's decision that the design prototype replaces GB notification service with no sync: later changes are made in the prototype instead. Tell the design lead before the first row.
- Each Heroku version becomes its own content journey, with `homepage.family` tying them together, rather than one journey with versions inside it.
