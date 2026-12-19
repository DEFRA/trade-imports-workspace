# Snapshots in the design prototype

What this is: a design for Sam to react to. It replaces running the real plants and animals frontends behind the design prototype (`repos/trade-imports-prototype`) with snapshots that designers build on. It also turns the Heroku lift into a one-off setup chore.

Written 15 December 2026, from the prototype's `feat/NO_JIRA-design-prototype` branch and the tim side in this workspace. Reworked the same day for three rulings: nothing is read-only, the full postcode lookup stays, and the two frontend pull requests are closed.

## Summary

- **A snapshot** is a real journey taken at a commit and written as an ordinary content journey (markdown pages, `journey.yaml`, custom templates where needed). The prototype's own engine renders it. No real frontend runs inside the prototype.
- **Nothing is read-only.** The snapshot is the starting point: designers change its words, pages and flow directly in the prototype.
- **It is captured from two things tim already reads**: the frontend's source at the commit (words, fields, flow, requirement ids) and the Playwright traces `tim capture` records from the frontend's own test suite (rendered pages, errors, sample data, branches seen).
- **A small record**, kept outside `content/`, names the source frontend and commit. It maps each page and string to the real page and copy key, and holds the git id of every file tim wrote.
- **There are no branches.** A designer works on the journey itself. An alternative is a page variant (`~b`) or a copy of the whole journey.
- **"Not built yet"** replaces the ledger. It comes from comparing the journey with the real frontend's source at the recorded commit, each item with its openspec requirement ids. "Refused by the real service" and "Answered by the prototype" go.
- **Moving a journey** onto a newer snapshot gives a page-by-page report. Where both sides changed the same words, the designer's are kept and the clash is listed.
- **The full UK postcode lookup stays.** Heroku's 3,468 postcode files (122 MB) are committed once as the prototype's own data, in the Heroku chore.
- **The Heroku chore** catches up once at Heroku's current commit, converts all 328 Heroku pages across 7 versions plus the intro and shared pages into content journeys, then deletes every lifted file and the lift itself. The 30 pages converted so far count too: they still run Heroku's lifted code, so they are redone. It is the largest piece here: about 11 build-loop rows.
- **What is lost**: live checking by the real code, states the tests never reached, real changes showing up without a move, and an untouched copy of the real journey served beside the designer's.
- **The two frontend pull requests are closed** (plants #202, animals #553). Snapshots read rendered pages from traces instead.
- **Rows**: 20 in all. 9 for snapshots, 11 for the Heroku chore. The two tracks can run side by side.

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
| The stub-mode view-model hook in the two frontend pull requests | It needs code in both real frontends to serve a prototype. The traces give the same sample data without it. Both pull requests are now closed (plants #202, animals #553) |

## 2. How a snapshot is stored and rendered

**Decision: a snapshot is an ordinary content journey that designers change, plus a record tim keeps outside `content/`.**

```
content/<journey>/        what designers change
  journey.yaml            flow and branching
  pages/*.md              one page file each
app/views/<journey>/      custom pages the content files cannot say (dashboard, hub, pickers)
app/data/<journey>/       reference data (address book, countries, ports, commodities) and sample view data
app/assets/<journey>/     the frontend's own CSS and images
snapshots/<journey>/      tim's record, out of designers' way
  snapshot.json           see below
  move-<date>.md          each move's report
```

`snapshot.json` holds:

- the source: frontend, set, commit, branch read and date taken
- for each page: its real page id, the copy file and key of each string, and its requirement ids
- the git blob id of every file tim wrote (pages, `journey.yaml`, views, data, assets)
- the real rules the engine does not model (section 6)

How it is served and changed:

- The engine loads it like any content journey, at `/<journey>/<page>`, with its own flow diagram and screen wall. The loader needs no snapshot mode.
- Designers change words, pages and flow in `content/<journey>/` as they would in any journey. No check refuses an edit.
- A journey with no record (every content journey today) works as now. It just has no "Not built yet" list.
- Taking a snapshot writes the reference data into `app/data/<journey>/`, so the weekly `npm run data:sync` goes. Converted Heroku journeys read the newest plants or animals snapshot's data.

**What the record replaces.** Read-only folders kept the real journey untouched so tim could compare against it. The comparison now reads the real side from git instead:

| Compared | Read from | Why |
| --- | --- | --- |
| Words, fields, page order and rules | the frontend's own source at the recorded commit, fetched with git. `tim prototype words` already reads copy at a commit this way | It is exact, cheap (one shallow fetch) and already in git. A second copy in the prototype could drift or be edited |
| Files tim wrote from the traces (custom views, sample data, assets) | the prototype's own git history, by the blob id in the record (`git cat-file -p <id>`) | Traces cannot be re-recorded identically, so the frontend's source cannot rebuild them. Git keeps the blob after any squash merge, because the content is unchanged |

So the baseline is never a second copy of the journey. It is the frontend's history plus a few dozen ids.

Options rejected:

| Option | Why not |
| --- | --- |
| A read-only snapshot folder with an edit-refusing CI check | The prototype exists to be built on. Ruled out |
| A full baseline copy beside the journey | Doubles every page, and designers would see and edit it |
| Re-reading everything from the frontend's source | Cannot rebuild what came from the traces |
| Tags in the frontend repos | The hosted prototype cannot read them |

## 3. Working on a snapshot

**Decision: a designer works on the snapshot journey itself. There are no branches.** For an alternative, they use a page variant or copy the journey.

| Action | How |
| --- | --- |
| Start | `tim prototype snapshot <journey> --at <commit>`, the frontend's `main` unless a commit is named. Also a button on the tools page |
| Change a page | edit `content/<journey>/pages/<page>.md`, as in any content journey. No app needs to be running |
| Try other words on one page | a variant beside it (`pages/<page>~b.md`), which the engine already supports and the screen wall compares side by side |
| Try a different journey | `tim prototype copy <journey> <name>` (and a tools-page button). The copy gets its own address and its own record, naming the same source commit |
| List | homepage cards, and `/tools/journeys` with each journey's source commit and how far behind the frontend's `main` it is |
| Share | commit and merge like any content change. The hosted prototype serves it at `/<journey>/` |
| Retire | delete the journey's folders. Git keeps them |

- Handoff works as now (`handoff:` dates per page, frozen copies). A page's handoff carries its difference from the real source at the recorded commit, and its requirement ids. That is the source the requirements pipeline reads.
- Words back still works: the record keeps each string's copy file and key.
- Existing content journeys stay as they are. The two converted Heroku journeys do not: they still run lifted code, so the Heroku chore redoes them (section 7).
- The three overlays hold only pins, with no taken pages. Their pins become the first snapshots' commits.

Why no branches. Branches were for two things: versions side by side, and seeing what the designer changed. Variants and copies give side by side. Comparing with the real source gives what changed. Nothing else needs a second layer.

Options rejected:

| Option | Why not |
| --- | --- |
| Branch folders over a snapshot, holding only changed pages | Needs a read-only base, and a merge layer in the engine to lay a branch over it. More to build and explain, for nothing variants and copies cannot do |
| Git branches | Designers asked for side-by-side versions on one hosted prototype, and Git branches are not served |

What a copy costs: each copy moves on its own, so three copies of one journey are three moves.

## 4. Moving a journey onto a newer snapshot

**Decision: `tim prototype move <journey> --to <commit>` does a three-way merge per page and per string, and writes a report.** `page-diff.js` and `page-merge.js` in `tim/src/prototype-page/` already do most of this.

The three sides:

- **Base**: the real journey at the recorded commit. Its words, fields and flow come from the frontend's source; the files tim wrote come from the prototype's git by blob id.
- **Theirs**: a fresh snapshot at the new commit.
- **Mine**: the journey as the designer has left it.

| Page state | What happens |
| --- | --- |
| Designer did not change it | Takes the new snapshot's page |
| Designer changed it, engineering did not | Kept as the designer left it |
| Both changed different strings | Merged: engineering's strings taken, the designer's kept |
| Both changed the same string | Clash. The designer's words are kept; both versions are listed with "keep mine" and "take theirs" |
| Engineering removed a field or page the designer changed | Clash: "gone from the real service" |
| Designer added a page | Kept, joined to the new flow at the same page it followed |
| The new snapshot now matches the designer's page | "Built": it drops off "Not built yet" |

The move rewrites `content/<journey>/` and the record in one commit, so it is undone with git. The report is `snapshots/<journey>/move-<date>.md` and `/tools/journeys/<journey>/move`, with pictures of old, new and the designer's page side by side.

`/tools/journeys/<journey>/real-changes` shows what engineering changed between the recorded commit and the frontend's `main`, page by page, without moving anything.

## 5. What replaces the ledger

**Decision: a "Not built yet" list per journey, from comparing it with the real frontend's source at the recorded commit.**

- **Not built yet**: every new page, field, option and changed string, and every page or field the designer removed. Each item has the requirement ids of its real page (for a new page, the real page it follows).
- **Built**: after a move, items the new snapshot now has.
- **Built differently**: after a move, the clashes.

A copy of a journey gets its own list, against the same source commit.

Lost, and not replaced:

- **Refused by the real service.** Nothing checks an answer against the real code any more.
- **Answered by the prototype.** With no real frontend to submit to, placeholders are not needed.
- **Needs a person** for a dropped field the real flow reads to branch. The list flags a removed field, but cannot know how the real code would branch without it.

## 6. Validation and errors inside a snapshot

**Decision: the engine checks the rules it can say; the rest are listed, not run.**

- Each page gets its real error messages from the copy's `errors` keys.
- Rules the engine already has are set from the field definitions: required, number, email, length, date range.
- Rules it cannot say (one answer checked against another, checks that depend on earlier pages, look-ups) go in the record as "real rule not modelled", with their message. The page's card shows them, with the trace's picture of the error where the tests reached it.
- Designers can change the messages and rules like any other part of the page. A changed message goes on "Not built yet".
- "Turn errors off" works as on every journey.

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

**The postcode lookup stays, in full.**

How Heroku's lookup works:

- A build script in Heroku (`scripts/build-postcode-addresses/`) read Companies House's company data file of 1 November 2026, once. Its README says the files are a one-off and are not refreshed.
- It wrote one JSON file per outward code (`E6.json`, `BB4.json`): 3,467 files plus `manifest.json`. 122 MB in all, about 21.5 MB compressed. The largest file is 565 KB.
- Heroku commits these files as plain files.
- A lookup reads only the postcode's outward-code file and lists the registered office addresses at that postcode. They are company addresses, not every address, so the pages say "Registered office addresses".
- Design release 2 uses it: "Add an address" takes the postcode and "Select an address" lists the matches, in front of the consignee, importer and place of destination forms and the address book's destination and branch forms. `/postcode-lookup` is a stand-alone page.

How the prototype gets the files today: the lift leaves the folder out. `npm run heroku-data:prepare` (Dockerfile line 33, and `scripts/launch.js` locally) uses the real-journeys checkout code to fetch Heroku at the recorded commit. It extracts only that folder into `app/lib/heroku/lifted/data/generated/postcode-addresses/`, which git and Docker ignore. The lookup code is lifted (`app/lib/heroku/lifted/utils/postcode.js`, `postcode-address-lookup.js`, `postcode-lookup-addresses.js`), and its routes are in `app/routes/heroku.js`.

**Decision: commit the files once, as plain files, in `app/data/postcode-addresses/`.** The three lookup files move into the prototype's own `app/lib/postcode-lookup/`. The converted Design release 2 pages and `/postcode-lookup` call it from their own hooks. This is done once, in the chore's shared pieces row, with the files taken from Heroku's catch-up commit.

| Option | Why |
| --- | --- |
| Plain files in git (chosen) | What Heroku already does. The files never change and each is under 1 MB. No build step, no fetch and no extra tool. Works offline, in every CI job and in the CDP image: the Dockerfile's `COPY ./app` takes them once the `.dockerignore` line goes. Cost: the repo grows once, from about 2 MB to about 23 MB, and the image by 122 MB |
| Git LFS | Every designer needs git-lfs installed, or gets pointer files and a broken lookup. Every workflow's checkout needs `lfs: true`, the publish build included, since `cdp-build-action` builds from the checked-out folder. LFS bandwidth is spent on every run, for files that never change |
| A release asset fetched at build | Keeps a fetch step in the Dockerfile and locally, which is the machinery being deleted. A missing asset breaks the build |
| An npm data package | A package to publish and own, held back by the repos' install cooldown, for one consumer |

**How a conversion is checked against Heroku.** The lifted copy stays running until the last row, so it is the reference; Heroku itself is not needed.

- Walk each lifted version and its converted journey with the same answers (`tests/e2e/walkthrough-heroku.spec.js` already walks the lifted side).
- A page passes when its main text is identical and its picture differs by less than a set threshold.
- Pages that fail go on a side-by-side wall. A person accepts or sends back each one.
- The postcode lookup is checked with the same postcodes on both sides.

**What is deleted at the end.**

- `app/routes/heroku.js`, `app/views/heroku/`, `app/lib/heroku/` (lifted code and our adapters, `viaHeroku()` and `postcode-data.js` included), the lifted assets and `heroku.scss`
- `scripts/lift-heroku/`, `scripts/prepare-heroku-data.js`, and the `lift:heroku` and `heroku-data:prepare` npm scripts in `package.json`
- the Dockerfile's `heroku-data:prepare` step, and the postcode lines in `.gitignore` and `.dockerignore`
- the latest-version guard: the `latest` field in `heroku.json` and `--latest` in `scripts/lift-heroku/lift.js`, going with both files
- the converted-changes tracking (`app/lib/heroku/converted-versions.js`)
- `docs/heroku-lift.md`, the lifted-route tests, and `tests/e2e/walkthrough-heroku.spec.js` once the comparison has passed its last page
- the `/heroku` card points at the converted journeys instead

**Risk.** Medium to high. The routes file is where the effort hides. Near-copies help: Round 1 germinals is converted from Round 2's conversion.

## 8. What is lost against running the real app

- No answer is checked by the real code. Cross-field and conditional rules show their message but do not fire.
- A page shows only the states the frontend's tests reached. Others are rendered from source and may be plainer than the real page.
- The hub, the dashboard and check answers are worked out by the prototype from the participant's answers, not by the real view models. They can differ from the real service.
- A real change appears only when someone moves the journey to a newer snapshot.
- No untouched copy of the real journey is served beside the designer's. The compare views and git show what changed; a fresh snapshot at the same commit shows the original.
- No stub notifications or seeding: example notifications are the snapshot's sample data.

Gained: no Node version switching, port probes or second app in the container; a smaller, faster hosted prototype; every snapshot page editable offline; the full UK postcode lookup with no fetch at build.

## 9. Open questions

1. **The hub, dashboard and check answers.** Either the prototype works them out from the participant's answers (they follow what was typed, but can differ from the real service), or it shows the snapshot's sample data (drawn exactly as the real service drew it, but ignoring what was typed). Default: work them out from the answers, so research sessions make sense. The sample data fills them in preview and before any answers are given.

## 10. Rows

Snapshots:

| Row | One line | Needs |
| --- | --- | --- |
| Take a snapshot from source | `tim prototype snapshot <journey> --at <commit>`: a content journey (pages, words, fields, errors) from a scratch checkout, and its record with the source, page and key map, requirement ids and blob ids | — |
| Join the capture traces | rendered pages, sample view data, error states and seen branches from one `tim capture` run; custom pages for what content cannot say; gaps marked | take |
| Reference data and assets | the stub reference data and the frontend's own CSS and images, written with the journey, replacing `data:sync` | take |
| First snapshots | high-risk plants, live animals and germinal products, at the overlays' pins, checked against the capture's own pictures | traces, data |
| Copy a journey | `tim prototype copy` and the tools-page button; the copy gets its own address and record | take |
| Not built yet, handoff and words back | compare a journey with the real source at its recorded commit, with requirement ids; handoff and copy patches from the same comparison | take |
| Move a journey | three-way move per page and string, base read from git, clash list, keep mine or take theirs, report | not built yet, first snapshots |
| Real changes since the snapshot | what engineering changed between the recorded commit and `main`, page by page, with pictures | first snapshots |
| Retire running the real frontends | two repos, one branch name. Prototype: delete the real-journeys runtime, overlays, launcher and the refused list; rewrite the docs. Workspace: delete take, let-go, pin-bump and the placeholders list under `tim/src/prototype-page/`, and overlay-set under `tim/src/commands/prototype/` | move, not built yet |

The Heroku chore:

| Row | One line | Needs |
| --- | --- | --- |
| Catch up and the side-by-side check | re-lift once at Heroku's head, record it, and build the text and picture comparison | — |
| Shared pieces | partials into the prototype's own includes, Heroku's data into the prototype's own data, and the full postcode lookup: all 3,468 files committed and its code in `app/lib/postcode-lookup/` | catch up |
| Intro and shared pages | the 76 pages outside a version | shared pieces |
| Sign-in to dashboard | all 35 `/entry` pages: redo the 19 converted ones off the lifted layout, partials and `viaHeroku()`, and convert the other 16 | shared pieces |
| Cross-journey dashboard | all 36 `/cross-journey` pages: redo the 11 converted ones off the lifted code, and convert the other 25 | shared pieces |
| Design release 2: the notification | its question pages, check answers and submit | shared pieces |
| Design release 2: around the journey | its dashboard, address book (with the postcode lookup), templates and hub | shared pieces |
| Round 2, live animals | converted from Design release 2's pages where they match | design release 2 |
| Round 1, germinals | from Round 2's conversion | round 2 |
| Round 1, live animals, and Design release 1 as built | the two oldest versions | shared pieces |
| Delete the lift | every lifted file and the lift machinery, the postcode fetch included, `/heroku` pointed at the converted journeys, docs rewritten | every conversion row |

## Settled

- Nothing is read-only: the snapshot is the journey designers build on (Sam, 15 December).
- The full postcode lookup stays, carried over once in the Heroku chore (Sam, 15 December).
- The plants (#202) and animals (#553) frontend pull requests are closed (Sam, 15 December).

## Calls I made

- A snapshot is an ordinary content journey, so the engine's loader needs no snapshot mode.
- No branches. Page variants and copies of a journey cover side by side, and the comparison with the real source covers what changed. Branches come back only if something concrete needs them.
- The baseline is read from git, not stored: the frontend's source at the recorded commit, plus blob ids for the files tim wrote from traces. The record lives in `snapshots/<journey>/`, outside the designers' `content/` folder.
- The postcode files are committed as plain files, as Heroku does, not through Git LFS, a release asset or a package.
- `tim prototype adopt` is left out of the rows. It can later write a record for an existing content journey, such as a converted Heroku one, if that journey needs a "Not built yet" list.
- The engine's existing handoff `snapshots.js` is renamed, so "snapshot" has one meaning.
- The reference data comes with the snapshot, so the weekly `data:sync` goes.
- A content journey with no record works as now, so nothing about existing content journeys changes.
- Heroku is frozen at the catch-up commit. This follows from Sam's decision that the design prototype replaces GB notification service with no sync: later changes are made in the prototype instead. Tell the design lead before the first row.
- Each Heroku version becomes its own content journey, with `homepage.family` tying them together, rather than one journey with versions inside it.

## Not checked

- That Heroku's lift commit `066f12b` holds the same postcode files as the workspace's local copy of Heroku. That copy does not have `066f12b`; its files came in at `ae45efe` (25 November 2026).
- The 21.5 MB compressed size is a gzip of the folder, not git's own pack size.
