# How the Heroku prototype reflects engineering reality today

What this is: ground notes for the "fresh from main" question.
It covers how the Heroku prototype (`defra-design/GB-notification-service`, read at `4c889cf`, 9 December 2026) shows what engineering built, and how engineering turns a pinned Heroku commit into a build-loop backlog.

Paths start with the repo name: `GB-notification-service/` for the Heroku prototype, `trade-imports-workspace/` for this workspace, `trade-imports-animals-frontend/` and `trade-imports-ins-frontend/` for the real apps.

## Summary

- **Design flows one way, by engineering.** The Heroku prototype is pinned at one commit, walked by Playwright for traces, and DISTIL turns that into a backlog. No tool writes anything back into the prototype.
- **"As built" is one hand-made copy, made once.** `/design-release-1-built` (commit `f5c33f4`, 8 December) is a copy of Design release 1 edited by Neil's Claude session to look like the test environment. It has one commit and no record of which real-service commit or date it matches.
- **Its differences are a hand-written dictionary.** `_build-differences.html` lists 41 "what / built / designed" lines across 23 page keys. Nothing generates or checks it.
- **It is accurate today but will drift silently.** Spot checks against `origin/main` of both real frontends match (for example "Main import reason", "Choose an address type", "Add country"). Nothing will tell anyone when it stops matching.
- **It reflects Design release 1, not the release being built.** Engineering is building Design release 2.1 (14 of 17 themes merged on 30 November). No 2.1 "as built" exists.
- **Engineering reality is recorded, but only in the workspace.** Invariants, rulings, snag verdicts and per-theme `prototype-differences.md` files say what the real service will not copy. Designers see these only as documents, screenshots pages and conversations.
- **The pin lags.** The backlog source is `c2078fb` (26 November). The prototype's `main` is 36 commits ahead. Each catch-up is a full re-distil and a new theme (`prototype-catch-up`, 66 rows).

## 1. The "as built" copy

| Fact | Evidence |
|---|---|
| One commit, by Neil's Claude Code on the web session, 5,163 lines added across 39 files | `git show --stat f5c33f4` |
| Never changed since | `git log -- app/views/design-release-1-built` gives only `f5c33f4` |
| A full copy: 34 view files plus 2 partials, its own URL, its own saved data, its own address book | `GB-notification-service/app/views/design-release-1-built/`, `app/lib/design-release-1-built-version.js` (`ownAddressBook: true`, `shareSessionKeys: false`) |
| Its source is "the journey the developers have built in the test environment" | Comment in `design-release-1-built-version.js`; index hint in `app/views/index.html` lines 81 to 84 |
| It names no real-service commit, date or environment build | No such field in the version file, the partial or the commit body |
| Behaviour that differs is a flag branch in the 16,925-line routes file | `omitsContactAddressQuestion` and `_isDesignRelease1BuiltVersion` checks in `GB-notification-service/app/routes.js` |
| Listed on the index under a "Build" section as "In production", beside "Design release 1 (as designed)" | `GB-notification-service/app/views/index.html` lines 67 to 87 |
| Index "Last updated" date is a hand-kept dictionary entry, `lastUpdated.designRelease1Built` | `GB-notification-service/app/views/index.html` |

### The per-page differences note

`GB-notification-service/app/views/design-release-1-built/_build-differences.html` (127 lines):

- A Nunjucks dictionary keyed by page slug.
- Each entry is `{ what, built, designed }` in plain words.
- 23 page keys: 18 with 1 to 7 differences, 5 empty ("This page was built as designed").
- One shared entry, `contactAddressRemoved`, reused on 3 pages: a step de-scoped in the build.
- Wide screens show a side panel tagged "Prototype note"; narrow screens a closed details component with a count.

Kinds of difference it records:

| Kind | Example |
|---|---|
| Wording | "Main import reason" built, "Main reason for import" designed |
| Layout | "Add a new address" button top right built, below the list designed |
| A step removed | Contact address for consignment de-scoped |
| Something the prototype cannot show | Transit countries: built has an "Add country" button, "Not shown in this prototype" |
| Something the prototype does not know | Address book "Other uses": "Only the place of origin options are confirmed from the build; the others are assumed" |

The last two rows matter.
The copy does not always change the page to match the build: sometimes it only describes the build in the note.
And the agent that wrote it guessed where it could not see the build.

### Is it right today?

Spot checks against real `main` (animals frontend `b4281477`, 9 December; ins-frontend `origin/main`):

| Built claim in the note | Real `main` |
|---|---|
| Inset "You must submit a separate notification for every single ITAHC…" | `trade-imports-animals-frontend/src/server/app/sets/live-animals/journeys/linear/features/commodities/copy/copy.en.js` line 9 |
| "Main import reason" | `.../features/check-answers/copy/copy.en.js` line 16 |
| "Arrival date at port of entry" | `.../features/transport/copy/copy.en.js` line 9 |
| "Add country" | `.../features/transport/copy/copy.en.js` line 74 |
| "Choose an address type", "Add address and contact details", "Name or organisation" | `trade-imports-ins-frontend/src/server/app/features/address-book/copy/copy.en.js` lines 5, 110, 199 |

All five match.
So the copy was made from the real copy or the test environment, but the link to it was not kept.

## 2. Design releases as versions

| Fact | Evidence |
|---|---|
| A version is a folder of copied views plus a 42 to 52 line mount file | `GB-notification-service/app/lib/*-version.js`, `app/lib/version-mount.js` (385 lines) |
| A view falls back to the root view when the version has no file of that name | `res.render` patch in `version-mount.js` |
| 7 mounted versions plus the root; nothing records which commit or version each was copied from | Section 2 of `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/ours-heroku.md` |
| A change meant for "every version" is copied by the agent, which lists the versions it touched in the commit body | `655a300`, `11a361b`, `a1bad20` |
| Copies share 29 to 43 identical pages with 2.1 once the prefix is normalised | `notes/ours-heroku.md`, "How much the copies duplicate each other" |

A new design release is a copy of the previous one, never a copy of the real service.
"As built" is the only version that starts from the real service, and it was copied by eye, not by tool.

## 3. How engineering distils a pinned Heroku commit

Worked example: Design release 2.1, under `trade-imports-workspace/workareas/shared/design-release-2-1/`.

| Step | What happens | Automated? | Where |
|---|---|---|---|
| 1. Pin | `sources.json` names a local clone and a commit. Scope: 2.1 views, fallbacks, `version-mount.js`, the routes reached under `/design-release-2.1`, `app/data/` | Manual: someone edits the commit hash | `sources.json` source `prototype:dr2-1-source`, now `c2078fb`; was `04a073b` |
| 2. Walk | Fit-style Playwright specs boot the prototype on port 3010 and assert headings, labels, hints, options and errors. Every test saves a trace, video and screenshots | Automated once written; the specs are hand-written and tied to 2.1's URLs and bespoke widgets | `prototype-specs/` (`README.md`, `e2e/*.fit.spec.js`, `collect-traces.js`, `COVERAGE.md` 249 lines) |
| 3. Traces | 156 traces indexed, each with the pages it visited | Automated | `sources/traces-prototype/index.json` (27 November) |
| 4. Distil | DISTIL reads the pinned source, the traces, the specs, the real repos, their own traces and rulings, and writes a backlog with provenance | Automated workflow; rulings and precedence are hand-curated | `backlog.json` `generatedFrom`, `report.md` |
| 5. Split | 17 themes, each on its own branch | Tool (`tim backlog split`) | `backlog.json` `splitOff`, `themes/` |
| 6. Build | Increment build loop | Automated | `themes/*/backlog.json` |
| 7. Snag | Designers compare test environment with the prototype; engineering rules on each difference | Manual comparison, agent-assisted assessment with screenshots | `snagging/assessment.md` (38 snags, 19 October), `address-book-snagging.md`, `snagging/Differences between test and 2.1.xlsx` |
| 8. Catch up | Re-pin, re-distil; rows that bring merged pages up to the new commit go into one theme | Re-distil automated; choosing the new pin manual | `themes/prototype-catch-up/backlog.json` (66 rows: 51 todo, 9 blocked, 5 merged-into, 1 dropped), `sources/ruling-sam-2026-11-27.md` |

### What engineering records about "impossible" or refused prototype behaviour

None of this reaches the prototype.

| Record | What it says | Where |
|---|---|---|
| Backlog invariants (13) | Whole classes of prototype behaviour the build will not copy: custom JavaScript, pop-ups, `app-dr2-*` styles; every page works without JavaScript; search boxes are the real autocomplete over MDM data | `design-release-2-1/backlog.json` `invariants` |
| Rulings (26 files) | Decisions that outrank the prototype, in a stated precedence | `design-release-2-1/sources/ruling-*.md`; precedence in `report.md` |
| DR1 parity judgements | Rejected or dropped prototype differences from Design release 1, e.g. "the frontend is right to refuse a lowered animal count; DR1 orphans them silently" | `sources/dr1-parity-union/PROGRAMME-NOTES.md`, `backlog.json` |
| Snag verdicts | Adopt, adapt, discuss, already built, no action | `snagging/assessment.md` |
| Per-theme differences | "Differences we keep, with a reason", e.g. the prototype's "Save and return" saves with no checks | `themes/journey-foundation/prototype-differences.md` and 3 more themes |
| Open design questions | Built to a default until a designer answers | `address-book-snagging.md`, `report.md` (44 open questions) |

The prototype gets the news only when a designer reads these, or when a designer rebuilds a page by hand ("as built").

## 4. What works and what is manual

| Works | Manual or missing |
|---|---|
| A pinned commit is a clean, citable source for DISTIL | Choosing and moving the pin; the prototype has no tags or handoff markers |
| Playwright traces of the prototype become requirement sources with provenance | The specs that make them are bespoke to 2.1's URLs and widgets; a new version needs new or edited specs |
| Re-distil turns prototype drift into a catch-up theme | Lag: 36 commits on `main` since the current pin; each catch-up is a whole-release re-distil |
| Engineering records every refusal with a reason | Refusals never flow into the prototype; designers keep designing things the build has ruled out |
| "As built" shows designers the gap page by page, in their own tool | Made once by hand from the test environment; no source commit; Design release 1 only; will drift silently |
| The differences note is a good shape: page key, what, built, designed | Not generated, not checked, not compared with real traces |

## 5. Facts that matter for "fresh from main"

- The Heroku team already wants a "start from what was built" version: they made one by hand in a day with an agent. Demand is proven; the method is not repeatable.
- The as-built copy was built by eye from the test environment, so it can show only what is visible. It guessed where it could not see.
- Its differences dictionary is the natural output of a real-trace versus prototype-trace comparison. Both trace sets already exist: `sources/traces-prototype/` and `sources/traces-animals-fit/`, `traces-e2e/`.
- No mechanism tells an in-progress prototype version that the real service changed. The as-built note was right on 9 December and has no date to tell you when it stops being right.
- Engineering's refusal records (invariants, rulings, snag verdicts, `prototype-differences.md`) are structured enough to feed back into a prototype as notes, but nothing does that today.
- Every new Heroku version is copied from another prototype version, so prototype-only behaviour (for example saves with no checks) is inherited by every new release.
